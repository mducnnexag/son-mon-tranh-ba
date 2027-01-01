import type { Reward } from "./activities/types.ts";
import type { HeroId, SectId, StanceId, StructureId, TroopId, Resources } from "./ids.ts";

/** Chính phái, trung lập, tà phái. Chính phái không theo người đang bị truy nã. */
export type Alignment = "right" | "neutral" | "dark";

export type SectSpec = {
  alignment: Alignment;
  /** Thế quen tay: thế mặc định khi tỷ võ, và thế môn phái máy hay ra. */
  stance: StanceId;
  /** Đệ tử đặc biệt: bậc Nội Môn của nhánh này mang tên riêng và mạnh hơn `elite.bonus`. */
  elite: TroopId;
};

export const sects: Record<SectId, SectSpec> = {
  thieu_lam: { alignment: "right", stance: "defend", elite: "guard2" },
  vo_dang: { alignment: "right", stance: "defend", elite: "swift2" },
  nga_mi: { alignment: "right", stance: "attack", elite: "swift2" },
  hoa_son: { alignment: "neutral", stance: "attack", elite: "swift2" },
  cai_bang: { alignment: "neutral", stance: "break", elite: "guard2" },
  duong_mon: { alignment: "neutral", stance: "attack", elite: "ranged2" },
  minh_giao: { alignment: "dark", stance: "break", elite: "ranged2" },
  mac_gia: { alignment: "neutral", stance: "defend", elite: "siege2" },
};

/** Năm hiệp khách của phái theo thứ tự gia nhập: người đầu có sẵn, bốn người sau theo `unlocks.heroes`. */
export const SECT_HEROES: Record<SectId, readonly [HeroId, HeroId, HeroId, HeroId, HeroId]> = {
  thieu_lam: ["nhat_dau", "giac_hai", "giac_khong", "tue_minh", "vien_dung"],
  vo_dang: ["bach_thach", "tong_hanh_chu", "diep_tinh", "lac_van_tu", "huyen_vi"],
  nga_mi: ["a_linh", "lieu_nhu_suong", "to_cam_tu", "han_bich_van", "loan_ngoc_dao"],
  hoa_son: ["lao_thiet", "tham_tieu_lau", "luc_doan_thuy", "co_kiem_no", "tham_truong_phong"],
  cai_bang: ["a_phuc", "hoa_tam_nuong", "ha_ban_thanh", "mac_thien_ly", "tieu_bat_y"],
  duong_mon: ["hac_nha", "duong_co_hong", "duong_song_phi", "on_nhuoc_lan", "duong_vo_anh"],
  minh_giao: ["quy_tieu_that", "do_tam_dao", "hong_yen", "le_han_giang", "da_vo_nguyet"],
  mac_gia: ["moc_dinh", "lo_dai_chuy", "mac_linh", "co_thanh_ly", "mac_dien"],
};

export const elite = { bonus: 0.06 } as const;

/** Luật riêng của từng phái. Luật tính theo phái của người chơi, không theo phái của hiệp khách dẫn quân. */
export const sectRules = {
  thieu_lam: {
    /** Giữ nhà mình hoặc nhà đồng minh: phần quân ban đầu hồi lại mỗi giây, lấy từ số bị thương. */
    regen: 0.0003,
  },
  vo_dang: {
    /** Phần sát thương tuyệt kỹ nhận vào bị dội ngược lại người tung. */
    reflect: 0.25,
  },
  nga_mi: {
    /** Dược Lư nhà mình chữa nhanh hơn. */
    healSpeed: 0.3,
    /** Chữa giúp đồng bang: số người mỗi lần cho mỗi cấp Dược Lư, giá và thời gian chờ. */
    aidPerClinic: 60,
    aidSilverPerTroop: 1,
    aidCooldownMs: 30 * 60_000,
    /**
     * Chữa giúp môn phái ẩn cư, cùng giá và cùng thời gian chờ. Ở đó lúc nào cũng có chừng `patients` người đau ốm cho
     * mỗi cấp Chính Điện của họ. Mỗi người khỏi bệnh biếu lại một ít, và người chữa giảm được chừng này ác danh.
     */
    hermit: { patients: 30, thanks: { food: 3, wood: 2 }, infamy: -2 },
  },
  hoa_son: {
    /** Thắng tỷ võ thì sĩ khí tăng gấp chừng này lần người khác. */
    duelTimes: 2,
  },
  cai_bang: {
    gatherSpeed: 0.15,
    /** Nhận ra quân mai phục và bẫy trong chừng này ô quanh sơn môn và quanh đạo của mình. */
    detect: 6,
  },
  duong_mon: {
    /** Nấp trong rừng hoặc đèo; địch đi ngang trong chừng này ô thì đánh úp. */
    ambushRadius: 2.5,
    /** Sát thương thêm trong `combat.backstabSec` giây đầu khi đánh úp. */
    ambushBonus: 0.3,
    /** Nấp tối đa chừng này rồi tự về. */
    ambushMaxMs: 4 * 3_600_000,
  },
  minh_giao: { loot: 0.2, infamy: 1.5 },
  mac_gia: {
    /** Số bẫy và tháp đặt được cùng lúc. */
    structures: { trap: 3, tower: 1 } satisfies Record<StructureId, number>,
  },
} as const;

