import { world as config } from "@smtb/config";
import type { ClockState, CommandArgs, CommandName, CommandResults, ReportView, WorldInfo } from "@smtb/protocol";
import { GameError, WorldClock, type GameApi, type GameOutput } from "@smtb/sim";
import { ChatBook } from "./chat.ts";
import { ReportBook } from "./reports.ts";
import { TABLES, type AnalyticsRow, type SaveBatch, type Store, type StoredChat, type StoredReport, type Table } from "./store.ts";
import { TickStats } from "./tick-stats.ts";

export type Log = {
  info(data: object, message: string): void;
  warn(data: object, message: string): void;
  error(data: object, message: string): void;
};

/** Những gì vừa đổi, để báo cho trình duyệt. Các tập mã gồm cả thứ vừa biến mất. */
export type Change = Pick<
  GameOutput,
  "players" | "strongholds" | "armies" | "objects" | "guilds" | "activity" | "fights" | "effects" | "notices"
> & { reports: { player: string; view: ReportView }[]; chat: StoredChat[] };

export function emptyChange(): Change {
  return {
    players: new Map(),
    strongholds: new Set(),
    armies: new Set(),
    objects: new Set(),
    guilds: new Set(),
    activity: false,
    fights: [],
    effects: [],
    notices: [],
    reports: [],
    chat: [],
  };
}

/** Nhịp trễ hoặc chạy lâu quá mức này thì ghi cảnh báo. */
const SLOW_TICK_MS = 200;

/** Giữ thế giới trong bộ nhớ, chạy nhịp mô phỏng và ghi xuống kho mỗi nhịp. */
export class GameWorld {
  readonly game: GameApi;
  readonly info: WorldInfo;
  readonly reports: ReportBook;
  readonly chat: ChatBook;
  readonly ticks = new TickStats();
  /** Được gọi khi giờ thế giới dừng hoặc chạy lại. */
  onClockChange: (state: ClockState) => void = () => {};
  /** Được gọi sau mỗi lần thế giới đổi: mỗi nhịp và sau mỗi lệnh. */
  onChange: (change: Change) => void = () => {};
  /** Được gọi cuối mỗi nhịp, là lúc gửi phần đã gộp cho mọi người. */
  onTick: () => void = () => {};

  #clock: WorldClock;
  #store: Pick<Store, "save">;
  #log: Log;
  #timer: NodeJS.Timeout | null = null;
  #nextTickAt = 0;
  #saving: Promise<void> | null = null;
  #failingSince: number | null = null;
  #lastSavedAt: number | null = null;

  /** Phần chưa ghi xuống kho. */
  #dirty = new Map<Table, Set<string>>(TABLES.map((table) => [table, new Set()]));
  #worldDirty = false;
  #analytics: AnalyticsRow[] = [];
  #sources: Record<Table, (id: string) => object | undefined>;

