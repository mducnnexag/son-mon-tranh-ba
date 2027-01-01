/** Dựng nhanh một thế giới phẳng để thử từng luật, với mô-đun hoạt động giả chỉ ghi lại sự kiện. */
import { BUILDINGS, convoy, type HeroId, type Resources, type SectId, type Troops } from "@smtb/config";
import type { CommandArgs, CommandErrorCode, CommandName, CommandResults, ReportBody } from "@smtb/protocol";
import { expect } from "vitest";
import { dayOf } from "../src/activities/day.ts";
import { type ActivityModule, GameError, type GameEvent, type GameState, type Player, type WorldObject } from "../src/contract.ts";
import { Game } from "../src/game.ts";
import { terrainOf } from "../src/land.ts";
import { Ground } from "../src/terrain.ts";

export const SIZE = 64;
export const SEED = 424_242;
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

export function fakeActivities(events: GameEvent[] = []): ActivityModule {
  return {
    createPlayerState: () => ({
      chapter: 0,
      main: [],
      day: 0,
      daily: { quests: [], points: 0, chests: [] },
      bounties: { refreshAt: 0, board: [] },
      encounters: { today: 0, pending: [], seen: [] },
      arena: { attempts: 0, heroes: [], stances: [] },
      campaign: { stars: [], sweeps: 0 },
      dungeon: { runs: 0, best: 0, run: null },
      escort: { left: 0 },
      contest: { day: 0, score: 0 },
      activeAt: 0,
    }),
    createWorldState: () => ({
      boss: null,
      nextBossAt: 0,
      bossNoticed: false,
      lastBoss: [],
      arena: [],
      contest: { day: 0, board: "gather", endsAt: 0 },
      defenses: {},
    }),
    onEvent: (_game, event) => void events.push(structuredClone(event)),
    onTick: () => {},
    execute: () => undefined,
    playerView: () => ({
      quests: { chapter: 0, main: [], chapterClaimable: false },
      daily: { quests: [], points: 0, chests: [], resetsAt: 0 },
      bounties: { board: [], refreshAt: 0 },
      encounters: [],
      arena: { rank: null, attempts: 0, heroes: [], stances: [], won: false },
      campaign: { stars: [], sweeps: 0 },
      dungeon: { runs: 0, best: 0, run: null },
      escort: { left: 0 },
      contest: { score: 0 },
    }),
    worldView: () => ({ boss: null, nextBossAt: 0, contest: { board: "gather", endsAt: 0 } }),
    contestBoard: () => "gather",
  };
}

export function flatTerrain(): void {
  terrainOf(SEED, SIZE).ground.fill(Ground.plain);
}

export type World = { game: Game; events: GameEvent[] };

/** Mặc định dùng mô-đun hoạt động giả; truyền bản thật vào để thử cả hai phần nối với nhau. */
export function setup(real?: ActivityModule): World {
  flatTerrain();
  const events: GameEvent[] = [];
  const activities = real ?? fakeActivities(events);
  const state: GameState = {
    world: { seed: SEED, mapSize: SIZE, now: 0, rng: 7, nextId: 1, respawns: [], sieges: {}, act: activities.createWorldState(0) },
    players: [],
    armies: [],
    objects: [],
    guilds: [],
    rallies: [],
  };
  return { game: new Game(state, { activities }), events };
}

type PlayerOptions = { level?: number; troops?: Troops; res?: Partial<Resources>; heroes?: Partial<Record<HeroId, number>>; npc?: boolean; shield?: boolean };

/** Người chơi ở đúng chỗ, mọi công trình cùng cấp, không khiên trừ khi yêu cầu. Gỡ mỏ và sơn tặc tự sinh. */
export function join(game: Game, id: string, sect: SectId, x: number, y: number, options: PlayerOptions = {}): Player {
  const player = game.addPlayer({ id, name: `Môn phái ${id}`, sect, npc: options.npc ?? false, at: { x, y } });
  for (const object of [...game.state.objects.values()]) game.removeObject(object.id);
  if (options.level) {
    for (const building of BUILDINGS) player.buildings[building] = options.level;
    game.unlockHeroes(player);
  }
  if (options.troops) player.troops = { ...options.troops };
  if (options.res) player.res = { food: 0, wood: 0, iron: 0, silver: 0, ...options.res };
  for (const [hero, level] of Object.entries(options.heroes ?? {}) as [HeroId, number][]) player.heroes[hero] = { level, xp: 0, slots: {} };
  if (!options.shield) player.shieldUntil = 0;
  player.resAt = game.now;
  game.takeOutput();
  return player;
}

/** Hôm nay không còn đoàn sơn tặc nào đi ngang chỗ nấp của người này, để bài thử chỉ có những đạo do nó gửi. */
export function noConvoys(game: Game, id: string): void {
  game.player(id).convoys = { day: dayOf(game.now), count: convoy.perDay, met: true };
}

export function addNode(game: Game, x: number, y: number, left = 12_000, resource: "food" | "wood" | "iron" | "silver" = "food"): string {
  const id = game.newId("n");
  game.addObject({ id, kind: "node", resource, level: 1, x, y, left, by: null });
  return id;
}

export function addBandit(game: Game, x: number, y: number, level = 1): string {
  const id = game.newId("b");
  game.addObject({ id, kind: "bandit", level, x, y });
  return id;
}

export const objectOf = <K extends WorldObject["kind"]>(game: Game, id: string, _kind: K) =>
  game.state.objects.get(id) as Extract<WorldObject, { kind: K }>;

/** Gửi lệnh và bỏ qua kết quả trả về. */
export function run<K extends CommandName>(game: Game, player: string, name: K, args: CommandArgs[K]): CommandResults[K] {
  return game.execute(player, name, args);
}

/** Lệnh phải bị từ chối đúng lý do và không được đổi bất cứ thứ gì. */
export function refuse<K extends CommandName>(game: Game, player: string, name: K, args: CommandArgs[K], code: CommandErrorCode): void {
  const before = JSON.stringify(game.snapshot());
  let caught: unknown;
  try {
    game.execute(player, name, args);
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(GameError);
  expect((caught as GameError).code).toBe(code);
  expect(JSON.stringify(game.snapshot())).toBe(before);
}

export const wait = (game: Game, ms: number): void => game.advance(game.now + ms);

/** Chạy từng giây tới khi điều kiện đúng, tối đa `limit`. */
export function until(game: Game, done: () => boolean, limit = 2 * HOUR): void {
  const end = game.now + limit;
  while (!done()) {
    if (game.now >= end) throw new Error("chờ quá lâu mà chưa xảy ra");
    game.advance(game.now + 1000);
  }
}

export type BattleReport = Extract<ReportBody, { kind: "battle" }>;
/** Gom báo cáo của từng người qua nhiều lần lấy đầu ra. */
export function reportsOf(game: Game, player: string): ReportBody[] {
  return game.takeOutput().reports.filter((report) => report.player === player).map((report) => report.body);
}
export const battles = (list: ReportBody[]): BattleReport[] => list.filter((body) => body.kind === "battle");
export const count = (troops: Troops): number => Object.values(troops).reduce((sum, n) => sum + n, 0);
