import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { net as config } from "@smtb/config";
import { CloseCode, PROTOCOL_VERSION, type ErrorCode, type ServerMessage } from "@smtb/protocol";
import { parseClientMessage } from "@smtb/protocol/schema";
import { WebSocketServer, type WebSocket } from "ws";
import { RateLimit } from "./rate-limit.ts";
import type { GameWorld } from "./world.ts";

export const WS_PATH = "/ws";

type Connection = {
  socket: WebSocket;
  greeted: boolean;
  alive: boolean;
  limit: RateLimit;
  strikes: number;
  helloTimer: NodeJS.Timeout;
};

/** Trang ở tên miền khác không được mở kết nối bằng trình duyệt của người chơi. */
function isSameOrigin(request: IncomingMessage): boolean {
  const { origin, host } = request.headers;
  // Chương trình không phải trình duyệt (bot, công cụ kiểm tra) không gửi Origin.
  if (origin === undefined) return true;
  return URL.canParse(origin) && new URL(origin).host === host;
}

export class Gateway {
  #world: GameWorld;
  #wss = new WebSocketServer({ noServer: true, maxPayload: config.maxMessageBytes });
  #connections = new Set<Connection>();
  #heartbeat: NodeJS.Timeout;

  constructor(server: Server, world: GameWorld) {
    this.#world = world;
    server.on("upgrade", (request, socket, head) => this.#upgrade(request, socket, head));
    world.onClockChange = (state) => this.#broadcast({ t: "clock", d: state });
    this.#heartbeat = setInterval(() => this.#dropDead(), config.heartbeatMs);
  }

  get online(): number {
    let count = 0;
    for (const c of this.#connections) if (c.greeted) count++;
    return count;
  }

  close(): void {
    clearInterval(this.#heartbeat);
    // 1001: máy chủ tắt. Trình duyệt sẽ tự nối lại.
    for (const c of this.#connections) c.socket.close(1001);
    this.#wss.close();
  }

  #upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
    const path = request.url?.split("?")[0];
    const refusal = path !== WS_PATH ? "404 Not Found" : isSameOrigin(request) ? null : "403 Forbidden";
    if (refusal) {
      socket.end(`HTTP/1.1 ${refusal}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    this.#wss.handleUpgrade(request, socket, head, (ws) => this.#accept(ws));
  }

  #accept(socket: WebSocket): void {
    const connection: Connection = {
      socket,
      greeted: false,
      alive: true,
      limit: new RateLimit(config.commandsPerSecond, config.commandBurst, performance.now()),
      strikes: 0,
      helloTimer: setTimeout(
        () => this.#refuse(connection, "hello_required", CloseCode.helloRequired),
        config.helloTimeoutMs,
      ),
    };
    this.#connections.add(connection);
    socket.on("pong", () => {
      connection.alive = true;
    });
    socket.on("message", (data, isBinary) => {
      connection.alive = true;
      this.#receive(connection, isBinary ? null : data.toString());
    });
    // `ws` luôn phát "close" ngay sau "error", nên chỉ cần dọn ở "close".
    socket.on("error", () => {});
    socket.on("close", () => {
      clearTimeout(connection.helloTimer);
      this.#connections.delete(connection);
    });
  }

  #receive(connection: Connection, raw: string | null): void {
    if (connection.socket.readyState !== connection.socket.OPEN) return;
    if (!connection.limit.take(performance.now())) {
      if (++connection.strikes > config.rateLimitStrikes) {
        this.#refuse(connection, "rate_limited", CloseCode.rateLimited);
      } else {
        this.#send(connection, { t: "error", d: { code: "rate_limited" } });
      }
      return;
    }

    const message = raw === null ? null : parseClientMessage(raw);
    if (!message) {
      this.#refuse(connection, "bad_message", CloseCode.badMessage);
      return;
    }

    if (message.t === "hello") {
      if (message.d.v !== PROTOCOL_VERSION) {
        this.#refuse(connection, "version_mismatch", CloseCode.versionMismatch);
        return;
      }
      clearTimeout(connection.helloTimer);
      connection.greeted = true;
      this.#send(connection, { t: "welcome", d: { world: this.#world.info, clock: this.#world.clock } });
      return;
    }

    if (!connection.greeted) {
      this.#refuse(connection, "hello_required", CloseCode.helloRequired);
      return;
    }

    switch (message.t) {
      case "ping":
        this.#send(connection, { t: "pong", d: { sentAt: message.d.sentAt, clock: this.#world.clock } });
        break;
    }
  }

  #refuse(connection: Connection, code: ErrorCode, closeCode: number): void {
    this.#send(connection, { t: "error", d: { code } });
    connection.socket.close(closeCode, code);
  }

  #send(connection: Connection, message: ServerMessage): void {
    connection.socket.send(JSON.stringify(message));
  }

  #broadcast(message: ServerMessage): void {
    const raw = JSON.stringify(message);
    for (const c of this.#connections) if (c.greeted) c.socket.send(raw);
  }

  #dropDead(): void {
    for (const c of this.#connections) {
      if (!c.alive) {
        c.socket.terminate();
        continue;
      }
      c.alive = false;
      c.socket.ping();
    }
  }
}
