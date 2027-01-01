/** Nhiệm vụ và hoạt động. Lõi gọi vào qua `activities`, máy chủ lấy bảng xếp hạng qua `rankingRows`. */
import { arena, campaign, daily, dungeon, escort } from "@smtb/config";
import type { CommandArgs, CommandName, CommandResults, RankingBoard, RankingRow } from "@smtb/protocol";
import type { ActivityModule, GameCore, GameEvent, Player } from "../contract.ts";
import { arenaCommands, arenaRows, arenaView, seatNpcs } from "./arena.ts";
import { bossRows, finishBoss, recordDamage, tickBoss } from "./boss.ts";
import { addContestScore, contestRows, scoreOf, tickContest } from "./contest.ts";
import { contestBoardOf, dayEnd, dayOf, nextBossTime } from "./day.ts";
import { defenseCommands, endTaggedArmy, tickDefenses } from "./defense.ts";
import { encounterCommands, expireEncounters, maybeEncounter } from "./encounters.ts";
import { consoleEscort, escortCommands, finishEscort } from "./escort.ts";
import { addProgress, openChapter, pollReach, questCommands, questViews, rollDaily, tickBounties } from "./quests.ts";
import { type ActivityEvent, type Handlers, humans } from "./shared.ts";
import type { ActivityState } from "./state.ts";
import { dungeonView, trialCommands } from "./trials.ts";
import { tickVisitors } from "./visitors.ts";

const commands: Handlers = {
  ...questCommands,
  ...encounterCommands,
  ...arenaCommands,
  ...trialCommands,
  ...escortCommands,
  ...defenseCommands,
};

/** Lệnh nào thành công thì tính là một việc cho nhiệm vụ. */
const COUNTED: Partial<Record<CommandName, "arena" | "encounter">> = { "arena.fight": "arena", "encounter.choose": "encounter" };

/** Sang ngày mới: làm lại mọi lượt chơi và rút nhiệm vụ ngày mới. Vắng mấy ngày cũng chỉ làm một lần. */
function rollDay(game: GameCore, player: Player): void {
  const { act } = player;
  const day = dayOf(game.now);
  if (act.day === day) return;
  act.day = day;
  act.daily = rollDaily(game, player);
  act.encounters.today = 0;
  act.arena.attempts = arena.attemptsPerDay;
  act.arena.won = false;
  act.campaign.sweeps = campaign.sweepsPerDay;
  act.dungeon.runs = dungeon.runsPerDay;
  act.escort.left = escort.perDay;
  game.touch(player.id, "daily", "arena", "campaign", "dungeon", "escort");
}

function record(game: GameCore, player: Player, event: ActivityEvent): void {
  player.act.activeAt = game.now;
  addProgress(game, player, event);
}

function onPlayerEvent(game: GameCore, player: Player, event: GameEvent): void {
  rollDay(game, player);
  if (event.type === "boss_damage") {
    if (recordDamage(game, event)) record(game, player, { type: "boss_hit", player: player.id });
    return;
  }
  if (event.type === "escort_done") finishEscort(game, player, event);
  if (event.type === "escort_robbed") consoleEscort(game, player, event);
  record(game, player, event);
  addContestScore(game, player, event);
  maybeEncounter(game, player, event);
}

export const activities: ActivityModule = {
  createPlayerState(game, player) {
    const day = dayOf(game.now);
    const state: ActivityState = {
      chapter: 0,
      main: [],
      day,
      daily: player.npc ? { quests: [], points: 0, chests: daily.chests.map(() => false) } : rollDaily(game, player),
      bounties: { refreshAt: 0, board: [] },
      encounters: { today: 0, pending: [], seen: [] },
      arena: { attempts: arena.attemptsPerDay, heroes: [], stances: ["attack", "defend", "break"] },
      campaign: { stars: [], sweeps: campaign.sweepsPerDay },
      dungeon: { runs: dungeon.runsPerDay, best: 0, run: null },
      escort: { left: escort.perDay },
      contest: { day, score: 0 },
      activeAt: game.now,
    };
    if (!player.npc) {
      // Có việc đọc ngay số ải đã qua, nên phải gắn phần hoạt động vào người trước.
      player.act = state;
      state.main = openChapter(game, player, 0);
    }
    return state;
  },

  createWorldState(now) {
    return {
      boss: null,
      nextBossAt: nextBossTime(now),
      bossNoticed: false,
      lastBoss: [],
      arena: [],
      contest: { day: dayOf(now), board: contestBoardOf(dayOf(now)), endsAt: dayEnd(now) },
      defenses: {},
    };
  },

  onEvent(game, event) {
    if (event.type === "boss_end") return finishBoss(game, event.boss, event.defeated);
    if (event.type === "tagged_army_end") return endTaggedArmy(game, event);
    const player = game.state.players.get(event.player);
    if (player && !player.npc) onPlayerEvent(game, player, event);
  },

  onTick(game) {
    tickContest(game);
    tickBoss(game);
    tickDefenses(game);
    for (const player of humans(game)) {
      rollDay(game, player);
      tickBounties(game, player);
      expireEncounters(game, player);
      pollReach(game, player);
      tickVisitors(game, player);
    }
  },

  execute<K extends CommandName>(game: GameCore, id: string, name: K, args: CommandArgs[K]): CommandResults[K] | undefined {
    const handler = commands[name] as Handlers[K];
    if (!handler) return undefined;
    const player = game.player(id);
    rollDay(game, player);
    const result = handler(game, player, args);
    player.act.activeAt = game.now;
    const counted = COUNTED[name];
    if (counted) addProgress(game, player, { type: counted, player: id });
    else if (name === "dungeon.fight" && (result as CommandResults["dungeon.fight"]).won) addProgress(game, player, { type: "dungeon_floor", player: id });
    return result;
  },

  playerView(game, player) {
    const { act } = player;
    return {
      ...questViews(game, player),
      encounters: act.encounters.pending,
      arena: arenaView(game, player),
      campaign: act.campaign,
      dungeon: { ...act.dungeon, run: dungeonView(act.dungeon.run) },
      escort: act.escort,
      contest: { score: scoreOf(game, player) },
    };
  },

  worldView(game) {
    const { boss, nextBossAt, contest } = game.state.world.act;
    return {
      boss: boss && { id: boss.id, x: boss.x, y: boss.y, level: boss.level, endsAt: boss.endsAt },
      nextBossAt,
      contest: { board: contest.board, endsAt: contest.endsAt },
    };
  },

  contestBoard(game) {
    return game.state.world.act.contest.board;
  },
};

/** Bảng xếp hạng do hoạt động quản lý: lôi đài, bảng đua trong ngày, ma đầu. Bảng khác trả về rỗng. */
export function rankingRows(game: GameCore, board: RankingBoard): RankingRow[] {
  switch (board) {
    case "arena":
      seatNpcs(game);
      return arenaRows(game);
    case "contest":
      return contestRows(game);
    case "boss":
      return bossRows(game);
    default:
      return [];
  }
}
