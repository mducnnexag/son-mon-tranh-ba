/**
 * Gộp chỉ số của một đạo quân.
 *
 * - Cấp hiệp khách: chủ tướng tính đủ, phó tướng tính `hero.deputyShare`.
 * - Bị động và tuyệt kỹ: chỉ của chủ tướng (spec 4.5). `support` thì có hiệu lực cả khi làm phó tướng.
 * - Quan hệ giữa chủ tướng và phó tướng: cộng `bondEffects`.
 * - Võ công: của cả hai người đều có hiệu lực. Cùng một chiêu gắn cho hai người thì chỉ tính một lần,
 *   lấy bản hiệu quả hơn, để không cộng dồn cùng một chiêu.
 */
import {
  bondEffects,
  bondOf,
  hero as heroConfig,
  type HeroId,
  heroes as heroSpecs,
  type Modifiers,
  technique as techniqueConfig,
  type TechniqueId,
  techniques as techniqueSpecs,
} from "@smtb/config";

export type EquippedHero = { id: HeroId; level: number; techniques: readonly TechniqueId[] };

/** Cộng dồn `source × share` vào `target` (sửa tại chỗ). */
function accumulate(target: Modifiers, source: Modifiers | undefined, share = 1): void {
  for (const key in source) {
    const k = key as keyof Modifiers;
    target[k] = (target[k] ?? 0) + (source[k] ?? 0) * share;
  }
}

export function addModifiers(...sources: (Modifiers | undefined)[]): Modifiers {
  const total: Modifiers = {};
  for (const source of sources) accumulate(total, source);
  return total;
}

/** Phần hiệu quả của một chiêu khi gắn cho một hiệp khách: 1 nếu đúng phái. */
export function techniqueShare(hero: HeroId, technique: TechniqueId): number {
  return heroSpecs[hero].sect === techniqueSpecs[technique].sect ? 1 : techniqueConfig.foreignShare;
}

/** Phần do cấp hiệp khách. Quân của máy không có hiệp khách cụ thể thì dùng thẳng hàm này. */
export function levelModifiers(level: number, share = 1): Modifiers {
  return { damage: level * heroConfig.damagePerLevel * share, damageTaken: -level * heroConfig.toughnessPerLevel * share };
}

/** Chỉ số của đạo do các hiệp khách này dẫn. Người đầu tiên là chủ tướng. */
export function heroModifiers(heroes: readonly EquippedHero[]): Modifiers {
  const total: Modifiers = {};
  const shares = new Map<TechniqueId, number>();
  heroes.forEach((hero, i) => {
    accumulate(total, levelModifiers(hero.level, i === 0 ? 1 : heroConfig.deputyShare));
    if (i === 0) accumulate(total, heroSpecs[hero.id].passive);
    accumulate(total, heroSpecs[hero.id].support);
    for (const id of hero.techniques) shares.set(id, Math.max(shares.get(id) ?? 0, techniqueShare(hero.id, id)));
  });
  for (const [id, share] of shares) accumulate(total, techniqueSpecs[id].effect, share);
  const [leader, deputy] = heroes;
  const bond = leader && deputy ? bondOf(leader.id, deputy.id) : null;
  if (bond) accumulate(total, bondEffects[bond]);
  return total;
}

/** Chỉ số dùng trong giao tranh: hiệp khách, sĩ khí tỷ võ và phần cộng thêm của hoạt động. */
export function battleModifiers(side: { heroes: readonly EquippedHero[]; morale?: number; extra?: Modifiers }): Modifiers {
  return addModifiers(heroModifiers(side.heroes), side.morale ? { damage: side.morale } : undefined, side.extra);
}
