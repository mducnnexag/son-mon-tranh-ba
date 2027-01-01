/** Ma Đầu: xuất hiện theo giờ, cả máy chủ cùng đánh, thưởng theo hạng sát thương. */
import { boss as config, BOSS_RANKS, BOSS_REWARD, bossEscapedShare, bossHp, unlocks } from "@smtb/config";
import type { RankingRow } from "@smtb/protocol";
import type { GameCore, GameEvent } from "../contract.ts";
import { nextBossTime } from "./day.ts";
import { humans, mergeRewards, rankingRow, scaledFor } from "./shared.ts";

const KEEP_RANKS = 50;

const ranked = (damage: Record<string, number>) =>
  Object.entries(damage)
    .map(([player, amount]) => ({ player, damage: Math.round(amount) }))
    .filter((entry) => entry.damage > 0)
    .sort((a, b) => b.damage - a.damage || (a.player < b.player ? -1 : 1));

/** Sức của ma đầu theo số người còn chơi trong ngày qua và cỡ đạo của họ. */
function strength(game: GameCore): { level: number; hp: number } {
  const levels: number[] = [];
  let total = 0;
  for (const player of humans(game)) {
    if (player.act.activeAt < game.now - bossHp.activeMs) continue;
    levels.push(player.buildings.main_hall);
    total += game.armySize(player.id) * (player.buildings.training >= unlocks.secondTier ? bossHp.secondTier : 1);
  }
  const level = levels.length > 0 ? Math.round(levels.reduce((sum, n) => sum + n, 0) / levels.length) : 1;
  return { level, hp: Math.max(bossHp.min, Math.round(total * bossHp.share)) };
}

export function tickBoss(game: GameCore): void {
  const { act } = game.state.world;
  const { now } = game;
  if (act.boss) {
    // Lõi báo `boss_end` đúng giờ; đây chỉ là lưới an toàn.
    if (now >= act.boss.endsAt + 5_000) finishBoss(game, act.boss.id, false);
    return;
  }
  // Thế giới vừa nhảy qua cả lần xuất hiện thì bỏ lần đó.
  if (now >= act.nextBossAt + config.durationMs) {
    act.nextBossAt = nextBossTime(now);
    act.bossNoticed = false;
    game.touchActivity();
  }
  if (!act.bossNoticed && now >= act.nextBossAt - config.noticeMs && now < act.nextBossAt) {
    act.bossNoticed = true;
    game.notify("all", { code: "boss_soon", params: { minutes: Math.max(1, Math.round((act.nextBossAt - now) / 60_000)) } });
  }
  if (now < act.nextBossAt) return;

  const { level, hp } = strength(game);
  const endsAt = act.nextBossAt + config.durationMs;
  const id = game.spawnBoss({ level, hp, endsAt });
  const object = game.state.objects.get(id);
  if (!object) return;
  act.boss = { id, x: object.x, y: object.y, level, endsAt, damage: {} };
  act.nextBossAt = nextBossTime(act.nextBossAt);
  act.bossNoticed = false;
  game.touchActivity();
  game.notify("all", { code: "boss_here", params: { x: object.x, y: object.y, level } });
}

/** Trả về `true` nếu đây là đòn đầu tiên của người này lên ma đầu đang có. */
export function recordDamage(game: GameCore, event: GameEvent & { type: "boss_damage" }): boolean {
  const { boss } = game.state.world.act;
  if (!boss || boss.id !== event.boss || event.damage <= 0) return false;
  const first = boss.damage[event.player] === undefined;
  boss.damage[event.player] = (boss.damage[event.player] ?? 0) + event.damage;
  return first;
}

export function finishBoss(game: GameCore, id: string, defeated: boolean): void {
  const { act } = game.state.world;
  const { boss } = act;
  if (!boss || boss.id !== id) return;
  act.boss = null;
  if (game.state.objects.has(id)) game.removeObject(id);
  game.touchActivity();

  const ranks = ranked(boss.damage);
  act.lastBoss = ranks.slice(0, KEEP_RANKS);
  ranks.forEach(({ player: playerId, damage }, index) => {
    const player = game.state.players.get(playerId);
    if (!player) return;
    const rank = index + 1;
    const base = defeated ? scaledFor(player, BOSS_REWARD) : { ...scaledFor(player, BOSS_REWARD, bossEscapedShare), items: {} };
    const bonus = defeated ? (BOSS_RANKS.find((tier) => rank <= tier.to)?.reward ?? {}) : {};
    const reward = game.give(playerId, mergeRewards(base, bonus));
    game.report(playerId, { kind: "boss", rank, damage, reward, defeated });
  });
  if (defeated) game.notify("all", { code: "boss_down", params: { level: boss.level, count: ranks.length } });
  game.track(null, "boss_end", { defeated, players: ranks.length, level: boss.level });
}

/** Đang có ma đầu thì xếp theo trận này, không thì theo trận gần nhất. */
export function bossRows(game: GameCore): RankingRow[] {
  const { boss, lastBoss } = game.state.world.act;
  return (boss ? ranked(boss.damage) : lastBoss).flatMap(({ player, damage }, index) => rankingRow(game, player, index + 1, damage) ?? []);
}
