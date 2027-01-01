/** Lôi Đài: đấu không đồng bộ. Người bị thách ra đội hình và thế đã lưu sẵn. */
import {
  arena,
  ARENA_REWARDS,
  arenaMinReach,
  arenaReach,
  duel,
  duelStrength,
  type HeroId,
  sects,
  sectStanceChance,
  type StanceId,
  STANCES,
  unlocks,
} from "@smtb/config";
import type { ArenaOpponent, DuelRound, PlayerView, RankingRow } from "@smtb/protocol";
import type { GameCore, Player } from "../contract.ts";
import { techniqueShare } from "../modifiers.ts";
import { fail, type Handlers, mergeRewards, rankingRow, requireHall, sample, scaledFor } from "./shared.ts";

/** Công thắng Phá, Phá thắng Thủ, Thủ thắng Công. */
const BEATS: Record<StanceId, StanceId> = { attack: "break", break: "defend", defend: "attack" };

export function stanceFactor(mine: StanceId, theirs: StanceId): number {
  if (BEATS[mine] === theirs) return 1 + arena.stanceBonus;
  return BEATS[theirs] === mine ? 1 - arena.stanceBonus : 1;
}

export function heroStrength(player: Player, id: HeroId): number {
  const hero = player.heroes[id]!;
  const shares = Object.values(hero.slots).reduce((sum, technique) => sum + techniqueShare(id, technique), 0);
  return duelStrength({ id, level: hero.level }, shares);
}

function byStrength(player: Player): HeroId[] {
  return (Object.keys(player.heroes) as HeroId[]).sort((a, b) => heroStrength(player, b) - heroStrength(player, a));
}

/** Thế ra theo thói quen của phái. Dùng cho môn phái máy và người chưa tự chọn. */
export function habitStances(game: GameCore, player: Player): StanceId[] {
  const favourite = sects[player.sect].stance;
  const others = STANCES.filter((stance) => stance !== favourite);
  return Array.from({ length: arena.rounds }, () => (game.random() < sectStanceChance ? favourite : sample(game, others, 1)[0]!));
}

/** Môn phái máy vào bảng theo lực chiến ngay khi có mặt, để người đầu tiên lên đài đã có đối thủ. */
export function seatNpcs(game: GameCore): void {
  const ranks = game.state.world.act.arena;
  const seated = new Set(ranks);
  const waiting = [...game.state.players.values()].filter((player) => player.npc && !seated.has(player.id));
  if (waiting.length === 0) return;
  waiting.sort((a, b) => game.power(b.id) - game.power(a.id));
  ranks.push(...waiting.map((player) => player.id));
}

/** Hạng cao nhất (tính từ 0) mà người ở `rank` được thách. */
function reachOf(rank: number): number {
  return Math.max(0, Math.min(rank - arenaMinReach, Math.floor(rank * arenaReach)));
}

const rankOf = (game: GameCore, id: string): number | null => {
  const index = game.state.world.act.arena.indexOf(id);
  return index < 0 ? null : index;
};

function opponentView(game: GameCore, id: string, rank: number): ArenaOpponent {
  const player = game.player(id);
  // Xếp theo cấp, không theo thứ tự ra trận, để không lộ đội hình.
  const heroes = (player.act.arena.heroes.length > 0 ? player.act.arena.heroes : byStrength(player).slice(0, arena.heroes))
    .map((hero) => ({ id: hero, level: player.heroes[hero]!.level }))
    .sort((a, b) => b.level - a.level);
  return { id, name: player.name, sect: player.sect, rank: rank + 1, power: game.power(id), heroes };
}

function checkLineup(player: Player, heroes: HeroId[]): void {
  if (new Set(heroes).size !== heroes.length || heroes.some((id) => !player.heroes[id])) fail("hero_unknown");
}

export function fightDuel(game: GameCore, me: Lineup, foe: Lineup): { rounds: DuelRound[]; won: boolean } {
  const rounds: DuelRound[] = [];
  const luck = () => 1 + (game.random() * 2 - 1) * duel.luck;
  for (let i = 0; i < arena.rounds; i++) {
    const mine = me.heroes[i] ?? null;
    const theirs = foe.heroes[i] ?? null;
    if (!mine && !theirs) continue;
    const myStance = me.stances[i]!;
    const theirStance = foe.stances[i]!;
    const myScore = mine ? Math.round(heroStrength(me.player, mine) * stanceFactor(myStance, theirStance) * luck()) : 0;
    let theirScore = theirs ? Math.round(heroStrength(foe.player, theirs) * stanceFactor(theirStance, myStance) * luck()) : 0;
    // Ngang điểm thì người giữ đài hơn một chút.
    if (myScore === theirScore) theirScore++;
    rounds.push({ mine, theirs, myStance, theirStance, myScore, theirScore, won: myScore > theirScore });
  }
  const wins = rounds.filter((round) => round.won).length;
  const losses = rounds.length - wins;
  const margin = rounds.reduce((sum, round) => sum + round.myScore - round.theirScore, 0);
  return { rounds, won: wins === losses ? margin > 0 : wins > losses };
}
type Lineup = { player: Player; heroes: HeroId[]; stances: StanceId[] };

