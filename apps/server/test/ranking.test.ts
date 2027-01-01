import { expect, test } from "vitest";
import { Rankings } from "../src/ranking.ts";
import { FakeGame } from "./fake-game.ts";

function world() {
  const game = new FakeGame();
  for (const [id, raids, power, npc] of [["a", 5, 10, false], ["b", 9, 30, false], ["c", 5, 20, false], ["d", 0, 5, false], ["máy", 99, 99, true]] as const) {
    Object.assign(game.addPlayer({ id, name: id, sect: "hoa_son", npc }), { power, stats: { raids, bandits: 0 } });
  }
  return game;
}

test("xếp theo điểm, bằng điểm thì bằng hạng, không tính môn phái của máy", () => {
  const { rows, me } = new Rankings(world(), () => []).get("raids", "c");
  expect(rows.map((r) => [r.rank, r.id, r.score])).toEqual([[1, "b", 9], [2, "a", 5], [2, "c", 5]]);
  expect(me).toMatchObject({ id: "c", rank: 2 });
  expect(new Rankings(world(), () => []).get("power", "d").rows.map((r) => r.id)).toEqual(["b", "c", "a", "d"]);
});

test("chưa có điểm thì chưa có hạng, bảng trống thì trả rỗng", () => {
  const rankings = new Rankings(world(), () => []);
  expect(rankings.get("raids", "d").me).toBeNull();
  expect(rankings.get("bandits", "a")).toEqual({ rows: [], me: null });
});

test("bảng của hoạt động lấy từ nơi khác, và được nhớ vài giây", () => {
  let calls = 0;
  const row = { rank: 1, id: "a", name: "a", sect: null, guild: null, score: 7 };
  const rankings = new Rankings(world(), (board) => (calls++, board === "arena" ? [row] : []));
  expect(rankings.get("arena", "a")).toEqual({ rows: [row], me: row });
  expect(rankings.get("arena", "b").me).toBeNull();
  expect(calls).toBe(1);
});

test("bảng bang hội: dòng của mình là bang của mình", () => {
  const game = world();
  game.state.guilds.set("g1", { id: "g1", name: "Bang Một", tag: "MOT", createdAt: 0, members: [], defense: null, defenseReadyAt: 0 });
  game.state.players.get("a")!.guildId = "g1";
  const rankings = new Rankings(game, () => []);
  expect(rankings.get("guilds", "a").me).toMatchObject({ id: "g1", name: "Bang Một", guild: "MOT", sect: null });
  expect(rankings.get("guilds", "b").me).toBeNull();
});
