import type { BuildingId, SectId, Troops } from "@smtb/config";
import type { CommandArgs, CommandErrorCode, CommandName, CommandResults } from "@smtb/protocol";
import { expect } from "vitest";
import { Game, GameError, type GameState, newWorld, type Player } from "../../src/index.ts";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

let template: GameState | null = null;

/** Thế giới nhỏ có sẵn môn phái máy, mỏ và sơn tặc. Dựng một lần rồi chép cho từng bài. */
export function world(): Game {
  template ??= newWorld({ seed: 7, mapSize: 96, now: 0 });
  return new Game(structuredClone(template));
}

export type Setup = Partial<Record<BuildingId, number>> & { troops?: Troops; silver?: number };

export function join(game: Game, id = "p1", { troops, silver, ...levels }: Setup = {}, sect: SectId = "hoa_son"): Player {
  const player = game.addPlayer({ id, name: `Người ${id}`, sect });
  Object.assign(player.buildings, levels);
  if (troops) player.troops = { ...troops };
  if (silver !== undefined) player.res.silver = silver;
  game.unlockHeroes(player);
  game.takeOutput();
  return player;
}

export function run<K extends CommandName>(game: Game, player: Player, name: K, args: CommandArgs[K]): CommandResults[K] {
  return game.execute(player.id, name, args);
}

/** Lệnh phải bị từ chối với đúng mã, và không được đổi gì trong thế giới. */
export function refuse<K extends CommandName>(game: Game, player: Player, code: CommandErrorCode, name: K, args: CommandArgs[K]): void {
  const before = JSON.stringify(game.snapshot());
  let thrown: unknown;
  try {
    game.execute(player.id, name, args);
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(GameError);
  expect((thrown as GameError).code).toBe(code);
  expect(JSON.stringify(game.snapshot())).toBe(before);
}

/** Nhảy giờ mà không chạy từng giây ở giữa: dùng khi bài kiểm thử chỉ quan tâm mốc cuối. */
export function jump(game: Game, to: number): void {
  game.state.world.now = to - 1_000;
  game.advance(to);
}

export const notices = (game: Game, code: string) => game.takeOutput().notices.filter((entry) => entry.notice.code === code);
