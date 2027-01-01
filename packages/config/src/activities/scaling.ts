import { RESOURCES } from "../ids.ts";
import type { Objective, Reward } from "./types.ts";

/** Mỗi cấp Chính Điện nhân phần thưởng lên chừng này. Vật phẩm, mảnh và ác danh giữ nguyên, trừ thẻ tăng tốc. */
const GROWTH = { food: 1.45, wood: 1.45, iron: 1.45, silver: 1.28, xp: 1.22 } as const;

/** Thẻ tăng tốc viết cho Chính Điện cấp 6. Cấp thấp thì một lần nâng chỉ mất vài phút nên nhận ít thẻ hơn. */
const CARD_LEVEL = 6;
/** Trước cấp này mỗi thẻ một giờ đổi thành một thẻ năm phút. */
const HOUR_CARD_FROM = 5;

function neat(n: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.round(n / unit) * unit;
}

/**
 * Phần thưởng của nhiệm vụ ngày, giang hồ, kỳ ngộ, bí cảnh, lôi đài, ma đầu, Thủ Sơn và bảng đua viết cho cấp 1,
 * rồi nhân theo cấp Chính Điện của người nhận. Giao diện gọi cùng hàm này để hiện đúng số.
 */
export function scaledReward(reward: Reward, mainHall: number, share = 1): Reward {
  const at = (base: number, growth: number) => neat(base * growth ** (mainHall - 1) * share);
  const result: Reward = { ...reward };
  if (reward.res) {
    result.res = {};
    for (const id of RESOURCES) {
      const base = reward.res[id];
      if (base) result.res[id] = at(base, GROWTH[id]);
    }
  }
  if (reward.xp) result.xp = at(reward.xp, GROWTH.xp);
  const { speed_5m = 0, speed_1h = 0, ...others } = reward.items ?? {};
  if (speed_5m + speed_1h > 0) {
    const early = mainHall < HOUR_CARD_FROM;
    const small = Math.ceil(((speed_5m + (early ? speed_1h : 0)) * mainHall) / CARD_LEVEL);
    result.items = { ...others, ...(small > 0 && { speed_5m: small }), ...(!early && speed_1h > 0 && { speed_1h }) };
  }
  return result;
}

/** Số cần đạt của nhiệm vụ ngày và nhiệm vụ giang hồ, tính lúc nhận. */
export function scaledGoal(count: number, scale: number, mainHall: number): number {
  return neat(count * (1 + scale * (mainHall - 1)));
}

/** Mốc hoàn thành của một điều kiện. */
export function goalOf(objective: Objective): number {
  if (objective.kind === "count") return objective.count;
  switch (objective.what) {
    case "building":
    case "hero_level":
      return objective.level;
    case "campaign":
      return objective.stage;
    case "guild":
    case "tracking":
      return 1;
    default:
      return objective.count;
  }
}
