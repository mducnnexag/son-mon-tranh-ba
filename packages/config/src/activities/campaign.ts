import type { BranchId, HeroId, Resources, TechniqueId } from "../ids.ts";
import type { Modifiers } from "../heroes.ts";
import type { EnemyDef, Reward, StageDef } from "./types.ts";

type Stage = {
  mainHall: number;
  /** Hộ Pháp, Khinh Công, Ám Khí. */
  troops: [number, number, number];
  tier?: 2;
  hero?: HeroId;
  level: number;
  techniques?: TechniqueId[];
  extra?: Modifiers;
};

/**
 * Hành Tẩu Giang Hồ: 3 chương, mỗi chương 8 ải, theo đúng thứ tự trong bảng. Đối thủ thường nghiêng về một nhánh để
 * người chơi chọn nhánh khắc; đông bằng khoảng nửa cỡ đạo ở đầu chương và gần bằng ở ải cuối.
 */
const source = {
  s1_1: { mainHall: 2, troops: [40, 40, 40], level: 1 },
  s1_2: { mainHall: 2, troops: [150, 20, 20], level: 1 },
  s1_3: { mainHall: 2, troops: [30, 200, 30], hero: "quy_tieu_that", level: 2 },
  s1_4: { mainHall: 3, troops: [40, 40, 230], hero: "nhat_dau", level: 3 },
  s1_5: { mainHall: 3, troops: [340, 30, 30], hero: "giac_hai", level: 3 },
  s1_6: { mainHall: 3, troops: [60, 330, 60], hero: "tham_tieu_lau", level: 4, techniques: ["da_hanh_bo"] },
  s1_7: { mainHall: 4, troops: [150, 150, 270], hero: "do_tam_dao", level: 5, techniques: ["doat_menh_trao"] },
  s1_8: { mainHall: 4, troops: [200, 330, 150], hero: "da_vo_nguyet", level: 6, techniques: ["huyet_diem_cong"] },

  s2_1: { mainHall: 4, troops: [60, 420, 60], hero: "lao_thiet", level: 5 },
  s2_2: { mainHall: 5, troops: [80, 80, 480], hero: "do_tam_dao", level: 6 },
  s2_3: { mainHall: 5, troops: [240, 240, 240], hero: "quy_tieu_that", level: 7, techniques: ["moc_con_phap"] },
  s2_4: { mainHall: 5, troops: [80, 620, 80], hero: "tham_tieu_lau", level: 8, techniques: ["lien_phong_kiem"] },
  s2_5: { mainHall: 6, troops: [760, 60, 60], hero: "vien_dung", level: 8, techniques: ["tinh_tam_cong"] },
  s2_6: { mainHall: 6, troops: [100, 420, 420], hero: "da_vo_nguyet", level: 9, techniques: ["huyet_diem_cong"] },
  s2_7: { mainHall: 6, troops: [420, 120, 500], hero: "co_kiem_no", level: 10, techniques: ["han_tung_quyet"] },
  s2_8: { mainHall: 7, troops: [420, 420, 420], hero: "da_vo_nguyet", level: 11, techniques: ["huyet_diem_cong", "han_tung_quyet"] },

  s3_1: { mainHall: 7, troops: [100, 100, 560], tier: 2, hero: "nhat_dau", level: 10 },
  s3_2: { mainHall: 7, troops: [900, 50, 50], tier: 2, hero: "vien_dung", level: 11, techniques: ["tinh_tam_cong"] },
  s3_3: { mainHall: 8, troops: [120, 900, 120], tier: 2, hero: "co_kiem_no", level: 12, techniques: ["lien_phong_kiem", "van_dai_bo"] },
  s3_4: { mainHall: 8, troops: [420, 420, 420], tier: 2, hero: "tham_tieu_lau", level: 13, techniques: ["lien_phong_kiem"] },
  s3_5: { mainHall: 8, troops: [480, 120, 800], tier: 2, hero: "giac_hai", level: 14, techniques: ["moc_con_phap", "han_tung_quyet"] },
  s3_6: { mainHall: 9, troops: [150, 1_200, 150], tier: 2, hero: "da_vo_nguyet", level: 15, techniques: ["huyet_diem_cong"], extra: { rageGain: 0.3 } },
  s3_7: { mainHall: 9, troops: [800, 100, 800], tier: 2, hero: "co_kiem_no", level: 16, techniques: ["han_tung_quyet", "lien_phong_kiem"] },
  s3_8: { mainHall: 9, troops: [620, 620, 620], tier: 2, hero: "vien_dung", level: 18, techniques: ["tinh_tam_cong", "han_tung_quyet", "van_dai_bo"] },
} satisfies Record<string, Stage>;

export type StageId = keyof typeof source;

/** Phần quân còn lại để đạt hai và ba sao. Thắng là có một sao. */
export const campaignStars = [0, 0.4, 0.6] as const;

function neat(n: number): number {
  return Math.round(n / 10) * 10;
}

/** Ải càng xa thưởng càng lớn. Ải cuối chương có thêm một mảnh tàn quyển. */
function firstReward(index: number): Reward {
  const each = neat(160 * 1.21 ** index);
  const res: Resources = { food: each, wood: each, iron: each, silver: neat(110 * 1.14 ** index) };
  const last = index % 8 === 7;
  return { res, xp: neat(130 * 1.17 ** index), items: last ? { fragment_any: 1, speed_1h: 2 } : index % 2 ? { speed_5m: 2 } : { xp_small: 1 } };
}

function repeatReward(index: number): Reward {
  const each = neat(60 * 1.2 ** index);
  return { res: { food: each, wood: each, iron: each, silver: neat(30 * 1.12 ** index) }, xp: neat(60 * 1.16 ** index) };
}

export function enemyOf(stage: Omit<Stage, "mainHall">): EnemyDef {
  const [guard, swift, ranged] = stage.troops;
  return {
    troops: { guard, swift, ranged } satisfies Record<BranchId, number>,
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
