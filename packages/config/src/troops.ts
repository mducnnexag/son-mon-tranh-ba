import type { BranchId, Resources, TroopId } from "./ids.ts";

export type TroopSpec = {
  branch: BranchId;
  tier: 1 | 2;
  attack: number;
  defense: number;
  seconds: number;
  cost: Resources;
  power: number;
  /** Sức mang của mỗi người. */
  load: number;
};

function spec(branch: BranchId, tier: 1 | 2): TroopSpec {
  const second = tier === 2;
  const k = second ? 2 : 1;
  if (branch === "siege") {
    return {
      branch,
      tier,
      attack: second ? 0.8 : 0.6,
      defense: second ? 1.1 : 0.8,
      seconds: 8 * k,
      cost: { food: 6 * k, wood: 12 * k, iron: 8 * k, silver: 0 },
      power: second ? 15 : 8,
      load: 25,
    };
  }
  return {
    branch,
    tier,
    attack: second ? 1.35 : 1,
    defense: second ? 1.35 : 1,
    seconds: 6 * k,
    cost: { food: 10 * k, wood: 5 * k, iron: 5 * k, silver: 0 },
    power: second ? 18 : 10,
    load: 10,
  };
}

export const troops: Record<TroopId, TroopSpec> = {
  guard1: spec("guard", 1),
  swift1: spec("swift", 1),
  ranged1: spec("ranged", 1),
  siege1: spec("siege", 1),
  guard2: spec("guard", 2),
  swift2: spec("swift", 2),
  ranged2: spec("ranged", 2),
  siege2: spec("siege", 2),
};

/** Nhánh này khắc nhánh nào. Cơ Quan không khắc ai và không bị ai khắc. */
export const COUNTERS: Record<BranchId, BranchId | null> = { guard: "swift", swift: "ranged", ranged: "guard", siege: null };

export const army = {
  /** Ô mỗi giây. */
  baseSpeed: 0.25,
  /** Đạo toàn Khinh Công đi nhanh hơn chừng này; đạo trộn thì tính theo tỷ lệ. */
  swiftSpeedBonus: 0.15,
  /** Đạo toàn Cơ Quan đi chậm hơn chừng này; đạo trộn thì tính theo tỷ lệ. */
  siegeSlow: 0.25,
  /** Phần Cơ Quan trong đạo × số này = phần tác dụng của Sơn Môn bị bỏ qua, tối đa 1. */
  siegeWallBreak: 4,
  gatherPerHour: 12_000,
  /** Mỗi cấp Diễn Võ Trường trên cấp 1 giảm chừng này thời gian luyện. */
  trainingDiscountPerLevel: 0.04,
  maxTrainBatch: 2_000,
  healShare: 0.5,
  /** Chim câu do thám bay nhanh hơn quân. */
  scoutSpeed: 1.5,
} as const;
