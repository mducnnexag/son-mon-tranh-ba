import type { StrongholdView } from "@smtb/protocol";
import { expect, test } from "vitest";
import { bountyDef } from "../src/ui/activities/content.ts";
import { destination, rankFoes } from "../src/ui/activities/objective.ts";
import { tokenWays } from "../src/ui/activities/token-ways.ts";

const me = { id: "me", x: 50, y: 50, power: 1_000 };
const foe = (id: string, over: Partial<StrongholdView> = {}): StrongholdView => ({
  id, name: id, sect: "hoa_son", x: 60, y: 50, level: 4, guild: null, shieldUntil: 0, wanted: false, power: 1_000, underAttack: false, npc: true, ...over,
});
const names = (all: StrongholdView[], sect: StrongholdView["sect"] | null = null) => rankFoes(me, all, { guildTag: "TLM", now: 100, sect }).map(({ foe: f }) => f.id);

test("bỏ chính mình, người cùng bang và người đang có khiên", () => {
  expect(names([foe("me"), foe("ban", { guild: "TLM" }), foe("khien", { shieldUntil: 101 }), foe("het_khien", { shieldUntil: 100 }), foe("bang_khac", { guild: "HKC" })])).toEqual(["bang_khac", "het_khien"]);
});

test("gần đứng trước xa, vừa sức đứng trước quá yếu và quá mạnh", () => {
  expect(names([foe("xa", { x: 90 }), foe("gan", { x: 55 })])).toEqual(["gan", "xa"]);
  expect(names([foe("yeu", { power: 200 }), foe("manh", { power: 3_000 }), foe("vua")])).toEqual(["vua", "yeu", "manh"]);
});

test("đang theo dõi một võ công thì phái có võ công đó lên trước", () => {
  expect(names([foe("gan", { x: 55 }), foe("dung_phai", { x: 75, sect: "minh_giao" })], "minh_giao")).toEqual(["dung_phai", "gan"]);
});

test("nhà quá mạnh đứng sau mọi nhà vừa sức, kể cả khi gần hơn hay đúng phái đang cần", () => {
  const strong = foe("manh", { x: 52, power: 2_100, sect: "duong_mon" });
  expect(names([strong, foe("vua_suc", { x: 85, power: 900 })], "duong_mon")).toEqual(["vua_suc", "manh"]);
  // Không còn ai vừa sức thì vẫn phải chỉ ra một nhà.
  expect(names([strong], "duong_mon")).toEqual(["manh"]);
});

const host = (main_hall: number) => ({
  buildings: { main_hall, training: 3, clinic: 2, library: 2, wall: 2, vault: 2, farm: 2, lumber: 2, mine: 2, market: 2 } as never,
  builds: [], tracking: null, sect: "duong_mon" as const, fragments: {}, items: {}, learned: [], guildId: null, encounters: [], healing: null, wounded: {}, aidReadyAt: 0, incoming: [], campaign: { stars: [], sweeps: 0 },
});
test("việc mới đều có nơi để tới: mời người, tỷ võ, mai phục, đặt bẫy", () => {
  const go = (what: "recruit" | "duel" | "ambush" | "trap", hall = 5) => destination({ kind: "count", what, count: 1 }, host(hall));
  expect(go("recruit")).toEqual({ go: "panel", panel: { kind: "heroes", tab: "inn" } });
  expect(destination({ kind: "reach", what: "heroes", count: 6 }, host(5))).toEqual(go("recruit"));
  // Khách Điếm chưa mở thì dẫn tới Chính Điện.
  expect(go("recruit", 2)).toEqual({ go: "panel", panel: { kind: "building", building: "main_hall", tab: "upgrade" } });
  expect(go("duel")).toMatchObject({ go: "map", search: { find: "stronghold" } });
  expect(go("ambush")).toMatchObject({ go: "map", search: { find: "lair" } });
  expect(go("trap")).toMatchObject({ go: "map", search: { find: "yard" } });
});

test("gợi ý Tín Vật chỉ kể việc làm được ngay, số lượng lấy từ bảng thưởng", () => {
  const base = { ...host(5), daily: { points: 0, chests: [false, false, false, false], quests: [], resetsAt: 0 }, bounties: { board: [], refreshAt: 0 }, arena: { rank: 9, attempts: 3, heroes: [], stances: [], won: false }, dungeon: { runs: 1, best: 0, run: null } };
  const ids = (me: object, boss: object | null = null) => tokenWays({ ...base, ...me } as never, { boss } as never).map((w) => w.id);
  expect(ids({})).toEqual(["daily", "arena", "dungeon", "encounters"]);
  expect(ids({}, { level: 5 })).toContain("boss");
  expect(ids({ arena: { ...base.arena, attempts: 0 }, dungeon: { runs: 0, best: 0, run: null }, daily: { ...base.daily, chests: [true, true, true, true] } })).toEqual(["encounters"]);
  // Tín Vật ở Lôi Đài chỉ có cho trận thắng đầu trong ngày.
  expect(ids({ arena: { ...base.arena, won: true } })).not.toContain("arena");
  const board = [{ slot: 0, id: "b_guest", rarity: 3, state: "open", progress: 0, goal: 1 }];
  const way = tokenWays({ ...base, bounties: { board, refreshAt: 0 } } as never, null).find((w) => w.id === "bounty");
  expect(way!.count).toBe(bountyDef("b_guest")!.reward.items!.token);
});
