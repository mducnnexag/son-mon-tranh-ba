import { STAGES } from "@smtb/config";
import { expect, test } from "vitest";
import { asideFor, asideTo } from "../src/ui/logic/aside.ts";

type Me = Parameters<typeof asideFor>[0];
const NOW = 1_000_000;
const MINUTE = 60_000;
const RICH = { food: 9_999, wood: 9_999, iron: 1_200, silver: 9_999 };
const POOR = { food: 0, wood: 0, iron: 0, silver: 0 };
const level = (l: number) => ({ main_hall: l, farm: l, lumber: l, mine: l, training: l, clinic: l, library: l, wall: l });
/** Sắp xong nên không đáng đốt hương. */
const working = [{ building: "farm", end: NOW + MINUTE }, { building: "mine", end: NOW + MINUTE }];
const drill = { troop: "guard1", end: NOW + MINUTE };

/** Đã xây, đã luyện, đã đi hết ải, chưa có chuyến Bí Cảnh và lượt Lôi Đài nào: cho từng việc mở ra một. */
const me = (more: object = {}): Me =>
  ({
    buildings: level(3),
    builds: working,
    training: drill,
    armySize: 600,
    maxArmies: 2,
    campaign: { stars: STAGES.map(() => 3), sweeps: 0 },
    dungeon: { runs: 0, best: 0, run: null },
    arena: { attempts: 0 },
    heroes: [{ id: "giac_hai", level: 5, xp: 0, slots: {}, armyId: null }],
    items: {},
    sect: "thieu_lam",
    troops: { guard1: 300 },
    garrisonHero: null,
    ...more,
  }) as unknown as Me;

test("việc chạy nền trước, rồi việc đánh được ngay, sau cùng mới đi gánh đồ", () => {
  const all = { builds: [], training: null, items: { xp_small: 50 }, campaign: { stars: [3, 3, 3], sweeps: 0 }, dungeon: { runs: 2, run: null }, arena: { attempts: 5 } };
  expect(asideFor(me(all), RICH, [], { now: NOW })).toMatchObject({ do: "build" });
  expect(asideFor(me({ ...all, builds: working }), RICH, [], { now: NOW })).toEqual({ do: "train" });
  expect(asideFor(me({ ...all, builds: working, training: drill }), RICH, [], { now: NOW })).toEqual({ do: "hero", hero: "giac_hai", level: 6 });
  expect(asideFor(me({ ...all, builds: working, training: drill, items: {} }), RICH, [], { now: NOW })).toEqual({ do: "stage", index: 3 });
  expect(asideFor(me({ dungeon: all.dungeon, arena: all.arena }), RICH, [], { now: NOW })).toEqual({ do: "dungeon", going: false });
  expect(asideFor(me({ dungeon: { runs: 0, run: {} } }), RICH, [], { now: NOW })).toEqual({ do: "dungeon", going: true });
  expect(asideFor(me({ arena: all.arena }), RICH, [], { now: NOW })).toEqual({ do: "arena", left: 5 });
  expect(asideFor(me(), RICH, [], { now: NOW })).toEqual({ do: "gather", resource: "iron" });
});

test("chưa mở thì không mời", () => {
  const early = { buildings: level(2), dungeon: { runs: 2, run: null }, arena: { attempts: 5 }, maxArmies: 1 };
  expect(asideFor(me(early), RICH, [], { now: NOW })).toBeNull();
});

test("thiếu quân thì luyện trước cả xây", () => {
  const both = { builds: [], training: null };
  expect(asideFor(me(both), RICH, [], { now: NOW, thin: true })).toEqual({ do: "train" });
  expect(asideFor(me(both), POOR, [], { now: NOW, thin: true })).toBeNull();
});

