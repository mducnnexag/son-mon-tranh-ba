import type { HeroId, SectId, SlotId, TechniqueId } from "./ids.ts";

/**
 * Chỉ số có thể cộng thêm. Mọi giá trị là tỷ lệ cộng dồn (0.08 = 8%), trừ chỗ ghi khác.
 * `damageTaken` và `signatureTaken` mang dấu âm khi giảm sát thương nhận vào.
 */
export type Modifiers = Partial<
  Record<
    // Giao tranh
    | "damage"
    | "damageTaken"
    | "damageVsGuard"
    | "damageVsSwift"
    | "damageVsRanged"
    | "damageVsGathering"
    /** Lên sơn tặc và ma đầu. */
    | "damageVsBandit"
    /** Lên quân đang giữ sơn môn. */
    | "damageVsHome"
    /** Khi mình đang giữ sơn môn. */
    | "damageAtHome"
    /** Lên đạo đã mất quá nửa quân. */
    | "damageVsBroken"
    /** Đạo bị đuổi kịp lúc đang đi. */
    | "pursuit"
    /** Khi dẫn quân tập kết. */
    | "rally"
    /** Mất hết quân thì cộng đủ chừng này, mất một nửa thì một nửa. */
    | "desperation"
    /** Giảm sát thương nhận khi địch đông hơn: đủ chừng này khi địch đông gấp đôi. */
    | "yielding"
    /** Giảm sát thương nhận khi cùng đồng minh giữ một sơn môn. */
    | "togetherGuard"
    /** Dội lại phần này của mọi sát thương nhận vào. */
    | "reflect"
    | "signatureTaken"
    | "rageGain"
    | "firstSignature"
    /** Thắng tỷ võ thì tuyệt kỹ đầu tiên mạnh thêm. */
    | "duelSignature"
    /** Đánh úp thì vào trận đầy nộ, tuyệt kỹ đầu tiên mạnh thêm. */
    | "ambushSignature"
    | "backstab"
    /** Cơ Quan phá tường nhanh hơn. */
    | "wallBreak"
    /** Sơn Môn vững hơn khi người này trấn giữ. */
    | "wallBonus"
    | "woundedRecovery"
    /** Thêm phần quân mất được tính là bị thương thay vì tử vong. */
    | "mercy"
    // Hành quân và thu thập
    | "marchSpeed"
    | "returnSpeed"
    /** Khi mang tài nguyên trên đường về. */
    | "ladenSpeed"
    | "reinforceSpeed"
    /** Bỏ bớt phần làm chậm của Cơ Quan: 1 là hết chậm. */
    | "siegeHaste"
    | "load"
    | "raidLoad"
    | "gatherSpeed"
    | "gatherFood"
    | "gatherIron"
    /** Mình và đồng bang thu thập trong `auraRadius` ô quanh đạo này. */
    | "gatherAura"
    /** Tính bằng giây. */
    | "warningDelay"
    // Hậu cần: có hiệu lực khi hiệp khách đang rảnh ở nhà, lấy người cao nhất
    | "healSpeed"
    | "buildSpeed"
    | "scoutSpeed"
    /** 1 là do thám không bị phát hiện. */
    | "quietScout"
    /** Nhận ra quân mai phục và bẫy trong chừng này ô (tính bằng ô), kể cả khi đang dẫn quân. */
    | "detect"
    /** Quân địch kéo tới sơn môn đi chậm lại, khi người này trấn giữ. */
    | "approachSlow"
    /** Bẫy gây thêm sát thương. */
    | "trapDamage"
    /** Đặt thêm được chừng này bẫy (số lượng), kể cả khi không thuộc Mặc Gia. */
    | "extraTraps",
    number
  >
>;

export const auraRadius = 6;

