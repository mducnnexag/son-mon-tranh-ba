/** Lực lượng cho hoạt động: trận tính nhanh, ma đầu, quân máy, áp tiêu. */
import { BRANCHES, heroes as heroSpecs, type EnemyDef, type HeroId, type Modifiers, type Troops } from "@smtb/config";
import { checkDeparture, dispatch, equip, prepareArmy, takeForce } from "./armies.ts";
import { leaderless } from "./battles.ts";
import { simulateBattle } from "./combat.ts";
import type { GameCore, Player, VirtualResult, VirtualSide } from "./contract.ts";
import type { Game } from "./game.ts";
import { addModifiers } from "./modifiers.ts";
import { fail } from "./rules.ts";
import { troopId } from "./troops.ts";

export function sideOf(player: Player, heroes: HeroId[], troops: Troops, extra?: Modifiers): VirtualSide {
  return { name: player.name, sect: player.sect, heroes: equip(player, heroes), troops: { ...troops }, ...(extra && { extra }) };
}

export function enemySide(name: string, enemy: EnemyDef): VirtualSide {
  const troops: Troops = {};
  for (const branch of BRANCHES) if (enemy.troops[branch]) troops[troopId(branch, enemy.tier)] = enemy.troops[branch];
  const { hero, heroLevel, techniques = [] } = enemy;
  // Không có hiệp khách thì vẫn mạnh như có chủ tướng cấp đó.
  const extra = addModifiers(enemy.extra, hero ? undefined : leaderless(heroLevel));
  return { name, sect: hero ? heroSpecs[hero].sect : null, heroes: hero ? [{ id: hero, level: heroLevel, techniques }] : [], troops, extra };
}

export function simulate(me: VirtualSide, foe: VirtualSide): VirtualResult {
  return simulateBattle(me, foe);
}

export function spawnBoss(game: Game, { level, hp, endsAt, near }: Parameters<GameCore["spawnBoss"]>[0]): string {
  const { mapSize } = game.state.world;
  const spread = mapSize / 4;
  const center = near ?? { x: mapSize / 2 + (game.random() - 0.5) * 2 * spread, y: mapSize / 2 + (game.random() - 0.5) * 2 * spread };
  const at = game.freeCellNear(center.x, center.y, mapSize) ?? fail("bad_place");
  const id = game.newId("m");
  game.addObject({ id, kind: "boss", level, ...at, hp, maxHp: hp, endsAt });
  game.timers.set(`boss:${id}`, endsAt);
  return id;
}

export function launchNpcArmy(game: Game, { from, target, troops, heroLevel, tag }: Parameters<GameCore["launchNpcArmy"]>[0]): string {
  const to = game.targetPoint(target) ?? fail("target_gone");
  const army = prepareArmy(game, { owner: null, mode: "attack", heroLevel, troops, target, from, to, extra: tag === undefined ? {} : { tag } });
  dispatch(game, army);
  return army.id;
}

/** Tốc độ của đoàn lấy theo hạng hàng trong `escort.tiers`, để sau khi bị chặn đường đi tiếp vẫn đúng tốc độ. */
export function launchEscort(game: Game, { player: id, tier, silver, post, heroes, troops }: Parameters<GameCore["launchEscort"]>[0]): string {
  const player = game.player(id);
  const at = game.state.objects.get(post);
  if (at?.kind !== "post") fail("bad_target");
  checkDeparture(game, player, heroes, troops);
  const army = prepareArmy(game, {
    owner: id,
    mode: "escort",
    heroes,
    heroLevel: player.heroes[heroes[0]!]!.level,
    troops,
    target: { kind: "post", id: post },
    from: player,
    to: at,
    extra: { escort: { tier, silver, post } },
  });
  takeForce(game, player, heroes, troops);
  dispatch(game, army);
  return army.id;
}
