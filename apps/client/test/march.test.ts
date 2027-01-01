import { expect, test } from "vitest";
import { army, sectRules, structures } from "@smtb/config";
import { Ground, type Terrain } from "@smtb/sim/shared";
import { alreadyOn, demolishSeconds, gatherPlan, marchSeconds, nodeCapacity, routeTo, scoutSeconds } from "../src/ui/logic/march.ts";

function land(size: number, kindAt: (x: number, y: number) => number): Terrain {
  const ground = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) ground[y * size + x] = kindAt(x, y);
  return { size, ground, heights: new Float32Array((size + 1) ** 2) } as Terrain;
}
const plain = land(40, () => Ground.plain);

test("đồng bằng: 25 ô mất khoảng 1 phút 40 giây", () => {
  const route = routeTo(plain, { x: 5, y: 5 }, { x: 30, y: 5 })!;
  expect(marchSeconds(route)).toBeCloseTo(100);
});

test("đạo toàn Khinh Công nhanh hơn 15%, Vân Đài Bộ cộng thêm 10%", () => {
  const route = routeTo(plain, { x: 5, y: 5 }, { x: 30, y: 5 })!;
  expect(marchSeconds(route, { swift1: 100 })).toBeCloseTo(100 / 1.15);
  expect(marchSeconds(route, { swift1: 100 }, { marchSpeed: 0.1 })).toBeCloseTo(100 / 1.25);
});

test("đi trong rừng chậm hơn 20%", () => {
  const forest = land(40, () => Ground.forest);
  const route = routeTo(forest, { x: 5, y: 5 }, { x: 30, y: 5 })!;
  expect(marchSeconds(route)).toBeCloseTo(125);
});

test("núi chắn thì đi vòng, chắn kín thì không có đường", () => {
  const wall = land(40, (x, y) => (x === 18 && y < 30 ? Ground.mountain : Ground.plain));
  expect(routeTo(wall, { x: 5, y: 5 }, { x: 30, y: 5 })!.length).toBeGreaterThan(50);
  const closed = land(40, (x) => (x === 18 ? Ground.water : Ground.plain));
  expect(routeTo(closed, { x: 5, y: 5 }, { x: 30, y: 5 })).toBeNull();
});

test("chim câu bay thẳng 1,5 ô mỗi giây", () => {
  expect(scoutSeconds({ x: 0, y: 0 }, { x: 30, y: 40 })).toBeCloseTo(50 / 1.5);
});

test("thu thập dừng khi đầy tải hoặc mỏ cạn, Lão Thiết đào huyền thiết nhanh hơn", () => {
  expect(gatherPlan(50_000, 6_000, "food")).toEqual({ amount: 6_000, seconds: 1_800 });
  expect(gatherPlan(3_000, 6_000, "food").amount).toBe(3_000);
  expect(gatherPlan(50_000, 6_000, "iron", { gatherIron: 0.25 }).seconds).toBeCloseTo(1_440);
  expect(gatherPlan(50_000, 6_000, "wood", { gatherIron: 0.25 }).seconds).toBe(1_800);
  expect(nodeCapacity("silver", 2)).toBeCloseTo(8_400);
});

test("đạo đã lo đúng mục tiêu thì không mời điều tới nữa", () => {
  const camp = { kind: "bandit", id: "b1" } as const;
  const fighting = { state: "fight", mode: "attack", own: { target: camp } } as const;
  expect(alreadyOn(fighting, { kind: "bandit", id: "b1" }, "attack")).toBe(true);
  expect(alreadyOn(fighting, { kind: "bandit", id: "b2" }, "attack")).toBe(false);
  expect(alreadyOn(fighting, { kind: "boss", id: "b1" }, "attack")).toBe(false);
  // Đang về thì vẫn điều lại được.
  expect(alreadyOn({ ...fighting, state: "return" }, camp, "attack")).toBe(false);
  // Cùng một mỏ: đang đi đào thì vẫn đổi sang đánh người giữ mỏ được, đang đánh thì thôi.
  const mine = { kind: "node", id: "n1" } as const;
  expect(alreadyOn({ state: "march", mode: "gather", own: { target: mine } }, mine, "attack")).toBe(false);
  expect(alreadyOn({ state: "fight", mode: "gather", own: { target: mine } }, mine, "attack")).toBe(true);
  expect(alreadyOn({ state: "march", mode: "attack", own: { target: { kind: "cell", x: 3, y: 4 } } }, { kind: "cell", x: 3, y: 4 }, "attack")).toBe(true);
  expect(alreadyOn({ state: "march", mode: "attack", own: { target: null } }, mine, "attack")).toBe(false);
});

test("Cái Bang và người giỏi thu thập làm nhanh hơn, cộng dồn với nhau", () => {
  const base = gatherPlan(50_000, 6_000, "food").seconds;
  const bonus = sectRules.cai_bang.gatherSpeed;
  expect(gatherPlan(50_000, 6_000, "food", {}, "cai_bang").seconds).toBeCloseTo(base / (1 + bonus));
  expect(gatherPlan(50_000, 6_000, "food", { gatherSpeed: 0.2, gatherFood: 0.1 }, "cai_bang").seconds).toBeCloseTo(base / (1.3 + bonus));
  expect(gatherPlan(50_000, 6_000, "food", {}, "nga_mi").seconds).toBe(base);
});

test("phá tháp: càng nhiều Cơ Quan càng nhanh", () => {
  const full = structures.tower.demolishSec;
  expect(demolishSeconds({ guard1: 100 })).toBe(full);
  expect(demolishSeconds({ siege1: 100 })).toBeCloseTo(full / (1 + army.siegeWallBreak));
  expect(demolishSeconds({ guard1: 50, siege1: 50 })).toBeCloseTo(full / (1 + army.siegeWallBreak / 2));
});