/** Tuyệt kỹ chủ động, tự tung khi đầy nộ. `seconds` là số giây đánh thường mà đòn này tương đương. */
export type ActiveSkill =
  /** Giảm sát thương nhận. Có `cleanse` thì xóa hiệu ứng xấu và che chở cả đồng minh trong chừng ấy ô. */
  | { kind: "guard"; durationSec: number; home: number; field: number; cleanse?: number }
  | { kind: "sweep"; seconds: number; radius: number }
  /**
   * Đánh các đạo phía trước. `growth`: mỗi lần tung sau mạnh thêm, tối đa 3 lần. `perLost`: thêm chừng này giây khi
   * đã mất hết quân, tính theo phần đã mất. `perSiege`: thêm chừng này giây theo phần quân là Cơ Quan.
   */
  | { kind: "frontal"; seconds: number; maxTargets: number; growth?: number; perLost?: number; perSiege?: number }
  | { kind: "lifesteal"; durationSec: number; share: number }
  /** Dội lại phần này của mọi sát thương nhận vào. */
  | { kind: "reflect"; durationSec: number; share: number }
  /** Đưa phần này của quân ban đầu từ bị thương trở lại hàng ngũ, cho mình và một đạo đồng minh gần nhất. */
  | { kind: "renew"; share: number; radius: number }
  /** Mỗi giây mất thêm quân như chịu `perSec` giây đánh thường. */
  | { kind: "poison"; durationSec: number; perSec: number }
  /** Đánh mục tiêu chính rồi kìm chân: gây ít sát thương hơn `weaken`, tích nộ chậm hơn `rage` (1 là không tích được). */
  | { kind: "hinder"; seconds: number; durationSec: number; weaken: number; rage: number; hold?: true };

export type HeroSpec = {
  sect: SectId;
  /** 1 Hiệp Sĩ, 2 Danh Hiệp, 3 Tông Sư, 4 Tuyệt Thế. Chỉ ảnh hưởng thứ tự gia nhập và giá mời, không ảnh hưởng chỉ số. */
  rank: 1 | 2 | 3 | 4;
  active?: ActiveSkill;
  /** Có hiệu lực khi làm chủ tướng, hoặc khi trấn giữ sơn môn. */
  passive?: Modifiers;
  /** Có hiệu lực cả khi làm phó tướng. */
  support?: Modifiers;
};

