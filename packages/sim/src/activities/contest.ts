/** Quần Hùng Bảng: mỗi ngày đua một việc, hết ngày thưởng theo hạng. */
import { contest as config, CONTEST_REWARDS, type ContestBoard, contestPoints, RESOURCES, troops as troopSpecs } from "@smtb/config";
import type { RankingRow } from "@smtb/protocol";
import type { GameCore, GameEvent, Player } from "../contract.ts";
import { contestBoardOf, dayEnd, dayOf } from "./day.ts";
import { humans, rankingRow, scaledFor } from "./shared.ts";

function pointsFor(board: ContestBoard, event: GameEvent): number {
  switch (board) {
    case "gather":
      return event.type === "gather" ? event.amount * contestPoints.gather : 0;
    case "bandit":
      return event.type === "bandit" ? event.level * contestPoints.bandit : 0;
    case "train":
      return event.type === "train" ? event.count * troopSpecs[event.troop].power * contestPoints.train : 0;
    case "raid":
      return event.type === "raid"
        ? contestPoints.raid + RESOURCES.reduce((sum, id) => sum + event.loot[id], 0) * contestPoints.raidLoot
        : 0;
    case "build":
      return event.type === "build" ? event.level * contestPoints.build : 0;
    case "fragment":
      return event.type === "fragment" ? contestPoints.fragment : event.type === "learn" ? contestPoints.learn : 0;
  }
}

export function scoreOf(game: GameCore, player: Player): number {
  const { contest } = player.act;
  return contest.day === game.state.world.act.contest.day ? contest.score : 0;
}

export function addContestScore(game: GameCore, player: Player, event: GameEvent): void {
  const { day, board } = game.state.world.act.contest;
  const points = Math.round(pointsFor(board, event));
  if (points <= 0) return;
  player.act.contest = { day, score: scoreOf(game, player) + points };
  game.touch(player.id, "contest");
}

function ranked(game: GameCore): { player: Player; score: number }[] {
  return [...humans(game)]
    .map((player) => ({ player, score: scoreOf(game, player) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (a.player.id < b.player.id ? -1 : 1));
}

/** Hết ngày thì trao thưởng đúng một lần rồi mở chủ đề mới, kể cả khi thế giới nhảy qua nhiều ngày. */
export function tickContest(game: GameCore): void {
  const { act } = game.state.world;
  if (game.now < act.contest.endsAt) return;
  const { board } = act.contest;
  const ranks = ranked(game);
  const day = dayOf(game.now);
  act.contest = { day, board: contestBoardOf(day), endsAt: dayEnd(game.now) };
  ranks.forEach(({ player }, index) => {
    const tier = config.rewardRanks.findIndex((last) => index < last);
    if (tier < 0) return;
    const reward = game.give(player.id, scaledFor(player, CONTEST_REWARDS[tier]!));
    game.report(player.id, { kind: "contest", board, rank: index + 1, reward });
  });
  for (const player of humans(game)) game.touch(player.id, "contest");
  game.touchActivity();
  game.track(null, "contest_end", { board, players: ranks.length });
}

export function contestRows(game: GameCore): RankingRow[] {
  return ranked(game).flatMap(({ player, score }, index) => rankingRow(game, player.id, index + 1, score) ?? []);
}
