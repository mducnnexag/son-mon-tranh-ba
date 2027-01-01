import { arena, ARENA_REWARDS, STANCES } from "@smtb/config";
import { expect, test } from "vitest";
import { fightDuel, heroStrength, seatNpcs, stanceFactor } from "../../src/activities/arena.ts";
import { rankingRows } from "../../src/index.ts";
import { join, refuse, run, world } from "./helper.ts";

const stances = ["attack" as const, "defend" as const, "break" as const];

test("ba thế khắc nhau thành vòng", () => {
  expect(stanceFactor("attack", "break")).toBe(1.25);
  expect(stanceFactor("break", "defend")).toBe(1.25);
  expect(stanceFactor("defend", "attack")).toBe(1.25);
  for (const a of STANCES) {
    expect(stanceFactor(a, a)).toBe(1);
    for (const b of STANCES) if (stanceFactor(a, b) > 1) expect(stanceFactor(b, a)).toBe(0.75);
  }
});

test("đoán đúng thế thì người kém vài cấp vẫn thắng; kém quá xa thì không", () => {
  const game = world();
  const me = join(game, "p1", { main_hall: 6 });
  const foe = join(game, "p2", { main_hall: 6 });
  const heroes = ["lao_thiet", "tham_tieu_lau", "luc_doan_thuy"] as const;
  const duel = (level: number) => {
    for (const id of heroes) foe.heroes[id]!.level = level;
    let won = 0;
    for (let i = 0; i < 50; i++) {
      const mine = { player: me, heroes: [...heroes], stances: ["attack" as const, "attack" as const, "attack" as const] };
      const theirs = { player: foe, heroes: [...heroes], stances: ["break" as const, "break" as const, "break" as const] };
      if (fightDuel(game, mine, theirs).won) won++;
    }
    return won;
  };
  expect(duel(8)).toBe(50);
  expect(duel(20)).toBe(0);
  me.heroes.lao_thiet!.slots = { external: "lien_phong_kiem", lightness: "da_hanh_bo" };
  expect(heroStrength(me, "lao_thiet")).toBeCloseTo(100 + 12 + 7.2);
});

test("môn phái máy ngồi sẵn theo lực chiến; gợi ý đủ người, không lộ thế", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 3 });
  const { list } = run(game, player, "arena.opponents", {});
  const ranks = game.state.world.act.arena;
  expect(ranks.length).toBeGreaterThan(3);
  const powers = ranks.map((id) => game.power(id));
  expect(powers).toEqual([...powers].sort((a, b) => b - a));
  expect(list.length).toBe(Math.min(arena.offers, ranks.length));
  expect(new Set(list.map((entry) => entry.id)).size).toBe(list.length);
  expect(JSON.stringify(list)).not.toMatch(/attack|defend|break/);
  expect(game.playerView(player.id).arena.rank).toBeNull();
});

test("thắng người hạng trên thì đổi hạng, hết lượt thì thôi", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 6 });
  for (const hero of Object.values(player.heroes)) hero.level = 20;
  const heroes = ["lao_thiet" as const, "tham_tieu_lau" as const, "luc_doan_thuy" as const];
  const { list } = run(game, player, "arena.opponents", {});
  const ranks = game.state.world.act.arena;
  const total = ranks.length;
  refuse(game, player, "bad_target", "arena.fight", { opponent: player.id, heroes, stances });
  refuse(game, player, "bad_target", "arena.fight", { opponent: "khong_co", heroes, stances });
  refuse(game, player, "hero_unknown", "arena.fight", { opponent: list[0]!.id, heroes: ["giac_hai"], stances });

  const foe = list[0]!;
  const result = run(game, player, "arena.fight", { opponent: foe.id, heroes, stances });
  expect(result).toMatchObject({ won: true, rankBefore: null, rankAfter: foe.rank });
  expect(ranks.indexOf(foe.id)).toBe(total);
  expect(new Set(ranks).size).toBe(total + 1);
  expect(player.act.arena.heroes).toEqual(heroes);
  expect(result.reward.items).toEqual(ARENA_REWARDS.firstWin.items);
  // Thắng người hạng dưới thì giữ nguyên hạng.
  const same = run(game, player, "arena.fight", { opponent: foe.id, heroes, stances });
  expect(same).toMatchObject({ rankBefore: foe.rank, rankAfter: foe.rank });
  // Tín Vật chỉ cho trận thắng đầu tiên trong ngày.
  expect(same.reward.items ?? {}).toEqual({});
  for (let i = 2; i < arena.attemptsPerDay; i++) run(game, player, "arena.fight", { opponent: foe.id, heroes, stances });
  refuse(game, player, "no_attempts", "arena.fight", { opponent: foe.id, heroes, stances });
  expect(rankingRows(game, "arena")[foe.rank - 1]).toMatchObject({ id: player.id, rank: foe.rank });
});

test("không thách vượt quá xa, và chưa đủ cấp thì chưa lên đài", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 3 });
  seatNpcs(game);
  const ranks = game.state.world.act.arena;
  while (ranks.length < 40) ranks.push(join(game, `x${ranks.length}`).id);
  refuse(game, player, "bad_target", "arena.fight", { opponent: ranks[0]!, heroes: ["lao_thiet"], stances });
  for (const entry of run(game, player, "arena.opponents", {}).list) expect(entry.rank).toBeGreaterThan(40 * 0.6);
  player.buildings.main_hall = 2;
  refuse(game, player, "requires_main_hall", "arena.opponents", {});
});

test("đội hình đã lưu được dùng khi bị thách", () => {
  const game = world();
  const me = join(game, "p1", { main_hall: 3 });
  const foe = join(game, "p2", { main_hall: 3 });
  const lineup = { heroes: ["tham_tieu_lau" as const, "lao_thiet" as const], stances: ["break" as const, "break" as const, "break" as const] };
  refuse(game, foe, "hero_unknown", "arena.lineup", { ...lineup, heroes: ["lao_thiet", "lao_thiet"] });
  run(game, foe, "arena.lineup", lineup);
  seatNpcs(game);
  game.state.world.act.arena.push(foe.id);
  const { rounds } = run(game, me, "arena.fight", { opponent: foe.id, heroes: ["lao_thiet"], stances });
  expect(rounds.map((round) => [round.theirs, round.theirStance])).toEqual([["tham_tieu_lau", "break"], ["lao_thiet", "break"]]);
  expect(rounds[1]).toMatchObject({ mine: null, myScore: 0, won: false });
});
