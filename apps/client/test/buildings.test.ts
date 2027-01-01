import { expect, test } from "vitest";
import { BUILDINGS, buildCost, heroes, heroXpToNext, MAX_BUILDING_LEVEL, unlocks, type BuildingId, type HeroId } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { buildingStats, hallUnlocks, helperOf, suggestBuilding, trainLevel, upgradeBlock } from "../src/ui/logic/buildings.ts";
import { lastScout, stanceHolds } from "../src/ui/logic/foes.ts";
import { heroTasks, learnable, levelUp } from "../src/ui/logic/tasks.ts";

const rich = { food: 1e9, wood: 1e9, iron: 1e9, silver: 1e9 };
const at = (level: number, over: Partial<Record<BuildingId, number>> = {}) => ({ ...(Object.fromEntries(BUILDINGS.map((b) => [b, level])) as Record<BuildingId, number>), ...over });
const queue = (building: BuildingId) => ({ id: building, building, level: 2, start: 0, end: 1, helps: 0 });

test("lý do chưa nâng cấp được", () => {
  const player = { buildings: at(3, { main_hall: 4 }), builds: [] };
  expect(upgradeBlock(player, rich, "farm")).toBeNull();
  expect(upgradeBlock({ ...player, buildings: at(4) }, rich, "farm")).toBe("main_hall");
  expect(upgradeBlock({ ...player, buildings: at(4) }, rich, "main_hall")).toBeNull();
  expect(upgradeBlock({ ...player, buildings: at(MAX_BUILDING_LEVEL) }, rich, "main_hall")).toBe("max");
  expect(upgradeBlock({ ...player, builds: [queue("farm")] }, rich, "farm")).toBe("building");
  expect(upgradeBlock({ ...player, builds: [queue("farm"), queue("wall")] }, rich, "clinic")).toBe("queue");
  const cost = buildCost("farm", 4);
  expect(upgradeBlock(player, { ...rich, wood: cost.wood - 1 }, "farm")).toBe("resources");
  expect(upgradeBlock(player, { ...rich, ...cost }, "farm")).toBeNull();
});

test("gợi ý nhà thấp nhất, và Chính Điện khi mọi nhà đã theo kịp", () => {
  expect(suggestBuilding({ buildings: at(3, { main_hall: 4, clinic: 1 }), builds: [] })).toBe("clinic");
  expect(suggestBuilding({ buildings: at(4), builds: [] })).toBe("main_hall");
  expect(suggestBuilding({ buildings: at(MAX_BUILDING_LEVEL), builds: [] })).toBeNull();
});

test("mọi công trình đều có chỉ số, cấp tối đa thì không còn cấp sau", () => {
  for (const b of BUILDINGS) {
    expect(buildingStats(b, 1).every((s) => s.now !== "" && s.next !== null)).toBe(true);
    expect(buildingStats(b, MAX_BUILDING_LEVEL).every((s) => s.next === null)).toBe(true);
  }
});

test("Chính Điện: những gì mở ra xếp theo cấp, có hiệp khách của đúng phái", () => {
  const list = hallUnlocks("hoa_son");
  expect(list.map((u) => u.level)).toEqual(list.map((u) => u.level).toSorted((a, b) => a - b));
  expect(list.filter((u) => u.text.endsWith("gia nhập")).map((u) => u.level)).toEqual(unlocks.heroes.slice(1));
});

test("tin do thám: lấy đúng chỗ, bỏ qua báo cáo loại khác", () => {
  const scout = (x: number, n: number) => ({ id: String(n), at: n, read: true, kind: "scout", target: { kind: "stronghold", x, y: 5, name: "" }, troops: { guard1: n } });
  const reports = [{ id: "b", at: 9, read: true, kind: "battle", target: { x: 3, y: 5 } }, scout(4, 8), scout(3, 7), scout(3, 1)] as unknown as Parameters<typeof lastScout>[0];
  expect(lastScout(reports, { x: 3, y: 5 })?.troops).toEqual({ guard1: 7 });
  expect(lastScout(reports, { x: 9, y: 5 })).toBeNull();
});

test("thế tỷ võ do thám được: môn phái ẩn cư đánh xong một trận là đổi, người chơi thì không", () => {
  const seen = { at: 5 } as Parameters<typeof stanceHolds>[2];
  const fought = (at: number, x = 3, kind = "stronghold") => [{ id: "b", at, read: true, kind: "battle", place: { kind, x, y: 5 } }] as unknown as Parameters<typeof stanceHolds>[0];
  const home = { x: 3, y: 5, npc: true };
  expect(stanceHolds([], home, seen)).toBe(true);
  expect(stanceHolds(fought(4), home, seen)).toBe(true);
  expect(stanceHolds(fought(9), home, seen)).toBe(false);
  expect(stanceHolds(fought(9, 4), home, seen)).toBe(true);
  expect(stanceHolds(fought(9), { ...home, npc: false }, seen)).toBe(true);
});

test("tham ngộ: cần đủ mảnh, đủ bạc và chưa học", () => {
  const player = { fragments: { tinh_tam_cong: 3, moc_con_phap: 5, thach_giai_bo: 2 }, learned: ["moc_con_phap"], learnCost: 2_000, items: {}, tracking: null } as unknown as Parameters<typeof learnable>[0];
  expect(learnable(player, 2_000)).toEqual(["tinh_tam_cong"]);
  expect(learnable(player, 1_999)).toEqual([]);
});

test("cấp mở từng loại quân: Cơ Quan và bậc Nội Môn mở muộn hơn", () => {
  expect([trainLevel("guard1"), trainLevel("siege1"), trainLevel("ranged2"), trainLevel("siege2")]).toEqual([1, unlocks.siege, unlocks.secondTier, Math.max(unlocks.siege, unlocks.secondTier)]);
});

test("chỉ người đang rảnh mới giúp việc nhà", () => {
  const hero = (id: HeroId, armyId: string | null = null) => ({ id, armyId }) as PlayerView["heroes"][number];
  expect(helperOf({ heroes: [hero("nhat_dau"), hero("a_linh")] }, "healSpeed")).toEqual({ hero: "a_linh", share: heroes.a_linh.passive!.healSpeed });
  expect(helperOf({ heroes: [hero("a_linh", "a1")] }, "healSpeed")).toBeNull();
  expect(helperOf({ heroes: [hero("a_linh")] }, "buildSpeed")).toBeNull();
});

test("mảnh vô danh bù đủ thì cũng nhắc tham ngộ, nhưng chỉ một thứ đang dở", () => {
  const player = { fragments: { tinh_tam_cong: 2, thach_giai_bo: 1 }, learned: [], learnCost: 2_000, items: { fragment_any: 2 }, tracking: null } as unknown as Parameters<typeof learnable>[0];
  expect(learnable(player, 2_000)).toHaveLength(1);
  expect(learnable({ ...player, items: {} }, 2_000)).toEqual([]);
});

test("Ngộ Đan đủ cho ai lên cấp thì nhắc, và tính sẵn số viên", () => {
  const need = Math.ceil(heroXpToNext(3) / 100);
  const hero = { id: "nhat_dau" as const, level: 3, xp: 0, slots: {}, armyId: null };
  expect(levelUp(hero, { xp_small: need })).toEqual({ item: "xp_small", count: need });
  expect(levelUp(hero, { xp_small: need - 1 })).toBeNull();
  expect([heroTasks({ heroes: [hero], items: { xp_small: need } }), heroTasks({ heroes: [hero], items: {} })]).toEqual([1, 0]);
});
