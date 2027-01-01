/** Mã định danh dùng chung. Tên hiển thị nằm trong `@smtb/text`. */
export const SECTS = ["thieu_lam", "vo_dang", "nga_mi", "hoa_son", "cai_bang", "duong_mon", "minh_giao", "mac_gia"] as const;
export type SectId = (typeof SECTS)[number];

export const RESOURCES = ["food", "wood", "iron", "silver"] as const;
export type ResourceId = (typeof RESOURCES)[number];
export type Resources = Record<ResourceId, number>;

/** Chính Điện, Linh Điền, Trúc Lâm, Khoáng Động, Diễn Võ Trường, Dược Lư, Tàng Kinh Các, Sơn Môn. */
export const BUILDINGS = ["main_hall", "farm", "lumber", "mine", "training", "clinic", "library", "wall"] as const;
export type BuildingId = (typeof BUILDINGS)[number];

/** Hộ Pháp, Khinh Công, Ám Khí khắc nhau theo vòng. Cơ Quan đứng ngoài vòng: yếu khi giao chiến, mạnh khi phá tường. */
export const BRANCHES = ["guard", "swift", "ranged", "siege"] as const;
export type BranchId = (typeof BRANCHES)[number];

/** Số 1 là bậc Ngoại Môn, số 2 là bậc Nội Môn. */
export const TROOPS = ["guard1", "swift1", "ranged1", "siege1", "guard2", "swift2", "ranged2", "siege2"] as const;
export type TroopId = (typeof TROOPS)[number];
/** Loại nào không có thì bỏ trống, coi như 0. */
export type Troops = Partial<Record<TroopId, number>>;

export const HEROES = [
  // Thiếu Lâm
  "vien_dung", "tue_minh", "giac_hai", "giac_khong", "nhat_dau",
  // Võ Đang
  "huyen_vi", "lac_van_tu", "tong_hanh_chu", "diep_tinh", "bach_thach",
  // Nga Mi
  "loan_ngoc_dao", "han_bich_van", "lieu_nhu_suong", "to_cam_tu", "a_linh",
  // Hoa Sơn
  "tham_truong_phong", "co_kiem_no", "tham_tieu_lau", "luc_doan_thuy", "lao_thiet",
  // Cái Bang
  "tieu_bat_y", "mac_thien_ly", "hoa_tam_nuong", "ha_ban_thanh", "a_phuc",
  // Đường Môn
  "duong_vo_anh", "on_nhuoc_lan", "duong_co_hong", "duong_song_phi", "hac_nha",
  // Minh Giáo
  "da_vo_nguyet", "le_han_giang", "hong_yen", "do_tam_dao", "quy_tieu_that",
  // Mặc Gia
  "mac_dien", "co_thanh_ly", "mac_linh", "lo_dai_chuy", "moc_dinh",
] as const;
export type HeroId = (typeof HEROES)[number];

/** Nội công, ngoại công, khinh công. */
export const SLOTS = ["internal", "external", "lightness"] as const;
export type SlotId = (typeof SLOTS)[number];

export const TECHNIQUES = [
  "tinh_tam_cong", "moc_con_phap", "thach_giai_bo",
  "luu_van_cong", "hoi_luu_kiem", "hac_anh_bo",
  "bach_lo_cong", "lac_vu_kiem", "dap_tuyet_bo",
  "han_tung_quyet", "lien_phong_kiem", "van_dai_bo",
  "tuy_am_cong", "truc_anh_bong", "bach_gia_bo",
  "am_huong_cong", "xuyen_diep_tieu", "an_anh_bo",
  "huyet_diem_cong", "doat_menh_trao", "da_hanh_bo",
  "co_tam_quyet", "thien_cong_chuy", "moc_dien_bo",
] as const;
export type TechniqueId = (typeof TECHNIQUES)[number];

/** Công, Thủ, Phá. Công thắng Phá, Phá thắng Thủ, Thủ thắng Công. */
export const STANCES = ["attack", "defend", "break"] as const;
export type StanceId = (typeof STANCES)[number];

/** Cơ quan đặt trên bản đồ: bẫy và tháp canh. */
export const STRUCTURES = ["trap", "tower"] as const;
export type StructureId = (typeof STRUCTURES)[number];
