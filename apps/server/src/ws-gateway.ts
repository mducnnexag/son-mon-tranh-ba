import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { net as config } from "@smtb/config";
import { WebSocketServer } from "ws";
import type { SessionPlayer } from "./accounts.ts";
import { Gateway } from "./gateway.ts";
import { isPhone, isSameOrigin } from "./http.ts";
import type { Rankings } from "./ranking.ts";
import type { GameWorld, Log } from "./world.ts";

const PATH = "/ws";

/** Mở cổng qua WebSocket trên máy chủ HTTP có sẵn. */
export class WsGateway extends Gateway {
  #wss = new WebSocketServer({
    noServer: true,
    maxPayload: config.maxMessageBytes,
    // Đo với 170 người, 500 đạo: 8,5 còn 1,8 KB/giây mỗi người, đổi lại thêm khoảng 10% một nhân CPU.
    // Tin nhỏ thì để nguyên, vì mỗi lần nén tốn một lượt chuyển sang luồng phụ.
    perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 3, memLevel: 7 }, clientNoContextTakeover: true },
  });
  #log: Log;
  #authenticate: (request: IncomingMessage) => Promise<SessionPlayer | null>;

  constructor(
    server: Server,
    world: GameWorld,
    rankings: Rankings,
    log: Log,
    authenticate: (request: IncomingMessage) => Promise<SessionPlayer | null>,
  ) {
    super(world, rankings, log);
    this.#log = log;
    this.#authenticate = authenticate;
    server.on("upgrade", (request, socket, head) => void this.#upgrade(request, socket, head));
  }

  override close(): void {
    super.close();
    this.#wss.close();
  }

  async #upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.on("error", () => {});
    if (request.url?.split("?")[0] !== PATH) return void refuse("404 Not Found");
    if (!isSameOrigin(request)) return void refuse("403 Forbidden");
    let session: SessionPlayer | null;
    try {
      session = await this.#authenticate(request);
    } catch (error) {
      this.#log.error({ err: error }, "không kiểm tra được phiên đăng nhập");
      return void refuse("503 Service Unavailable");
    }
    if (socket.destroyed) return;
    this.#wss.handleUpgrade(request, socket, head, (ws) => this.accept(ws, socket, session, isPhone(request)));
  }
}
