/** Hai hoạt động đánh bằng quân ảo: Hành Tẩu Giang Hồ và Bí Cảnh. */
import {
  type BoonDef,
  boonMaxCopies,
  BOONS,
  campaignStars,
  dungeon,
  dungeonChest,
  dungeonLossShare,
  DUNGEON_RECORDS,
  floorEnemy,
  FLOORS,
  type HeroId,
  type Modifiers,
  STAGES,
  type Troops,
  TROOPS,
  troops as troopSpecs,
  unlocks,
} from "@smtb/config";
import type { GameCore, Player } from "../contract.ts";
import { countTroops, fail, type Handlers, mergeRewards, requireHall, sample, scaledFor } from "./shared.ts";
import type { ActivityState } from "./state.ts";

type Run = NonNullable<ActivityState["dungeon"]["run"]>;

const boonDefs = new Map<string, BoonDef>(BOONS.map((def) => [def.id, def]));

/** Số sao theo phần quân còn lại. Thua thì không có sao nào. */
export function starsFor(won: boolean, leftShare: number): number {
  return won ? campaignStars.filter((mark) => leftShare >= mark).length : 0;
}

function boonModifiers(boons: readonly string[]): Modifiers {
  const total: Modifiers = {};
  for (const id of boons) {
    for (const [key, value] of Object.entries(boonDefs.get(id)?.effect ?? {}) as ["damage", number][]) total[key] = (total[key] ?? 0) + value;
  }
  return total;
}

/** Hồi một phần quân đã mất, theo đúng đội hình lúc vào hang. */
function recover(run: Run, amount: (missing: number, start: number) => number): void {
  for (const id of TROOPS) {
    const start = run.start[id] ?? 0;
    const missing = start - (run.troops[id] ?? 0);
    if (missing > 0) run.troops[id] = (run.troops[id] ?? 0) + Math.min(missing, Math.round(amount(missing, start)));
  }
}

function offerBoons(game: GameCore, run: Run): string[] {
  const copies = (id: string) => run.boons.filter((other) => other === id).length;
  const hurt = countTroops(run.troops) < run.initial;
  const open = BOONS.filter((def) => copies(def.id) < boonMaxCopies && (hurt || !def.heal));
  return sample(game, open, dungeon.boonOffers).map((def) => def.id);
}

/**
 * Quân ảo thì hiệp khách đang ở ngoài vẫn đánh được. Nhờ vậy người mới chỉ có một hiệp khách luôn có ải để đánh
 * trong lúc chờ đạo quân duy nhất trở về.
 */
function requireTrialForce(game: GameCore, player: Player, heroes: HeroId[], troops: Troops): void {
  if (heroes.length === 0 || new Set(heroes).size !== heroes.length || heroes.some((id) => !player.heroes[id])) fail("hero_unknown");
  const count = countTroops(troops);
  if (count <= 0) fail("army_empty");
  if (count > game.armySize(player.id)) fail("army_too_big");
  // Cũng chỉ gồm loại đệ tử mà Diễn Võ Trường đã luyện được.
  if (player.buildings.training < unlocks.secondTier && TROOPS.some((id) => (troops[id] ?? 0) > 0 && troopSpecs[id].tier === 2)) fail("requires_building");
}

