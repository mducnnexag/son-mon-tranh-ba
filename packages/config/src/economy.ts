import { RESOURCES, TROOPS, type BuildingId, type ResourceId, type Resources, type TroopId, type Troops } from "./ids.ts";
import { army, troops as troopSpecs } from "./troops.ts";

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
  /** Cấp Chính Điện để năm hiệp khách của phái lần lượt gia nhập, theo thứ tự trong `SECT_HEROES`. */
  heroes: [1, 3, 5, 7, 9],
  guild: 3,
  rally: 5,
  /** Số đạo quân: 1, rồi 2, rồi 3. */
  armies: [1, 4, 8],
  /** Cấp Diễn Võ Trường để luyện bậc Nội Môn. */
  secondTier: 6,
  /** Cấp Diễn Võ Trường để chế Cơ Quan. */
  siege: 4,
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

/**
 * Số giây nâng Chính Điện lên cấp 2, 3, … 10. Hai cấp đầu xong ngay trong buổi chơi đầu tiên, rồi chậm dần:
 * cấp 4 trong buổi đầu, cấp 6 trong ngày đầu, cấp 10 khoảng cuối ngày thứ hai nếu chơi siêng.
 */
const MAIN_HALL_SECONDS = [60, 360, 1_800, 5_400, 10_800, 19_800, 32_400, 46_800, 64_800];

/** Thời gian nâng lên `level` (từ 2 trở đi), tính bằng giây. */
export function buildSeconds(building: BuildingId, level: number): number {
  return Math.round(MAIN_HALL_SECONDS[level - 2]! * SHARE[building]);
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

/** Thời gian luyện, tính bằng giây. */
export function trainSeconds(troop: TroopId, count: number, training: number): number {
  return troopSpecs[troop].seconds * count * (1 - army.trainingDiscountPerLevel * Math.max(0, training - 1));
}

export function trainCost(troop: TroopId, count: number): Resources {
  return troopsCost({ [troop]: count }, 1);
}

/** Thời gian chữa, tính bằng giây: một phần của thời gian luyện mới cùng số quân. */
export function healSeconds(troops: Troops, training: number): number {
  return TROOPS.reduce((sum, id) => sum + trainSeconds(id, troops[id] ?? 0, training), 0) * army.healShare;
}

export function healCost(troops: Troops): Resources {
  return troopsCost(troops, army.healShare);
}

function troopsCost(troops: Troops, share: number): Resources {
  const cost: Resources = { food: 0, wood: 0, iron: 0, silver: 0 };
  for (const id of TROOPS) for (const key of RESOURCES) cost[key] += troopSpecs[id].cost[key] * (troops[id] ?? 0);
  for (const key of RESOURCES) cost[key] = Math.ceil(cost[key] * share);
  return cost;
}

/** Kinh nghiệm cho mỗi quân địch bị loại khỏi trận, chia đều cho hiệp khách tham gia. Sơn tặc có số riêng. */
export const xpPerEnemyLost = 0.4;
