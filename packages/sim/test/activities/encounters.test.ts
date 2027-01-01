import { encounter, ENCOUNTERS, SECTS, TROOPS } from "@smtb/config";
import { expect, test } from "vitest";
import { join, jump, refuse, run, world } from "./helper.ts";

const bandit = { type: "bandit", player: "p1", level: 1 } as const;
const put = (player: ReturnType<typeof join>, id: string, expiresAt = Number.MAX_SAFE_INTEGER) =>
  player.act.encounters.pending.push({ uid: `u${player.act.encounters.pending.length}`, id, expiresAt });

test("lần diệt sơn tặc đầu tiên chắc chắn gặp kỳ ngộ, rồi chọn được một lần", () => {
  const game = world();
  const player = join(game);
  game.emit(bandit);
  const [entry] = game.playerView(player.id).encounters;
  expect(entry!.expiresAt).toBe(game.now + encounter.expiresMs);
  const def = ENCOUNTERS.find((other) => other.id === entry!.id)!;
  refuse(game, player, "unknown", "encounter.choose", { uid: entry!.uid, choice: "khong_co" });
  const choice = def.choices.find((other) => !other.cost)!;
  const result = run(game, player, "encounter.choose", { uid: entry!.uid, choice: choice.id });
  expect(choice.outcomes.map((outcome) => outcome.id)).toContain(result.outcome);
  refuse(game, player, "expired", "encounter.choose", { uid: entry!.uid, choice: choice.id });
  expect(player.act.main.find((quest) => quest.id === "c1_5")!.progress).toBe(1);
});

test("không quá số lần mỗi ngày và số chuyện đang chờ", () => {
  const game = world();
  const player = join(game);
  for (let i = 0; i < 300; i++) game.emit(bandit);
  expect(player.act.encounters.pending).toHaveLength(encounter.maxPending);
  for (let round = 0; round < 5; round++) {
    player.act.encounters.pending = [];
    for (let i = 0; i < 300; i++) game.emit(bandit);
  }
  expect(player.act.encounters.today).toBe(encounter.perDay);
});

test("quá hạn thì mất, không chọn được nữa", () => {
  const game = world();
  const player = join(game);
  put(player, "e_cart", game.now + 5_000);
  game.state.world.now += 5_000;
  refuse(game, player, "expired", "encounter.choose", { uid: "u0", choice: "push" });
  game.advance(game.now + 1_000);
  expect(player.act.encounters.pending).toHaveLength(0);
});

test("thiếu tiền thì không mất gì, đủ tiền thì trừ đúng", () => {
  const game = world();
  const player = join(game, "p1", { silver: 10 });
  put(player, "e_bun");
  refuse(game, player, "not_enough_silver", "encounter.choose", { uid: "u0", choice: "pay" });
  player.res.silver = 100;
  run(game, player, "encounter.choose", { uid: "u0", choice: "pay" });
  expect(player.res.silver).toBe(40);
});

test("thiện giảm ác danh, ác tăng ác danh, và người bị thương nằm ở Dược Lư chứ không mất", () => {
  const game = world();
  const player = join(game);
  game.addInfamy(player.id, 10);
  put(player, "e_cart");
  run(game, player, "encounter.choose", { uid: "u0", choice: "push" });
  expect(game.infamyOf(player.id)).toBe(8);

  const total = () => TROOPS.reduce((sum, id) => sum + (player.troops[id] ?? 0) + (player.wounded[id] ?? 0), 0);
  const before = total();
  let lost = 0;
  for (let i = 0; i < 40 && lost === 0; i++) {
    player.act.encounters.pending = [];
    put(player, "e_cart");
    lost = run(game, player, "encounter.choose", { uid: "u0", choice: "rob" }).lost;
  }
  expect(lost).toBeGreaterThan(0);
  expect(total()).toBe(before);
});

test("chuyện theo ác danh chỉ tới đúng người, và đi hết mới lặp lại", () => {
  const game = world();
  const saint = join(game, "saint", { main_hall: 5 });
  const villain = join(game, "villain", { main_hall: 5 });
  game.addInfamy("villain", 80);
  for (const player of [saint, villain]) {
    for (let i = 0; i < 3_000; i++) {
      player.act.encounters.today = 0;
      game.emit({ type: "scout", player: player.id });
      player.act.encounters.pending = [];
      if (i === 40) expect(new Set(player.act.encounters.seen).size).toBe(player.act.encounters.seen.length);
    }
  }
  const met = (player: typeof saint) => {
    const ids = new Set<string>();
    for (let i = 0; i < 2_000; i++) {
      player.act.encounters.today = 0;
      game.emit({ type: "scout", player: player.id });
      for (const entry of player.act.encounters.pending.splice(0)) ids.add(entry.id);
    }
    return ids;
  };
  const good = met(saint);
  const bad = met(villain);
  expect(good).toContain("e_festival");
  expect(good).not.toContain("e_hunter");
  expect(bad).toContain("e_hunter");
  expect(bad).not.toContain("e_festival");
  expect(bad).toContain("e_cart");
});

test("chuyện trong nhà chỉ tới khi người ấy đã về, phái nào cũng có ít nhất một chuyện của mình", () => {
  for (const sect of SECTS) {
    const game = world();
    const player = join(game, "p1", { main_hall: 9 }, sect);
    const ids = new Set<string>();
    for (let i = 0; i < 2_000; i++) {
      player.act.encounters.today = 0;
      game.emit({ type: "scout", player: player.id });
      for (const entry of player.act.encounters.pending.splice(0)) ids.add(entry.id);
    }
    for (const { id, heroes } of ENCOUNTERS) if (heroes) expect(ids.has(id), `${sect} ${id}`).toBe(heroes.some((hero) => player.heroes[hero]));
    expect(ENCOUNTERS.some(({ id, heroes }) => heroes && ids.has(id)), sect).toBe(true);
  }
});

test("kỳ ngộ đang chờ không mất khi sang ngày", () => {
  const game = world();
  const player = join(game);
  put(player, "e_cart");
  jump(game, 2 * 86_400_000);
  expect(player.act.encounters.pending).toHaveLength(1);
});
