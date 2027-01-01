import type { BuildingId, ResourceId, Resources } from "./ids.ts";

export const MAX_BUILDING_LEVEL = 10;

export const economy = {
  buildQueues: 2,
  /** Còn ít hơn chừng này giây thì được hoàn tất ngay, miễn phí. Giúp vài phút đầu trôi nhanh. */
  freeFinishSec: 60,
  /** Hủy xây, luyện, chữa thì nhận lại phần này. */
  cancelRefund: 0.8,
  start: { food: 2_500, wood: 2_500, iron: 1_500, silver: 500 } satisfies Resources,
  startTroops: { guard1: 60, swift1: 60, ranged1: 60 },
  /** Mật Khố: số giờ sản lượng được bảo vệ khỏi cướp. */
  protectedHours: 4,
  /** Phần ngân lượng được bảo vệ, theo cấp Chính Điện. */
  protectedSilverPerLevel: 400,
  /** Mỏ nhà chỉ chứa tối đa chừng này giờ sản lượng khi người chơi vắng mặt. */
  storageHours: 24,
} as const;

/** Công trình sản xuất và tài nguyên của nó. */
export const PRODUCES: Partial<Record<BuildingId, ResourceId>> = { farm: "food", lumber: "wood", mine: "iron" };

/** Mở khóa theo cấp Chính Điện. */
export const unlocks = {
  /** Hiệp khách thứ hai và thứ ba của phái. */
  secondHero: 3,
  thirdHero: 6,
  guild: 3,
  rally: 5,
  /** Số đạo quân: 1, rồi 2, rồi 3. */
  armies: [1, 4, 8],
  /** Cấp Diễn Võ Trường để luyện bậc Nội Môn. */
  secondTier: 6,
  arena: 3,
  campaign: 2,
  dungeon: 4,
  escort: 3,
  bounties: 2,
} as const;

function round2(n: number): number {
  if (n <= 0) return 0;
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
}

/** Hệ số thời gian và chi phí so với Chính Điện. */
const SHARE: Record<BuildingId, number> = {
  main_hall: 1,
  farm: 0.5,
  lumber: 0.5,
  mine: 0.5,
  training: 0.5,
  clinic: 0.5,
  library: 0.5,
  wall: 0.5,
};

/** Thời gian nâng lên `level` (từ 2 trở đi), tính bằng giây. */
export function buildSeconds(building: BuildingId, level: number): number {
  return Math.round(90 * 2 ** (level - 2) * SHARE[building]);
}

/** Chi phí nâng lên `level`. Lương thực, gỗ và huyền thiết bằng nhau. */
export function buildCost(building: BuildingId, level: number): Resources {
  const each = round2(200 * 1.9 ** (level - 2) * SHARE[building]);
  return { food: each, wood: each, iron: each, silver: 0 };
}

/** Sản lượng mỗi giờ của một mỏ nhà. */
export function productionPerHour(level: number): number {
  return level <= 0 ? 0 : round2(600 * 1.35 ** (level - 1));
}

export const armySizePerLevel = 200;
export const clinicPerLevel = 500;
/** Mỗi cấp Sơn Môn tăng phòng thủ cho quân giữ nhà. */
export const wallDefensePerLevel = 0.03;
/** Mỗi cấp Tàng Kinh Các giảm chi phí tham ngộ. */
export const libraryDiscountPerLevel = 0.03;

export function maxArmies(mainHall: number): number {
  return unlocks.armies.filter((level) => mainHall >= level).length;
}
