/** Số việc đang chờ, hiện ở dấu chấm trên thanh điều hướng. */
import { daily, hero as heroRules, heroXpToNext, items, technique, TECHNIQUES, type TechniqueId } from "@smtb/config";
import type { GuildView, HeroView, PlayerView, ReportView } from "@smtb/protocol";
import { completes } from "./library.ts";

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

/** Cần bao nhiêu Ngộ Đan để người này lên cấp ngay. `null` nếu trong túi không đủ. */
export function levelUp(hero: Pick<HeroView, "level" | "xp">, bag: PlayerView["items"]): { item: "xp_small" | "xp_big"; count: number } | null {
  if (hero.level >= heroRules.maxLevel) return null;
  for (const item of ["xp_small", "xp_big"] as const) {
    const count = Math.ceil((heroXpToNext(hero.level) - hero.xp) / items[item].xp);
    if (count > 0 && count <= Math.min(100, bag[item] ?? 0)) return { item, count };
  }
  return null;
}
/** Ngộ Đan nằm im trong túi mà có người dùng được thì nhắc một chấm. */
export const heroTasks = ({ heroes, items: bag }: Pick<PlayerView, "heroes" | "items">): number => (heroes.some((h) => levelUp(h, bag)) ? 1 : 0);

/** Võ công đủ mảnh và đủ bạc để tham ngộ ngay. Chưa có gì đủ thì kể một thứ đang dở mà mảnh trong túi bù được. */
export function learnable(me: Pick<PlayerView, "fragments" | "learned" | "learnCost" | "items" | "tracking">, silver: number): TechniqueId[] {
  if (silver < me.learnCost) return [];
  const full = TECHNIQUES.filter((id) => !me.learned.includes(id) && (me.fragments[id] ?? 0) >= technique.fragmentsNeeded);
  return full.length ? full : TECHNIQUES.filter((id) => (id === me.tracking || (me.fragments[id] ?? 0) > 0) && completes(me, id)).slice(0, 1);
}
