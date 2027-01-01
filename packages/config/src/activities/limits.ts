/** Giới hạn và nhịp của các hoạt động. Nội dung từng nhiệm vụ, kỳ ngộ, ải nằm ở các file bên cạnh. */
export const daily = {
  /** Số nhiệm vụ mỗi ngày. */
  count: 6,
  /** Mốc điểm của ba rương. */
  chests: [40, 80, 120],
} as const;

export const bounty = { slots: 3, refreshMs: 4 * 3_600_000, maxActive: 2 } as const;

export const encounter = {
  /** Xác suất gặp sau mỗi lần diệt sơn tặc, thu thập xong hoặc do thám xong. */
  chance: 0.18,
  perDay: 6,
  maxPending: 3,
  expiresMs: 12 * 3_600_000,
} as const;

export const boss = {
  /** Xuất hiện theo giờ giang hồ trong ngày, mỗi lần kéo dài `durationMs`. */
  hours: [4, 12, 20],
  durationMs: 45 * 60_000,
  /** Nhắc trước khi xuất hiện. */
  noticeMs: 10 * 60_000,
} as const;

export const arena = {
  attemptsPerDay: 5,
  heroes: 3,
  rounds: 3,
  /** Thế khắc nhau cộng hoặc trừ chừng này sức đánh. */
  stanceBonus: 0.25,
  /** Số đối thủ gợi ý mỗi lần. */
  offers: 4,
} as const;

export const campaign = { chapters: 3, stagesPerChapter: 8, sweepsPerDay: 10 } as const;

export const dungeon = {
  runsPerDay: 2,
  floors: 12,
  boonOffers: 3,
  /** Quân ảo = cỡ đạo theo Chính Điện, không tốn quân thật. */
  healBetweenFloors: 0.1,
} as const;

export const escort = {
  perDay: 3,
  /** Ba hạng hàng: bạc nhận khi tới nơi (nhân cấp Chính Điện), và quân tối thiểu theo phần cỡ đạo. */
  tiers: [
    { silverPerLevel: 120, minArmyShare: 0.2, speed: 0.9 },
    { silverPerLevel: 240, minArmyShare: 0.4, speed: 0.8 },
    { silverPerLevel: 480, minArmyShare: 0.6, speed: 0.7 },
  ],
  /** Kẻ cướp lấy được phần này, chủ hàng còn giữ phần `consolation`. */
  robbedShare: 0.6,
  consolation: 0.2,
} as const;

export const guildDefense = { waves: 8, waveGapMs: 90_000, perDay: 1, minMembers: 1 } as const;

/**
 * Toán sơn tặc tới gõ cổng người đang cần một trận giữ nhà cho nhiệm vụ. Chúng chỉ thử sức: khiên không cản, mà thắng
 * cũng không lấy gì.
 */
export const visitors = {
  /** Từ lúc nhận việc tới lúc chúng lên đường, và khoảng cách giữa hai lần nếu lần trước chưa giữ được. */
  firstMs: 75_000,
  againMs: 5 * 60_000,
  /** Xuất phát cách sơn môn chừng này ô: đi chưa đầy một phút. */
  distance: 14,
  /** Số quân so với quân đang ở nhà, và trần. Nhà ít người hơn `minHome` thì chúng chờ. */
  share: 0.35,
  most: 120,
  minHome: 30,
  /** Lần cuối chủ nhà làm gì đó đã lâu hơn chừng này thì coi như đi vắng, đợi về rồi mới tới. */
  presentMs: 5 * 60_000,
} as const;

/** Quần Hùng Bảng: mỗi ngày một mục tiêu, xoay vòng. */
export const contest = {
  boards: ["gather", "bandit", "train", "raid", "build", "fragment"],
  rewardRanks: [1, 2, 3, 10, 30],
} as const;
export type ContestBoard = (typeof contest.boards)[number];
