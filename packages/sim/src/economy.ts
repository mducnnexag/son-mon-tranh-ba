/** Sơn môn: xây, luyện, chữa, vật phẩm, hiệp khách giữ nhà, dời nhà. */
import {
  army as armyConfig,
  buildCost,
  type BuildingId,
  economy,
  healCost,
  hero as heroConfig,
  items,
  MAX_BUILDING_LEVEL,
  raid,
  RESOURCES,
  type Resources,
  trainCost,
  trainSeconds,
  TROOPS,
  type Troops,
  troops as troopSpecs,
  unlocks,
} from "@smtb/config";
import { abandonTarget, isHostile, targetPlayer } from "./armies.ts";
import type { Player } from "./contract.ts";
import { stanceOr } from "./duels.ts";
import type { Commands, Game } from "./game.ts";
import { buildMs, healMs } from "./household.ts";
import { clinicCapacity, fail, packResources } from "./rules.ts";
import { flattenTraps, homeReach, seesTrap } from "./structures.ts";
import { addTroops, countTroops, hasTroops, subtractTroops } from "./troops.ts";

type Queue = Player["builds"][number];

const refund = (cost: Resources): Resources => {
  const back = { ...cost };
  for (const key of RESOURCES) back[key] = Math.floor(back[key] * economy.cancelRefund);
  return back;
};

const findBuild = (player: Player, id: string): Queue => player.builds.find((queue) => queue.id === id) ?? fail("nothing_to_do");

