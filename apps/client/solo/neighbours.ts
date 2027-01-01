import { SECTS } from "@smtb/config";
import type { Game } from "@smtb/sim";
import { Bot } from "../../../packages/sim/balance/bot.ts";

/** Hàng xóm do máy chơi, đủ tám phái. Nửa đầu lập Hội Cây Đa, nửa sau sẵn lòng theo bang của người thật. */
const NAMES = ["Ông Lái Đò", "Cua Đồng", "Tiểu Ớt", "Mèo Mun", "Trúc Già", "Hạt Dẻ", "Gió Bấc", "Tò He", "Sương Sớm", "Nắng Quái", "Lá Rụng", "Bác Cả Chum"];
const JOIN_GAP_MS = 20_000;

const idOf = (index: number): string => `may-${index}`;
export const isNeighbour = (id: string): boolean => id.startsWith("may-");

/** Cả xóm chơi cùng nhau. Gọi `step` sau mỗi lần thế giới tiến lên. */
export function neighbourhood(game: Game, human: () => string | undefined): { step(): void } {
  const bots: Bot[] = [];
  return {
    step() {
      const next = bots.length;
      const friend = next < NAMES.length / 2 ? undefined : human();
      // Nửa sau đợi người thật vào đã, để biết mà theo.
      if (next < NAMES.length && game.now >= next * JOIN_GAP_MS && (next < NAMES.length / 2 || friend)) {
        bots.push(
          new Bot(game, SECTS[next % SECTS.length]!, idOf(next), {
            name: NAMES[next]!,
            joined: next * JOIN_GAP_MS,
            guild: { name: "Hội Cây Đa", tag: "ĐA" },
            idleMs: 30_000,
            ...(friend && { friend }),
          }),
        );
      }
      for (const bot of bots) bot.step();
    },
  };
}
