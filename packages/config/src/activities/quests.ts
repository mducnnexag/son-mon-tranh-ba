import type { BountyDef, DailyDef, Reward } from "./types.ts";

/**
 * Kho nhiệm vụ ngày. Mỗi ngày rút đều ba bậc điểm 20, 25, 30 nên tổng luôn là 150:
 * rương cuối ở mốc 120, bỏ được một việc không thích. Thưởng viết cho cấp 1.
 */
const dailySource = {
  d_build: { objective: { kind: "count", what: "build", count: 2 }, points: 20, minMainHall: 1, reward: { res: { food: 150, wood: 150, iron: 150 } } },
  d_train: { objective: { kind: "count", what: "train", count: 60 }, scale: 0.5, points: 20, minMainHall: 1, reward: { res: { food: 250, wood: 100, iron: 100 } } },
  d_gather: { objective: { kind: "count", what: "gather", count: 1_500 }, scale: 0.8, points: 20, minMainHall: 1, reward: { items: { speed_5m: 1 }, res: { silver: 60 } } },
  d_scout: { objective: { kind: "count", what: "scout", count: 1 }, points: 20, minMainHall: 1, reward: { xp: 80, res: { silver: 60 } } },
  d_encounter: { objective: { kind: "count", what: "encounter", count: 1 }, points: 20, minMainHall: 1, reward: { xp: 120 } },
  d_heal: { objective: { kind: "count", what: "heal", count: 20 }, scale: 0.6, points: 20, minMainHall: 2, reward: { res: { food: 200, iron: 150 } } },
  d_help: { objective: { kind: "count", what: "help", count: 3 }, points: 20, minMainHall: 3, guild: true, reward: { items: { speed_5m: 2 } } },
  d_bandit: { objective: { kind: "count", what: "bandit", count: 4 }, points: 25, minMainHall: 1, reward: { xp: 180, res: { silver: 100 } } },
  d_iron: { objective: { kind: "count", what: "gather", count: 1_200, resource: "iron" }, scale: 0.8, points: 25, minMainHall: 1, reward: { res: { iron: 350 } } },
  d_swift: { objective: { kind: "count", what: "train", count: 50, branch: "swift" }, scale: 0.5, points: 25, minMainHall: 1, reward: { res: { food: 300, wood: 150, iron: 150 } } },
  d_arena: { objective: { kind: "count", what: "arena", count: 3 }, points: 25, minMainHall: 3, reward: { xp: 180, res: { silver: 80 } } },
  d_escort: { objective: { kind: "count", what: "escort", count: 2 }, points: 25, minMainHall: 3, reward: { items: { speed_5m: 2 }, res: { silver: 100 } } },
  d_boss: { objective: { kind: "count", what: "boss", count: 1 }, points: 25, minMainHall: 4, reward: { xp: 200, items: { speed_5m: 1 } } },
  d_build_more: { objective: { kind: "count", what: "build", count: 4 }, points: 30, minMainHall: 1, reward: { items: { speed_5m: 2 }, res: { food: 150, wood: 150, iron: 150 } } },
  d_bandit_more: { objective: { kind: "count", what: "bandit", count: 8 }, points: 30, minMainHall: 1, reward: { xp: 250, res: { silver: 150 } } },
  d_raid: { objective: { kind: "count", what: "raid", count: 1 }, points: 30, minMainHall: 3, reward: { xp: 200, res: { silver: 150 } } },
  d_dungeon: { objective: { kind: "count", what: "dungeon_floor", count: 6 }, points: 30, minMainHall: 3, reward: { items: { xp_small: 2 }, res: { silver: 100 } } },
  d_siege: { objective: { kind: "count", what: "train", count: 30, branch: "siege" }, scale: 0.5, points: 20, minMainHall: 4, reward: { res: { wood: 350, iron: 200 } } },
  d_trap: { objective: { kind: "count", what: "trap", count: 1 }, points: 20, minMainHall: 3, reward: { res: { wood: 300, iron: 300 } } },
  d_duel: { objective: { kind: "count", what: "duel", count: 1 }, points: 25, minMainHall: 3, reward: { xp: 220, res: { silver: 100 } } },
  d_ambush: { objective: { kind: "count", what: "ambush", count: 1 }, points: 30, minMainHall: 3, reward: { xp: 250, res: { silver: 150 } } },
  d_rally: { objective: { kind: "count", what: "rally", count: 1 }, points: 30, minMainHall: 5, guild: true, reward: { xp: 250, items: { speed_5m: 2 } } },
} satisfies Record<string, Omit<DailyDef, "id">>;

