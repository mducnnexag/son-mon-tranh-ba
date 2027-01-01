import type { HeroId } from "../ids.ts";
import type { Reward } from "./types.ts";

// ───────────── Lôi Đài ─────────────

export const duel = {
  /** Sức đánh của hiệp khách cấp 1, và phần cộng thêm mỗi cấp. */
  base: 100,
  perLevel: 6,
  /** Mỗi võ công gắn đúng phái. Khác phái thì nhân `technique.foreignShare`. */
  perTechnique: 12,
  /** Phong độ trong ngày: lệch ngẫu nhiên tối đa chừng này, để hai người ngang nhau vẫn phân được thắng thua. */
  luck: 0.04,
} as const;

/** Chỉ thách được người đứng trên mình trong khoảng này: hạng × phần này, hoặc hơn `arenaMinReach` bậc. */
export const arenaReach = 0.6;
export const arenaMinReach = 6;

export const ARENA_REWARDS: { win: Reward; loss: Reward; firstWin: Reward } = {
  win: { res: { silver: 70 }, xp: 130 },
  loss: { res: { silver: 20 }, xp: 60 },
  /** Cộng thêm cho trận thắng đầu tiên trong ngày. */
  firstWin: { items: { token: 1 } },
};

/** Môn phái máy, và người chưa xếp đội hình, ra thế quen tay của phái mình (`sects[...].stance`) nhiều hơn hai thế kia. */
export const sectStanceChance = 0.55;

/** Sức đánh một hiệp, trước khi xét thế. */
export function duelStrength(hero: { id: HeroId; level: number }, techniqueShares: number): number {
  return duel.base + duel.perLevel * (hero.level - 1) + duel.perTechnique * techniqueShares;
}

// ───────────── Ma Đầu ─────────────

/**
 * Máu = tổng cỡ đạo của người chơi còn hoạt động × `share`, không dưới `min`. Một đạo đầy cùng cấp bào được chừng
 * 0,6 lần quân số của mình rồi tan, đạo Nội Môn thì hơn gấp đôi; nửa số người tới đánh thì mỗi người đi một hai chuyến.
 */
export const bossHp = { share: 0.5, secondTier: 2, min: 450, activeMs: 24 * 3_600_000 } as const;

/** Ai đánh trúng cũng có phần. Không hạ được thì tài nguyên và kinh nghiệm còn một nửa, không có vật phẩm. */
export const BOSS_REWARD: Reward = { res: { food: 250, wood: 250, iron: 250, silver: 120 }, xp: 300, items: { speed_5m: 2, token: 1 } };
export const bossEscapedShare = 0.5;

/** Thưởng thêm theo hạng sát thương. `to` là hạng cuối của bậc. */
export const BOSS_RANKS: { to: number; reward: Reward }[] = [
  { to: 1, reward: { items: { fragment_any: 2, speed_1h: 1, xp_big: 1, token: 1 } } },
  { to: 3, reward: { items: { fragment_any: 1, speed_1h: 1, xp_small: 4 } } },
  { to: 10, reward: { items: { speed_5m: 3, xp_small: 3 } } },
  { to: 30, reward: { items: { xp_small: 2 } } },
];

// ───────────── Áp Tiêu ─────────────

/** Ngoài ngân lượng tính theo `escort.tiers`, tới nơi còn được thêm. */
export const ESCORT_BONUS: Reward[] = [
  { xp: 90 },
  { xp: 160, items: { speed_5m: 1 } },
  { xp: 260, items: { speed_5m: 3 } },
];

// ───────────── Thủ Sơn ─────────────

export const defense = {
  /** Đợt đầu tới sau khi mở chừng này. */
  prepareMs: 60_000,
  /** Quân mỗi đợt = phần này × cỡ đạo của chủ nhà × (1 + `perMember` × số người còn lại trong bang). */
  waves: [0.25, 0.4, 0.55, 0.75, 0.95, 1.2, 1.4, 1.65],
  perMember: 0.25,
  /** Sơn môn chỉ chứa được bốn đạo đồn trú, nên đông hơn nữa thì quân kéo tới cũng không đông thêm. */
  maxMembersCounted: 4,
  /** Đẩy lui mỗi đợt được chừng này điểm, tổng là 100. */
  points: [5, 7, 9, 11, 13, 15, 18, 22],
  /** Khoảng cách nơi quân xuất phát, tính bằng ô. */
  distance: 14,
  /** Sau đợt cuối, chờ tối đa chừng này rồi kết thúc. */
  timeoutMs: 15 * 60_000,
} as const;

/** Cả bang cùng nhận: phần cơ bản nhân số điểm ÷ 100, cộng quà của mọi mốc đã qua. */
export const DEFENSE_REWARD: Reward = { res: { food: 900, wood: 900, iron: 900, silver: 400 }, xp: 700 };
export const DEFENSE_MILESTONES: { points: number; reward: Reward }[] = [
  { points: 30, reward: { items: { speed_5m: 4 } } },
  { points: 60, reward: { items: { speed_1h: 2, xp_small: 3, token: 1 } } },
  { points: 100, reward: { items: { fragment_any: 2, xp_big: 1, token: 1 } } },
];

// ───────────── Quần Hùng Bảng ─────────────

/** Cách tính điểm từng chủ đề. */
export const contestPoints = {
  /** Mỗi đơn vị tài nguyên chở về. */
  gather: 1,
  /** Nhân với cấp sơn tặc. */
  bandit: 10,
  /** Nhân với lực chiến của đệ tử luyện xong. */
  train: 1,
  /** Mỗi trận cướp thắng, và mỗi đơn vị lợi phẩm. */
  raid: 500,
  raidLoot: 1,
  /** Nhân với cấp công trình vừa xong. */
  build: 10,
  /** Mỗi mảnh tàn quyển, và mỗi võ công tham ngộ xong. */
  fragment: 100,
  learn: 300,
} as const;

/** Theo thứ tự của `contest.rewardRanks`: hạng 1, 2, 3, tới 10, tới 30. */
export const CONTEST_REWARDS: Reward[] = [
  { res: { silver: 900 }, items: { fragment_any: 2, speed_1h: 3, xp_big: 1, token: 4 } },
  { res: { silver: 700 }, items: { fragment_any: 1, speed_1h: 2, xp_big: 1, token: 3 } },
  { res: { silver: 550 }, items: { fragment_any: 1, speed_1h: 1, xp_small: 4, token: 2 } },
  { res: { silver: 350 }, items: { speed_1h: 1, xp_small: 3, token: 1 } },
  { res: { silver: 200 }, items: { speed_5m: 4, xp_small: 2, token: 1 } },
];
