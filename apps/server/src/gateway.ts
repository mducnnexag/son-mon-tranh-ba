import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { net as config } from "@smtb/config";
import {
  CloseCode,
  PROTOCOL_VERSION,
  type ChatMessage,
  type CommandErrorCode,
  type CommandMessage,
  type CommandName,
  type ConnectionErrorCode,
  type Effect,
  type GuildView,
  type PlayerView,
  type ServerMessage,
} from "@smtb/protocol";
import { parseClientMessage } from "@smtb/protocol/schema";
import { GameError, type Army } from "@smtb/sim";
import { WebSocketServer, type WebSocket } from "ws";
import type { SessionPlayer } from "./accounts.ts";
import { canSee } from "./chat.ts";
import { isPhone, isSameOrigin } from "./http.ts";
import type { Rankings } from "./ranking.ts";
import { RateLimit } from "./rate-limit.ts";
import type { StoredChat } from "./store.ts";
import { Scene, type Spot } from "./scene.ts";
import { chunkOf, coversChunk, sameRange, toRange, type Range } from "./sight.ts";
import { emptyChange, type Change, type GameWorld, type Log } from "./world.ts";

export const WS_PATH = "/ws";

/** Số kết quả lệnh được nhớ cho mỗi người, để lệnh gửi lại không chạy hai lần. */
const REMEMBERED_COMMANDS = 300;
/** Chỉ đọc nên chạy lại cũng không sao, không cần nhớ câu trả lời dài của chúng. */
const READ_ONLY = new Set<CommandName>(["ranking.get", "profile.get", "arena.opponents"]);
/** Lần sau gửi lại thì có thể thành công, nên không nhớ. */
const RETRYABLE = new Set<CommandErrorCode>(["paused", "rate_limited", "unknown"]);
/** Đường truyền tắc tới mức này thì ngắt. Trình duyệt sẽ nối lại và nhận trạng thái mới. */
const MAX_BUFFERED_BYTES = 2 * 1024 * 1024;

const NONE: ReadonlySet<string> = new Set();

/** Phần của một người chơi sống qua các lần nối lại. */
type Seat = { results: Map<string, string>; limit: RateLimit };

type Connection = {
  socket: WebSocket;
  /** Ống TCP bên dưới, để gộp các tin gửi cùng lúc vào một lần ghi. */
  pipe: Duplex;
  session: SessionPlayer | null;
  /** Mã người chơi sau khi đã chào và được nhận. */
  player: string | null;
  phone: boolean;
  openedAt: number;
  alive: boolean;
  limit: RateLimit;
  strikes: number;
  helloTimer: NodeJS.Timeout;
  /** Đã gửi tới đâu trong `#updates`. */
  cursor: number;
  range: Range | null;
  guildId: string | null;
  /** Các đạo đang nhắm vào người này mà họ đã được báo. */
  incoming: ReadonlySet<string>;
  /** `incoming` ở lần gửi bản đồ gần nhất. */
  toldIncoming: ReadonlySet<string>;
  /** Trình duyệt đang biết gì: JSON của lần gửi gần nhất. */
  sent: {
    me: Map<string, string>;
    guild: string;
    strongholds: Map<string, string>;
    guilds: Map<string, string>;
    /** Quân và vật trên bản đồ. */
    map: Map<string, string>;
  };
};

/** Một thay đổi đã dọn sẵn để gửi: phần nào dùng chung được thì chỉ dựng một lần cho mọi người. */
type Update = {
  change: Change;
  /** Thứ trên bản đồ mà người ngoài thấy khác đi, hoặc vừa biến mất. */
  seen: Spot[];
  /** Quân vừa đổi, xếp theo mã người có quân trong đó và mã bang: chỉ người nhà mới biết là có đổi. */
  family: Map<string, Spot[]>;
  fights: { id: string; cx: number; cy: number; json: string }[];
  effects: { caster: string | null; cx: number; cy: number; json: string }[];
  /** Chiến báo và thông báo của từng người. */
  mail: Map<string, string[]>;
  /** Thông báo cho mọi người. */
  toAll: string[];
  chat: { message: StoredChat; json: string }[];
};

