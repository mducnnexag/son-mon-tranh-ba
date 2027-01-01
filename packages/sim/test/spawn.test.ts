import { map, RESOURCES } from "@smtb/config";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { canSettle, type Cell, cellKey, findStrongholdSite, footprint, freeCellNear, nodeCapacity, populate, type Rng, starterSpawns } from "../src/spawn.ts";
import { canPlaceStronghold, generateTerrain, Ground, type Terrain } from "../src/terrain.ts";

function seeded(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
const gap = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);

/** Dựng thế giới như lõi sẽ làm: rải vật trước, rồi từng người vào. */
function build(seed: number, size: number, people: number) {
  const terrain = generateTerrain(seed, size);
  const rng = seeded(seed);
  const occupied = new Set<number>();
  const { posts, nodes, bandits } = populate(terrain, rng, occupied);
  for (const object of [...posts, ...nodes, ...bandits]) occupied.add(cellKey(terrain, object.x, object.y));
  const homes: Cell[] = [];
  const starters: { home: Cell; nodes: number; camps: Record<number, number> }[] = [];
  for (let i = 0; i < people; i++) {
    const home = findStrongholdSite(terrain, rng, homes, occupied);
    if (!home) break;
    homes.push(home);
    for (const key of footprint(terrain, home, true)) occupied.add(key);
    const extra = starterSpawns(terrain, rng, home, nodes, bandits, occupied);
    nodes.push(...extra.nodes);
    bandits.push(...extra.bandits);
    for (const object of [...extra.nodes, ...extra.bandits]) occupied.add(cellKey(terrain, object.x, object.y));
    const near = (list: (Cell & { level: number })[], ...levels: number[]) => list.filter((o) => levels.includes(o.level) && gap(o, home) <= map.starterRadius).length;
    starters.push({ home, nodes: near(nodes, 1, 2), camps: { 1: near(bandits, 1), 2: near(bandits, 2) } });
  }
  return { terrain, occupied, posts, nodes, bandits, homes, starters };
}

test("người mới nào cũng có chỗ hợp lệ với đủ mỏ và sơn tặc dễ, không vật nào chồng nhau", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.constantFrom([128, 20], [256, 60]), (seed, [size, people]) => {
      const { terrain, posts, nodes, bandits, homes, starters } = build(seed, size!, people!);
      expect(homes.length).toBe(people);
      homes.forEach((home, i) => {
        expect(canPlaceStronghold(terrain, home.x, home.y)).toBe(true);
        for (const other of homes.slice(0, i)) expect(gap(home, other)).toBeGreaterThanOrEqual(map.strongholdSpacing);
      });
      for (const starter of starters) {
        expect(starter.nodes).toBeGreaterThanOrEqual(map.starterNodes);
        for (const [level, count] of Object.entries(map.starterBandits)) expect(starter.camps[Number(level)]).toBeGreaterThanOrEqual(count);
      }
      const keys = [...[...posts, ...nodes, ...bandits].map((o) => cellKey(terrain, o.x, o.y)), ...homes.flatMap((home) => footprint(terrain, home, true))];
      expect(new Set(keys).size).toBe(keys.length);
      for (const key of keys) expect([Ground.plain, Ground.forest]).toContain(terrain.ground[key]);
      expect(posts.length).toBe(map.posts);
    }),
    { numRuns: 12 },
  );
});

test("người mới được đặt gần người khác nhưng không dính sát", () => {
  const { homes } = build(5, 256, 40);
  homes.slice(1).forEach((home, i) => {
    const near = Math.min(...homes.slice(0, i + 1).map((other) => gap(home, other)));
    expect(near).toBeGreaterThan(map.strongholdSpacing);
    expect(near).toBeLessThan(40);
  });
});

test("mỏ và sơn tặc mạnh dần về giữa bản đồ, không vượt cấp tối đa", () => {
  const { nodes, bandits } = populate(generateTerrain(8, 256), seeded(8), new Set());
  const average = (list: (Cell & { level: number })[], inner: boolean) => {
    const levels = list.filter((o) => Math.max(Math.abs(o.x - 128), Math.abs(o.y - 128)) < 64 === inner).map((o) => o.level);
    return levels.reduce((a, b) => a + b, 0) / levels.length;
  };
  expect(average(nodes, true)).toBeGreaterThan(average(nodes, false) + 1.5);
  expect(average(bandits, true)).toBeGreaterThan(average(bandits, false) + 2.5);
  const range = (list: { level: number }[]) => [Math.min(...list.map((o) => o.level)), Math.max(...list.map((o) => o.level))];
  expect(range(nodes)).toEqual([1, map.nodeMaxLevel]);
  expect(range(bandits)).toEqual([1, map.banditMaxLevel]);
  for (const node of nodes) expect(node.left).toBe(nodeCapacity(node.resource, node.level));
  expect(new Set(nodes.map((n) => n.resource))).toEqual(new Set(RESOURCES));
});

test("cùng bộ sinh số cho cùng kết quả", () => {
  const terrain = generateTerrain(3, 128);
  expect(populate(terrain, seeded(1), new Set())).toEqual(populate(terrain, seeded(1), new Set()));
  expect(populate(terrain, seeded(2), new Set())).not.toEqual(populate(terrain, seeded(1), new Set()));
});

test("bản đồ hết chỗ thì trả về null", () => {
  const size = 32;
  const terrain: Terrain = { size, ground: new Uint8Array(size * size).fill(Ground.mountain), heights: new Float32Array((size + 1) ** 2) };
  expect(findStrongholdSite(terrain, seeded(1), [], new Set())).toBeNull();
  expect(freeCellNear(terrain, seeded(1), new Set(), 16, 16, 5)).toBeNull();
  expect(populate(terrain, seeded(1), new Set())).toEqual({ posts: [], nodes: [], bandits: [] });
});

test("ô trống gần nhất, và dời sơn môn", () => {
  const size = 32;
  const terrain: Terrain = { size, ground: new Uint8Array(size * size).fill(Ground.plain), heights: new Float32Array((size + 1) ** 2) };
  expect(freeCellNear(terrain, seeded(1), new Set(), 16, 16, 5)).toEqual({ x: 16, y: 16 });
  const cell = freeCellNear(terrain, seeded(1), new Set([cellKey(terrain, 16, 16)]), 16, 16, 5)!;
  expect(Math.max(Math.abs(cell.x - 16), Math.abs(cell.y - 16))).toBe(2);
  expect(canSettle(terrain, [{ x: 10, y: 10 }], new Set(), 19, 10)).toBe(true);
  expect(canSettle(terrain, [{ x: 10, y: 10 }], new Set(), 18, 10)).toBe(false);
  expect(canSettle(terrain, [], new Set([cellKey(terrain, 20, 11)]), 19, 10)).toBe(false);
});