export const trialCommands: Handlers = {
  "campaign.fight"(game, player, { stage: index, heroes, troops }) {
    requireHall(player, unlocks.campaign);
    const stage = STAGES[index] ?? fail("bad_target");
    const { stars } = player.act.campaign;
    if (index > stars.length) fail("not_done");
    requireHall(player, stage.minMainHall);
    requireTrialForce(game, player, heroes, troops);

    const { won, me, foe, left, log } = game.simulate(game.sideOf(player.id, heroes, troops), game.enemySide(stage.id, stage.enemy));
    const earned = starsFor(won, countTroops(left) / countTroops(troops));
    const before = stars[index] ?? 0;
    let reward = {};
    if (earned > before) {
      stars[index] = earned;
      game.touch(player.id, "campaign");
      reward = game.give(player.id, before === 0 ? stage.firstReward : stage.repeatReward, heroes);
    }
    game.track(player.id, "campaign", { stage: index, stars: earned });
    return { won, stars: earned, me, foe, log, reward };
  },

  "campaign.sweep"(game, player, { stage: index }) {
    const { campaign: state } = player.act;
    const stage = STAGES[index] ?? fail("bad_target");
    if (state.stars[index] !== campaignStars.length) fail("not_done");
    if (state.sweeps <= 0) fail("no_attempts");
    state.sweeps--;
    game.touch(player.id, "campaign");
    return { reward: game.give(player.id, stage.repeatReward) };
  },

  "dungeon.start"(game, player, { heroes, troops }) {
    const { dungeon: state } = player.act;
    requireHall(player, unlocks.dungeon);
    if (state.run) fail("busy");
    if (state.runs <= 0) fail("no_attempts");
    requireTrialForce(game, player, heroes, troops);
    const start: Troops = {};
    for (const id of TROOPS) if (troops[id]) start[id] = troops[id];
    state.runs--;
    state.run = {
      floor: 1,
      heroes: [...heroes],
      troops: { ...start },
      initial: countTroops(start),
      boons: [],
      offers: null,
      start,
      size: game.armySize(player.id),
      mainHall: player.buildings.main_hall,
    };
    game.touch(player.id, "dungeon");
    return null;
  },

  "dungeon.fight"(game, player) {
    const { dungeon: state } = player.act;
    const run = state.run ?? fail("nothing_to_do");
    if (run.offers) fail("busy");
    const { floor } = run;
    const mine = { ...game.sideOf(player.id, run.heroes, run.troops, boonModifiers(run.boons)), initial: run.initial };
    const { won, me, foe, left, log } = game.simulate(mine, game.enemySide(FLOORS[floor - 1]!, floorEnemy(floor, run.size, run.mainHall)));
    const stars = starsFor(won, countTroops(left) / run.initial);
    game.touch(player.id, "dungeon");

    if (!won) {
      state.run = null;
      const reward = scaledFor(player, dungeonChest(floor - 1), dungeonLossShare);
      game.track(player.id, "dungeon_end", { floor: floor - 1 });
      return { won, stars, me, foe, log, reward: game.give(player.id, reward, run.heroes) };
    }
    const rewards = [];
    if (floor > state.best) {
      state.best = floor;
      const record = DUNGEON_RECORDS[floor];
      if (record) rewards.push(record);
    }
    if (floor >= FLOORS.length) {
      state.run = null;
      rewards.push(scaledFor(player, dungeonChest(floor)));
      game.track(player.id, "dungeon_end", { floor });
    } else {
      run.troops = { ...left };
      recover(run, (_, start) => start * dungeon.healBetweenFloors);
      run.floor = floor + 1;
      run.offers = offerBoons(game, run);
    }
    return { won, stars, me, foe, log, reward: game.give(player.id, mergeRewards(...rewards), run.heroes) };
  },

  "dungeon.choose"(game, player, { index }) {
    const run = player.act.dungeon.run ?? fail("nothing_to_do");
    if (!run.offers) fail("nothing_to_do");
    const boon = run.offers[index] ?? fail("bad_target");
    run.boons.push(boon);
    run.offers = null;
    const heal = boonDefs.get(boon)?.heal;
    if (heal) recover(run, (missing) => missing * heal);
    game.touch(player.id, "dungeon");
    return null;
  },

  /** Rời hang giữa chừng thì giữ trọn phần thưởng của các tầng đã qua. */
  "dungeon.leave"(game, player) {
    const { dungeon: state } = player.act;
    const run = state.run ?? fail("nothing_to_do");
    state.run = null;
    game.touch(player.id, "dungeon");
    game.track(player.id, "dungeon_end", { floor: run.floor - 1 });
    return { reward: game.give(player.id, scaledFor(player, dungeonChest(run.floor - 1)), run.heroes) };
  },
};

export function dungeonView(run: Run | null) {
  if (!run) return null;
  const { start: _start, size: _size, mainHall: _mainHall, ...view } = run;
  return view;
}

