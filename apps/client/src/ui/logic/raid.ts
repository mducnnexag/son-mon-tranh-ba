/** Đánh một sơn môn thì được gì và mất gì, theo chênh lệch lực chiến. */
import { combat, npc, raid, raidRatio, type SectId } from "@smtb/config";

export type RaidOutlook = {
  /** Phần lợi phẩm còn hưởng so với một trận ngang sức, đã cộng thưởng truy nã và luật của Minh Giáo. */
  loot: number;
  /** Phần tài nguyên lấy được trong kho, không tính phần Mật Khố đã giấu. */
  share: number;
  fragment: boolean;
  infamy: number;
  /** `fair`: ngang sức. `weak`: kẻ yếu hơn. `bully`: quá yếu, đánh chỉ mất tiếng. */
  tier: "fair" | "weak" | "bully";
};

export function raidOutlook(
  mine: { level: number; power: number; sect: SectId },
  theirs: { npc: boolean; level: number; power: number; wanted: boolean },
): RaidOutlook {
  const ratio = raidRatio(theirs, mine);
  const index = raid.tiers.findIndex((t) => ratio >= t.ratio);
  const tier = raid.tiers[index]!;
  const minhGiao = mine.sect === "minh_giao";
  const loot = tier.loot * (1 + (theirs.wanted ? raid.wantedLootBonus : 0) + (minhGiao ? combat.minhGiaoLoot : 0));
  const infamy = tier.infamy * (minhGiao ? combat.minhGiaoInfamy : 1) * (theirs.npc ? npc.infamyShare : 1);
  return { loot, share: loot * raid.share, fragment: tier.fragment, infamy: theirs.wanted ? 0 : Math.round(infamy), tier: (["fair", "weak", "bully"] as const)[index]! };
}

/** Lực chiến gấp chừng này thì một mình khó thắng, nên rủ thêm người. */
export const STRONG = 1.2;

/** So sức một đạo với đối thủ. Chỉ để tham khảo, khắc chế và tuyệt kỹ còn làm đổi kết quả. */
export function odds(mine: number, theirs: number): "easy" | "even" | "hard" {
  const ratio = mine / Math.max(1, theirs);
  return ratio >= 1.3 ? "easy" : ratio >= 0.9 ? "even" : "hard";
}