export const heroes: Record<HeroId, HeroSpec> = {
  nhat_dau: { sect: "thieu_lam", rank: 1, passive: { load: 0.2 } },
  giac_hai: { sect: "thieu_lam", rank: 2, active: { kind: "sweep", seconds: 3, radius: 3 } },
  giac_khong: { sect: "thieu_lam", rank: 2, passive: { damageVsBandit: 0.3 } },
  tue_minh: { sect: "thieu_lam", rank: 3, active: { kind: "guard", durationSec: 10, home: 0.35, field: 0.35, cleanse: 4 } },
  vien_dung: { sect: "thieu_lam", rank: 4, active: { kind: "guard", durationSec: 10, home: 0.45, field: 0.25 } },

  bach_thach: { sect: "vo_dang", rank: 1, passive: { gatherFood: 0.25 } },
  tong_hanh_chu: { sect: "vo_dang", rank: 2, active: { kind: "frontal", seconds: 2.5, maxTargets: 1, growth: 0.3 } },
  diep_tinh: { sect: "vo_dang", rank: 2, support: { rageGain: 0.15 } },
  lac_van_tu: { sect: "vo_dang", rank: 3, active: { kind: "hinder", seconds: 2.5, durationSec: 6, weaken: 0.15, rage: 0 }, passive: { yielding: 0.15 } },
  huyen_vi: { sect: "vo_dang", rank: 4, active: { kind: "reflect", durationSec: 10, share: 0.4 } },

  a_linh: { sect: "nga_mi", rank: 1, passive: { healSpeed: 0.2 } },
  lieu_nhu_suong: { sect: "nga_mi", rank: 2, active: { kind: "frontal", seconds: 3.5, maxTargets: 1 }, passive: { pursuit: 0.2 } },
  to_cam_tu: { sect: "nga_mi", rank: 2, passive: { approachSlow: 0.2, damageTaken: -0.06 } },
  han_bich_van: { sect: "nga_mi", rank: 3, active: { kind: "hinder", seconds: 2, durationSec: 8, weaken: 0.2, rage: 0.5 } },
  loan_ngoc_dao: { sect: "nga_mi", rank: 4, active: { kind: "renew", share: 0.035, radius: 5 } },

  lao_thiet: { sect: "hoa_son", rank: 1, passive: { gatherIron: 0.25 } },
  tham_tieu_lau: { sect: "hoa_son", rank: 2, active: { kind: "frontal", seconds: 3, maxTargets: 1 }, passive: { backstab: 0.3 } },
  luc_doan_thuy: { sect: "hoa_son", rank: 2, active: { kind: "frontal", seconds: 3, maxTargets: 1 }, passive: { rally: 0.12 } },
  co_kiem_no: { sect: "hoa_son", rank: 3, active: { kind: "frontal", seconds: 4, maxTargets: 3 } },
  tham_truong_phong: { sect: "hoa_son", rank: 4, active: { kind: "frontal", seconds: 4.5, maxTargets: 1 }, passive: { duelSignature: 0.5 } },

  a_phuc: { sect: "cai_bang", rank: 1, passive: { ladenSpeed: 0.25 } },
  hoa_tam_nuong: { sect: "cai_bang", rank: 2, active: { kind: "guard", durationSec: 8, home: 0.4, field: 0.35 }, passive: { togetherGuard: 0.1 } },
  ha_ban_thanh: { sect: "cai_bang", rank: 2, passive: { gatherAura: 0.15 } },
  mac_thien_ly: { sect: "cai_bang", rank: 3, active: { kind: "hinder", seconds: 3, durationSec: 5, weaken: 0.15, rage: 0 }, passive: { detect: 12, scoutSpeed: 0.5 } },
  tieu_bat_y: { sect: "cai_bang", rank: 4, active: { kind: "frontal", seconds: 3, maxTargets: 2, perLost: 4 } },

  hac_nha: { sect: "duong_mon", rank: 1, passive: { quietScout: 1, scoutSpeed: 0.25 } },
  duong_co_hong: { sect: "duong_mon", rank: 2, active: { kind: "frontal", seconds: 3.5, maxTargets: 1 } },
  duong_song_phi: { sect: "duong_mon", rank: 2, passive: { returnSpeed: 0.3, damageVsGathering: 0.1 } },
  on_nhuoc_lan: { sect: "duong_mon", rank: 3, active: { kind: "poison", durationSec: 12, perSec: 0.4 } },
  duong_vo_anh: { sect: "duong_mon", rank: 4, active: { kind: "frontal", seconds: 5.5, maxTargets: 2 }, passive: { ambushSignature: 0.5 } },

  quy_tieu_that: { sect: "minh_giao", rank: 1, passive: { raidLoad: 0.2 } },
  do_tam_dao: { sect: "minh_giao", rank: 2, active: { kind: "frontal", seconds: 3, maxTargets: 1 }, passive: { damageVsGathering: 0.2 } },
  hong_yen: { sect: "minh_giao", rank: 2, active: { kind: "hinder", seconds: 2.5, durationSec: 8, weaken: 0, rage: 1 } },
  le_han_giang: { sect: "minh_giao", rank: 3, active: { kind: "frontal", seconds: 4.5, maxTargets: 1 }, passive: { damageVsHome: 0.06 } },
  da_vo_nguyet: { sect: "minh_giao", rank: 4, active: { kind: "lifesteal", durationSec: 10, share: 0.55 } },

  moc_dinh: { sect: "mac_gia", rank: 1, passive: { buildSpeed: 0.1 } },
  lo_dai_chuy: { sect: "mac_gia", rank: 2, active: { kind: "guard", durationSec: 8, home: 0.4, field: 0.3 }, passive: { wallBonus: 0.25 } },
  mac_linh: { sect: "mac_gia", rank: 2, passive: { trapDamage: 0.5, extraTraps: 1 } },
  co_thanh_ly: { sect: "mac_gia", rank: 3, active: { kind: "hinder", seconds: 3, durationSec: 6, weaken: 0.25, rage: 0, hold: true } },
  mac_dien: { sect: "mac_gia", rank: 4, active: { kind: "frontal", seconds: 5.5, maxTargets: 3, perSiege: 2 }, passive: { wallBreak: 0.5 } },
};

