export const combat = {
  /** Hệ số sát thương mỗi giây. Hai đạo ngang sức đánh khoảng 2 tới 3 phút, hiệp khách càng cao càng nhanh. */
  k: 0.0115,
  /** Đánh nhánh mình khắc thì gây thêm, đánh nhánh khắc mình thì gây ít hơn. Gộp lại bằng đông hơn khoảng 19%. */
  counter: 1.2,
  countered: 0.85,
  /** Mỗi đạo địch thứ hai trở đi cộng thêm sát thương, tối đa `surroundMax`. */
  surround: 0.05,
  surroundMax: 0.15,
  /** Đạo nhỏ hơn phần này của quân bị vây thì không tính là vây, để không ai dùng đạo một người làm mồi. */
  surroundMinShare: 0.1,
  /** Nộ đầy ở 100: tăng theo giây và theo phần quân bị mất. */
  ragePerSec: 2.6,
  ragePerLostShare: 120,
  backstabSec: 20,
  /** Góc lệch tối đa so với sau lưng mục tiêu. */
  backstabDeg: 60,
  /** Dù cộng dồn bao nhiêu chỉ số giảm, vẫn phải nhận ít nhất phần này của sát thương. */
  minDamageTaken: 0.25,
  /** Khoảng cách để hai bên chạm nhau, tính bằng ô. */
  reach: 1.5,
  /** Phần bị thương trong số quân mất, còn lại là tử vong. */
  woundedHome: 0.95,
  woundedField: 0.85,
  /** Ma Đầu chỉ đánh ngã, không giết ai. Hết trận, phần này của số người ngã tự đứng dậy theo quân về. */
  bossStandUp: 0.9,
  /** Luật tạm của Hoa Sơn. */
  hoaSonMorale: 0.1,
  hoaSonMoraleMs: 10 * 60_000,
  /** Thiếu Lâm giữ nhà: phần quân ban đầu hồi lại mỗi giây, lấy từ số bị thương. */
  thieuLamRegen: 0.0005,
  minhGiaoLoot: 0.2,
  minhGiaoInfamy: 1.5,
} as const;

export const raid = {
  /** Phần tài nguyên ngoài Mật Khố bị lấy mỗi lần. */
  share: 0.3,
  /** Từ hệ số chênh lệch lớn tới nhỏ (lực chiến thủ ÷ công). */
  tiers: [
    { ratio: 0.8, loot: 1, fragment: true, infamy: 8 },
    { ratio: 0.5, loot: 0.5, fragment: true, infamy: 16 },
    { ratio: 0, loot: 0, fragment: false, infamy: 32 },
  ],
  gathererInfamy: 2,
  /** Từ mốc này trở lên là bị truy nã. */
  wantedAt: 50,
  wantedLootBonus: 0.1,
  infamyMax: 100,
  infamyDecayPerHour: 1,
  /** Cùng một cặp: từ lần thứ này trong 24 giờ thì hết tàn quyển. */
  sameVictimLimit: 3,
  newbieShieldMs: 8 * 3_600_000,
  newbieShieldMaxLevel: 4,
  raidedShieldMs: 4 * 3_600_000,
} as const;

export const fragment = {
  raidChance: 0.6,
  /** Trượt chừng này lần liên tiếp thì lần sau chắc chắn nhận. */
  raidPity: 2,
  fieldChance: 0.15,
  banditChance: 0.02,
} as const;

/** Sơn tặc cấp `level`: quân số, bậc và phần thưởng. */
export function bandit(level: number) {
  return {
    // Chừng 1/4 tới 1/2 một đạo đầy của người ở Chính Điện cùng cấp.
    troops: 60 + 10 * level ** 2,
    tier: (level >= 7 ? 2 : 1) as 1 | 2,
    heroLevel: level,
    xp: Math.round(45 * 1.3 ** (level - 1)),
    loot: {
      food: Math.round(260 * 1.45 ** (level - 1)),
      wood: Math.round(260 * 1.45 ** (level - 1)),
      iron: Math.round(160 * 1.45 ** (level - 1)),
      silver: Math.round(150 * 1.4 ** (level - 1)),
    },
  };
}

/** Lực chiến của phần không phải quân. */
export const power = { perBuildingLevel: 80 } as const;
