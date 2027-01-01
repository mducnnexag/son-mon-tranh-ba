import type { ResourceId } from "./ids.ts";

export const world = {
  /** Cạnh bản đồ, tính bằng ô. 256 cho 100 người, 128 cho đợt thử 20 người. */
  mapSize: 256,
  /** Cạnh một mảnh bản đồ, tính bằng ô. Cũng là đơn vị của vùng nhìn. */
  chunkSize: 32,
  /** Nhịp mô phỏng và ghi dữ liệu. */
  tickMs: 1000,
  /** Ghi lỗi liên tục quá mốc này thì giờ thế giới dừng lại. */
  saveFailureLimitMs: 10_000,
  /** Một ngày giang hồ. Nhiệm vụ ngày, lượt chơi và bảng đua tính theo mốc này. */
  dayMs: 86_400_000,
} as const;

export const map = {
  /** Sơn môn chiếm 3 × 3 ô. */
  strongholdSize: 3,
  /** Khoảng cách tối thiểu giữa tâm hai sơn môn. */
  strongholdSpacing: 9,
  /** Số mỏ và sơn tặc trên mỗi 1.000 ô đi được. */
  nodesPer1000: 9,
  banditsPer1000: 6,
  /** Ít nhất chừng này mỏ và sơn tặc cấp 1–2 nằm trong bán kính `starterRadius` quanh người mới. */
  starterNodes: 4,
  starterBandits: 3,
  starterRadius: 14,
  nodeMaxLevel: 6,
  banditMaxLevel: 10,
  /** Trữ lượng mỏ = `nodeBase` × cấp. Ngân lượng ít hơn theo hệ số dưới. */
  nodeBase: 12_000,
  nodeShare: { food: 1, wood: 1, iron: 0.8, silver: 0.35 } satisfies Record<ResourceId, number>,
  /** Mỏ cạn hoặc sơn tặc bị diệt thì mọc lại chỗ khác sau khoảng này. */
  respawnMs: [5 * 60_000, 15 * 60_000],
  /** Số trạm tiêu cục trên bản đồ. */
  posts: 8,
  /** Rừng làm chậm hành quân. */
  forestSlow: 0.2,
} as const;
