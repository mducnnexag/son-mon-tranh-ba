/** Số việc đang chờ, hiện ở dấu chấm trên thanh điều hướng. */
import { daily, technique, TECHNIQUES, type TechniqueId } from "@smtb/config";
import type { GuildView, PlayerView, ReportView } from "@smtb/protocol";

const ready = (q: { progress: number; goal: number; claimed: boolean }): boolean => !q.claimed && q.progress >= q.goal;

export function questTasks({ quests, daily: today, bounties }: PlayerView): number {
  return (
    quests.main.filter(ready).length +
    (quests.chapterClaimable ? 1 : 0) +
    today.quests.filter(ready).length +
    daily.chests.filter((points, i) => today.points >= points && !today.chests[i]).length +
    bounties.board.filter((b) => b.state === "done").length
  );
}

export const activityTasks = ({ encounters, dungeon }: PlayerView): number => encounters.length + (dungeon.run?.offers ? 1 : 0);

export function guildTasks(guild: GuildView | null, me: string): number {
  if (!guild) return 0;
  return guild.helps.filter((h) => !h.mine && !h.helped).length + guild.rallies.filter((r) => !r.armies.some((a) => a.player === me)).length;
}

export const unreadReports = (reports: readonly ReportView[]): number => reports.filter((r) => !r.read).length;

/** Võ công đủ mảnh và đủ bạc để tham ngộ ngay. */
export function learnable({ fragments, learned, learnCost }: PlayerView, silver: number): TechniqueId[] {
  return silver < learnCost ? [] : TECHNIQUES.filter((id) => !learned.includes(id) && (fragments[id] ?? 0) >= technique.fragmentsNeeded);
}
