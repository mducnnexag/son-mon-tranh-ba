/** Áp Tiêu: lõi lo hành quân và cướp dọc đường, ở đây lo lượt đi, hạng hàng, tiền công và tiền đền. */
import { escort as config, ESCORT_BONUS, unlocks } from "@smtb/config";
import type { GameCore, GameEvent, Player } from "../contract.ts";
import { countTroops, fail, type Handlers, mergeRewards, requireHall, scaledFor } from "./shared.ts";

export const escortCommands: Handlers = {
  "escort.send"(game, player, { tier, post, heroes, troops }) {
    const { escort: state } = player.act;
    requireHall(player, unlocks.escort);
    if (state.left <= 0) fail("no_attempts");
    const cargo = config.tiers[tier] ?? fail("bad_target");
    game.checkForce(player.id, heroes, troops);
    if (countTroops(troops) < Math.ceil(game.armySize(player.id) * cargo.minArmyShare)) fail("army_too_small");
    // Lõi kiểm tra nốt trạm, đường đi và số đạo quân; bị từ chối thì chưa mất lượt nào.
    const silver = cargo.silverPerLevel * player.buildings.main_hall;
    const army = game.launchEscort({ player: player.id, tier, silver, post, heroes, troops, speed: cargo.speed });
    state.left--;
    game.touch(player.id, "escort");
    game.track(player.id, "escort_send", { tier });
    return { army };
  },
};

export function finishEscort(game: GameCore, player: Player, event: GameEvent & { type: "escort_done" }): void {
  const bonus = scaledFor(player, ESCORT_BONUS[event.tier] ?? {});
  game.give(player.id, mergeRewards({ res: { silver: event.silver } }, bonus), game.state.armies.get(event.army)?.heroes);
  game.report(player.id, { kind: "escort", outcome: "done", silver: event.silver });
}

/** Mất hàng thì tiêu cục vẫn đền một phần. */
export function consoleEscort(game: GameCore, player: Player, event: GameEvent & { type: "escort_robbed" }): void {
  const silver = Math.round(event.silver * config.consolation);
  const robber = event.by === null ? undefined : game.state.players.get(event.by);
  game.give(player.id, { res: { silver } });
  game.report(player.id, { kind: "escort", outcome: "robbed", silver, ...(robber && { byName: robber.name }) });
}
