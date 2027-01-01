/** Hiệp khách dẫn quân: chỉ số gộp và sức của đạo, tính từ những gì người chơi đang có. */
import type { HeroId, Modifiers, Troops } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { armyPower, heroModifiers, type EquippedHero } from "@smtb/sim/shared";
import type { Side } from "./activities/odds.ts";
import { mostTroops } from "./logic/force.ts";

type Roster = Pick<PlayerView, "heroes">;
export function equipped(player: Roster, ids: readonly HeroId[]): EquippedHero[] {
  return ids.flatMap((id) => {
    const hero = player.heroes.find((h) => h.id === id);
    return hero ? [{ id, level: hero.level, techniques: Object.values(hero.slots) }] : [];
  });
}
export const leadModifiers = (player: Roster, ids: readonly HeroId[]): Modifiers => heroModifiers(equipped(player, ids));
export const forcePower = (player: Roster, ids: readonly HeroId[], troops: Troops): number => armyPower(troops, equipped(player, ids));

/** Hiệp khách đang ở nhà, cấp cao đứng trước. */
export const freeHeroes = (player: PlayerView): HeroId[] => player.heroes.filter((h) => !h.armyId).sort((a, b) => b.level - a.level).map((h) => h.id);

/** Đạo mạnh nhất gom được lúc này. */
export function bestSide(player: PlayerView): Side {
  return { troops: mostTroops(player.troops, player.armySize), heroes: equipped(player, freeHeroes(player).slice(0, 2)), sect: player.sect };
}
