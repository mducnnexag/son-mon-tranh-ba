/**
 * Việc nhà: hiệp khách đang rảnh giúp Dược Lư, xưởng mộc và chim câu. Trình duyệt dùng chung để ước tính cho khớp.
 *
 * "Rảnh" là không dẫn quân; người đang trấn giữ sơn môn vẫn tính là rảnh. Nhiều người cùng việc thì lấy người giỏi nhất.
 */
import {
  type BuildingId,
  buildSeconds,
  healSeconds,
  type HeroId,
  heroes as heroSpecs,
  type Modifiers,
  sectRules,
  type SectId,
  type StructureId,
  type Troops,
} from "@smtb/config";

export function bestOf(heroes: readonly HeroId[], key: keyof Modifiers): number {
  let best = 0;
  for (const id of heroes) best = Math.max(best, heroSpecs[id].passive?.[key] ?? 0);
  return best;
}

/** Thời gian chữa, tính cả luật của Nga Mi và người giúp việc ở Dược Lư. */
export function healMs(sect: SectId, idle: readonly HeroId[], troops: Troops, training: number): number {
  const speed = 1 + (sect === "nga_mi" ? sectRules.nga_mi.healSpeed : 0) + bestOf(idle, "healSpeed");
  return Math.ceil((healSeconds(troops, training) * 1000) / speed);
}

/** Thời gian nâng công trình lên `level`. Chốt lúc bắt đầu xây. */
export function buildMs(idle: readonly HeroId[], building: BuildingId, level: number): number {
  return Math.ceil((buildSeconds(building, level) * 1000) / (1 + bestOf(idle, "buildSpeed")));
}

/** Số bẫy và tháp đặt được cùng lúc. Người giỏi bẫy tính ngay khi có trong tay, dù đang đi đâu. */
export function structureLimit(sect: SectId, owned: readonly HeroId[]): Record<StructureId, number> {
  const base: Record<StructureId, number> = sect === "mac_gia" ? sectRules.mac_gia.structures : { trap: 0, tower: 0 };
  return { trap: base.trap + bestOf(owned, "extraTraps"), tower: base.tower };
}
