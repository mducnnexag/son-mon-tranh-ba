/** Mã định danh dùng chung. Tên hiển thị nằm trong `@smtb/text`. */
export const SECTS = ["thieu_lam", "hoa_son", "minh_giao"] as const;
export type SectId = (typeof SECTS)[number];

export const RESOURCES = ["food", "wood", "iron", "silver"] as const;
export type ResourceId = (typeof RESOURCES)[number];
export type Resources = Record<ResourceId, number>;

/** Chính Điện, Linh Điền, Trúc Lâm, Khoáng Động, Diễn Võ Trường, Dược Lư, Tàng Kinh Các, Sơn Môn. */
export const BUILDINGS = ["main_hall", "farm", "lumber", "mine", "training", "clinic", "library", "wall"] as const;
export type BuildingId = (typeof BUILDINGS)[number];

/** Hộ Pháp, Khinh Công, Ám Khí. */
export const BRANCHES = ["guard", "swift", "ranged"] as const;
export type BranchId = (typeof BRANCHES)[number];

/** Số 1 là bậc Ngoại Môn, số 2 là bậc Nội Môn. */
export const TROOPS = ["guard1", "swift1", "ranged1", "guard2", "swift2", "ranged2"] as const;
export type TroopId = (typeof TROOPS)[number];
/** Loại nào không có thì bỏ trống, coi như 0. */
export type Troops = Partial<Record<TroopId, number>>;

export const HEROES = [
  "vien_dung",
  "giac_hai",
  "nhat_dau",
  "co_kiem_no",
  "tham_tieu_lau",
  "lao_thiet",
  "da_vo_nguyet",
  "do_tam_dao",
  "quy_tieu_that",
] as const;
export type HeroId = (typeof HEROES)[number];

/** Nội công, ngoại công, khinh công. */
export const SLOTS = ["internal", "external", "lightness"] as const;
export type SlotId = (typeof SLOTS)[number];

export const TECHNIQUES = [
  "tinh_tam_cong",
  "moc_con_phap",
  "thach_giai_bo",
  "han_tung_quyet",
  "lien_phong_kiem",
  "van_dai_bo",
  "huyet_diem_cong",
  "doat_menh_trao",
  "da_hanh_bo",
] as const;
export type TechniqueId = (typeof TECHNIQUES)[number];

/** Công, Thủ, Phá. Công thắng Phá, Phá thắng Thủ, Thủ thắng Công. */
export const STANCES = ["attack", "defend", "break"] as const;
export type StanceId = (typeof STANCES)[number];
