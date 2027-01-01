export const guild = {
  maxMembers: 25,
  nameLength: [3, 20],
  tagLength: [2, 4],
  createCost: 1_000,
  /** Giúp đỡ: mỗi lượt giảm phần này của thời gian xây, tối thiểu chừng này giây. */
  helpShare: 0.01,
  helpMinSec: 60,
  maxHelps: 10,
  rallyWaitSec: [120, 300],
  rallyMaxArmies: 3,
  /** Số đạo đồng minh tối đa đồn trú ở một sơn môn. */
  maxReinforcements: 4,
} as const;

export const chat = {
  maxLength: 200,
  minGapMs: 2_000,
  history: 50,
} as const;

export const relocate = { free: 2 } as const;
