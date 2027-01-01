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
  type PlayerView,
  type ServerMessage,
  type UnitTick,
} from "@smtb/protocol";
import { parseClientMessage } from "@smtb/protocol/schema";
import { GameError, positionAt, type Army } from "@smtb/sim";
import { WebSocketServer, type WebSocket } from "ws";
import type { SessionPlayer } from "./accounts.ts";
import { canSee } from "./chat.ts";
import { isPhone, isSameOrigin } from "./http.ts";
import type { Rankings } from "./ranking.ts";
import { RateLimit } from "./rate-limit.ts";
import type { StoredChat } from "./store.ts";
import { covers, hideDestination, toRange, type Range } from "./sight.ts";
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
  /** Đã gửi tới đâu trong `#changes`. */
  cursor: number;
  range: Range | null;
  guildId: string | null;
  /** Các đạo đang nhắm vào người này mà họ đã được báo. */
  incoming: Set<string>;
  /** Trình duyệt đang biết gì: JSON của lần gửi gần nhất. */
  sent: {
    me: Map<string, string>;
    guild: string;
    strongholds: Map<string, string>;
    guilds: Map<string, string>;
    objects: Map<string, string>;
    armies: Map<string, string>;
  };
};

/** Một đạo quân cùng chỗ đứng và bang của nó, tính một lần cho mọi người xem. */
type Spot = { id: string; army: Army; x: number; y: number; guildId: string | null };