test("chỉ cho đi gánh đồ khi còn dư một đạo, có người dẫn và không phải giữ quân ở nhà", () => {
  const gather = { do: "gather" };
  expect(asideFor(me(), RICH, [{ mode: "scout" }], { now: NOW })).toMatchObject(gather);
  expect(asideFor(me(), RICH, [{ mode: "attack" }], { now: NOW })).toBeNull();
  expect(asideFor(me({ maxArmies: 1 }), RICH, [], { now: NOW })).toBeNull();
  expect(asideFor(me({ troops: { guard1: 20 } }), RICH, [], { now: NOW })).toBeNull();
  expect(asideFor(me({ garrisonHero: "giac_hai" }), RICH, [], { now: NOW })).toBeNull();
  expect(asideFor(me(), RICH, [], { now: NOW, stay: true })).toBeNull();
  expect(asideFor(me(), RICH, [], { now: NOW, thin: true })).toBeNull();
});

test("đạo của nhiệm vụ đã lên đường thì đạo còn lại được đi việc khác; kho đã dư thì đi dẹp trại thay vì gánh đồ", () => {
  const out = [{ mode: "attack" as const }];
  expect(asideFor(me(), RICH, out, { now: NOW, sent: true })).toEqual({ do: "gather", resource: "iron" });
  expect(asideFor(me(), { ...RICH, iron: 9_999 }, out, { now: NOW, sent: true })).toEqual({ do: "bandit" });
  expect(asideFor(me({ troops: { guard1: 100 } }), { ...RICH, iron: 9_999 }, out, { now: NOW, sent: true })).toMatchObject({ do: "gather" });
  expect(asideFor(me(), RICH, [...out, ...out], { now: NOW, sent: true })).toBeNull();
});

test("hết việc thì mời đốt hương, Chính Điện trước, và không đốt phí", () => {
  const items = { speed_5m: 3, speed_1h: 1 };
  const until = (minutes: number) => NOW + minutes * MINUTE;
  const at = (more: object, options: object = {}) => asideFor(me({ items, ...more }), RICH, [], { now: NOW, ...options });
  const builds = [{ building: "farm", end: until(30) }, { building: "main_hall", end: until(12) }];
  expect(at({ builds })).toEqual({ do: "speed", item: "speed_5m", on: "main_hall" });
  expect(at({ builds: [builds[0], { building: "main_hall", end: until(70) }] })).toEqual({ do: "speed", item: "speed_1h", on: "main_hall" });
  expect(at({ builds: [builds[0], { building: "main_hall", end: until(2) }] })).toEqual({ do: "speed", item: "speed_5m", on: "farm" });
  expect(at({})).toMatchObject({ do: "gather" });
  // Đang chờ luyện, hoặc thiếu quân để đánh, thì đốt cho tốp đang luyện trước.
  const training = { troop: "guard1", end: until(9) };
  const forTroops = { do: "speed", item: "speed_5m", on: "troops" };
  expect(at({ builds, training })).toMatchObject({ on: "main_hall" });
  expect(at({ builds, training }, { drilling: true })).toEqual(forTroops);
  expect(at({ builds: [], training }, { thin: true })).toEqual(forTroops);
});

test("mỗi việc mở đúng chỗ làm việc đó", () => {
  expect(asideTo({ do: "build", building: "wall" })).toEqual({ go: "panel", panel: { kind: "building", building: "wall", tab: "upgrade" } });
  expect(asideTo({ do: "train" })).toMatchObject({ panel: { building: "training" }, job: true });
  expect(asideTo({ do: "speed", item: "speed_5m", on: "troops" })).toEqual(asideTo({ do: "train" }));
  expect(asideTo({ do: "speed", item: "speed_5m", on: "training" })).toMatchObject({ panel: { building: "training", tab: "upgrade" } });
  expect(asideTo({ do: "hero", hero: "giac_hai", level: 6 })).toEqual({ go: "panel", panel: { kind: "heroes", hero: "giac_hai" } });
  expect(asideTo({ do: "bandit" })).toMatchObject({ search: { find: "bandit" } });
  for (const tab of ["dungeon", "arena"] as const) expect(asideTo(tab === "arena" ? { do: tab, left: 1 } : { do: tab, going: false })).toMatchObject({ panel: { kind: "activities", tab } });
  expect(asideTo({ do: "gather", resource: "iron" })).toEqual({ go: "map", search: { find: "node", resource: "iron" } });
});
