/** Ước lượng thế trận để gợi ý trước khi đánh. Kết quả thật do máy chủ tính. */
import { BRANCHES, combat, COUNTERS, type BranchId, type EnemyDef, type Modifiers, type Troops, TROOPS, troops as specs } from "@smtb/config";
import { branchShares, countTroops, heroModifiers, type EquippedHero } from "@smtb/sim/shared";

/** Hệ số khắc trung bình của bên `a` khi đánh bên `b`, theo tỷ lệ từng nhánh ở hai bên. */
export function counterFactor(a: Troops, b: Troops): number {
  const [mine, theirs] = [branchShares(a), branchShares(b)];
  let factor = 0;
  for (const x of BRANCHES)
    for (const y of BRANCHES) factor += mine[x] * theirs[y] * (COUNTERS[x] === y ? combat.counter : COUNTERS[y] === x ? combat.countered : 1);
  return factor || 1;
}

export type Side = { troops: Troops; heroes: readonly EquippedHero[]; extra?: Modifiers };

function quality(troops: Troops): number {
  const total = countTroops(troops);
  return total ? TROOPS.reduce((s, t) => s + (troops[t] ?? 0) * specs[t].attack * specs[t].defense, 0) / total : 1;
}

/** Sức đánh so với sức chịu, gồm cấp hiệp khách, võ công và chỉ số theo nhánh của địch. */
function strength(side: Side, foe: Side): number {
  const own = heroModifiers(side.heroes);
  const add = (key: keyof Modifiers) => (own[key] ?? 0) + (side.extra?.[key] ?? 0);
  const shares = branchShares(foe.troops);
  const damage = 1 + add("damage") + shares.guard * add("damageVsGuard") + shares.swift * add("damageVsSwift") + shares.ranged * add("damageVsRanged");
  return (quality(side.troops) * counterFactor(side.troops, foe.troops) * damage) / Math.max(combat.minDamageTaken, 1 + add("damageTaken"));
}

/**
 * Tỷ số sức mạnh: trên 1 là bên mình thắng. Rút từ công thức giao tranh: với sát thương tỷ lệ √(quân hiện tại × quân đầu trận),
 * bên thắng là bên có (quân mình ÷ quân địch)² × (sức mình ÷ sức địch) lớn hơn 1.
 */
export function ratio(me: Side, foe: Side): number {
  const mine = countTroops(me.troops);
  const theirs = countTroops(foe.troops);
  if (!mine) return 0;
  if (!theirs) return Infinity;
  return (mine / theirs) * Math.sqrt(strength(me, foe) / strength(foe, me));
}

/** Phần quân còn lại của bên thắng, cùng cách rút với `ratio`. */
export const expectedLeft = (r: number): number => (r <= 1 ? 0 : (1 - 1 / r ** 2) ** (2 / 3));

export type Odds = "easy" | "even" | "hard" | "deadly";
export const oddsOf = (r: number): Odds => (r >= 1.25 ? "easy" : r >= 1.03 ? "even" : r >= 0.8 ? "hard" : "deadly");

/** Đối thủ dựng sẵn thành một bên giao chiến. */
export function enemyAsSide(enemy: EnemyDef): Side {
  const troops: Troops = {};
  for (const b of BRANCHES) if (enemy.troops[b]) troops[`${b}${enemy.tier}`] = enemy.troops[b];
  return {
    troops,
    heroes: enemy.hero ? [{ id: enemy.hero, level: enemy.heroLevel, techniques: enemy.techniques ?? [] }] : [],
    ...(enemy.extra && { extra: enemy.extra }),
  };
}

export const branchOrder = (troops: Troops): BranchId[] => {
  const shares = branchShares(troops);
  return [...BRANCHES].sort((a, b) => shares[b] - shares[a]);
};