type ForeignArmy = { full: string; json: string; refreshAt: number | null };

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
  #changes: Change[] = [];
  /** Gộp `#changes` từ một vị trí tới cuối. Nhiều kết nối dùng chung. */
  #merged = new Map<number, Change>();
  /** JSON dùng chung cho mọi người xem, bỏ đi khi thứ đó đổi. */
  #json = { strongholds: new Map<string, string>(), guilds: new Map<string, string>(), objects: new Map<string, string>() };
  #allyArmies = new Map<string, string>();
  #foreignArmies = new Map<string, ForeignArmy>();
  #staleArmies = new Set<string>();
  /** Mọi đạo quân trên bản đồ, tính lại mỗi nhịp và khi có đạo nào đổi. */
  #spots: Spot[] | null = null;

  constructor(
    server: Server,
    world: GameWorld,
    rankings: Rankings,
    log: Log,
    authenticate: (request: IncomingMessage) => Promise<SessionPlayer | null>,
  ) {
    this.#world = world;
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
      incoming: new Set(),
      sent: {
        me: new Map(),
        guild: "null",
        strongholds: new Map(),
        guilds: new Map(),
        objects: new Map(),
        armies: new Map(),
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
        connection.range = toRange(message.d);
        this.#flush(connection, true);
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
    connection.cursor = this.#changes.length;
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
    this.#see(connection, null, true);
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
    this.#changes.push(change);
    this.#merged.clear();
    for (const id of change.strongholds) this.#json.strongholds.delete(id);
    for (const id of change.guilds) this.#json.guilds.delete(id);
    for (const id of change.objects) this.#json.objects.delete(id);
    for (const id of change.armies) {
      this.#staleArmies.add(id);
      this.#allyArmies.delete(id);
      this.#spots = null;
    }
  }

  /** Mọi thay đổi từ vị trí `from` tới nay, gộp làm một. */
  #since(from: number): Change {
    const known = this.#merged.get(from);
    if (known) return known;
    const all = emptyChange();
    for (const change of this.#changes.slice(from)) {
      for (const [id, keys] of change.players) {
        all.players.set(id, new Set([...(all.players.get(id) ?? []), ...keys]));
      }
      for (const kind of ["strongholds", "armies", "objects", "guilds"] as const) {
        for (const id of change[kind]) all[kind].add(id);
      }
      all.activity ||= change.activity;
      for (const kind of ["fights", "effects", "notices", "reports", "chat"] as const) {
        (all[kind] as unknown[]).push(...change[kind]);
      }
    }
    this.#merged.set(from, all);
    return all;
  }

  #flushAll(): void {
    this.#spots = null;
    for (const connection of this.#players.values()) this.#guard(connection, () => this.#flush(connection, false, true));
    this.#changes = [];
    this.#merged.clear();
    for (const connection of this.#players.values()) connection.cursor = 0;
    const { armies } = this.#world.game.state;
    for (const id of this.#foreignArmies.keys()) if (!armies.has(id)) this.#foreignArmies.delete(id);
    for (const id of this.#staleArmies) if (!this.#foreignArmies.has(id)) this.#staleArmies.delete(id);
  }

  /**
   * Gửi cho một người mọi thứ họ được thấy và chưa nhận. Quân đi lại nên mỗi nhịp phải xem lại cả bản đồ (`tick`);
   * ngay sau một lệnh thì chỉ cần xem những đạo vừa đổi.
   */
  #flush(connection: Connection, rangeMoved = false, tick = false): void {
    const { player, socket, sent } = connection;
    if (player === null || socket.readyState !== socket.OPEN) return;
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      socket.terminate();
      return;
    }
    const { game } = this.#world;
    const { state } = game;
    const me = state.players.get(player)!;
    const change = this.#since(connection.cursor);
    connection.cursor = this.#changes.length;

    const keys = change.players.get(player);
    if (keys?.size) this.#sendMe(connection, player, keys);
    this.#sendRows(connection, "strongholds", change.strongholds, state.players, (id) => this.#stronghold(id));
    this.#sendRows(connection, "guilds", change.guilds, state.guilds, (id) => this.#guild(id));
    if (me.guildId !== connection.guildId || (me.guildId !== null && change.guilds.has(me.guildId))) {
      connection.guildId = me.guildId;
      const json = this.#guildView(player, me.guildId);
      if (json !== sent.guild) {
        sent.guild = json;
        socket.send(`{"t":"guild","d":${json}}`);
      }
    }
    if (change.activity) this.#send(connection, { t: "activity", d: game.activityView() });

    this.#see(connection, change, rangeMoved, tick);
    const visible = (id: string, x: number, y: number) => id === player || sent.armies.has(id) || covers(connection.range, x, y);
    if (change.fights.length) {
      const units = new Map<string, UnitTick>();
      for (const { unit, x, y } of change.fights) if (visible(unit[0], x, y)) units.set(unit[0], unit);
      if (units.size) this.#send(connection, { t: "fight", d: { units: [...units.values()] } });
    }
    const effects = change.effects.filter((e) => visible(e.effect.kind === "signature" ? e.effect.unit : "", e.x, e.y));
    if (effects.length) this.#send(connection, { t: "effects", d: { list: effects.map((e) => e.effect) } });

    for (const report of change.reports) if (report.player === player) this.#send(connection, { t: "report", d: report.view });
    for (const { player: to, notice } of change.notices) {
      if (to === player || to === "all") this.#send(connection, { t: "notice", d: notice });
    }
    for (const message of change.chat) if (canSee(me, message)) this.#send(connection, { t: "chat", d: toChatMessage(message) });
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
    ids: Set<string>,
    existing: ReadonlyMap<string, unknown>,
    toJson: (id: string) => string,
  ): void {
    const known = connection.sent[kind];
    const set: string[] = [];
    const gone: string[] = [];
    for (const id of ids) {
      if (!existing.has(id)) {
        if (known.delete(id)) gone.push(id);
        continue;
      }
      const json = toJson(id);
      if (remember(known, id, json) !== null) set.push(json);
    }
    if (set.length || gone.length) connection.socket.send(`{"t":"${kind}","d":{"set":[${set.join()}],"gone":${JSON.stringify(gone)}}}`);
  }

  /** Vật và quân vừa vào, đổi hoặc rời khỏi tầm mắt. `change` là `null` khi vừa vào game. */
  #see(connection: Connection, change: Change | null, rangeMoved: boolean, tick = false): void {
    const { state, now } = this.#world.game;
    const { sent, range } = connection;
    const player = connection.player!;
    const guildId = state.players.get(player)!.guildId;
    const gone: string[] = [];

    const objects: string[] = [];
    for (const id of rangeMoved ? state.objects.keys() : (change?.objects ?? [])) {
      const object = state.objects.get(id);
      if (!object || !covers(range, object.x, object.y)) continue;
      const json = this.#object(id);
      if (remember(sent.objects, id, json) !== null) objects.push(json);
    }
    for (const id of rangeMoved ? sent.objects.keys() : (change?.objects ?? [])) {
      const object = state.objects.get(id);
      if (object && covers(range, object.x, object.y)) continue;
      if (sent.objects.delete(id)) gone.push(id);
    }

    const armies: string[] = [];
    const visible = new Set<string>();
    const everyArmy = rangeMoved || tick;
    for (const { id, army, x, y, guildId: theirs } of everyArmy ? this.#everyArmy() : this.#spotsOf(change?.armies ?? [])) {
      const mine = army.owner === player || army.parts?.some((p) => p.player === player) === true;
      if (!mine && !covers(range, x, y) && !connection.incoming.has(id)) continue;
      const ally = mine || (guildId !== null && theirs === guildId);
      const json = ally ? this.#allyArmy(id, player) : this.#foreignArmy(id, player, now);
      if (remember(sent.armies, id, json) !== null) armies.push(json);
      visible.add(id);
    }
    for (const id of everyArmy ? sent.armies.keys() : (change?.armies ?? [])) {
      if (!visible.has(id) && sent.armies.delete(id)) gone.push(id);
    }

    if (objects.length || armies.length || gone.length) {
      const parts = [];
      if (objects.length) parts.push(`"objects":[${objects.join()}]`);
      if (armies.length) parts.push(`"armies":[${armies.join()}]`);
      if (gone.length) parts.push(`"gone":${JSON.stringify(gone)}`);
      connection.socket.send(`{"t":"see","d":{${parts.join()}}}`);
    }
  }

  #everyArmy(): Spot[] {
    return (this.#spots ??= this.#spotsOf(this.#world.game.state.armies.keys()));
  }

  #spotsOf(ids: Iterable<string>): Spot[] {
    const { state, now } = this.#world.game;
    const spots: Spot[] = [];
    for (const id of ids) {
      const army = state.armies.get(id);
      if (!army) continue;
      const guildId = army.owner === null ? null : (state.players.get(army.owner)?.guildId ?? null);
      spots.push({ id, army, ...positionAt(army, now), guildId });
    }
    return spots;
  }

  // ───────────── JSON dùng chung ─────────────

  #stronghold(id: string): string {
    return cached(this.#json.strongholds, id, () => JSON.stringify(this.#world.game.strongholdView(id)));
  }
  #guild(id: string): string {
    return cached(this.#json.guilds, id, () => JSON.stringify(this.#world.game.guildSummary(id)));
  }
  #object(id: string): string {
    return cached(this.#json.objects, id, () => JSON.stringify(this.#world.game.objectView(id)));
  }
  #allyArmy(id: string, viewer: string): string {
    return cached(this.#allyArmies, id, () => JSON.stringify(this.#world.game.armyView(id, viewer)));
  }
  #guildView(player: string, guildId: string | null): string {
    if (guildId === null) return "null";
    const online = new Set(this.#players.keys());
    return JSON.stringify(this.#world.game.guildView(guildId, player, online));
  }

  /** Quân của người ngoài: không có quân số, không lộ đích đến. */
  #foreignArmy(id: string, viewer: string, now: number): string {
    const known = this.#foreignArmies.get(id);
    const stale = this.#staleArmies.delete(id);
    const due = known?.refreshAt != null && now >= known.refreshAt;
    if (known && !stale && !due) return known.json;
    const { own: _own, ...view } = this.#world.game.armyView(id, viewer);
    const full = JSON.stringify(view);
    // Chỉ phần bí mật đổi (quân số, hàng mang theo) thì người ngoài không cần biết là có đổi.
    if (known && !due && known.full === full) return known.json;
    const hidden = hideDestination(view, now);
    const json = JSON.stringify(hidden.view);
    this.#foreignArmies.set(id, { full, json, refreshAt: hidden.refreshAt });
    return json;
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
