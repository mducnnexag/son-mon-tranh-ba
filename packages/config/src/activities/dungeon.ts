import type { HeroId, TechniqueId } from "../ids.ts";
import { dungeon } from "./limits.ts";
import { enemyOf } from "./campaign.ts";
import type { BoonDef, EnemyDef, Reward } from "./types.ts";

type Floor = {
  /** Phần nghìn của cỡ đạo lúc vào hang: Hộ Pháp, Khinh Công, Ám Khí, rồi Cơ Quan nếu có. */
  troops: [number, number, number, number?];
  hero?: HeroId;
  techniques?: TechniqueId[];
};

const floorSource = {
  f1: { troops: [110, 110, 110] },
  f2: { troops: [300, 50, 50], hero: "nhat_dau" },
  f3: { troops: [50, 380, 50], hero: "duong_song_phi" },
  f4: { troops: [60, 60, 430], hero: "duong_co_hong" },
  f5: { troops: [210, 210, 210], hero: "hoa_tam_nuong" },
  f6: { troops: [580, 60, 60], hero: "giac_hai", techniques: ["moc_con_phap"] },
  f7: { troops: [70, 610, 70], hero: "han_bich_van", techniques: ["lac_vu_kiem"] },
  f8: { troops: [80, 80, 670], hero: "co_kiem_no", techniques: ["han_tung_quyet"] },
  f9: { troops: [420, 420, 60], hero: "da_vo_nguyet", techniques: ["huyet_diem_cong"] },
  f10: { troops: [60, 380, 380, 150], hero: "mac_dien", techniques: ["xuyen_diep_tieu", "han_tung_quyet"] },
  f11: { troops: [520, 60, 520], hero: "loan_ngoc_dao", techniques: ["bach_lo_cong"] },
  f12: { troops: [400, 400, 400], hero: "on_nhuoc_lan", techniques: ["am_huong_cong", "tinh_tam_cong", "han_tung_quyet"] },
} satisfies Record<string, Floor>;

export type FloorId = keyof typeof floorSource;
export const FLOORS = Object.keys(floorSource) as FloorId[];

/**
 * Đối thủ ở tầng `floor` (từ 1). Quân của họ tính theo cỡ đạo lúc vào hang nên cấp nào cũng vừa sức.
 * Từ Chính Điện cấp 7, bí cảnh toàn quân Nội Môn.
 */
export function floorEnemy(floor: number, armySize: number, mainHall: number): EnemyDef {
  const { troops, ...rest }: Floor = floorSource[FLOORS[floor - 1]!];
  const count = (share: number) => Math.max(1, Math.round((share * armySize) / 1000));
  const [guard, swift, ranged, siege] = troops;
  return enemyOf({ troops: [count(guard), count(swift), count(ranged), siege && count(siege)], level: Math.round(mainHall + floor / 2), ...(mainHall >= 7 && { tier: 2 as const }), ...rest });
}

/** Phúc duyên. Mỗi cái lấy được tối đa hai lần trong một chuyến. `heal` là phần quân đã mất được hồi lại ngay. */
const boonSource = {
  sharp_brush: { effect: { damage: 0.12 } },
  buffalo_hide: { effect: { damageTaken: -0.1 } },
  hawk_eye: { effect: { damageVsGuard: 0.3 } },
  bamboo_net: { effect: { damageVsSwift: 0.3 } },
  paper_umbrella: { effect: { damageVsRanged: 0.3 } },
  boiling_blood: { effect: { rageGain: 0.35 } },
  opening_bell: { effect: { firstSignature: 0.8 } },
  twin_scrolls: { effect: { damage: 0.07, damageTaken: -0.06 } },
  reckless_wine: { effect: { damage: 0.28, damageTaken: 0.14 } },
  turtle_breath: { effect: { damage: -0.07, damageTaken: -0.2 } },
  ginger_tea: { effect: {}, heal: 0.4 },
  sesame_rice: { effect: { damage: 0.05 }, heal: 0.25 },
  deep_sleep: { effect: { damage: -0.04 }, heal: 0.65 },
  healer_ghost: { effect: { woundedRecovery: 0.15 } },
  mirror_water: { effect: { reflect: 0.12 } },
  last_stand: { effect: { desperation: 0.35 } },
  soft_reed: { effect: { damageTaken: -0.05, yielding: 0.25 } },
  cotton_plugs: { effect: { signatureTaken: -0.4 } },
  final_stroke: { effect: { damageVsBroken: 0.3 } },
} satisfies Record<string, Omit<BoonDef, "id">>;

export type BoonId = keyof typeof boonSource;
export const BOONS: (BoonDef & { id: BoonId })[] = Object.entries<Omit<BoonDef, "id">>(boonSource).map(([id, def]) => ({ id: id as BoonId, ...def }));
export const boonMaxCopies = 2;

/** Rời hang thì nhận trọn rương theo số tầng đã qua, thua giữa chừng chỉ giữ được phần này. */
export const dungeonLossShare = 0.5;

/** Rương cuối chuyến, viết cho cấp 1. Cứ sáu tầng được một Tín Vật, mà thua giữa chừng thì mất. */
export function dungeonChest(cleared: number): Reward {
  if (cleared <= 0) return {};
  const each = 60 * cleared + 6 * cleared ** 2;
  const token = Math.floor(cleared / 6);
  return { res: { food: each, wood: each, iron: each, silver: 25 * cleared }, xp: 45 * cleared + 4 * cleared ** 2, ...(token > 0 && { items: { token } }) };
}

/** Thưởng một lần khi lần đầu vượt qua tầng này. */
export const DUNGEON_RECORDS: Partial<Record<number, Reward>> = {
  2: { items: { speed_5m: 2 } },
  4: { items: { xp_small: 3 } },
  6: { items: { fragment_any: 1 } },
  8: { items: { speed_5m: 3, xp_big: 1 } },
  10: { items: { fragment_any: 1, res_pack: 1, token: 2 } },
  [dungeon.floors]: { items: { fragment_any: 2, xp_big: 2, shield_8h: 1, token: 3 } },
};