export const economyCommands: Commands = {
  "build.start"(game, player, { building }) {
    const level = player.buildings[building] + 1;
    if (level > MAX_BUILDING_LEVEL) fail("max_level");
    if (player.builds.some((queue) => queue.building === building)) fail("busy");
    if (building !== "main_hall" && level > player.buildings.main_hall) fail("requires_main_hall");
    if (player.builds.length >= economy.buildQueues) fail("queue_full");
    game.spend(player.id, buildCost(building, level));
    const end = game.now + buildMs(game.idleHeroes(player), building, level);
    player.builds.push({ id: game.newId("q"), building, level, start: game.now, end, helpedBy: [] });
    buildsChanged(game, player);
    return null;
  },

  "build.cancel"(game, player, { queue: id }) {
    const queue = findBuild(player, id);
    player.builds = player.builds.filter((other) => other !== queue);
    game.addResources(player, refund(buildCost(queue.building, queue.level)));
    buildsChanged(game, player);
    return null;
  },

  "build.finish"(game, player, { queue: id }) {
    const queue = findBuild(player, id);
    if (queue.end - game.now > economy.freeFinishSec * 1000) fail("not_done");
    queue.end = game.now;
    finishBuilds(game, player);
    return null;
  },

  "train.start"(game, player, { troop, count }) {
    if (player.training) fail("queue_full");
    const { branch, tier } = troopSpecs[troop];
    if (tier === 2 && player.buildings.training < unlocks.secondTier) fail("requires_building");
    if (branch === "siege" && player.buildings.training < unlocks.siege) fail("requires_building");
    if (count > armyConfig.maxTrainBatch) fail("army_too_big");
    game.spend(player.id, trainCost(troop, count));
    const ms = Math.ceil(trainSeconds(troop, count, player.buildings.training) * 1000);
    player.training = { troop, count, start: game.now, end: game.now + ms };
    game.schedulePlayer(player);
    game.touch(player.id, "training");
    return null;
  },

  "train.cancel"(game, player) {
    const { training } = player;
    if (!training) fail("nothing_to_do");
    player.training = null;
    game.addResources(player, refund(trainCost(training.troop, training.count)));
    game.schedulePlayer(player);
    game.touch(player.id, "training");
    return null;
  },

  "heal.start"(game, player, { troops }) {
    if (player.healing) fail("queue_full");
    if (countTroops(troops) === 0) fail("nothing_to_do");
    if (!hasTroops(player.wounded, troops)) fail("not_enough_troops");
    game.spend(player.id, healCost(troops));
    const ms = healMs(player.sect, game.idleHeroes(player), troops, player.buildings.training);
    player.wounded = subtractTroops(player.wounded, troops);
    player.healing = { troops: addTroops(troops, {}), start: game.now, end: game.now + ms };
    game.schedulePlayer(player);
    game.touch(player.id, "healing", "wounded");
    return null;
  },

  "garrison.set"(game, player, { hero, stance }) {
    if (hero !== null) {
      if (!player.heroes[hero]) fail("hero_unknown");
      if (game.whereIsHero(player.id, hero) !== null) fail("hero_busy");
    }
    if (game.state.world.sieges[player.id]) fail("busy");
    player.garrisonHero = hero;
    player.garrisonStance = stanceOr(stance, player.sect);
    game.touch(player.id, "garrisonHero", "garrisonStance");
    return null;
  },

  relocate(game, player, { x, y }) {
    const useToken = player.relocations <= 0;
    if (useToken && !player.items.relocate) fail("not_enough_items");
    if (game.state.world.sieges[player.id]) fail("busy");
    // Quân còn ở ngoài thì không biết về đâu, nên phải về hết đã.
    if (game.armiesOf(player.id).length > 0) fail("busy");
    // Bấm nhầm ngay chỗ đang đứng thì không mất lượt dời.
    if (x === player.x && y === player.y) fail("nothing_to_do");
    if (!game.land.canPlaceStronghold(game, x, y, player.id) || seesTrap(game, player.id, { x, y }, homeReach)) fail("bad_place");
    if (useToken) game.takeItem(player, "relocate", 1);
    else player.relocations--;
    // Ai đang đi tới, hoặc đang đồn trú ở đây, thì quay về.
    for (const army of [...game.state.armies.values()]) {
      if (army.target?.kind === "stronghold" && army.target.id === player.id) abandonTarget(game, army);
    }
    game.land.removeStronghold(player);
    player.x = x;
    player.y = y;
    game.land.addStronghold(player);
    flattenTraps(game, player, homeReach, player);
    game.touch(player.id, "x", "y", "relocations");
    return null;
  },

  "item.use"(game, player, { item, count, on }) {
    if ((player.items[item] ?? 0) < count) fail("not_enough_items");
    const take = (used: number) => game.takeItem(player, item, used);
    switch (item) {
      case "speed_5m":
      case "speed_1h": {
        const ms = items[item].seconds * 1000;
        const queue =
          on?.kind === "build" ? findBuild(player, on.queue) : on?.kind === "train" ? player.training : on?.kind === "heal" ? player.healing : null;
        if (!queue) fail("nothing_to_do");
        const used = Math.min(count, Math.ceil((queue.end - game.now) / ms));
        if (used <= 0) fail("nothing_to_do");
        take(used);
        queue.end = Math.max(game.now, queue.end - used * ms);
        if (on?.kind === "build") finishBuilds(game, player);
        else if (on?.kind === "train") finishTraining(game, player);
        else finishHealing(game, player);
        return { reward: {} };
      }
      case "xp_small":
      case "xp_big": {
        if (on?.kind !== "hero") fail("hero_unknown");
        const hero = player.heroes[on.hero] ?? fail("hero_unknown");
        if (hero.level >= heroConfig.maxLevel) fail("max_level");
        take(count);
        return { reward: game.give(player.id, { xp: items[item].xp * count }, [on.hero]) };
      }
      case "res_pack":
        take(count);
        return { reward: game.give(player.id, { res: packResources(player, count) }) };
      case "shield_8h": {
        if (game.state.world.sieges[player.id]) fail("busy");
        // Đang đi đánh người khác thì không được nấp sau khiên.
        if (attacksPeople(game, player)) fail("busy");
        take(count);
        player.shieldUntil = Math.max(player.shieldUntil, game.now) + items.shield_8h.ms * count;
        game.touch(player.id, "shieldUntil");
        return { reward: {} };
      }
      case "relocate":
        take(count);
        player.relocations += count;
        game.touch(player.id, "relocations");
        return { reward: {} };
      case "fragment_any":
        if (player.tracking === null) fail("no_tracking");
        take(count);
        return { reward: game.give(player.id, { fragments: count }) };
      // Tín Vật chỉ dùng ở Khách Điếm.
      case "token":
        return fail("nothing_to_do");
    }
  },
};

function attacksPeople(game: Game, player: Player): boolean {
  return game.armiesOf(player.id).some((army) => isHostile(game, army) && !game.player(targetPlayer(game, army.target)!).npc);
}

