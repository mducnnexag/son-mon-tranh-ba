import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MemoryStore, type SaveBatch } from "../src/store.ts";
import { GameWorld } from "../src/world.ts";
import { emptyState, FakeGame } from "./fake-game.ts";
import { silent } from "./helpers.ts";

class FlakyStore extends MemoryStore {
  broken = false;
  /** Cơ sở dữ liệu treo: mỗi lần ghi mất chừng này mới báo lỗi. */
  hangMs = 0;
  batches: SaveBatch[] = [];
  get saved(): number[] {
    return this.batches.map((b) => b.worldMs);
  }
  override async save(batch: SaveBatch): Promise<void> {
    if (this.broken) {
      if (this.hangMs) await new Promise((done) => setTimeout(done, this.hangMs));
      throw new Error("mất cơ sở dữ liệu");
    }
    this.batches.push(batch);
  }
}

let game: FakeGame;
let store: FlakyStore;
let world: GameWorld;
let changes: { worldMs: number; running: boolean }[];

beforeEach(() => {
  vi.useFakeTimers();
  game = new FakeGame(emptyState(1_000));
  store = new FlakyStore();
  world = new GameWorld(game, store, silent);
  changes = [];
  world.onClockChange = (state) => changes.push(state);
  world.start();
});
afterEach(() => vi.useRealTimers());

test("mỗi giây chạy thế giới tới hiện tại rồi ghi", async () => {
  await vi.advanceTimersByTimeAsync(3_000);
  expect(store.saved).toEqual([2_000, 3_000, 4_000]);
  expect(game.now).toBe(4_000);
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
  expect(() => world.execute("p1", "train.cancel", {})).toThrow("paused");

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

test("chỉ ghi dòng đã đổi, thứ đã mất thì xóa dòng", async () => {
  game.addPlayer({ id: "p1", name: "Một", sect: "hoa_son" });
  game.putArmy({ id: "a1", owner: "p1" });
  await vi.advanceTimersByTimeAsync(1_000);
  const rows = (i: number) => Object.fromEntries([...store.batches[i]!.rows].map(([table, r]) => [table, [...r].map(([id, data]) => [id, data && JSON.parse(data).id])]));
  expect(rows(0)).toEqual({ players: [["p1", "p1"]], armies: [["a1", "a1"]] });

  await vi.advanceTimersByTimeAsync(1_000);
  expect(rows(1)).toEqual({});
  game.removeArmy("a1");
  await vi.advanceTimersByTimeAsync(1_000);
  expect(rows(2)).toEqual({ armies: [["a1", null]] });
});

test("phần chưa ghi được giữ lại, lần sau ghi giá trị mới nhất", async () => {
  game.putArmy({ id: "a1", speed: 1 });
  game.putArmy({ id: "a2", speed: 1 });
  game.out.analytics.push({ player: null, name: "thử" });
  store.broken = true;
  await vi.advanceTimersByTimeAsync(2_000);
  game.putArmy({ id: "a1", speed: 2 });
  game.removeArmy("a2");
  store.broken = false;
  await vi.advanceTimersByTimeAsync(1_000);
  const [batch] = store.batches;
  expect(JSON.parse(batch!.rows.get("armies")!.get("a1")!).speed).toBe(2);
  expect(batch!.rows.get("armies")!.get("a2")).toBeNull();
  expect(batch!.analytics.map((a) => a.name)).toEqual(["thử"]);
});

test("lõi gặp lỗi trong một nhịp thì máy chủ vẫn chạy và vẫn ghi", async () => {
  game.onAdvance = () => {
    throw new Error("lỗi luật chơi");
  };
  await vi.advanceTimersByTimeAsync(2_000);
  expect(store.batches).toHaveLength(2);
});

test("giữ 50 chiến báo mới nhất mỗi người, quá 7 ngày thì bỏ", () => {
  const { reports } = world;
  for (let i = 0; i < 60; i++) reports.add("p1", i, { kind: "scouted", byName: String(i) });
  reports.add("p2", 0, { kind: "scouted", byName: "khác" });
  const list = reports.list("p1");
  expect(list).toHaveLength(50);
  expect(list[0]).toMatchObject({ byName: "59", at: 59 });
  reports.add("p1", 8 * 86_400_000, { kind: "scouted", byName: "mới" });
  expect(reports.list("p1")).toHaveLength(1);
  expect(reports.list("p2")).toHaveLength(1);
});
