import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { generateTerrain, Ground, heightAt } from "../src/terrain.ts";

test("cùng hạt giống cho cùng bản đồ, khác hạt giống cho bản đồ khác", () => {
  const a = generateTerrain(1, 64);
  expect(generateTerrain(1, 64)).toEqual(a);
  expect(generateTerrain(2, 64).ground).not.toEqual(a.ground);
});

test("có đủ bốn loại đất và đa số ô đi được", () => {
  for (const seed of [1, 2, 3, 20270101]) {
    const { ground } = generateTerrain(seed, 256);
    const share = (kind: number) => ground.filter((g) => g === kind).length / ground.length;
    for (const kind of Object.values(Ground)) expect(share(kind), `hạt ${seed}, loại ${kind}`).toBeGreaterThan(0.01);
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

/**
 * Nếu kiểm thử này hỏng thì cách sinh bản đồ đã đổi: trình duyệt cũ sẽ vẽ sai so với máy chủ.
 * Tăng `PROTOCOL_VERSION` rồi cập nhật mã băm.
 */
test("cách sinh bản đồ không đổi ngoài ý muốn", () => {
  const { ground } = generateTerrain(1, 64);
  expect(createHash("sha256").update(ground).digest("hex").slice(0, 16)).toMatchInlineSnapshot(`"a9baec48ca346c76"`);
});
