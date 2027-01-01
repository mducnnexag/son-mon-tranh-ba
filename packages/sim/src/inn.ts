/** Khách Điếm: mời hiệp khách phái khác bằng Tín Vật. Giá cố định theo phẩm, không có may rủi. */
import { heroes, recruit, sects } from "@smtb/config";
import type { Commands } from "./game.ts";
import { fail, isWanted } from "./rules.ts";

export const innCommands: Commands = {
  "hero.recruit"(game, player, { hero }) {
    const { sect, rank } = heroes[hero];
    if (player.heroes[hero]) fail("already_known");
    if (player.buildings.main_hall < recruit.minMainHall) fail("requires_main_hall");
    // Người phái mình tự gia nhập khi Chính Điện đủ cấp.
    if (sect === player.sect) fail("wrong_sect");
    if (sects[sect].alignment === "right" && isWanted(player, game.now)) fail("hero_refuses");
    const cost = recruit.cost[rank];
    if ((player.items.token ?? 0) < cost) fail("not_enough_tokens");
    game.takeItem(player, "token", cost);
    player.heroes[hero] = { level: 1, xp: 0, slots: {} };
    game.touch(player.id, "heroes");
    game.notify(player.id, { code: "hero_recruited", params: { hero } });
    game.emit({ type: "recruit", player: player.id, hero });
    game.track(player.id, "recruit", { hero, rank });
    return null;
  },
};