/**
 * Đoàn sơn tặc chở của: một đạo Đường Môn bắt đầu nấp thì có lúc một đoàn đi ngang chỗ nấp, để người chơi một mình cũng
 * có cái mà đánh úp. Thắng thì được đúng bằng dẹp một trại sơn tặc cùng cấp.
 */
export const convoy = {
  /** Chưa đánh úp được đoàn nào trong đời: đoàn lên đường sau chừng này, rồi đi chừng này nữa thì ngang qua chỗ nấp. */
  first: { leaveMs: [15_000, 25_000], walkMs: [105_000, 145_000] },
  /** Những lần sau: nấp chừng này thì đoàn mới lên đường. */
  laterMs: [12 * 60_000, 40 * 60_000],
  /** Số đoàn mỗi ngày giang hồ cho mỗi người, không kể những đoàn còn là "lần đầu". */
  perDay: 3,
  /** Lực chiến của đoàn không quá chừng này lần quân đang nấp. */
  strength: 0.5,
  /** Đường chim bay từ chỗ nấp tới nơi đoàn xuất phát và nơi nó đi tới, tính bằng ô. Chật quá thì lấy khoảng gần hơn. */
  reach: [[20, 32], [12, 20], [6, 12]],
} as const;

/** Một lần chữa giúp môn phái ẩn cư: số người, giá và quà. Giao diện gọi cùng hàm này để báo trước. */
export function hermitAid(clinic: number, level: number): { healed: number; silver: number; reward: Reward } {
  const { aidPerClinic, aidSilverPerTroop, hermit } = sectRules.nga_mi;
  const healed = Math.min(aidPerClinic * clinic, hermit.patients * level);
  const { food, wood } = hermit.thanks;
  return { healed, silver: healed * aidSilverPerTroop, reward: { res: { food: healed * food, wood: healed * wood }, infamy: hermit.infamy } };
}

/** Tỷ võ đầu trận: hai đạo đều có hiệp khách dẫn và không bên nào từ chối. Chỉ cộng cho bên thắng. */
export const openingDuel = { morale: 0.05 } as const;

export type StructureSpec = { cost: Resources; buildSec: number; lifeMs: number };
export const structures = {
  /** Phải đặt trong chừng này ô tính từ sơn môn của mình hoặc của đồng bang. */
  reach: 24,
  /** Cách mọi sơn môn khác ít nhất chừng này ô. */
  clear: 3,
  trap: {
    cost: { food: 0, wood: 1_200, iron: 1_200, silver: 0 },
    buildSec: 60,
    lifeMs: 12 * 3_600_000,
    /** Địch đi vào trong chừng này ô thì sập. */
    radius: 1,
    /** Phần quân bị thương, và số giây bị giữ chân. */
    hurt: 0.08,
    holdSec: 20,
  },
  tower: {
    cost: { food: 0, wood: 4_000, iron: 3_000, silver: 200 },
    buildSec: 300,
    lifeMs: 24 * 3_600_000,
    /** Quân mình và đồng bang đánh trong vùng này thì nhận ít sát thương hơn `guard`, và thấy quân mai phục. */
    radius: 5,
    guard: 0.1,
    /** Thời gian một đạo địch phá xong tháp, khi không có Cơ Quan. */
    demolishSec: 60,
  },
} as const;

/** Khách Điếm: mời hiệp khách phái khác bằng Tín Vật. Giá theo phẩm. */
export const recruit = {
  minMainHall: 3,
  cost: { 1: 10, 2: 20, 3: 40, 4: 60 },
} as const;