function buildsChanged(game: Game, player: Player): void {
  game.schedulePlayer(player);
  game.touch(player.id, "builds");
  if (player.guildId !== null) game.touchGuild(player.guildId);
}

/** Hoàn tất mọi hàng xây đã tới giờ. */
export function finishBuilds(game: Game, player: Player): void {
  const done = player.builds.filter((queue) => queue.end <= game.now).sort((a, b) => a.end - b.end || (a.id < b.id ? -1 : 1));
  player.builds = player.builds.filter((queue) => queue.end > game.now);
  buildsChanged(game, player);
  for (const queue of done) raiseBuilding(game, player, queue.building, queue.level);
}

function raiseBuilding(game: Game, player: Player, building: BuildingId, level: number): void {
  game.settle(player);
  player.buildings[building] = level;
  game.touch(player.id, "buildings");
  if (building === "main_hall") {
    game.unlockHeroes(player);
    // Khiên người mới hết khi Chính Điện đủ cấp. Khiên có được bằng cách khác thì giữ.
    if (level >= raid.newbieShieldMaxLevel && player.shieldUntil === player.createdAt + raid.newbieShieldMs && player.shieldUntil > game.now) {
      player.shieldUntil = game.now;
      game.touch(player.id, "shieldUntil");
      game.notify(player.id, { code: "shield_lost" });
    }
  }
  game.notify(player.id, { code: "build_done", params: { building, level } });
  game.effect({ kind: "build_done", stronghold: player.id, building }, player.x, player.y);
  game.emit({ type: "build", player: player.id, building, level });
  game.track(player.id, "build", { building, level });
}

export function finishTraining(game: Game, player: Player): void {
  const { training } = player;
  if (!training || training.end > game.now) {
    game.schedulePlayer(player);
    game.touch(player.id, "training");
    return;
  }
  const { troop, count } = training;
  player.training = null;
  admitTroops(game, player, { [troop]: count });
  game.schedulePlayer(player);
  game.touch(player.id, "training", "troops");
  game.notify(player.id, { code: "train_done", params: { troop, count } });
  game.emit({ type: "train", player: player.id, troop, count });
}

export function finishHealing(game: Game, player: Player): void {
  const { healing } = player;
  if (!healing || healing.end > game.now) {
    game.schedulePlayer(player);
    game.touch(player.id, "healing");
    return;
  }
  const count = countTroops(healing.troops);
  player.healing = null;
  admitTroops(game, player, healing.troops);
  game.schedulePlayer(player);
  game.touch(player.id, "healing", "troops");
  game.notify(player.id, { code: "heal_done", params: { count } });
  game.emit({ type: "heal", player: player.id, count });
}

/**
 * Quân lành nhập vào hàng ngũ ở nhà. Nhà đang bị đánh thì họ cầm vũ khí vào trận luôn, nên tính cả họ vào quân số lúc vào
 * trận: thiếu họ thì sức đánh, phần quân còn lại và chiến báo đều sai.
 */
export function admitTroops(game: Game, player: Player, troops: Troops): void {
  player.troops = addTroops(player.troops, troops);
  const siege = game.state.world.sieges[player.id];
  if (siege) {
    siege.initial = addTroops(siege.initial, troops);
    siege.fight.initial += countTroops(troops);
    if (siege.fight.entered) siege.fight.entered.troops = addTroops(siege.fight.entered.troops, troops);
  }
  game.touch(player.id, "troops");
}

/** Đưa người bị thương từ xa về Dược Lư. Quá chỗ chứa thì phần dư bị mất. */
export function admitWounded(game: Game, player: Player, wounded: Player["wounded"]): void {
  const beds = clinicCapacity(player) - countTroops(player.wounded) - countTroops(player.healing?.troops ?? {});
  const admitted = takeUpTo(wounded, beds);
  if (countTroops(admitted) === 0) return;
  player.wounded = addTroops(player.wounded, admitted);
  game.touch(player.id, "wounded");
}

/** Bậc cao được ưu tiên giữ lại. */
export function takeUpTo(troops: Player["wounded"], limit: number): Player["wounded"] {
  const out: Player["wounded"] = {};
  let left = Math.max(0, limit);
  for (const id of [...TROOPS].reverse()) {
    const n = Math.min(left, troops[id] ?? 0);
    if (n > 0) out[id] = n;
    left -= n;
  }
  return out;
}