export type DailyId = keyof typeof dailySource;
export const DAILIES: (DailyDef & { id: DailyId })[] = Object.entries<Omit<DailyDef, "id">>(dailySource).map(([id, def]) => ({ id: id as DailyId, ...def }));

/** Ba rương ngày, theo thứ tự của `daily.chests`. */
export const DAILY_CHESTS: Reward[] = [
  { res: { food: 250, wood: 250, iron: 250 }, items: { speed_5m: 1, xp_small: 1, token: 1 } },
  { res: { food: 400, wood: 400, iron: 400, silver: 200 }, items: { speed_1h: 1, xp_small: 2, token: 1 } },
  { res: { food: 600, wood: 600, iron: 600, silver: 300 }, items: { fragment_any: 1, speed_1h: 1, res_pack: 1, token: 2 } },
];

/**
 * Nhiệm vụ giang hồ dán ở quán trọ. Thưởng viết cho cấp 1. Việc hiếm hoặc khó mới có Tín Vật.
 * Việc có `sect` chỉ dán cho người của phái ấy.
 */
const bountySource = {
  b_firewood: { rarity: 1, objective: { kind: "count", what: "gather", count: 1_200, resource: "wood" }, scale: 0.8, hours: 4, minMainHall: 2, reward: { res: { food: 350, silver: 120 } } },
  b_rice: { rarity: 1, objective: { kind: "count", what: "gather", count: 1_200, resource: "food" }, scale: 0.8, hours: 4, minMainHall: 2, reward: { res: { wood: 350, silver: 120 }, infamy: -2 } },
  b_crows: { rarity: 1, objective: { kind: "count", what: "bandit", count: 3 }, scale: 0, hours: 3, minMainHall: 2, reward: { xp: 200, res: { silver: 120 } } },
  b_whispers: { rarity: 1, objective: { kind: "count", what: "scout", count: 2 }, scale: 0, hours: 2, minMainHall: 2, reward: { xp: 120, res: { silver: 160 } } },
  b_rascals: { rarity: 1, objective: { kind: "count", what: "train", count: 60 }, scale: 0.5, hours: 4, minMainHall: 2, reward: { res: { food: 400, wood: 200, iron: 200 } } },
  b_bandages: { rarity: 1, objective: { kind: "count", what: "heal", count: 25 }, scale: 0.6, hours: 4, minMainHall: 2, reward: { res: { food: 250, iron: 250 }, items: { xp_small: 1 } } },
  b_carpenters: { rarity: 1, objective: { kind: "count", what: "build", count: 2 }, scale: 0, hours: 4, minMainHall: 2, reward: { items: { speed_5m: 3 } } },
  b_stories: { rarity: 1, objective: { kind: "count", what: "encounter", count: 2 }, scale: 0, hours: 8, minMainHall: 2, reward: { xp: 250, res: { silver: 150 } } },
  b_ore: { rarity: 2, objective: { kind: "count", what: "gather", count: 2_500, resource: "iron" }, scale: 0.8, hours: 5, minMainHall: 2, reward: { res: { iron: 700, silver: 250 }, items: { speed_5m: 3 } } },
  b_troupe: { rarity: 2, objective: { kind: "count", what: "gather", count: 800, resource: "silver" }, scale: 0.8, hours: 5, minMainHall: 2, reward: { res: { silver: 450 }, items: { xp_small: 2 } } },
  b_den: { rarity: 2, objective: { kind: "count", what: "bandit", count: 5, minLevel: 3 }, scale: 0, hours: 4, minMainHall: 3, reward: { xp: 450, res: { food: 400, wood: 400, iron: 400 } } },
  b_plaque: { rarity: 2, objective: { kind: "count", what: "raid", count: 1 }, scale: 0, hours: 4, minMainHall: 3, reward: { res: { silver: 350 }, items: { speed_1h: 1, token: 1 } } },
  b_boaster: { rarity: 2, objective: { kind: "count", what: "arena", count: 4 }, scale: 0, hours: 8, minMainHall: 3, reward: { xp: 500, res: { silver: 200 } } },
  b_fragile: { rarity: 2, objective: { kind: "count", what: "escort", count: 2 }, scale: 0, hours: 6, minMainHall: 3, reward: { res: { silver: 400 }, items: { speed_5m: 3 } } },
  b_lantern: { rarity: 2, objective: { kind: "count", what: "dungeon_floor", count: 7 }, scale: 0, hours: 8, minMainHall: 3, reward: { xp: 500, items: { xp_small: 2, token: 1 } } },
  b_carts: { rarity: 2, objective: { kind: "count", what: "train", count: 60, branch: "siege" }, scale: 0.5, hours: 6, minMainHall: 4, reward: { res: { food: 300, wood: 700, iron: 400 }, items: { speed_5m: 3 } } },
  b_wager: { rarity: 2, objective: { kind: "count", what: "duel", count: 2 }, scale: 0, hours: 8, minMainHall: 3, reward: { xp: 450, res: { silver: 250 }, items: { token: 1 } } },
  b_scarecrow: { rarity: 2, objective: { kind: "count", what: "trap", count: 2 }, scale: 0, hours: 8, minMainHall: 3, reward: { res: { food: 700, wood: 300, iron: 300 }, infamy: -2 } },
  b_bell: { rarity: 2, sect: "thieu_lam", objective: { kind: "count", what: "gather", count: 2_000, resource: "iron" }, scale: 0.8, hours: 6, minMainHall: 2, reward: { xp: 400, items: { token: 1 }, infamy: -3 } },
  b_night_boat: { rarity: 2, sect: "vo_dang", objective: { kind: "count", what: "escort", count: 2 }, scale: 0, hours: 8, minMainHall: 3, reward: { xp: 400, res: { silver: 250 }, items: { token: 1 } } },
  b_clinic_day: { rarity: 2, sect: "nga_mi", objective: { kind: "count", what: "heal", count: 50 }, scale: 0.6, hours: 6, minMainHall: 2, reward: { res: { food: 400, silver: 250 }, items: { token: 1 }, infamy: -3 } },
  b_polite_duel: { rarity: 2, sect: "hoa_son", objective: { kind: "count", what: "duel", count: 1 }, scale: 0, hours: 6, minMainHall: 3, reward: { xp: 500, items: { token: 1 } } },
  b_big_pot: { rarity: 2, sect: "cai_bang", objective: { kind: "count", what: "gather", count: 2_500, resource: "food" }, scale: 0.8, hours: 6, minMainHall: 2, reward: { xp: 300, res: { silver: 250 }, items: { token: 1 }, infamy: -3 } },
  b_forest_watch: { rarity: 2, sect: "duong_mon", objective: { kind: "count", what: "ambush", count: 1 }, scale: 0, hours: 8, minMainHall: 3, reward: { xp: 450, res: { silver: 350 }, items: { token: 1 } } },
  b_lend_fire: { rarity: 2, sect: "minh_giao", objective: { kind: "count", what: "raid", count: 2 }, scale: 0, hours: 8, minMainHall: 3, reward: { res: { food: 500, wood: 500, iron: 500, silver: 300 }, items: { token: 1 } } },
  b_bridge_test: { rarity: 2, sect: "mac_gia", objective: { kind: "count", what: "train", count: 50, branch: "siege" }, scale: 0.5, hours: 6, minMainHall: 4, reward: { res: { wood: 800, iron: 500 }, items: { token: 1 } } },
  b_famine: { rarity: 3, objective: { kind: "count", what: "gather", count: 6_000 }, scale: 0.9, hours: 8, minMainHall: 3, reward: { res: { silver: 600 }, items: { res_pack: 2, token: 2 }, infamy: -5 } },
  b_three_doors: { rarity: 3, objective: { kind: "count", what: "raid", count: 3 }, scale: 0, hours: 8, minMainHall: 4, reward: { res: { silver: 600 }, items: { fragment_any: 1, speed_1h: 1, token: 2 } } },
  b_pages: { rarity: 3, objective: { kind: "count", what: "fragment", count: 2 }, scale: 0, hours: 10, minMainHall: 4, reward: { res: { silver: 700 }, items: { fragment_any: 1, token: 2 } } },
  b_whispering: { rarity: 3, objective: { kind: "count", what: "boss", count: 1 }, scale: 0, hours: 12, minMainHall: 4, reward: { xp: 800, items: { speed_1h: 1, fragment_any: 1, token: 2 } } },
  b_chiefs: { rarity: 3, objective: { kind: "count", what: "bandit", count: 3, minLevel: 6 }, scale: 0, hours: 8, minMainHall: 6, reward: { items: { xp_big: 1, speed_1h: 1, token: 2 }, res: { silver: 400 } } },
  b_guest: { rarity: 3, objective: { kind: "count", what: "recruit", count: 1 }, scale: 0, hours: 12, minMainHall: 4, reward: { items: { xp_big: 1, token: 3 } } },
} satisfies Record<string, Omit<BountyDef, "id">>;

export type BountyId = keyof typeof bountySource;
export const BOUNTIES: (BountyDef & { id: BountyId })[] = Object.entries<Omit<BountyDef, "id">>(bountySource).map(([id, def]) => ({ id: id as BountyId, ...def }));

/** Tỷ lệ mỗi ô trên bảng ra độ hiếm 1, 2, 3. */
export const BOUNTY_WEIGHTS = { 1: 55, 2: 33, 3: 12 } as const;
