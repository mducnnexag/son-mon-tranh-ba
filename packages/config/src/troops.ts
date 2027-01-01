import type { BranchId, Resources, TroopId } from "./ids.ts";

export type TroopSpec = {
  branch: BranchId;
  tier: 1 | 2;
  attack: number;
  defense: number;
  seconds: number;
  cost: Resources;
  power: number;
};

function spec(branch: BranchId, tier: 1 | 2): TroopSpec {
  const second = tier === 2;
  const k = second ? 2 : 1;
  return {
    branch,
    tier,
    attack: second ? 1.35 : 1,
    defense: second ? 1.35 : 1,
    seconds: 6 * k,
    cost: { food: 10 * k, wood: 5 * k, iron: 5 * k, silver: 0 },
    power: second ? 18 : 10,
  };
}

export const troops: Record<TroopId, TroopSpec> = {
  guard1: spec("guard", 1),
  swift1: spec("swift", 1),
  ranged1: spec("ranged", 1),
  guard2: spec("guard", 2),
  swift2: spec("swift", 2),
  ranged2: spec("ranged", 2),
};

/** Nhánh này khắc nhánh nào. */
export const COUNTERS: Record<BranchId, BranchId> = { guard: "swift", swift: "ranged", ranged: "guard" };

export const army = {
  /** Ô mỗi giây. */
  baseSpeed: 0.25,
  /** Đạo toàn Khinh Công đi nhanh hơn chừng này; đạo trộn thì tính theo tỷ lệ. */
  swiftSpeedBonus: 0.15,
  loadPerTroop: 10,
  gatherPerHour: 12_000,
  /** Mỗi cấp Diễn Võ Trường trên cấp 1 giảm chừng này thời gian luyện. */
  trainingDiscountPerLevel: 0.04,
  maxTrainBatch: 2_000,
  healShare: 0.5,
  /** Chim câu do thám bay nhanh hơn quân. */
  scoutSpeed: 1.5,
} as const;
