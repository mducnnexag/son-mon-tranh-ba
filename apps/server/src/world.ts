import { world as config } from "@smtb/config";
import type { ClockState, WorldInfo } from "@smtb/protocol";
import { WorldClock } from "@smtb/sim";
import type { WorldRecord, WorldStore } from "./store.ts";

type Log = {
  info(data: object, message: string): void;
  warn(data: object, message: string): void;
  error(data: object, message: string): void;
};

/** Nhịp trễ quá mức này thì ghi cảnh báo. */
const SLOW_TICK_MS = 200;

/** Giữ thế giới trong bộ nhớ, chạy nhịp mô phỏng và ghi xuống kho mỗi nhịp. */
export class GameWorld {
  readonly info: WorldInfo;
  /** Được gọi khi giờ thế giới dừng hoặc chạy lại. */
  onClockChange: (state: ClockState) => void = () => {};

  #clock: WorldClock;
  #store: WorldStore;
  #log: Log;
  #timer: NodeJS.Timeout | null = null;
  #nextTickAt = 0;
  #saving: Promise<void> | null = null;
  #failingSince: number | null = null;
  #lastSavedAt: number | null = null;

  constructor(record: WorldRecord, store: WorldStore, log: Log) {
    this.info = { seed: record.seed, mapSize: record.mapSize };
    this.#clock = new WorldClock(record.worldMs);
    this.#store = store;
    this.#log = log;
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
    this.#clock.stop(performance.now());
    this.onClockChange(this.clock);
    try {
      await this.#store.save(this.clock.worldMs);
      this.#log.info({ worldMs: this.clock.worldMs }, "đã ghi lần cuối");
    } catch (error) {
      this.#log.error({ err: error }, "ghi lần cuối thất bại");
    }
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

    // Lần ghi trước chưa xong thì chờ nhịp sau, không xếp chồng.
    this.#saving ??= this.#save().finally(() => {
      this.#saving = null;
    });
  }

  async #save(): Promise<void> {
    const startedAt = performance.now();
    try {
      await this.#store.save(this.#clock.now(startedAt));
      this.#lastSavedAt = performance.now();
      if (this.#failingSince !== null) this.#log.info({}, "ghi dữ liệu đã hoạt động lại");
      this.#failingSince = null;
      if (this.#timer && !this.#clock.running) {
        this.#clock.start(performance.now());
        this.onClockChange(this.clock);
      }
    } catch (error) {
      this.#failingSince ??= startedAt;
      const failingMs = performance.now() - this.#failingSince;
      this.#log.error({ err: error, failingMs: Math.round(failingMs) }, "ghi dữ liệu thất bại");
    }
  }
}
