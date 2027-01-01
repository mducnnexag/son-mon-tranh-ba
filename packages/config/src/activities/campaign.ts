import type { HeroId, Resources, TechniqueId } from "../ids.ts";
import type { Modifiers } from "../heroes.ts";
import type { EnemyDef, Reward, StageDef } from "./types.ts";

type Stage = {
  mainHall: number;
  /** Hộ Pháp, Khinh Công, Ám Khí, rồi Cơ Quan nếu có. */
  troops: [number, number, number, number?];
  tier?: 2;
  hero?: HeroId;
  level: number;
  techniques?: TechniqueId[];
  extra?: Modifiers;
};

/**
 * Hành Tẩu Giang Hồ: 3 chương, mỗi chương 8 ải, theo đúng thứ tự trong bảng. Đối thủ thường nghiêng về một nhánh để
 * người chơi chọn nhánh khắc; đông bằng khoảng nửa cỡ đạo ở đầu chương và gần bằng ở ải cuối. Mỗi ải mượn tuyệt kỹ của
 * hiệp khách hợp với lời giới thiệu trong `stages`, đủ cả tám kiểu, để lên đường gặp ai cũng đã từng thấy chiêu ấy.
 */
const source = {
  s1_1: { mainHall: 2, troops: [40, 40, 40], level: 1 },
  s1_2: { mainHall: 2, troops: [190, 20, 20], level: 1 },
  s1_3: { mainHall: 2, troops: [35, 230, 35], hero: "quy_tieu_that", level: 2 },
  s1_4: { mainHall: 3, troops: [50, 50, 290], hero: "giac_hai", level: 3 },
  s1_5: { mainHall: 3, troops: [380, 35, 35], hero: "lo_dai_chuy", level: 3 },
  s1_6: { mainHall: 3, troops: [60, 350, 60], hero: "lieu_nhu_suong", level: 4 },
  s1_7: { mainHall: 4, troops: [170, 170, 300], hero: "do_tam_dao", level: 5, techniques: ["doat_menh_trao"] },
  s1_8: { mainHall: 4, troops: [200, 350, 160], hero: "da_vo_nguyet", level: 6, techniques: ["huyet_diem_cong"] },

  s2_1: { mainHall: 4, troops: [70, 480, 70], hero: "tong_hanh_chu", level: 5 },
  s2_2: { mainHall: 5, troops: [90, 90, 550], hero: "on_nhuoc_lan", level: 6 },
  s2_3: { mainHall: 5, troops: [240, 240, 240], hero: "tieu_bat_y", level: 7, techniques: ["tuy_am_cong"] },
  s2_4: { mainHall: 5, troops: [90, 630, 90], hero: "mac_thien_ly", level: 8, techniques: ["an_anh_bo"] },
  s2_5: { mainHall: 6, troops: [860, 70, 70], hero: "hoa_tam_nuong", level: 8, techniques: ["tinh_tam_cong"] },
  s2_6: { mainHall: 6, troops: [110, 460, 460], hero: "hong_yen", level: 9, techniques: ["lac_vu_kiem"] },
  s2_7: { mainHall: 6, troops: [430, 80, 380, 180], hero: "mac_dien", level: 10, techniques: ["han_tung_quyet"] },
  s2_8: { mainHall: 7, troops: [470, 470, 470], hero: "da_vo_nguyet", level: 11, techniques: ["huyet_diem_cong", "han_tung_quyet"] },

  s3_1: { mainHall: 7, troops: [130, 130, 800], tier: 2, hero: "bach_thach", level: 10, techniques: ["luu_van_cong"] },
  s3_2: { mainHall: 7, troops: [1_020, 60, 60], tier: 2, hero: "tue_minh", level: 11, techniques: ["truc_anh_bong", "luu_van_cong"] },
  s3_3: { mainHall: 8, troops: [130, 1_000, 130], tier: 2, hero: "han_bich_van", level: 12, techniques: ["lac_vu_kiem", "bach_lo_cong"] },
  s3_4: { mainHall: 8, troops: [380, 380, 380], tier: 2, hero: "huyen_vi", level: 13, techniques: ["hoi_luu_kiem"] },
  s3_5: { mainHall: 8, troops: [480, 120, 650, 200], tier: 2, hero: "co_thanh_ly", level: 14, techniques: ["moc_con_phap", "han_tung_quyet"] },
  s3_6: { mainHall: 9, troops: [150, 1_200, 150], tier: 2, hero: "da_vo_nguyet", level: 15, techniques: ["tuy_am_cong"], extra: { rageGain: 0.3 } },
  s3_7: { mainHall: 9, troops: [790, 100, 790], tier: 2, hero: "duong_vo_anh", level: 15, techniques: ["am_huong_cong", "xuyen_diep_tieu"] },
  s3_8: { mainHall: 9, troops: [570, 570, 570], tier: 2, hero: "vien_dung", level: 16, techniques: ["tinh_tam_cong", "hoi_luu_kiem", "tuy_am_cong"] },
} satisfies Record<string, Stage>;

export type StageId = keyof typeof source;

/** Phần quân còn lại để đạt hai và ba sao. Thắng là có một sao. */
export const campaignStars = [0, 0.45, 0.7] as const;

function neat(n: number): number {
  return Math.round(n / 10) * 10;
}

/** Ải càng xa thưởng càng lớn. Ải cuối chương có thêm một mảnh tàn quyển. */
function firstReward(index: number): Reward {
  const each = neat(110 * 1.19 ** index);
  const res: Resources = { food: each, wood: each, iron: each, silver: neat(110 * 1.14 ** index) };
  const last = index % 8 === 7;
  return { res, xp: neat(130 * 1.17 ** index), items: last ? { fragment_any: 1, xp_small: 5 } : index % 2 && index > 8 ? { speed_5m: 3 } : { xp_small: 1 } };
}

function repeatReward(index: number): Reward {
  const each = neat(45 * 1.17 ** index);
  return { res: { food: each, wood: each, iron: each, silver: neat(30 * 1.12 ** index) }, xp: neat(60 * 1.16 ** index) };
}

export function enemyOf(stage: Omit<Stage, "mainHall">): EnemyDef {
  const [guard, swift, ranged, siege = 0] = stage.troops;
  return {
    troops: { guard, swift, ranged, ...(siege > 0 && { siege }) },
    tier: stage.tier ?? 1,
    heroLevel: stage.level,
    ...(stage.hero && { hero: stage.hero }),
    ...(stage.techniques && { techniques: stage.techniques }),
    ...(stage.extra && { extra: stage.extra }),
  };
}

export const STAGES: (StageDef & { id: StageId })[] = Object.entries<Stage>(source).map(([id, stage], index) => ({
  id: id as StageId,
  minMainHall: stage.mainHall,
  enemy: enemyOf(stage),
  firstReward: firstReward(index),
  repeatReward: repeatReward(index),
}));
