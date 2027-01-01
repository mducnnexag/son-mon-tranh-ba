import type { CommandResults, RankingBoard, RankingRow } from "@smtb/protocol";
import type { GameApi, Player } from "@smtb/sim";

/** Bảng xếp hạng tính lại tối đa một lần trong khoảng này. */
const CACHE_MS = 5_000;
const SHOWN = 50;

type Scored = Omit<RankingRow, "rank">;

export class Rankings {
  #game: GameApi;
  #activityRows: (board: RankingBoard) => RankingRow[];
  #cache = new Map<RankingBoard, { at: number; rows: RankingRow[] }>();

  /** `activityRows` trả về bảng lôi đài, bảng đua và ma đầu, do phần hoạt động quản lý. */
  constructor(game: GameApi, activityRows: (board: RankingBoard) => RankingRow[]) {
    this.#game = game;
    this.#activityRows = activityRows;
  }

  get(board: RankingBoard, viewer: string): CommandResults["ranking.get"] {
    const now = performance.now();
    let cached = this.#cache.get(board);
    if (!cached || now - cached.at >= CACHE_MS) {
      cached = { at: now, rows: this.#compute(board) };
      this.#cache.set(board, cached);
    }
    const mine = board === "guilds" ? this.#game.state.players.get(viewer)?.guildId : viewer;
    return { rows: cached.rows.slice(0, SHOWN), me: cached.rows.find((row) => row.id === mine) ?? null };
  }

  #compute(board: RankingBoard): RankingRow[] {
    const { state } = this.#game;
    switch (board) {
      case "power":
        return this.#rankPlayers((p) => this.#game.strongholdView(p.id).power);
      case "raids":
        return this.#rankPlayers((p) => p.stats.raids);
      case "bandits":
        return this.#rankPlayers((p) => p.stats.bandits);
      case "guilds":
        return rank(
          [...state.guilds.keys()].map((id) => {
            const { name, tag, power } = this.#game.guildSummary(id);
            return { id, name, sect: null, guild: tag, score: power };
          }),
        );
      default:
        return this.#activityRows(board);
    }
  }

  /** Môn phái do máy điều khiển không tranh hạng với người chơi. */
  #rankPlayers(score: (player: Player) => number): RankingRow[] {
    const { players, guilds } = this.#game.state;
    const rows: Scored[] = [];
    for (const player of players.values()) {
      if (player.npc) continue;
      const guild = player.guildId ? (guilds.get(player.guildId)?.tag ?? null) : null;
      rows.push({ id: player.id, name: player.name, sect: player.sect, guild, score: score(player) });
    }
    return rank(rows.filter((row) => row.score > 0));
  }
}

/** Bằng điểm thì bằng hạng. */
function rank(rows: Scored[]): RankingRow[] {
  const sorted = rows.sort((a, b) => b.score - a.score);
  let place = 0;
  return sorted.map((row, i) => {
    if (i === 0 || row.score !== sorted[i - 1]!.score) place = i + 1;
    return { rank: place, ...row };
  });
}
