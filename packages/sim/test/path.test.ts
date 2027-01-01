import { army, map as config } from "@smtb/config";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { findPath, terrainSpeed, travelSpeed } from "../src/path.ts";
import { pathLength, positionAt } from "../src/shared.ts";
import { generateTerrain, Ground, isWalkable, type Terrain } from "../src/terrain.ts";

/** Bản đồ vẽ bằng chữ: `.` đồng bằng, `f` rừng, `#` núi. Hàng ngắn thì thêm núi cho vuông. */
function draw(...rows: string[]): Terrain {
  const size = Math.max(rows.length, ...rows.map((row) => row.length));
  const ground = new Uint8Array(size * size).fill(Ground.mountain);
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      ground[y * size + x] = c === "." ? Ground.plain : c === "f" ? Ground.forest : Ground.mountain;
    }),
  );
  return { size, ground, heights: new Float32Array((size + 1) ** 2) };
}

function expectWalkable(terrain: Terrain, path: [number, number][]) {
  const length = pathLength(path);
  for (let d = 0; d <= length; d += 0.1) {
    const { x, y } = positionAt({ path, start: 0, speed: 1 }, d * 1000);
    expect(isWalkable(terrain, Math.round(x), Math.round(y)), `(${x}, ${y}) trên ${JSON.stringify(path)}`).toBe(true);
  }
}

const maps = [1, 2, 3].map((seed) => generateTerrain(seed, 128));

test("đường đi luôn hợp lệ, có đủ hai đầu, không dài hơn mức cần thiết", async () => {
  const spot = fc.integer({ min: 0, max: 128 * 128 - 1 });
  await fc.assert(
    fc.property(fc.nat({ max: maps.length - 1 }), spot, spot, fc.constantFrom(-0.4, -0.1, 0, 0.25), (index, a, b, shift) => {
      const terrain = maps[index]!;
      const cell = { x: a % 128, y: Math.floor(a / 128) };
      const open = isWalkable(terrain, cell.x, cell.y);
      const from = open ? { x: cell.x + shift, y: cell.y - shift } : cell;
      const to = { x: b % 128, y: Math.floor(b / 128) };
      const path = findPath(terrain, from, to);
      expect(path !== null).toBe(open && isWalkable(terrain, to.x, to.y));
      if (!path) return;
      expect(path[0]).toEqual([from.x, from.y]);
      expect(path.at(-1)).toEqual([to.x, to.y]);
      expectWalkable(terrain, path);
      const speed = terrainSpeed(terrain, path);
      expect(speed).toBeGreaterThanOrEqual(1 - config.forestSlow - 1e-9);
      expect(speed).toBeLessThanOrEqual(1 + 1e-9);
      // Đi ngược lại mất đúng chừng ấy thời gian, sai lệch nhỏ do cách kéo căng.
      const back = findPath(terrain, to, from)!;
      const time = (p: [number, number][]) => pathLength(p) / terrainSpeed(terrain, p);
      expect(time(back)).toBeLessThanOrEqual(time(path) * 1.1 + 1);
    }),
    { numRuns: 300 },
  );
});

test("đất trống thì đi thẳng, đứng yên thì một điểm", () => {
  const open = draw("........", "........", "........", "........", "........", "........", "........", "........");
  expect(findPath(open, { x: 0, y: 0 }, { x: 7, y: 3 })).toEqual([[0, 0], [7, 3]]);
  expect(findPath(open, { x: 2, y: 2 }, { x: 2, y: 2 })).toEqual([[2, 2]]);
});

test("vòng qua núi mà không cắt góc", () => {
  const wall = draw(".....", "..#..", "..#..", "..#..", ".....");
  const path = findPath(wall, { x: 1, y: 2 }, { x: 3, y: 2 })!;
  expectWalkable(wall, path);
  expect(path.length).toBeGreaterThanOrEqual(4);
  // Hai ô chéo nhau qua khe giữa hai ngọn núi không thông.
  expect(findPath(draw(".#", "#."), { x: 0, y: 0 }, { x: 1, y: 1 })).toBeNull();
  expect(findPath(wall, { x: 1, y: 2 }, { x: 2, y: 2 })).toBeNull();
  expect(findPath(wall, { x: 1, y: 2 }, { x: 9, y: 2 })).toBeNull();
});

test("rừng làm chậm, và đi vòng nếu nhanh hơn", () => {
  const forest = draw("fffff", "fffff", "fffff", "fffff", "fffff");
  expect(terrainSpeed(forest, findPath(forest, { x: 0, y: 0 }, { x: 4, y: 2 })!)).toBeCloseTo(1 - config.forestSlow);
  const strip = draw("...............", ".fffffffffffff.", "...............", "...............");
  expect(terrainSpeed(strip, findPath(strip, { x: 0, y: 1 }, { x: 14, y: 1 })!)).toBeGreaterThan(0.93);
});

test("vị trí lẻ rơi đúng cạnh ô cấm vẫn tìm được đường", () => {
  const edge = draw("..#", "..#", "..#");
  expect(findPath(edge, { x: 1.5, y: 0 }, { x: 0, y: 2 })?.[0]).toEqual([1, 0]);
});

test("tốc độ đạo theo phần Khinh Công, võ công, và lúc về", () => {
  expect(travelSpeed({ guard1: 10 })).toBe(army.baseSpeed);
  expect(travelSpeed({ swift1: 10, swift2: 5 })).toBeCloseTo(army.baseSpeed * (1 + army.swiftSpeedBonus));
  expect(travelSpeed({ swift1: 10, guard1: 10 })).toBeCloseTo(army.baseSpeed * (1 + army.swiftSpeedBonus / 2));
  expect(travelSpeed({ guard1: 1 }, { marchSpeed: 0.1, returnSpeed: 0.15 })).toBeCloseTo(army.baseSpeed * 1.1);
  expect(travelSpeed({ guard1: 1 }, { marchSpeed: 0.1, returnSpeed: 0.15 }, { returning: true })).toBeCloseTo(army.baseSpeed * 1.25);
  const helpers = { ladenSpeed: 0.2, reinforceSpeed: 0.3 };
  expect(travelSpeed({ guard1: 1 }, helpers, { returning: true })).toBe(army.baseSpeed);
  expect(travelSpeed({ guard1: 1 }, helpers, { returning: true, laden: true })).toBeCloseTo(army.baseSpeed * 1.2);
  expect(travelSpeed({ guard1: 1 }, helpers, { reinforcing: true })).toBeCloseTo(army.baseSpeed * 1.3);
  expect(travelSpeed({ siege1: 1 })).toBeCloseTo(army.baseSpeed * (1 - army.siegeSlow));
  expect(travelSpeed({ siege1: 1, guard1: 1 }, { siegeHaste: 0.5 })).toBeCloseTo(army.baseSpeed * (1 - army.siegeSlow / 4));
});
