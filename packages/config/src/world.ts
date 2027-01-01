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
  /** Ít nhất chừng này mỏ cấp 1–2 và trại sơn tặc mỗi cấp nằm trong bán kính `starterRadius` quanh người mới. */
  starterNodes: 4,
  /** Chính tuyến đòi đánh một trại bất kỳ, rồi ba trại từ cấp 2. Thiếu một trại là phải đi xa hơn năm phút. */
  starterBandits: { 1: 1, 2: 3 } as Record<number, number>,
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

/** Số chim câu do thám bay cùng lúc của mỗi người. Không tính vào số đạo quân. */
export const maxScouts = 3;

/** Môn phái do máy điều khiển. */
export const npc = {
  /** Số ô đi được cho mỗi môn phái máy. */
  cellsPerSect: 500,
  /** Cấp 1 thì người biết đi cướp đã vượt quá gấp đôi, đánh không được gì. */
  minLevel: 2,
  maxLevel: 8,
  /** Quân nhà = cỡ đạo cùng cấp × phần này, tăng dần từ cấp 1 tới `maxLevel`. */
  troopShare: [0.45, 0.8],
  /** Cấp hiệp khách trấn môn = cấp sơn môn × phần này. */
  heroLevelShare: 1.2,
  /** Ngân lượng trong kho, mỗi cấp. Phần dưới mức Mật Khố thì không cướp được. */
  silverPerLevel: 1_800,
  /** Nhịp suy nghĩ của mỗi môn phái. Mỗi lần hồi thêm một phần quân và ngân lượng. */
  thinkMs: 5 * 60_000,
  regenShare: 0.06,
  /** Khiên sau khi bị cướp. Ngắn hơn người thật nhiều, để trăm người vào cùng lúc vẫn ai cũng có chỗ mà cướp. */
  raidedShieldMs: 10 * 60_000,
  /** Cướp môn phái máy chỉ mang phần này của ác danh. */
  infamyShare: 0.5,
  /** Xác suất mỗi lần suy nghĩ. */
  gatherChance: 0.12,
  revengeChance: 0.08,
  /** Chỉ trả đũa người đã cướp mình trong khoảng này, và quân không mạnh hơn phần này của lực chiến mục tiêu. */
  revengeWindowMs: 6 * 3_600_000,
  revengePower: 0.9,
} as const;

/**
 * Hệ số chênh lệch khi cướp, tra trong `raid.tiers`. Người với người thì so lực chiến cả tài khoản.
 * Môn phái máy không cần được che chở nên chỉ so cấp, nhờ vậy người mạnh vẫn có chỗ đáng đánh.
 */
export function raidRatio(victim: { npc: boolean; level: number; power: number }, robber: { level: number; power: number }): number {
  return victim.npc ? victim.level / Math.max(1, robber.level) : victim.power / Math.max(1, robber.power);
}

/** Sức đánh của ma đầu lên từng đạo, tính bằng số quân Ngoại Môn cho mỗi cấp. Máu thì do hoạt động quyết định. */
export const bossForce = { perLevel: 250 } as const;
