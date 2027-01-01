/** Hôm nay kiếm Tín Vật ở đâu. Số lượng đọc thẳng từ bảng thưởng, nên đổi thưởng thì gợi ý tự đúng. */
import { ARENA_REWARDS, BOSS_REWARD, DAILY_CHESTS, dungeonChest, dungeon, unlocks, type Reward } from "@smtb/config";
import type { PlayerView, WorldActivity } from "@smtb/protocol";
import type { Panel } from "../../state/ui.ts";
import { tokenText as text } from "../text-b.ts";
import { bountyDef, questInfo } from "./content.ts";
import { dailyChests } from "./objective.ts";

const tokens = (reward: Reward | undefined): number => reward?.items?.token ?? 0;
export type TokenWay = { id: "daily" | "bounty" | "arena" | "dungeon" | "encounters" | "boss"; text: string; /** `null` là không chắc được mấy cái. */ count: number | null; panel: Panel };
type Me = Pick<PlayerView, "buildings" | "daily" | "bounties" | "arena" | "dungeon" | "encounters">;

/** Chỉ kể việc làm được ngay lúc này, việc chắc ăn đứng trước. */
export function tokenWays(me: Me, world: Pick<WorldActivity, "boss"> | null): TokenWay[] {
  const ways: TokenWay[] = [];
  const hall = me.buildings.main_hall;
  const chests = dailyChests(me.daily).filter((c) => c.state !== "opened").reduce((sum, c) => sum + tokens(DAILY_CHESTS[c.index]), 0);
  if (chests > 0) ways.push({ id: "daily", text: text.daily, count: chests, panel: { kind: "quests" } });
  if (hall >= unlocks.bounties) {
    const best = me.bounties.board.map((b) => ({ b, n: tokens(bountyDef(b.id)?.reward) })).sort((x, y) => y.n - x.n)[0];
    if (best && best.n > 0) ways.push({ id: "bounty", text: text.bounty(questInfo(best.b.id, hall).name), count: best.n, panel: { kind: "quests" } });
  }
  if (hall >= unlocks.arena && me.arena.attempts > 0 && !me.arena.won) ways.push({ id: "arena", text: text.arena, count: tokens(ARENA_REWARDS.firstWin), panel: { kind: "activities", tab: "arena" } });
  if (hall >= unlocks.dungeon && (me.dungeon.runs > 0 || me.dungeon.run)) {
    const floors = Array.from({ length: dungeon.floors }, (_, i) => i + 1).find((n) => tokens(dungeonChest(n)) > 0);
    if (floors) ways.push({ id: "dungeon", text: text.dungeon(floors), count: tokens(dungeonChest(floors)), panel: { kind: "activities", tab: "dungeon" } });
  }
  if (world?.boss) ways.push({ id: "boss", text: text.boss, count: tokens(BOSS_REWARD), panel: { kind: "activities", tab: "boss" } });
  ways.push({ id: "encounters", text: me.encounters.length ? text.encounterWaiting : text.encounter, count: null, panel: { kind: "activities", tab: "encounters" } });
  return ways;
}
