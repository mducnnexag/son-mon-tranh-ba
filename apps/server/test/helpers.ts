import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { SectId } from "@smtb/config";
import { PROTOCOL_VERSION, type CommandArgs, type CommandName, type RankingBoard, type RankingRow, type ServerMessage, type SessionInfo } from "@smtb/protocol";
import type { GameApi } from "@smtb/sim";
import Fastify, { type FastifyInstance } from "fastify";
import { WebSocket } from "ws";
import { Accounts } from "../src/accounts.ts";
import { WsGateway } from "../src/ws-gateway.ts";
import { registerHttp, sessionToken, trustFirstHop } from "../src/http.ts";
import { Rankings } from "../src/ranking.ts";
import { MemoryStore } from "../src/store.ts";
import { GameWorld } from "../src/world.ts";
import { emptyState, FakeGame } from "./fake-game.ts";

export const silent = { info() {}, warn() {}, error() {} };
type Tin<T extends ServerMessage["t"]> = Extract<ServerMessage, { t: T }>;

/** Máy chủ đầy đủ trên một cổng ngẫu nhiên, lõi và kho đều thay được. */
export class TestServer<G extends GameApi = FakeGame> {
  readonly game: G;
  readonly store: MemoryStore;
  readonly world: GameWorld;
  readonly accounts: Accounts;
  readonly gateway: WsGateway;
  readonly app: FastifyInstance;
  port = 0;

  constructor(game: G, options: { inviteCodes?: string[]; relaxLimits?: boolean; activityRows?: (board: RankingBoard) => RankingRow[] } = {}) {
    this.game = game;
    this.store = new MemoryStore();
    this.world = new GameWorld(game, this.store, silent);
    this.accounts = new Accounts(this.store, this.world, options.inviteCodes ?? []);
    this.app = Fastify({ trustProxy: trustFirstHop });
    this.gateway = new WsGateway(this.app.server, this.world, new Rankings(game, options.activityRows ?? (() => [])), silent, (request) => this.accounts.find(sessionToken(request)));
    registerHttp(this.app, {
      accounts: this.accounts,
      world: this.world,
      relaxLimits: options.relaxLimits ?? true,
      onSignOut: (session) => this.gateway.signOut(session.id, session.key),
    });
  }

  static async start(options: ConstructorParameters<typeof TestServer>[1] = {}): Promise<TestServer> {
    return new TestServer(new FakeGame(emptyState(5_000)), options).listen();
  }

  async listen(): Promise<this> {
    await this.store.create({ ...emptyState(this.game.now), world: this.game.state.world });
    this.world.start();
    await this.app.listen({ host: "127.0.0.1", port: 0 });
    this.port = (this.app.server.address() as AddressInfo).port;
    return this;
  }

  async stop(): Promise<void> {
    await this.world.stop();
    this.gateway.close();
    await this.app.close();
  }

  request(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> {
    return fetch(`http://127.0.0.1:${this.port}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { ...(body !== undefined && { "content-type": "application/json" }), ...headers },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }

  async register(name: string, sect: SectId = "hoa_son"): Promise<{ id: string; cookie: string; info: SessionInfo }> {
    const response = await this.request("/api/register", { invite: "", name, sect });
    const info = (await response.json()) as SessionInfo;
    if (!info.player) throw new Error(`đăng ký hỏng: ${JSON.stringify(info)}`);
    return { id: info.player.id, cookie: response.headers.get("set-cookie")!.split(";")[0]!, info };
  }

  /** Đăng ký rồi vào game. */
  async join(name: string, sect?: SectId): Promise<TestClient & { id: string }> {
    const { id, cookie } = await this.register(name, sect);
    const client = await this.connect(cookie);
    return Object.assign(client, { id });
  }

  async connect(cookie: string): Promise<TestClient> {
    const client = new TestClient(this.port, { headers: { cookie } });
    await client.opened;
    client.hello();
    await client.next("welcome");
    return client;
  }
}

export class TestClient {
  readonly socket: WebSocket;
  readonly messages: ServerMessage[] = [];
  /** Nguyên văn mọi thứ máy chủ gửi tới, đúng như người chơi đọc được trong công cụ của trình duyệt. */
  readonly raw: string[] = [];
  readonly opened: Promise<unknown>;
  readonly closed: Promise<number>;
  #nextId = 1;

  constructor(port: number, { path = "/ws", headers = {} }: { path?: string; headers?: Record<string, string> } = {}) {
    this.socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers });
    this.socket.on("message", (data) => {
      const raw = data.toString();
      this.raw.push(raw);
      this.messages.push(JSON.parse(raw) as ServerMessage);
    });
    this.opened = new Promise((done, fail) => this.socket.once("open", done).once("error", fail));
    this.closed = new Promise((done) => this.socket.once("close", done));
    this.opened.catch(() => {});
  }

  post(message: unknown): void {
    this.socket.send(typeof message === "string" || Buffer.isBuffer(message) ? message : JSON.stringify(message));
  }

  hello(): void {
    this.post({ t: "hello", d: { v: PROTOCOL_VERSION } });
  }

  /** Lấy tin đầu tiên thuộc loại này (và thỏa `test`) ra khỏi hàng, chờ nếu chưa có. */
  async next<T extends ServerMessage["t"]>(t: T, test: (message: Tin<T>) => boolean = () => true): Promise<Tin<T>> {
    for (;;) {
      const at = this.messages.findIndex((m) => m.t === t && test(m as Tin<T>));
      if (at >= 0) return this.messages.splice(at, 1)[0] as Tin<T>;
      await once(this.socket, "message");
    }
  }

  /** Gửi lệnh và chờ trả lời. */
  async command<K extends CommandName>(t: K, d: CommandArgs[K], id = `c-${this.#nextId++}`): Promise<Tin<"ok"> | Tin<"fail">> {
    this.post({ t, id, d });
    for (;;) {
      const at = this.messages.findIndex((m) => (m.t === "ok" || m.t === "fail") && m.id === id);
      if (at >= 0) return this.messages.splice(at, 1)[0] as Tin<"ok"> | Tin<"fail">;
      await once(this.socket, "message");
    }
  }

  /** Chờ máy chủ xử lý xong mọi thứ đã gửi: ping luôn được trả lời sau cùng. */
  async settle(): Promise<void> {
    this.post({ t: "ping", d: { sentAt: 0 } });
    await this.next("pong");
  }
}
