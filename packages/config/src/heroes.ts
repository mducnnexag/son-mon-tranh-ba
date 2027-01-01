import type { HeroId, SectId, SlotId, TechniqueId } from "./ids.ts";

/**
 * Chỉ số có thể cộng thêm. Mọi giá trị là tỷ lệ cộng dồn (0.08 = 8%), trừ `warningDelay` tính bằng giây.
 * `damageTaken` mang dấu âm khi giảm sát thương nhận vào.
 */
export type Modifiers = Partial<
  Record<
    | "damage"
    | "damageTaken"
    | "damageVsGuard"
    | "damageVsSwift"
    | "damageVsRanged"
    | "damageVsGathering"
    | "marchSpeed"
    | "returnSpeed"
    | "load"
    | "raidLoad"
    | "gatherIron"
    | "rageGain"
    | "firstSignature"
    | "woundedRecovery"
    | "warningDelay"
    | "backstab",
    number
  >
>;

/** Tuyệt kỹ chủ động, tự tung khi đầy nộ. `seconds` là số giây đánh thường mà đòn này tương đương. */
export type ActiveSkill =
  | { kind: "guard"; durationSec: number; home: number; field: number }
  | { kind: "sweep"; seconds: number; radius: number }
  | { kind: "frontal"; seconds: number; maxTargets: number }
  | { kind: "lifesteal"; durationSec: number; share: number };

export type HeroSpec = {
  sect: SectId;
  /** 1 Hiệp Sĩ, 2 Danh Hiệp, 3 Tông Sư, 4 Tuyệt Thế. Chưa ảnh hưởng chỉ số trong bản thử. */
  rank: 1 | 2 | 3 | 4;
  active?: ActiveSkill;
  passive?: Modifiers;
};

export const heroes: Record<HeroId, HeroSpec> = {
  nhat_dau: { sect: "thieu_lam", rank: 1, passive: { load: 0.2 } },
  giac_hai: { sect: "thieu_lam", rank: 2, active: { kind: "sweep", seconds: 3, radius: 3 } },
  vien_dung: { sect: "thieu_lam", rank: 4, active: { kind: "guard", durationSec: 10, home: 0.4, field: 0.15 } },
  lao_thiet: { sect: "hoa_son", rank: 1, passive: { gatherIron: 0.25 } },
  tham_tieu_lau: { sect: "hoa_son", rank: 2, passive: { backstab: 0.5 } },
  co_kiem_no: { sect: "hoa_son", rank: 3, active: { kind: "frontal", seconds: 4, maxTargets: 3 } },
  quy_tieu_that: { sect: "minh_giao", rank: 1, passive: { raidLoad: 0.2 } },
  do_tam_dao: { sect: "minh_giao", rank: 2, passive: { damageVsGathering: 0.25 } },
  da_vo_nguyet: { sect: "minh_giao", rank: 4, active: { kind: "lifesteal", durationSec: 10, share: 0.6 } },
};

/** Thứ tự nhận hiệp khách của từng phái: lúc đầu, Chính Điện cấp 3, Chính Điện cấp 6. */
export const SECT_HEROES: Record<SectId, [HeroId, HeroId, HeroId]> = {
  thieu_lam: ["nhat_dau", "giac_hai", "vien_dung"],
  hoa_son: ["lao_thiet", "tham_tieu_lau", "co_kiem_no"],
  minh_giao: ["quy_tieu_that", "do_tam_dao", "da_vo_nguyet"],
};

export const hero = {
  maxLevel: 20,
  /** Mỗi cấp chủ tướng cộng vào sát thương và giảm sát thương nhận vào. Phó tướng tính một nửa. */
  damagePerLevel: 0.02,
  toughnessPerLevel: 0.01,
  deputyShare: 0.5,
  powerPerLevel: 60,
} as const;

/** Kinh nghiệm cần để từ `level` lên `level + 1`. */
export function heroXpToNext(level: number): number {
  return Math.round(100 * 1.3 ** (level - 1));
}

export type TechniqueSpec = { sect: SectId; slot: SlotId; effect: Modifiers };

export const techniques: Record<TechniqueId, TechniqueSpec> = {
  tinh_tam_cong: { sect: "thieu_lam", slot: "internal", effect: { damageTaken: -0.06 } },
  moc_con_phap: { sect: "thieu_lam", slot: "external", effect: { damageVsSwift: 0.08 } },
  thach_giai_bo: { sect: "thieu_lam", slot: "lightness", effect: { returnSpeed: 0.15 } },
  han_tung_quyet: { sect: "hoa_son", slot: "internal", effect: { rageGain: 0.2 } },
  lien_phong_kiem: { sect: "hoa_son", slot: "external", effect: { firstSignature: 0.5 } },
  van_dai_bo: { sect: "hoa_son", slot: "lightness", effect: { marchSpeed: 0.1 } },
  huyet_diem_cong: { sect: "minh_giao", slot: "internal", effect: { woundedRecovery: 0.15 } },
  doat_menh_trao: { sect: "minh_giao", slot: "external", effect: { damageVsGathering: 0.08 } },
  da_hanh_bo: { sect: "minh_giao", slot: "lightness", effect: { warningDelay: 20 } },
};

export const technique = {
  fragmentsNeeded: 3,
  /** Chiêu đầu tốn `learnSilver`, mỗi chiêu sau đắt hơn `learnGrowth` lần. */
  learnSilver: 1_500,
  learnGrowth: 1.5,
  /** Hiệp khách khác phái chỉ dùng được phần này. */
  foreignShare: 0.6,
  /** Mỗi người bắt đầu với một chiêu ngoại công của phái mình. */
  startWithOwnExternal: true,
  power: 300,
} as const;
