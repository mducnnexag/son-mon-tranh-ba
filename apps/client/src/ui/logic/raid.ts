/** Đánh một sơn môn thì được gì và mất gì, theo chênh lệch lực chiến. */
import { combat, raid, type SectId } from "@smtb/config";

export type RaidOutlook = {
  /** Phần lợi phẩm còn hưởng, đã cộng thưởng truy nã và luật của Minh Giáo. */
  loot: number;
  fragment: boolean;
  infamy: number;
  /** `fair`: ngang sức. `weak`: kẻ yếu hơn. `bully`: quá yếu, đánh chỉ mất tiếng. */
  tier: "fair" | "weak" | "bully";
};

export function raidOutlook(input: { myPower: number; theirPower: number; sect: SectId; wanted: boolean }): RaidOutlook {
  const ratio = input.theirPower / Math.max(1, input.myPower);
  const index = raid.tiers.findIndex((t) => ratio >= t.ratio);
  const tier = raid.tiers[index]!;
  const minhGiao = input.sect === "minh_giao";
  return {
    loot: tier.loot * (1 + (input.wanted ? raid.wantedLootBonus : 0) + (minhGiao ? combat.minhGiaoLoot : 0)),
    fragment: tier.fragment,
    infamy: input.wanted ? 0 : Math.round(tier.infamy * (minhGiao ? combat.minhGiaoInfamy : 1)),
    tier: (["fair", "weak", "bully"] as const)[index]!,
  };
}

/** So sức một đạo với đối thủ. Chỉ để tham khảo, khắc chế và tuyệt kỹ còn làm đổi kết quả. */
export function odds(mine: number, theirs: number): "easy" | "even" | "hard" {
  const ratio = mine / Math.max(1, theirs);
  return ratio >= 1.3 ? "easy" : ratio >= 0.9 ? "even" : "hard";
}