export const arenaCommands: Handlers = {
  "arena.opponents"(game, player) {
    requireHall(player, unlocks.arena);
    seatNpcs(game);
    const ranks = game.state.world.act.arena;
    const mine = rankOf(game, player.id) ?? ranks.length;
    const top = reachOf(mine);
    const above = Array.from({ length: mine - top }, (_, i) => top + i);
    // Vài người ở trên, chia đều từ gần tới xa, và một người ở dưới cho dễ thở.
    const below = Array.from({ length: Math.max(0, Math.min(ranks.length - mine - 1, 8)) }, (_, i) => mine + 1 + i);
    const wantedAbove = Math.min(above.length, below.length > 0 ? arena.offers - 1 : arena.offers);
    const picked = Array.from({ length: wantedAbove }, (_, i) => {
      const from = Math.floor((i * above.length) / wantedAbove);
      const to = Math.floor(((i + 1) * above.length) / wantedAbove);
      return above[from + Math.floor(game.random() * (to - from))]!;
    });
    picked.push(...sample(game, below, arena.offers - picked.length));
    return { list: picked.sort((a, b) => a - b).map((rank) => opponentView(game, ranks[rank]!, rank)) };
  },

  "arena.lineup"(game, player, { heroes, stances }) {
    requireHall(player, unlocks.arena);
    checkLineup(player, heroes);
    player.act.arena.heroes = [...heroes];
    player.act.arena.stances = [...stances];
    game.touch(player.id, "arena");
    return null;
  },

  "arena.fight"(game, player, { opponent, heroes, stances }) {
    const { arena: state } = player.act;
    requireHall(player, unlocks.arena);
    if (state.attempts <= 0) fail("no_attempts");
    const foeRank = rankOf(game, opponent);
    if (opponent === player.id || foeRank === null) fail("bad_target");
    const ranks = game.state.world.act.arena;
    const before = rankOf(game, player.id);
    if (foeRank < reachOf(before ?? ranks.length)) fail("bad_target");
    checkLineup(player, heroes);

    state.attempts--;
    if (state.heroes.length === 0) {
      state.heroes = [...heroes];
      state.stances = [...stances];
    }
    let rank = before ?? ranks.push(player.id) - 1;
    const foe = game.player(opponent);
    const theirs = foe.act.arena.heroes.length > 0 ? foe.act.arena.heroes : byStrength(foe).slice(0, arena.heroes);
    const foeStances = foe.act.arena.heroes.length > 0 ? foe.act.arena.stances : habitStances(game, foe);
    const { rounds, won } = fightDuel(game, { player, heroes, stances }, { player: foe, heroes: theirs, stances: foeStances });
    if (won && foeRank < rank) {
      ranks[foeRank] = player.id;
      ranks[rank] = opponent;
      rank = foeRank;
      game.touch(opponent, "arena");
    }
    game.touch(player.id, "arena");
    const first = won && !state.won;
    if (first) state.won = true;
    const prize = mergeRewards(won ? ARENA_REWARDS.win : ARENA_REWARDS.loss, first ? ARENA_REWARDS.firstWin : {});
    const reward = game.give(player.id, scaledFor(player, prize), heroes);
    game.track(player.id, "arena", { won });
    return { won, rounds, rankBefore: before === null ? null : before + 1, rankAfter: rank + 1, reward };
  },
};

export function arenaView(game: GameCore, player: Player): PlayerView["arena"] {
  const rank = rankOf(game, player.id);
  const { attempts, heroes, stances, won = false } = player.act.arena;
  return { rank: rank === null ? null : rank + 1, attempts, heroes, stances, won };
}

/** Điểm hiện kèm hạng là tổng sức đánh của ba hiệp khách mạnh nhất. */
export function arenaRows(game: GameCore): RankingRow[] {
  return game.state.world.act.arena.flatMap((id, index) => {
    const player = game.state.players.get(id);
    if (!player) return [];
    const strength = byStrength(player).slice(0, arena.heroes).reduce((sum, hero) => sum + heroStrength(player, hero), 0);
    return rankingRow(game, id, index + 1, Math.round(strength)) ?? [];
  });
}
