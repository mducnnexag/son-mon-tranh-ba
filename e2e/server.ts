/**
 * Máy chủ thật chạy ngay trong tiến trình kiểm thử: đúng các lớp của `apps/server`, lõi thật, bộ nhớ tạm, và phục vụ
 * luôn bản trình duyệt đã đóng gói. Bài kiểm thử cầm được `game` nên dựng sẵn tình huống giữa trận và đối chiếu số liệu
 * với trạng thái thật, không cần lối tắt nào trong mã chạy thật.
 */
import { readFileSync, readdirSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BUILDINGS, type BuildingId, type HeroId, type Resources, type SectId, type TechniqueId, type Troops } from "@smtb/config";
import { findPath, Game, newWorld, pathLength, type Player, positionAt, rankingRows, WorldClock } from "@smtb/sim";
import Fastify, { type FastifyInstance } from "fastify";
import { Accounts } from "../apps/server/src/accounts.ts";
import { WsGateway } from "../apps/server/src/ws-gateway.ts";
import { registerHttp, sessionToken } from "../apps/server/src/http.ts";
import { Rankings } from "../apps/server/src/ranking.ts";
import { MemoryStore } from "../apps/server/src/store.ts";
import { GameWorld, type Log } from "../apps/server/src/world.ts";

const DIST = process.env.CLIENT_DIST ?? fileURLToPath(new URL("../apps/client/dist", import.meta.url));
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png" };
/** Đọc một lần vào bộ nhớ, để ai đó đóng gói lại giữa chừng thì bài đang chạy không bị lẫn hai bản. */
let site: Map<string, { body: Buffer; type: string }> | null = null;
function builtSite() {
  if (site) return site;
  try {
    const files = readdirSync(DIST, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    site = new Map(
      files.map((entry) => {
        const file = join(entry.parentPath, entry.name);
        return [file.slice(DIST.length).replaceAll("\\", "/"), { body: readFileSync(file), type: TYPES[extname(file)] ?? "application/octet-stream" }];
      }),
    );
  } catch {
    throw new Error(`Chưa có bản đóng gói ở ${DIST}. Chạy "npm run build" trước.`);
  }
  return site;
}

/** Tua giờ: đồng hồ của máy chạy vọt lên, nên thế giới sống qua từng giây như thật, chỉ là nhanh hơn. */
let skippedMs = 0;
const { now, start } = WorldClock.prototype;
WorldClock.prototype.now = function (realMs) {
  return now.call(this, realMs + skippedMs);
};
WorldClock.prototype.start = function (realMs) {
  start.call(this, realMs + skippedMs);
};

export type Profile = {
  /** Cấp của mọi công trình, rồi chỉnh riêng vài cái. */
  level?: number;
  buildings?: Partial<Record<BuildingId, number>>;
  troops?: Troops;
  wounded?: Troops;
  res?: Partial<Resources>;
  heroLevel?: number;
  items?: Player["items"];
  fragments?: Partial<Record<TechniqueId, number>>;
  tracking?: TechniqueId;
  /** Giữ khiên người mới. */
  shield?: boolean;
  /** Dời tới gần người này. */
  near?: string;
  /** Dời tới đúng ô này. */
  at?: Cell;
};
export type Cell = { x: number; y: number };

export class GameServer {
  readonly store = new MemoryStore();
  /** Mọi cảnh báo và lỗi máy chủ ghi ra. Bài nào xong cũng phải rỗng. */
  readonly errors: string[] = [];
  game!: Game;
  world!: GameWorld;
  #gateway!: WsGateway;
  #app!: FastifyInstance;
  #port = 0;

  static async start({ seed = 20270101, mapSize = 128 } = {}): Promise<GameServer> {
    const server = new GameServer();
    await server.store.create(newWorld({ seed, mapSize, now: 0 }));
    await server.up();
    return server;
  }

  get url(): string {
    return `http://127.0.0.1:${this.#port}`;
  }

  /** Bật máy chủ từ những gì đã lưu, giống `main.ts`. Lần sau dùng lại đúng cổng cũ. */
  async up(): Promise<void> {
    const note = (data: object, message: string) => {
      // Máy kiểm thử bận thì nhịp có thể trễ, và tua giờ thì một nhịp phải chạy cả nghìn giây.
      if (!message.startsWith("nhịp mô phỏng")) this.errors.push(`${message} ${"err" in data && data.err instanceof Error ? data.err.stack : JSON.stringify(data)}`);
    };
    const log: Log = { info() {}, warn: note, error: note };
    const saved = (await this.store.load())!;
    this.game = new Game(saved.state);
    this.world = new GameWorld(this.game, this.store, log, saved);
    const accounts = new Accounts(this.store, this.world, []);
    await accounts.restore();
    this.#app = Fastify();
    const game = this.game;
    this.#gateway = new WsGateway(this.#app.server, this.world, new Rankings(game, (board) => rankingRows(game, board)), log, (request) => accounts.find(sessionToken(request)));
    registerHttp(this.#app, { accounts, world: this.world, relaxLimits: false, onSignOut: (session) => this.#gateway.signOut(session.id, session.key) });
    const files = builtSite();
    this.#app.get("/*", (request, reply) => {
      const file = files.get(request.url.split("?")[0]!.replace(/\/$/, "/index.html"));
      return file ? reply.type(file.type).send(file.body) : reply.code(404).send();
    });
    this.world.start();
    await this.#app.listen({ host: "127.0.0.1", port: this.#port });
    this.#port = (this.#app.server.address() as AddressInfo).port;
  }

  /** Ngắt kết nối của người này, như khi quản trị khóa tài khoản. */
  signOut(player: string): void {
    this.#gateway.signOut(player);
  }

  async down(): Promise<void> {
    await this.world.stop();
    this.#gateway.close();
    this.#app.server.closeAllConnections();
    await this.#app.close();
  }

  /** Cho thế giới trôi nhanh chừng này giây rồi báo giờ mới cho mọi trình duyệt. */
  skip(seconds: number): void {
    skippedMs += seconds * 1000;
    this.world.act(() => {});
    this.world.onClockChange(this.world.clock);
  }

  /** Tua từng chút tới khi `done` đúng. */
  skipUntil(done: () => boolean, { step = 5, limit = 3_600, what = "điều cần chờ" } = {}): void {
    for (let passed = 0; !done(); passed += step) {
      if (passed >= limit) throw new Error(`đã tua ${limit} giây mà ${what} chưa xảy ra`);
      this.skip(step);
    }
  }

  /** Sửa thẳng trạng thái rồi báo cho trình duyệt, như thể người chơi đã tự đi tới đó. */
  shape(id: string, profile: Profile): Player {
    const { game } = this;
    const player = game.player(id);
    this.world.act(() => {
      game.settle(player);
      if (profile.near) this.#moveNear(player, game.player(profile.near));
      if (profile.at) this.#move(player, profile.at);
      if (profile.level) for (const building of BUILDINGS) player.buildings[building] = profile.level;
      Object.assign(player.buildings, profile.buildings);
      game.unlockHeroes(player);
      if (profile.heroLevel) for (const hero of Object.values(player.heroes)) hero.level = profile.heroLevel;
      if (profile.troops) player.troops = { ...profile.troops };
      if (profile.wounded) player.wounded = { ...profile.wounded };
      Object.assign(player.res, profile.res);
      Object.assign(player.items, profile.items);
      Object.assign(player.fragments, profile.fragments);
      if (profile.tracking) player.tracking = profile.tracking;
      if (!profile.shield) player.shieldUntil = 0;
      game.touchAll(id);
    });
    return player;
  }

  /** Dời qua đúng luật dời sơn môn, rồi trả lại lượt dời. */
  #move(player: Player, at: Cell): void {
    this.game.execute(player.id, "relocate", at);
    player.relocations++;
  }

  #moveNear(player: Player, other: Player): void {
    for (let radius = 9; radius < 40; radius++) {
      for (let turn = 0; turn < 48; turn++) {
        const angle = (turn / 48) * Math.PI * 2;
        const at = { x: Math.round(other.x + Math.cos(angle) * radius), y: Math.round(other.y + Math.sin(angle) * radius) };
        if (!this.game.land.canPlaceStronghold(this.game, at.x, at.y, player.id)) continue;
        return this.#move(player, at);
      }
    }
    throw new Error("không tìm được chỗ trống gần đó");
  }

  player(id: string): Player {
    return this.game.player(id);
  }

  /** Các ô mà quân đi từ chỗ này tới chỗ kia sẽ băng qua, theo thứ tự. Rỗng nếu không có đường. */
  road(from: Cell, to: Cell): Cell[] {
    const path = findPath(this.game.land.terrain, from, to) ?? [];
    return path.length === 0
      ? []
      : Array.from({ length: Math.ceil(pathLength(path)) }, (_, step) => positionAt({ path, start: 0, speed: 1 }, step * 1000)).map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
  }

  /** Cho hai người vào cùng một bang, người đầu làm bang chủ. */
  ally(leader: string, ...members: string[]): void {
    this.world.execute(leader, "guild.create", { name: "Hắc Long Hội", tag: "HLH" });
    const guild = this.player(leader).guildId!;
    for (const member of members) this.world.execute(member, "guild.join", { guild });
  }

  heroes(id: string): HeroId[] {
    return Object.keys(this.player(id).heroes) as HeroId[];
  }

  async register(name: string, sect: SectId): Promise<{ id: string; cookie: string; recoveryCode: string }> {
    const response = await fetch(`${this.url}/api/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ invite: "", name, sect }) });
    const info = (await response.json()) as { player: { id: string } | null; recoveryCode: string };
    if (!info.player) throw new Error(`đăng ký hỏng: ${JSON.stringify(info)}`);
    return { id: info.player.id, cookie: response.headers.get("set-cookie")!.split(";")[0]!.split("=")[1]!, recoveryCode: info.recoveryCode };
  }
}
