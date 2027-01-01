import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MemoryStore } from "../src/store.ts";
import { GameWorld } from "../src/world.ts";

const silent = { info() {}, warn() {}, error() {} };
const initial = { seed: 1, mapSize: 64, worldMs: 1_000 };

class FlakyStore extends MemoryStore {
  broken = false;
  /** Cơ sở dữ liệu treo: mỗi lần ghi mất chừng này mới báo lỗi. */
  hangMs = 0;
  saved: number[] = [];
  override async save(worldMs: number): Promise<void> {
    if (this.broken) {
      if (this.hangMs) await new Promise((done) => setTimeout(done, this.hangMs));
      throw new Error("mất cơ sở dữ liệu");
    }
    this.saved.push(worldMs);
  }
}

let store: FlakyStore;
let world: GameWorld;
let changes: { worldMs: number; running: boolean }[];

beforeEach(() => {
  vi.useFakeTimers();
  store = new FlakyStore();
  world = new GameWorld(initial, store, silent);
  changes = [];
  world.onClockChange = (state) => changes.push(state);
  world.start();
});
afterEach(() => vi.useRealTimers());

test("ghi giờ thế giới mỗi giây", async () => {
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.saved).toEqual([2_000, 3_000, 4_000]);
});

test("lỗi ghi ngắn thì game vẫn chạy", async () => {
  store.broken = true;
  await vi.advanceTimersByTimeAsync(9_000);
  store.broken = false;
  await vi.advanceTimersByTimeAsync(1_000);
  expect(changes).toEqual([]);
  expect(store.saved).toEqual([11_000]);
});

test("không ghi được 10 giây thì dừng giờ, ghi được thì chạy tiếp từ chỗ dừng", async () => {
  store.broken = true;
  await vi.advanceTimersByTimeAsync(60_000);
  // Lỗi đầu tiên ở giây 1, đủ 10 giây ở giây 11.
  expect(changes).toEqual([{ worldMs: 12_000, running: false }]);
  expect(world.clock).toEqual({ worldMs: 12_000, running: false });

  store.broken = false;
  await vi.advanceTimersByTimeAsync(1_000);
  expect(changes.at(-1)).toEqual({ worldMs: 12_000, running: true });
  await vi.advanceTimersByTimeAsync(2_000);
  expect(world.clock.worldMs).toBe(14_000);
});

test("cơ sở dữ liệu treo cũng dừng giờ đúng hạn", async () => {
  store.broken = true;
  store.hangMs = 3_000;
  await vi.advanceTimersByTimeAsync(11_000);
  expect(changes).toEqual([{ worldMs: 12_000, running: false }]);
});

test("tắt máy chủ thì báo dừng giờ và ghi đúng giờ cuối cùng", async () => {
  await vi.advanceTimersByTimeAsync(1_500);
  await world.stop();
  expect(changes).toEqual([{ worldMs: 2_500, running: false }]);
  expect(store.saved.at(-1)).toBe(2_500);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(store.saved.at(-1)).toBe(2_500);
});
