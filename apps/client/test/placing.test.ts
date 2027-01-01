import { expect, test } from "vitest";
import { structures } from "@smtb/config";
import { Ground, type Terrain } from "@smtb/sim/shared";
import { nearestSpot, placingProblem, type PlacingKind } from "../src/render/map/placing.ts";

/** Đồng bằng trống cỡ 80 ô, `mark` đổi loại đất của vài ô. */
function land(mark: Record<string, number> = {}): Terrain {
  const size = 80;
  const ground = new Uint8Array(size * size).fill(Ground.plain);
  for (const [cell, kind] of Object.entries(mark)) {
    const [x, y] = cell.split(",").map(Number);
    ground[y! * size + x!] = kind;
  }
  return { size, ground, heights: new Float32Array((size + 1) ** 2) };
}
const home = { x: 40, y: 40, friendly: true };
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

test("bẫy và tháp: đang đứng ngay nhà thì nhảy ra ô hợp lệ gần nhất", () => {
  const terrain = land();
  for (const kind of ["trap", "tower"] as const) {
    expect(placingProblem(kind, terrain, home, [home], [])).toBe("occupied");
    const spot = nearestSpot(kind, terrain, home, home, [home], [])!;
    expect(placingProblem(kind, terrain, spot, [home], [])).toBeNull();
    // Không còn ô nào gần hơn mà đặt được, và không nấp sau mái nhà.
    expect(spot.x !== home.x || spot.y > home.y).toBe(true);
    for (let y = 30; y <= 50; y++) for (let x = 30; x <= 50; x++) if (far({ x, y }, home) < far(spot, home)) expect(placingProblem(kind, terrain, { x, y }, [home], [])).not.toBeNull();
  }
});

test("chỗ đang nhìn đã hợp lệ thì đứng yên, vướng mỏ hay trại thì tránh ra", () => {
  const from = { x: 50, y: 42 };
  expect(nearestSpot("trap", land(), from, home, [home], [])).toEqual(from);
  const spot = nearestSpot("trap", land(), from, home, [home], [from])!;
  expect(far(spot, from)).toBe(2);
  // Ngay sau trại thì bị che, nên dịch sang bên hoặc ra trước.
  expect(nearestSpot("trap", land(), { x: 50, y: 40 }, home, [home], [from])).not.toEqual({ x: 50, y: 40 });
});

test("đang nhìn nơi quá xa thì tìm quanh nhà mình", () => {
  const spot = nearestSpot("tower", land(), { x: 5, y: 5 }, home, [home], [])!;
  expect(far(spot, home)).toBeLessThan(structures.reach);
  expect(far(spot, home)).toBeLessThan(6);
});

test("chỗ nấp: rừng hoặc đèo gần nhất, ở đâu cũng được", () => {
  const find = (mark: Record<string, number>, from = home) => nearestSpot("ambush", land(mark), from, home, [home], []);
  expect(find({ "50,40": Ground.forest, "40,46": Ground.pass, "60,40": Ground.forest })).toEqual({ x: 40, y: 46 });
  // Vòng vuông gặp ô góc trước, nhưng ô thẳng hàng ở vòng sau mới là ô gần hơn.
  expect(find({ "45,45": Ground.forest, "46,40": Ground.forest })).toEqual({ x: 46, y: 40 });
  expect(find({ "12,10": Ground.forest }, { ...home, x: 10, y: 10 })).toEqual({ x: 12, y: 10 });
});

test("nhà dựng giữa rừng thì chỗ nấp gợi ý vẫn cách cổng vài ô", () => {
  const woods: Record<string, number> = {};
  for (let y = 30; y <= 50; y++) for (let x = 30; x <= 50; x++) woods[`${x},${y}`] = Ground.forest;
  const spot = nearestSpot("ambush", land(woods), home, home, [home], [])!;
  expect(far(spot, home)).toBe(structures.clear);
});

test("không có ô nào thì trả về rỗng, ở sát mép bản đồ cũng không lỗi", () => {
  expect(nearestSpot("ambush", land(), home, home, [home], [])).toBeNull();
  for (const kind of ["trap", "ambush"] satisfies PlacingKind[]) expect(nearestSpot(kind, land({ "4,0": Ground.forest }), { x: 0, y: 0 }, { x: 0, y: 0 }, [{ x: 0, y: 0, friendly: true }], [])).not.toBeNull();
});