  constructor(game: GameApi, store: Pick<Store, "save">, log: Log, saved: { reports: StoredReport[]; chat: StoredChat[] } = { reports: [], chat: [] }) {
    const { state } = game;
    this.game = game;
    this.info = { seed: state.world.seed, mapSize: state.world.mapSize };
    this.#clock = new WorldClock(state.world.now);
    this.#store = store;
    this.#log = log;
    const touch = (table: Table, id: string) => void this.#dirty.get(table)!.add(id);
    this.reports = new ReportBook(saved.reports, state.world.now, touch);
    this.chat = new ChatBook(saved.chat, touch);
    this.#sources = {
      players: (id) => state.players.get(id),
      armies: (id) => state.armies.get(id),
      objects: (id) => state.objects.get(id),
      guilds: (id) => state.guilds.get(id),
      rallies: (id) => state.rallies.get(id),
      reports: (id) => this.reports.get(id),
      chat: (id) => this.chat.get(id),
    };
  }

  get clock(): ClockState {
    return { worldMs: this.#clock.now(performance.now()), running: this.#clock.running };
  }

  /** Số mili giây kể từ lần ghi thành công gần nhất, `null` nếu chưa ghi lần nào. */
  get lastSaveAgeMs(): number | null {
    return this.#lastSavedAt === null ? null : Math.round(performance.now() - this.#lastSavedAt);
  }

  start(): void {
    const now = performance.now();
    this.#clock.start(now);
    this.#nextTickAt = now + config.tickMs;
    this.#timer = setInterval(() => this.#tick(), config.tickMs);
  }

  /** Dừng giờ thế giới rồi ghi lần cuối. */
  async stop(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    await this.#saving;
    this.#advance();
    this.#clock.stop(performance.now());
    this.#collect();
    this.onTick();
    this.onClockChange(this.clock);
    const batch = this.#takeBatch();
    try {
      await this.#store.save(batch);
      this.#log.info({ worldMs: batch.worldMs }, "đã ghi lần cuối");
    } catch (error) {
      this.#log.error({ err: error }, "ghi lần cuối thất bại");
    }
  }

  /** Cho thế giới sống nhanh qua chừng này. Chỉ bản chơi một mình dùng; xong phải tự báo giờ mới bằng `onClockChange`. */
  skip(ms: number): void {
    this.#clock.skip(ms);
    this.act(() => {});
  }

  /** Đưa thế giới tới hiện tại rồi chạy `run`. Ném `GameError("paused")` khi giờ thế giới đang dừng. */
  act<T>(run: () => T): T {
    if (!this.#clock.running) throw new GameError("paused");
    this.#advance();
    try {
      return run();
    } finally {
      this.#collect();
    }
  }

  execute<K extends CommandName>(player: string, name: K, args: CommandArgs[K]): CommandResults[K] {
    return this.act(() => this.game.execute(player, name, args));
  }

  /** Ghi một sự kiện đo lường của máy chủ. Không đưa thông tin cá nhân vào đây. */
  track(player: string | null, name: string, data: AnalyticsRow["data"] = null): void {
    this.#analytics.push({ worldMs: this.game.now, player, name, data });
  }

  #advance(): void {
    const now = Math.floor(this.#clock.now(performance.now()));
    if (!this.#clock.running || now <= this.game.now) return;
    try {
      this.game.advance(now);
    } catch (error) {
      // Một lỗi trong luật chơi không được làm sập máy chủ của cả trăm người.
      this.#log.error({ err: error, now }, "lõi mô phỏng gặp lỗi");
    }
  }

  /** Lấy những gì lõi vừa đổi: đánh dấu để ghi, và báo cho phần gửi tin. */
  #collect(): void {
    const { game } = this;
    const out = game.takeOutput();
    const ids = {
      players: out.players.keys(),
      armies: [...out.armies, ...out.removed.armies],
      objects: [...out.objects, ...out.removed.objects],
      guilds: [...out.guilds, ...out.removed.guilds],
      rallies: [...out.rallies, ...out.removed.rallies],
    };
    for (const [table, list] of Object.entries(ids)) {
      const dirty = this.#dirty.get(table as Table)!;
      for (const id of list) dirty.add(id);
    }
    this.#worldDirty ||= out.world || out.activity;
    for (const { player, name, data } of out.analytics) this.track(player, name, data ?? null);

    const change = emptyChange();
    for (const { player, body } of out.reports) change.reports.push({ player, view: this.reports.add(player, game.now, body) });
    for (const guild of out.removed.guilds) this.chat.dropGuild(guild);
    change.players = out.players;
    change.strongholds = out.strongholds;
    change.armies = new Set(ids.armies);
    change.objects = new Set(ids.objects);
    change.guilds = new Set(ids.guilds);
    change.activity = out.activity;
    change.fights = out.fights;
    change.effects = out.effects;
    change.notices = out.notices;
    this.onChange(change);
  }

  #tick(): void {
    const now = performance.now();
    const lateMs = now - this.#nextTickAt;
    if (lateMs > SLOW_TICK_MS) this.#log.warn({ lateMs: Math.round(lateMs) }, "nhịp mô phỏng bị trễ");
    this.#nextTickAt = now + config.tickMs;

    if (this.#failingSince !== null && this.#clock.running && now - this.#failingSince >= config.saveFailureLimitMs) {
      this.#clock.stop(now);
      this.#log.error({}, "dừng giờ thế giới vì không ghi được dữ liệu");
      this.onClockChange(this.clock);
    }

    this.#advance();
    this.#collect();
    this.onTick();

    // Lần ghi trước chưa xong thì chờ nhịp sau, không xếp chồng.
    this.#saving ??= this.#save().finally(() => {
      this.#saving = null;
    });
    const tookMs = performance.now() - now;
    this.ticks.add(tookMs);
    if (tookMs > SLOW_TICK_MS) this.#log.warn({ tookMs: Math.round(tookMs) }, "nhịp mô phỏng chạy quá lâu");
  }

  /** Chụp phần chưa ghi thành JSON ngay lúc này, vì trạng thái còn đổi trong khi chờ kho. */
  #takeBatch(): SaveBatch {
    const { game } = this;
    const rows: SaveBatch["rows"] = new Map();
    for (const [table, ids] of this.#dirty) {
      if (!ids.size) continue;
      const source = this.#sources[table];
      rows.set(
        table,
        new Map(
          [...ids].map((id) => {
            const value = source(id);
            return [id, value ? JSON.stringify(value) : null];
          }),
        ),
      );
      ids.clear();
    }
    const batch = {
      worldMs: game.now,
      world: this.#worldDirty ? JSON.stringify(game.state.world) : null,
      rows,
      analytics: this.#analytics,
    };
    this.#worldDirty = false;
    this.#analytics = [];
    return batch;
  }

  /** Lô này chưa được ghi: trả lại để lần sau ghi, với giá trị mới nhất lúc đó. */
  #putBack(batch: SaveBatch): void {
    for (const [table, rows] of batch.rows) {
      const dirty = this.#dirty.get(table)!;
      for (const id of rows.keys()) dirty.add(id);
    }
    this.#worldDirty ||= batch.world !== null;
    this.#analytics.unshift(...batch.analytics);
  }

  async #save(): Promise<void> {
    const startedAt = performance.now();
    const batch = this.#takeBatch();
    try {
      await this.#store.save(batch);
      this.#lastSavedAt = performance.now();
      if (this.#failingSince !== null) this.#log.info({}, "ghi dữ liệu đã hoạt động lại");
      this.#failingSince = null;
      if (this.#timer && !this.#clock.running) {
        this.#clock.start(performance.now());
        this.onClockChange(this.clock);
      }
    } catch (error) {
      this.#putBack(batch);
      this.#failingSince ??= startedAt;
      const failingMs = performance.now() - this.#failingSince;
      this.#log.error({ err: error, failingMs: Math.round(failingMs) }, "ghi dữ liệu thất bại");
    }
  }
}