/** Quan hệ giữa hai hiệp khách. Chỉ xét chủ tướng với phó tướng trong cùng một đạo. */
export type BondKind = "siblings" | "master" | "family" | "lovers" | "friends" | "ex" | "foes";
export const BONDS: readonly (readonly [HeroId, HeroId, BondKind])[] = [
  ["tue_minh", "vien_dung", "siblings"],
  ["giac_hai", "giac_khong", "siblings"],
  ["nhat_dau", "bach_thach", "friends"],
  ["vien_dung", "da_vo_nguyet", "foes"],
  ["huyen_vi", "mac_dien", "friends"],
  ["lac_van_tu", "huyen_vi", "siblings"],
  ["tong_hanh_chu", "lieu_nhu_suong", "lovers"],
  ["diep_tinh", "tong_hanh_chu", "siblings"],
  ["bach_thach", "diep_tinh", "master"],
  ["loan_ngoc_dao", "da_vo_nguyet", "ex"],
  ["han_bich_van", "loan_ngoc_dao", "siblings"],
  ["to_cam_tu", "lieu_nhu_suong", "siblings"],
  ["a_linh", "han_bich_van", "master"],
  ["tham_truong_phong", "duong_vo_anh", "foes"],
  ["co_kiem_no", "tham_truong_phong", "siblings"],
  ["tham_tieu_lau", "tham_truong_phong", "family"],
  ["tham_tieu_lau", "hong_yen", "lovers"],
  ["luc_doan_thuy", "tham_tieu_lau", "friends"],
  ["lao_thiet", "lo_dai_chuy", "friends"],
  ["tieu_bat_y", "tham_truong_phong", "friends"],
  ["mac_thien_ly", "tieu_bat_y", "friends"],
  ["hoa_tam_nuong", "tieu_bat_y", "ex"],
  ["ha_ban_thanh", "do_tam_dao", "foes"],
  ["a_phuc", "mac_thien_ly", "master"],
  ["on_nhuoc_lan", "duong_vo_anh", "lovers"],
  ["duong_co_hong", "duong_song_phi", "family"],
  ["hac_nha", "on_nhuoc_lan", "family"],
  ["le_han_giang", "da_vo_nguyet", "friends"],
  ["quy_tieu_that", "do_tam_dao", "friends"],
  ["co_thanh_ly", "mac_dien", "master"],
  ["mac_linh", "mac_dien", "family"],
  ["moc_dinh", "lo_dai_chuy", "master"],
];
const close: Modifiers = { damage: 0.04 };
/** Tình cũ gặp lại: đánh hăng hơn mà cũng sơ hở hơn. */
export const bondEffects: Record<BondKind, Modifiers> = {
  siblings: close,
  master: close,
  family: close,
  lovers: close,
  friends: close,
  ex: { damage: 0.06, damageTaken: 0.06 },
  foes: { damage: -0.05 },
};
export function bondOf(a: HeroId, b: HeroId): BondKind | null {
  return BONDS.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2] ?? null;
}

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
  tinh_tam_cong: { sect: "thieu_lam", slot: "internal", effect: { damageTaken: -0.04 } },
  moc_con_phap: { sect: "thieu_lam", slot: "external", effect: { damageVsSwift: 0.08 } },
  thach_giai_bo: { sect: "thieu_lam", slot: "lightness", effect: { returnSpeed: 0.15 } },

  luu_van_cong: { sect: "vo_dang", slot: "internal", effect: { signatureTaken: -0.2 } },
  hoi_luu_kiem: { sect: "vo_dang", slot: "external", effect: { reflect: 0.03 } },
  hac_anh_bo: { sect: "vo_dang", slot: "lightness", effect: { ladenSpeed: 0.2 } },

  bach_lo_cong: { sect: "nga_mi", slot: "internal", effect: { mercy: 0.06, damageTaken: -0.03 } },
  lac_vu_kiem: { sect: "nga_mi", slot: "external", effect: { damageVsRanged: 0.08 } },
  dap_tuyet_bo: { sect: "nga_mi", slot: "lightness", effect: { reinforceSpeed: 0.3 } },

  han_tung_quyet: { sect: "hoa_son", slot: "internal", effect: { rageGain: 0.2 } },
  lien_phong_kiem: { sect: "hoa_son", slot: "external", effect: { firstSignature: 0.6 } },
  van_dai_bo: { sect: "hoa_son", slot: "lightness", effect: { marchSpeed: 0.1 } },

  tuy_am_cong: { sect: "cai_bang", slot: "internal", effect: { desperation: 0.18 } },
  truc_anh_bong: { sect: "cai_bang", slot: "external", effect: { damage: 0.03, damageVsBandit: 0.12 } },
  bach_gia_bo: { sect: "cai_bang", slot: "lightness", effect: { gatherSpeed: 0.1 } },

  am_huong_cong: { sect: "duong_mon", slot: "internal", effect: { damageVsBroken: 0.15 } },
  xuyen_diep_tieu: { sect: "duong_mon", slot: "external", effect: { damageVsGuard: 0.08 } },
  an_anh_bo: { sect: "duong_mon", slot: "lightness", effect: { backstab: 0.2 } },

  huyet_diem_cong: { sect: "minh_giao", slot: "internal", effect: { damage: 0.06, woundedRecovery: 0.15 } },
  doat_menh_trao: { sect: "minh_giao", slot: "external", effect: { damage: 0.03, damageVsGathering: 0.05 } },
  da_hanh_bo: { sect: "minh_giao", slot: "lightness", effect: { warningDelay: 20 } },

  co_tam_quyet: { sect: "mac_gia", slot: "internal", effect: { damage: 0.08, damageAtHome: 0.02 } },
  thien_cong_chuy: { sect: "mac_gia", slot: "external", effect: { damage: 0.02, damageVsHome: 0.03 } },
  moc_dien_bo: { sect: "mac_gia", slot: "lightness", effect: { siegeHaste: 1 } },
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
