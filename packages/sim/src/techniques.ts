/** Tàng Kinh Các: truy tầm, tham ngộ, trang bị võ công. */
import { technique as techniqueConfig, techniques } from "@smtb/config";
import type { Commands } from "./game.ts";
import { fail, learnCost } from "./rules.ts";

export const techniqueCommands: Commands = {
  "technique.track"(game, player, { technique }) {
    if (technique !== null && player.learned.includes(technique)) fail("already_known");
    player.tracking = technique;
    game.touch(player.id, "tracking");
    return null;
  },

  "technique.learn"(game, player, { technique }) {
    if (player.learned.includes(technique)) fail("already_known");
    const fragments = player.fragments[technique] ?? 0;
    if (fragments < techniqueConfig.fragmentsNeeded) fail("not_enough_fragments");
    game.spend(player.id, { silver: learnCost(player) });
    player.fragments[technique] = fragments - techniqueConfig.fragmentsNeeded;
    if (player.fragments[technique] === 0) delete player.fragments[technique];
    player.learned.push(technique);
    if (player.tracking === technique) player.tracking = null;
    game.touch(player.id, "fragments", "learned", "tracking");
    game.emit({ type: "learn", player: player.id, technique });
    game.track(player.id, "learn", { technique });
    return null;
  },

  "technique.equip"(game, player, { hero, slot, technique }) {
    const state = player.heroes[hero] ?? fail("hero_unknown");
    if (technique === null) {
      if (!state.slots[slot]) fail("nothing_to_do");
      delete state.slots[slot];
    } else {
      if (!player.learned.includes(technique)) fail("not_yours");
      if (techniques[technique].slot !== slot) fail("wrong_slot");
      state.slots[slot] = technique;
    }
    game.touch(player.id, "heroes");
    return null;
  },
};
