/** Ải Hành Tẩu kế tiếp có nên mời đánh không. */
import { STAGES } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { enemyAsSide, oddsOf, ratio } from "../activities/odds.ts";
import { equipped } from "../commanders.ts";
import { balancedTroops, counterTroops, mainBranch, virtualTroops } from "./force.ts";

/**
 * Số thứ tự của ải kế tiếp nếu Chính Điện đã đủ cấp và đội hình chọn sẵn có cửa thắng. Mời người ta vào một ải chắc thua
 * thì thà để họ ngồi chờ.
 */
export function openStage(me: Pick<PlayerView, "buildings" | "armySize" | "campaign" | "heroes" | "sect">): number | null {
  const index = STAGES.findIndex((_, i) => !me.campaign.stars[i]);
  const stage = STAGES[index];
  if (!stage || me.buildings.main_hall < stage.minMainHall) return null;
  const foe = enemyAsSide(stage.enemy);
  const branch = mainBranch(foe.troops);
  const all = virtualTroops(me);
  const troops = branch ? counterTroops(all, me.armySize, branch) : balancedTroops(all, me.armySize);
  const heroes = equipped(me, [...me.heroes].sort((a, b) => b.level - a.level).slice(0, 2).map((h) => h.id));
  const odds = oddsOf(ratio({ troops, heroes, sect: me.sect }, foe));
  return odds === "easy" || odds === "even" ? index : null;
}
