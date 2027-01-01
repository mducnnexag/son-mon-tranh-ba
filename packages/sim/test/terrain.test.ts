import * as fc from "fast-check";
import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { canPlaceStronghold, generateTerrain, Ground, heightAt, isWalkable, type Terrain } from "../src/terrain.ts";

test("cùng hạt giống cho cùng bản đồ, khác hạt giống cho bản đồ khác", () => {
  const a = generateTerrain(1, 64);
  expect(generateTerrain(1, 64)).toEqual(a);
  expect(generateTerrain(2, 64).ground).not.toEqual(a.ground);
});

test("có đủ các loại đất và đa số ô đi được", () => {
  for (const seed of [1, 2, 3, 20270101]) {
    const { ground } = generateTerrain(seed, 256);
    const share = (kind: number) => ground.filter((g) => g === kind).length / ground.length;
    for (const kind of [Ground.water, Ground.plain, Ground.forest, Ground.mountain]) {
      expect(share(kind), `hạt ${seed}, loại ${kind}`).toBeGreaterThan(0.01);
    }
    for (const kind of [Ground.pass, Ground.bridge]) {
      expect(share(kind), `hạt ${seed}, loại ${kind}`).toBeGreaterThan(0);
      expect(share(kind), `hạt ${seed}, loại ${kind}`).toBeLessThan(0.02);
    }
    expect(share(Ground.plain) + share(Ground.forest)).toBeGreaterThan(0.6);
  }
});

test("độ cao nằm trong khoảng 0 tới 1, kể cả khi hỏi ngoài bản đồ", () => {
  const terrain = generateTerrain(1, 64);
  for (const h of terrain.heights) {
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(1);
  }
  expect(heightAt(terrain, -50, 999)).toBe(heightAt(terrain, 0, 64));
});

/** Số ô đi tới được từ ô đi được đầu tiên, theo bốn hướng. */
function reachable(terrain: Terrain): { reached: number; total: number } {
  const { size } = terrain;
  const cells = Array.from(terrain.ground, (_, i) => i).filter((i) => isWalkable(terrain, i % size, Math.floor(i / size)));
  const seen = new Set<number>(cells.slice(0, 1));
  for (const cell of seen) {
    const x = cell % size;
    const y = Math.floor(cell / size);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (isWalkable(terrain, nx, ny)) seen.add(ny * size + nx);
    }
  }
  return { reached: seen.size, total: cells.length };
}

test("mọi ô đi được đều thông nhau", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 0, max: 2 ** 31 - 1 }), fc.constantFrom(64, 128), (seed, size) => {
      const { reached, total } = reachable(generateTerrain(seed, size));
      expect(reached).toBe(total);
    }),
    { numRuns: 60 },
  );
  // Bản đồ 841188573 từng còn trơ một cây cầu giữa hai mảnh đất đã bị bỏ.
  for (const [seed, size] of [[20270101, 256], [841188573, 128]] as const) {
    const { reached, total } = reachable(generateTerrain(seed, size));
    expect(reached, `hạt ${seed}`).toBe(total);
  }
});

test("đèo thấp hơn núi, cầu nằm ngang", () => {
  const terrain = generateTerrain(3, 256);
  const corners = (i: number) => {
    const x = i % terrain.size;
    const y = Math.floor(i / terrain.size);
    return [heightAt(terrain, x, y), heightAt(terrain, x + 1, y), heightAt(terrain, x, y + 1), heightAt(terrain, x + 1, y + 1)];
  };
  const average = (kind: number) => {
    const all = Array.from(terrain.ground, (g, i) => (g === kind ? corners(i) : [])).flat();
    return all.reduce((a, b) => a + b, 0) / all.length;
  };
  expect(average(Ground.pass)).toBeLessThan(average(Ground.mountain));
  terrain.ground.forEach((kind, i) => {
    if (kind === Ground.bridge) expect(new Set(corners(i)).size).toBe(1);
    if (kind === Ground.pass) expect(Math.max(...corners(i))).toBeLessThanOrEqual(0.621);
  });
});

test("sơn môn chỉ đặt được trên 3 × 3 ô đồng bằng hoặc rừng, cách mép", () => {
  const size = 16;
  const terrain: Terrain = { size, ground: new Uint8Array(size * size).fill(Ground.plain), heights: new Float32Array((size + 1) ** 2) };
  expect(canPlaceStronghold(terrain, 8, 8)).toBe(true);
  for (const kind of [Ground.water, Ground.mountain, Ground.pass, Ground.bridge]) {
    terrain.ground[9 * size + 9] = kind;
    expect(canPlaceStronghold(terrain, 8, 8)).toBe(false);
    expect(canPlaceStronghold(terrain, 7, 7)).toBe(true);
  }
  terrain.ground[9 * size + 9] = Ground.forest;
  expect(canPlaceStronghold(terrain, 8, 8)).toBe(true);
  for (const [x, y] of [[3, 8], [8, 3], [12, 8], [8, 12], [-1, 8], [99, 99]] as const) expect(canPlaceStronghold(terrain, x, y)).toBe(false);
  expect(isWalkable(terrain, 0, 0)).toBe(true);
  for (const [x, y] of [[-1, 0], [0, -1], [size, 0], [0, size]] as const) expect(isWalkable(terrain, x, y)).toBe(false);
});

/**
 * Nếu kiểm thử này hỏng thì cách sinh bản đồ đã đổi: trình duyệt cũ sẽ vẽ sai so với máy chủ.
 * Tăng `PROTOCOL_VERSION` rồi cập nhật mã băm.
 */
test("cách sinh bản đồ không đổi ngoài ý muốn", () => {
  const digest = (seed: number, size: number) => {
    const { ground, heights } = generateTerrain(seed, size);
    return createHash("sha256").update(ground).update(heights).digest("hex").slice(0, 16);
  };
  expect(digest(1, 64)).toMatchInlineSnapshot(`"aa2f8d0a07dfef72"`);
  expect(digest(2, 256)).toMatchInlineSnapshot(`"5c5ea4323e9fff57"`);
});