export class Gateway {
  #world: GameWorld;
  #log: Log;
  #authenticate: (request: IncomingMessage) => Promise<SessionPlayer | null>;
  #rankings: Rankings;
  #wss: WebSocketServer;
  #connections = new Set<Connection>();
  /** Kết nối đang chơi của từng người. */
  #players = new Map<string, Connection>();
  #seats = new Map<string, Seat>();
  #heartbeat: NodeJS.Timeout;

  /** Thay đổi trong nhịp này, theo thứ tự. Mỗi kết nối nhớ mình đã nhận tới đâu. */
  #updates: Update[] = [];
  readonly #scene: Scene;
  /** JSON dùng chung cho mọi người xem, bỏ đi khi thứ đó đổi. */
  #json = { strongholds: new Map<string, string>(), guilds: new Map<string, string>(), activity: null as string | null };
  /** Bảng bang hội dựng một lần cho cả bang, chừa phần `helps` vì mỗi người một khác. Bỏ đi mỗi khi thế giới đổi. */
  #guildViews = new Map<string, { open: string; helps: GuildView["helps"] }>();

  constructor(
    server: Server,
    world: GameWorld,
    rankings: Rankings,
    log: Log,
    authenticate: (request: IncomingMessage) => Promise<SessionPlayer | null>,
  ) {
    this.#world = world;
    this.#scene = new Scene(world.game, log);
    this.#rankings = rankings;
    this.#log = log;
    this.#authenticate = authenticate;
    this.#wss = new WebSocketServer({
      noServer: true,
      maxPayload: config.maxMessageBytes,
      // Đo với 170 người, 500 đạo: 8,5 còn 1,8 KB/giây mỗi người, đổi lại thêm khoảng 10% một nhân CPU.
      // Tin nhỏ thì để nguyên, vì mỗi lần nén tốn một lượt chuyển sang luồng phụ.
      perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 3, memLevel: 7 }, clientNoContextTakeover: true },
    });
    server.on("upgrade", (request, socket, head) => void this.#upgrade(request, socket, head));
    world.onClockChange = (state) => this.#broadcast({ t: "clock", d: state });
    world.onChange = (change) => this.#record(change);
    world.onTick = () => this.#flushAll();
    this.#heartbeat = setInterval(() => this.#dropDead(), config.heartbeatMs);
  }

  get online(): number {
    return this.#players.size;
  }

  close(): void {
    clearInterval(this.#heartbeat);
    // 1001: máy chủ tắt. Trình duyệt sẽ tự nối lại.
    for (const c of this.#connections) c.socket.close(1001);
    this.#wss.close();
  }

  /** Ngắt người này vì phiên đăng nhập không còn hiệu lực. Có `session` thì chỉ ngắt nếu đúng phiên đó. */
  signOut(player: string, session?: string): void {
    const connection = this.#players.get(player);
    if (connection && (session === undefined || connection.session?.key === session)) {
      this.#refuse(connection, "unauthorized", CloseCode.unauthorized);
    }
  }

  // ───────────── Kết nối ─────────────

  async #upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.on("error", () => {});
    if (request.url?.split("?")[0] !== WS_PATH) return void refuse("404 Not Found");
    if (!isSameOrigin(request)) return void refuse("403 Forbidden");
    let session: SessionPlayer | null;
    try {
      session = await this.#authenticate(request);
    } catch (error) {
      this.#log.error({ err: error }, "không kiểm tra được phiên đăng nhập");
      return void refuse("503 Service Unavailable");
    }
    if (socket.destroyed) return;
    this.#wss.handleUpgrade(request, socket, head, (ws) => this.#accept(ws, socket, session, request));
  }

  #accept(socket: WebSocket, pipe: Duplex, session: SessionPlayer | null, request: IncomingMessage): void {
    const now = performance.now();
    const connection: Connection = {
      socket,
      pipe,
      session,
      player: null,
      phone: isPhone(request),
      openedAt: now,
      alive: true,
      limit: new RateLimit(config.commandsPerSecond, config.commandBurst, now),
      strikes: 0,
      helloTimer: setTimeout(
        () => this.#refuse(connection, "hello_required", CloseCode.helloRequired),
        config.helloTimeoutMs,
      ),
      cursor: 0,
      range: null,
      guildId: null,
      incoming: NONE,
      toldIncoming: NONE,
      sent: {
        me: new Map(),
        guild: "null",
        strongholds: new Map(),
        guilds: new Map(),
        map: new Map(),
      },
    };
    this.#connections.add(connection);
    socket.on("pong", () => {
      connection.alive = true;
    });
    socket.on("message", (data, isBinary) => {
      connection.alive = true;
      this.#guard(connection, () => this.#receive(connection, isBinary ? null : data.toString()));
    });
    // `ws` luôn phát "close" ngay sau "error", nên chỉ cần dọn ở "close".
    socket.on("error", () => {});
    socket.on("close", (code) => {
      clearTimeout(connection.helloTimer);
      this.#connections.delete(connection);
      this.#leave(connection, code);
    });
  }

  /** Lỗi khi phục vụ một người thì chỉ ngắt người đó. Trình duyệt của họ tự nối lại với trạng thái mới. */
  #guard(connection: Connection, run: () => void): void {
    connection.pipe.cork();
    try {
      run();
    } catch (error) {
      this.#log.error({ err: error, player: connection.player }, "không phục vụ được một kết nối");
      connection.socket.close(1011);
    } finally {
      connection.pipe.uncork();
    }
  }

  #leave(connection: Connection, code: number): void {
    const { player } = connection;
    if (player === null || this.#players.get(player) !== connection) return;
    this.#players.delete(player);
    this.#world.track(player, "session_end", {
      seconds: Math.round((performance.now() - connection.openedAt) / 1000),
      code,
      phone: connection.phone,
    });
    this.#touchGuildOf(player);
  }

  #receive(connection: Connection, raw: string | null): void {
    if (connection.socket.readyState !== connection.socket.OPEN) return;
    const allowed = connection.limit.take(performance.now());
    const message = raw === null ? null : parseClientMessage(raw);
    if (!allowed) {
      if (++connection.strikes > config.rateLimitStrikes) {
        this.#refuse(connection, "rate_limited", CloseCode.rateLimited);
      } else if (message && "id" in message && connection.player !== null) {
        this.#send(connection, { t: "fail", id: message.id, d: { code: "rate_limited" } });
      } else {
        this.#send(connection, { t: "error", d: { code: "rate_limited" } });
      }
      return;
    }
    if (!message || !isStorable(message.d)) {
      this.#refuse(connection, "bad_message", CloseCode.badMessage);
      return;
    }

    if (message.t === "hello") {
      if (message.d.v !== PROTOCOL_VERSION) this.#refuse(connection, "version_mismatch", CloseCode.versionMismatch);
      else this.#greet(connection);
      return;
    }
    if (connection.player === null) {
      this.#refuse(connection, "hello_required", CloseCode.helloRequired);
      return;
    }

    switch (message.t) {
      case "ping":
        this.#send(connection, { t: "pong", d: { sentAt: message.d.sentAt, clock: this.#world.clock } });
        break;
      case "view.set":
        this.#flush(connection, toRange(message.d));
        break;
      default:
        this.#run(connection, connection.player, message);
    }
  }

  #greet(connection: Connection): void {
    const { game, reports, chat } = this.#world;
    const id = connection.session?.id;
    const player = id === undefined ? undefined : game.state.players.get(id);
    if (!player) {
      this.#refuse(connection, "unauthorized", CloseCode.unauthorized);
      return;
    }
    if (connection.player !== null) return;
    clearTimeout(connection.helloTimer);

    const old = this.#players.get(player.id);
    if (old) this.#refuse(old, "replaced", CloseCode.replaced);
    connection.player = player.id;
    this.#players.set(player.id, connection);
    const seat = this.#seats.get(player.id) ?? { results: new Map(), limit: connection.limit };
    this.#seats.set(player.id, seat);
    // Nối lại không được thêm lượt lệnh mới.
    connection.limit = seat.limit;

    // Mọi thứ dưới đây đã là mới nhất, nên bỏ qua phần đang chờ gửi.
    connection.cursor = this.#updates.length;
    const me = game.playerView(player.id);
    for (const [key, value] of Object.entries(me)) connection.sent.me.set(key, JSON.stringify(value));
    connection.incoming = new Set(me.incoming.map((i) => i.army));
    const strongholds = [...game.state.players.keys()].map((id) => remember(connection.sent.strongholds, id, this.#stronghold(id)));
    const guilds = [...game.state.guilds.keys()].map((id) => remember(connection.sent.guilds, id, this.#guild(id)));
    connection.guildId = player.guildId;
    connection.sent.guild = this.#guildView(player.id, player.guildId);
    const { world } = this.#world.game.state;
    connection.socket.send(
      `{"t":"welcome","d":${JSON.stringify({
        world: { seed: world.seed, mapSize: world.mapSize },
        posts: [...game.state.objects.values()].filter((o) => o.kind === "post"),
        clock: this.#world.clock,
        me,
        activity: game.activityView(),
        reports: reports.list(player.id),
        chat: chat.history(player).map(toChatMessage),
      } satisfies Partial<Extract<ServerMessage, { t: "welcome" }>["d"]>).slice(0, -1)},"strongholds":[${strongholds.join()}],"guilds":[${guilds.join()}],"guild":${connection.sent.guild}}}`,
    );
    this.#see(connection, [], null);
    this.#world.track(player.id, "session_start", { phone: connection.phone });
    this.#touchGuildOf(player.id);
  }

  // ───────────── Lệnh ─────────────

  #run(connection: Connection, player: string, message: CommandMessage): void {
    const { results } = this.#seats.get(player)!;
    const known = results.get(message.id);
    if (known !== undefined) {
      connection.socket.send(known);
      return;
    }
    let reply: ServerMessage;
    try {
      reply = { t: "ok", id: message.id, d: this.#execute(player, message) };
    } catch (error) {
      if (!(error instanceof GameError)) this.#log.error({ err: error, command: message.t, player }, "lệnh gặp lỗi");
      reply = { t: "fail", id: message.id, d: { code: error instanceof GameError ? error.code : "unknown" } };
    }
    const raw = JSON.stringify(reply);
    if (!READ_ONLY.has(message.t) && !(reply.t === "fail" && RETRYABLE.has(reply.d.code))) {
      results.set(message.id, raw);
      if (results.size > REMEMBERED_COMMANDS) results.delete(results.keys().next().value!);
    }
    // Trạng thái mới đi trước câu trả lời, để khi lệnh xong thì trình duyệt đã có số liệu mới.
    this.#flush(connection);
    if (connection.socket.readyState === connection.socket.OPEN) connection.socket.send(raw);
  }

  /** Vài lệnh do máy chủ lo vì lõi không biết tới, còn lại chuyển cho lõi. */
  #execute(player: string, message: CommandMessage): unknown {
    const world = this.#world;
    const { state } = world.game;
    switch (message.t) {
      case "chat.send": {
        const { channel, text } = message.d;
        const sender = state.players.get(player)!;
        const tag = sender.guildId ? (state.guilds.get(sender.guildId)?.tag ?? null) : null;
        const sent = world.act(() => world.chat.send(sender, tag, channel, text, world.game.now));
        this.#record({ ...emptyChange(), chat: [sent] });
        return null;
      }
      case "ranking.get":
        return world.act(() => this.#rankings.get(message.d.board, player));
      case "report.read":
        world.act(() => world.reports.markRead(player, message.d.ids));
        return null;
      default:
        return world.execute(player, message.t, message.d);
    }
  }

  // ───────────── Gửi thay đổi ─────────────

  #record(change: Change): void {
    this.#guildViews.clear();
    for (const id of change.strongholds) this.#json.strongholds.delete(id);
    for (const id of change.guilds) this.#json.guilds.delete(id);
    if (change.activity) this.#json.activity = null;

    const seen: Spot[] = [];
    const family: Update["family"] = new Map();
    let hid = false;
    const review = (id: string) => {
      const wasSecret = this.#scene.isSecret(id);
      const { spot, seen: changed } = this.#scene.refresh(id);
      if (!spot) return;
      if (changed) seen.push(spot);
      hid ||= spot.secret && !wasSecret;
      if (!spot.army || spot.gone) return;
      for (const key of spot.guildId === null ? spot.players : [...spot.players, spot.guildId]) push(family, key, spot);
    };
    for (const id of change.objects) review(id);
    for (const id of change.armies) review(id);

    const mail: Update["mail"] = new Map();
    const toAll: string[] = [];
    for (const { player, view } of change.reports) push(mail, player, JSON.stringify({ t: "report", d: view } satisfies ServerMessage));
    for (const { player, notice } of change.notices) {
      const raw = JSON.stringify({ t: "notice", d: notice } satisfies ServerMessage);
      if (player === "all") toAll.push(raw);
      else push(mail, player, raw);
    }
    const isHidden = (id: string) => this.#scene.isSecret(id);
    this.#updates.push({
      change,
      seen,
      family,
      fights: change.fights.filter(({ unit }) => !isHidden(unit[0])).map(({ unit, x, y }) => ({ id: unit[0], cx: chunkOf(x), cy: chunkOf(y), json: JSON.stringify(unit) })),
      effects: change.effects.flatMap(({ effect, x, y }) => {
        const shown = withoutHidden(effect, isHidden);
        return shown ? [{ caster: shown.kind === "signature" ? shown.unit : null, cx: chunkOf(x), cy: chunkOf(y), json: JSON.stringify(shown) }] : [];
      }),
      mail,
      toAll,
      chat: change.chat.map((message) => ({ message, json: JSON.stringify({ t: "chat", d: toChatMessage(message) } satisfies ServerMessage) })),
    });
    // Đạo vừa nấp thì mọi thứ đang chờ gửi mà còn nhắc tới nó cũng phải bỏ.
    if (hid) {
      for (const update of this.#updates) {
        update.fights = update.fights.filter(({ id }) => !isHidden(id));
        update.effects = update.effects.flatMap((entry) => {
          const shown = withoutHidden(JSON.parse(entry.json) as Effect, isHidden);
          return shown ? [{ ...entry, json: JSON.stringify(shown) }] : [];
        });
      }
    }
  }

  #flushAll(): void {
    const moved = this.#scene.move();
    if (moved.length) this.#record({ ...emptyChange(), armies: new Set(moved) });
    for (const connection of this.#players.values()) this.#guard(connection, () => this.#flush(connection, connection.range, true));
    this.#updates = [];
    this.#guildViews.clear();
    for (const connection of this.#players.values()) connection.cursor = 0;
  }

  /** Gửi cho một người mọi thứ họ được thấy và chưa nhận. `range` là vùng nhìn từ lúc này. */
  #flush(connection: Connection, range = connection.range, tick = false): void {
    const { player, socket, sent } = connection;
    if (player === null || socket.readyState !== socket.OPEN) return;
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      socket.terminate();
      return;
    }
    const { game } = this.#world;
    const { state } = game;
    const me = state.players.get(player)!;
    const updates = this.#updates.slice(connection.cursor);
    connection.cursor = this.#updates.length;

    const keys = new Set<keyof PlayerView>();
    for (const { change } of updates) for (const key of change.players.get(player) ?? []) keys.add(key);
    if (keys.size) this.#sendMe(connection, player, keys);
    this.#sendRows(connection, "strongholds", updates, state.players, (id) => this.#stronghold(id));
    this.#sendRows(connection, "guilds", updates, state.guilds, (id) => this.#guild(id));
    const joined = me.guildId !== connection.guildId;
    connection.guildId = me.guildId;
    if (joined || (me.guildId !== null && updates.some(({ change }) => change.guilds.has(me.guildId!)))) {
      const json = this.#guildView(player, me.guildId);
      if (json !== sent.guild) {
        sent.guild = json;
        socket.send(`{"t":"guild","d":${json}}`);
      }
    }
    if (updates.some(({ change }) => change.activity)) {
      this.#json.activity ??= JSON.stringify({ t: "activity", d: game.activityView() } satisfies ServerMessage);
      socket.send(this.#json.activity);
    }

    this.#see(connection, updates, range, joined, tick);
    const units: string[] = [];
    const effects: string[] = [];
    for (const update of updates) {
      for (const { id, cx, cy, json } of update.fights) {
        if (coversChunk(range, cx, cy) || id === player || sent.map.has(id)) units.push(json);
      }
      for (const { caster, cx, cy, json } of update.effects) {
        if (coversChunk(range, cx, cy) || (caster !== null && (caster === player || sent.map.has(caster)))) effects.push(json);
      }
    }
    if (units.length) socket.send(`{"t":"fight","d":{"units":[${units.join()}]}}`);
    if (effects.length) socket.send(`{"t":"effects","d":{"list":[${effects.join()}]}}`);

    for (const { mail, toAll, chat } of updates) {
      for (const raw of mail.get(player) ?? []) socket.send(raw);
      for (const raw of toAll) socket.send(raw);
      for (const { message, json } of chat) if (canSee(me, message)) socket.send(json);
    }
  }

  /** Lõi báo phần nào có thể đã đổi; ở đây chỉ gửi phần thật sự khác lần trước. */
  #sendMe(connection: Connection, player: string, changed: Set<keyof PlayerView>): void {
    const view = this.#world.game.playerView(player);
    // Số tài nguyên chỉ đúng khi đi kèm mốc thời gian của nó.
    const keys = changed.has("res") ? new Set([...changed, "resAt" as const]) : changed;
    if (keys.has("incoming")) connection.incoming = new Set(view.incoming.map((i) => i.army));
    const parts: string[] = [];
    for (const key of keys) {
      const json = JSON.stringify(view[key]);
      if (remember(connection.sent.me, key, json) !== null) parts.push(`"${key}":${json}`);
    }
    if (parts.length) connection.socket.send(`{"t":"me","d":{${parts.join()}}}`);
  }

  #sendRows(
    connection: Connection,
    kind: "strongholds" | "guilds",
    updates: readonly Update[],
    existing: ReadonlyMap<string, unknown>,
    toJson: (id: string) => string,
  ): void {
    const known = connection.sent[kind];
    const set: string[] = [];
    const gone: string[] = [];
    for (const { change } of updates) {
      for (const id of change[kind]) {
        if (!existing.has(id)) {
          if (known.delete(id)) gone.push(id);
          continue;
        }
        const json = toJson(id);
        if (remember(known, id, json) !== null) set.push(json);
      }
    }
    if (set.length || gone.length) connection.socket.send(`{"t":"${kind}","d":{"set":[${set.join()}],"gone":${JSON.stringify(gone)}}}`);
  }

  /**
   * Vật và quân vừa vào, đổi hoặc rời khỏi tầm mắt. Bình thường chỉ xem những gì vừa đổi; `joined` (vừa vào hoặc rời
   * bang) và lúc đổi vùng nhìn thì xem lại mọi thứ người này đang biết.
   */
  #see(connection: Connection, updates: readonly Update[], range: Range | null, joined = true, tick = false): void {
    const scene = this.#scene;
    const { player, sent } = connection;
    const before = connection.range;
    connection.range = range;
    const objects: string[] = [];
    const armies: string[] = [];
    const gone: string[] = [];
    const tell = (spot: Spot) => {
      const json = spot.gone ? null : this.#viewOf(connection, spot);
      if (json === null) {
        if (sent.map.delete(spot.id)) gone.push(spot.id);
      } else if (remember(sent.map, spot.id, json) !== null) (spot.army ? armies : objects).push(json);
    };

    for (const { seen, family } of updates) {
      seen.forEach(tell);
      family.get(player!)?.forEach(tell);
      if (connection.guildId !== null) family.get(connection.guildId)?.forEach(tell);
    }
    // Ai nhận ra được quân nấp và bẫy thì đổi theo chỗ đứng của quân họ. Chỉ có ít thứ như vậy nên nhịp nào cũng hỏi lại.
    if (tick) scene.secrets.forEach(tell);
    const { incoming } = connection;
    if (incoming !== connection.toldIncoming) {
      for (const id of new Set([...incoming, ...connection.toldIncoming])) {
        const spot = scene.get(id);
        if (spot) tell(spot);
      }
      connection.toldIncoming = incoming;
    }
    if (joined || !sameRange(before, range)) {
      for (const id of [...sent.map.keys()]) {
        const spot = scene.get(id);
        if (spot) tell(spot);
      }
      if (range) scene.inside(range, joined ? null : before, tell);
      for (const spot of scene.armiesOf(player!)) tell(spot);
    }

    if (objects.length || armies.length || gone.length) {
      const parts = [];
      if (objects.length) parts.push(`"objects":[${objects.join()}]`);
      if (armies.length) parts.push(`"armies":[${armies.join()}]`);
      if (gone.length) parts.push(`"gone":${JSON.stringify(gone)}`);
      connection.socket.send(`{"t":"see","d":{${parts.join()}}}`);
    }
  }

  /**
   * Bản mà người này được thấy, `null` nếu không được thấy. Mọi thứ trên bản đồ gửi cho trình duyệt đều đi qua đây:
   * người chơi xem được gói tin, nên thứ gì họ không được biết thì không được gửi, chứ không phải gửi rồi che.
   */
  #viewOf(connection: Connection, spot: Spot): string | null {
    const player = connection.player!;
    const mine = spot.players.includes(player);
    if (!mine && !coversChunk(connection.range, spot.cx, spot.cy) && !connection.incoming.has(spot.id)) return null;
    if (spot.secret && !this.#world.game.canSee(player, spot.id)) return null;
    const family = mine || (spot.guildId !== null && spot.guildId === connection.guildId);
    return spot.army && family ? this.#familyView(spot, spot.army, player) : spot.json;
  }

  #familyView(spot: Spot, { target }: Army, viewer: string): string {
    // Đồng bang đuổi theo một đạo vừa nấp mất: người này không nhận ra đạo đó thì cũng không được biết mã của nó.
    if (target && "id" in target && this.#scene.isSecret(target.id) && !this.#world.game.canSee(viewer, target.id)) {
      const view = this.#world.game.armyView(spot.id, viewer);
      return JSON.stringify({ ...view, own: { ...view.own!, target: null } });
    }
    return (spot.family ??= JSON.stringify(this.#world.game.armyView(spot.id, viewer)));
  }

  // ───────────── JSON dùng chung ─────────────

  #stronghold(id: string): string {
    return cached(this.#json.strongholds, id, () => JSON.stringify(this.#world.game.strongholdView(id)));
  }
  #guild(id: string): string {
    return cached(this.#json.guilds, id, () => JSON.stringify(this.#world.game.guildSummary(id)));
  }
  #guildView(player: string, guildId: string | null): string {
    if (guildId === null) return "null";
    const { game } = this.#world;
    let view = this.#guildViews.get(guildId);
    if (!view) {
      const { helps, ...rest } = game.guildView(guildId, player, new Set(this.#players.keys()));
      view = { open: JSON.stringify(rest).slice(0, -1), helps };
      this.#guildViews.set(guildId, view);
    }
    const helps = view.helps.map((help) => ({
      ...help,
      mine: help.player === player,
      helped: game.state.players.get(help.player)!.builds.some((queue) => queue.id === help.queue && queue.helpedBy.includes(player)),
    }));
    return `${view.open},"helps":${JSON.stringify(helps)}}`;
  }

  /** Ai vào, ai ra thì bang của họ cần cập nhật danh sách đang trực tuyến. */
  #touchGuildOf(player: string): void {
    const guildId = this.#world.game.state.players.get(player)?.guildId;
    if (guildId) this.#record({ ...emptyChange(), guilds: new Set([guildId]) });
  }

  #refuse(connection: Connection, code: ConnectionErrorCode, closeCode: number): void {
    this.#send(connection, { t: "error", d: { code } });
    connection.socket.close(closeCode, code);
  }

  #send(connection: Connection, message: ServerMessage): void {
    connection.socket.send(JSON.stringify(message));
  }

  #broadcast(message: ServerMessage): void {
    const raw = JSON.stringify(message);
    for (const c of this.#players.values()) c.socket.send(raw);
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

/** Ghi nhớ điều vừa gửi. Trả về `null` nếu trình duyệt đã biết đúng như vậy. */
function remember(known: Map<string, string>, id: string, json: string): string | null {
  if (known.get(id) === json) return null;
  known.set(id, json);
  return json;
}

function push<T>(lists: Map<string, T[]>, key: string, item: T): void {
  const list = lists.get(key);
  if (list) list.push(item);
  else lists.set(key, [item]);
}

/** Hiệu ứng sau khi bỏ những đạo đang nấp, `null` nếu không còn gì để kể. */
function withoutHidden(effect: Effect, isHidden: (id: string) => boolean): Effect | null {
  switch (effect.kind) {
    case "signature": {
      if (isHidden(effect.unit)) return null;
      const { healed } = effect;
      return { ...effect, hits: effect.hits.filter(({ unit }) => !isHidden(unit)), ...(healed && { healed: healed.filter(({ unit }) => !isHidden(unit)) }) };
    }
    case "duel":
      return isHidden(effect.a.unit) || isHidden(effect.b.unit) ? null : effect;
    case "ambush":
      return isHidden(effect.unit) || isHidden(effect.target) ? null : effect;
    case "trap":
      return isHidden(effect.unit) ? null : effect;
    case "battle_end":
      return effect.winner !== null && isHidden(effect.winner) ? { ...effect, winner: null } : effect;
    default:
      return effect;
  }
}

function cached(cache: Map<string, string>, id: string, make: () => string): string {
  let json = cache.get(id);
  if (json === undefined) cache.set(id, (json = make()));
  return json;
}

function toChatMessage({ guildId: _guildId, ...message }: StoredChat): ChatMessage {
  return message;
}

/**
 * PostgreSQL không lưu được ký tự NUL và nửa cặp surrogate trong JSON. Lọt một chuỗi như vậy vào thế giới
 * thì mọi lần ghi sau đó đều lỗi, nên chặn ngay ở cửa.
 */
export function isStorable(value: unknown): boolean {
  if (typeof value === "string") return value.isWellFormed() && !value.includes("\0");
  if (typeof value !== "object" || value === null) return true;
  return Object.entries(value).every(([key, item]) => isStorable(key) && isStorable(item));
}
