/**
 * Khách gõ cổng: người đang nhận việc giữ nhà mà không ai tới đánh thì có một toán sơn tặc nhỏ tới thử sức. Dùng chung
 * lối đi với quân Thủ Sơn: có `tag` nên khiên không cản và thắng cũng không lấy gì.
 */
import { visitors } from "@smtb/config";
import type { GameCore, Player } from "../contract.ts";
import { openObjectives } from "./quests.ts";
import { countTroops, marchOn } from "./shared.ts";

const TAG = "visitors";

export function tickVisitors(game: GameCore, player: Player): void {
  const { act } = player;
  if (!openObjectives(player).some((objective) => objective.what === "defend")) {
    if (act.visitAt === undefined) return;
    delete act.visitAt;
    return game.touch(player.id);
  }
  if (act.visitAt === undefined) {
    act.visitAt = game.now + visitors.firstMs;
    game.touch(player.id);
  }
  const home = countTroops(player.troops);
  const away = game.now - act.activeAt > visitors.presentMs;
  if (game.now < act.visitAt || away || home < visitors.minHome || game.state.world.sieges[player.id]) return;
  act.visitAt = game.now + visitors.againMs;
  game.touch(player.id);
  const each = Math.ceil(Math.min(visitors.most, home * visitors.share) / 3);
  const side = Math.floor(game.random() * 8);
  marchOn(game, player, { distance: visitors.distance, side, troops: { guard1: each, swift1: each, ranged1: each }, heroLevel: 1, tag: TAG });
}
