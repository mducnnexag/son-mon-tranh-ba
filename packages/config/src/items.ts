/** Vật phẩm trong túi. Không bán, chỉ nhận qua nhiệm vụ và hoạt động. */
export const ITEMS = [
  "speed_5m",
  "speed_1h",
  "xp_small",
  "xp_big",
  /** Rương tài nguyên: 2 giờ sản lượng theo cấp mỏ của người dùng. */
  "res_pack",
  /** Miễn Chiến Bài: khiên 8 giờ. */
  "shield_8h",
  /** Dời Sơn Lệnh. */
  "relocate",
  /** Tàn quyển vô danh: đổi thành 1 mảnh của võ công đang truy tầm. */
  "fragment_any",
  /** Tín Vật: dùng ở Khách Điếm để mời hiệp khách phái khác. */
  "token",
] as const;
export type ItemId = (typeof ITEMS)[number];

export const items = {
  speed_5m: { seconds: 300 },
  speed_1h: { seconds: 3_600 },
  xp_small: { xp: 100 },
  xp_big: { xp: 1_000 },
  res_pack: { hours: 2 },
  shield_8h: { ms: 8 * 3_600_000 },
} as const;
