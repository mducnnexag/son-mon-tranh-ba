import { type HeroId, openingDuel, type SectId, SECT_HEROES, sectRules, sects, type StanceId } from "@smtb/config";
import type { Effect } from "@smtb/protocol";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { addBandit, type BattleReport, join, MINUTE, refuse, run, setup, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
let effects: Effect[];
let reports: { player: string; body: BattleReport }[];
beforeEach(() => {
  world = setup();
  game = world.game;
  effects = [];
  reports = [];
});

const army = (id: string): Army => game.state.armies.get(id)!;
const first = (id: string): HeroId => SECT_HEROES[game.player(id).sect][0];
function collect(): void {
  const output = game.takeOutput();
  effects.push(...output.effects.map(({ effect }) => effect));
  for (const { player, body } of output.reports) if (body.kind === "battle") reports.push({ player, body });
}
const duels = () => effects.filter((effect) => effect.kind === "duel");
const won = () => Object.fromEntries(world.events.flatMap((event) => (event.type === "duel" ? [[event.player, event.won]] : [])));

/** `a` đem quân đi đóng ở một ô, `b` tới đánh. Chạy tới khi vào trận. */
function meet(mine: StanceId | null, theirs: StanceId | null | undefined, sect: SectId = "thieu_lam"): { me: Army; foe: Army } {
  join(game, "a", sect, 20, 20, { level: 3, troops: { guard1: 400 } });
  join(game, "b", "minh_giao", 36, 20, { level: 3, troops: { guard1: 400 } });
  const { army: foe } = run(game, "b", "army.send", {
    heroes: ["quy_tieu_that"],
    troops: { guard1: 200 },
    target: { kind: "cell", x: 30, y: 20 },
    mode: "attack",
    ...(theirs !== undefined && { stance: theirs }),
  });
  until(game, () => army(foe).state === "station");
  const { army: me } = run(game, "a", "army.send", { heroes: [first("a")], troops: { guard1: 300 }, target: { kind: "army", id: foe }, mode: "attack", stance: mine });
  until(game, () => (collect(), army(me).state === "fight"));
  return { me: army(me), foe: army(foe) };
}

describe("tỷ võ giữa hai đạo", () => {
  test("bên thắng thế được sĩ khí cả trận; diễn biến, sự kiện và báo cáo hai phía đều ghi lại", () => {
    const { me, foe } = meet("attack", "break");
    expect(me.fight!.duel).toEqual({ mine: "attack", theirs: "break", result: "win" });
    expect(me.fight!.morale).toBeCloseTo(openingDuel.morale);
    expect(foe.fight!.duel).toEqual({ mine: "break", theirs: "attack", result: "loss" });
    expect(foe.fight!.morale ?? 0).toBe(0);
    expect(duels()).toEqual([
      expect.objectContaining({
        kind: "duel",
        a: { unit: me.id, hero: "nhat_dau", stance: "attack" },
        b: { unit: foe.id, hero: "quy_tieu_that", stance: "break" },
        winner: me.id,
      }),
    ]);
    expect(won()).toEqual({ a: true, b: false });
    until(game, () => (collect(), army(me.id).state === "return"));
    const duelOf = (id: string) => reports.find(({ player }) => player === id)!.body.duel;
    expect(duelOf("a")).toEqual({ mine: "attack", theirs: "break", result: "win" });
    expect(duelOf("b")).toEqual({ mine: "break", theirs: "attack", result: "loss" });
  });

  test("Hoa Sơn thắng thế thì sĩ khí gấp đôi", () => {
    expect(meet("attack", "break", "hoa_son").me.fight!.morale).toBeCloseTo(openingDuel.morale * sectRules.hoa_son.duelTimes);
  });

  test("cùng thế là hòa, không ai được gì", () => {
    const { me, foe } = meet("defend", "defend");
    expect(duels()).toHaveLength(1);
    expect(duels()[0]).toMatchObject({ winner: null });
    expect([me.fight!.morale ?? 0, foe.fight!.morale ?? 0]).toEqual([0, 0]);
    expect(won()).toEqual({ a: false, b: false });
  });

  test("không chọn thì ra thế quen tay, từ chối thì không có tỷ võ", () => {
    expect(meet("attack", undefined).foe.stance).toBe(sects.minh_giao.stance);
    world = setup();
    game = world.game;
    effects = [];
    const { me } = meet("attack", null);
    expect(me.fight!.duel).toBeUndefined();
    expect(duels()).toHaveLength(0);
    expect(won()).toEqual({});
  });
});

describe("tỷ võ với người trấn giữ", () => {
  const siege = () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 400 } });
    join(game, "b", "minh_giao", 32, 20, { level: 3, troops: { guard1: 300 } });
  };
  const storm = (from: string, stance: StanceId | null = "attack") =>
    run(game, from, "army.send", { heroes: [first(from)], troops: { guard1: 300 }, target: { kind: "stronghold", id: "b" }, mode: "attack", stance }).army;

  test("dùng thế đã đặt cho người giữ nhà; đạo đánh vào sau và viện binh không tỷ võ lại", () => {
    siege();
    join(game, "c", "hoa_son", 32, 34, { level: 3, troops: { guard1: 400 } });
    run(game, "b", "garrison.set", { hero: "quy_tieu_that", stance: "defend" });
    const mine = storm("a");
    until(game, () => army(mine).state === "fight");
    expect(army(mine).fight!.duel).toEqual({ mine: "attack", theirs: "defend", result: "loss" });
    expect(game.state.world.sieges.b!.fight.duel).toEqual({ mine: "defend", theirs: "attack", result: "win" });
    const later = storm("c");
    until(game, () => army(later).state === "fight");
    expect(game.state.world.sieges.b).toBeDefined();
    expect(army(later).fight!.duel).toBeUndefined();
    collect();
    expect(duels()).toHaveLength(1);
    expect(duels()[0]).toMatchObject({ b: { unit: "b", hero: "quy_tieu_that", stance: "defend" }, winner: "b" });
  });

  test("bỏ trống là thế quen tay, `null` là từ chối; nhà không còn quân thì không ai ra tỷ võ", () => {
    siege();
    const host = game.player("b");
    expect(host.garrisonStance).toBe(sects.minh_giao.stance);
    run(game, "b", "garrison.set", { hero: "quy_tieu_that", stance: null });
    expect(game.playerView("b").garrisonStance).toBeNull();
    run(game, "b", "garrison.set", { hero: "quy_tieu_that" });
    expect(host.garrisonStance).toBe(sects.minh_giao.stance);
    host.troops = {};
    const mine = storm("a");
    until(game, () => (collect(), army(mine).state !== "march"));
    expect(duels()).toHaveLength(0);
  });

  test("đánh sơn tặc thì không có tỷ võ", () => {
    siege();
    const mine = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 300 }, target: { kind: "bandit", id: addBandit(game, 24, 20) }, mode: "attack" }).army;
    until(game, () => (collect(), army(mine).state === "return"));
    expect(duels()).toHaveLength(0);
  });

  test("quân tập kết dùng thế và chủ tướng của người lập", () => {
    siege();
    join(game, "c", "hoa_son", 20, 34, { level: 5, troops: { guard1: 400 } });
    game.player("a").res.silver = game.player("a").res.food = 1e6;
    game.player("a").buildings.main_hall = 6;
    run(game, "a", "guild.create", { name: "Trúc Lâm", tag: "TL" });
    run(game, "c", "guild.join", { guild: game.player("a").guildId! });
    run(game, "a", "rally.create", { target: { kind: "stronghold", id: "b" }, heroes: ["nhat_dau"], troops: { guard1: 300 }, waitSec: 120, stance: "break" });
    const [rally] = game.state.rallies.keys();
    run(game, "c", "rally.join", { rally: rally!, heroes: ["lao_thiet"], troops: { guard1: 300 } });
    until(game, () => game.state.world.sieges.b !== undefined);
    expect(game.state.world.sieges.b!.fight.duel).toMatchObject({ theirs: "break" });
    collect();
    expect(duels()[0]).toMatchObject({ a: { hero: "nhat_dau", stance: "break" } });
    // Chỉ người lập ra mặt.
    expect(Object.keys(won()).sort()).toEqual(["a", "b"]);
  });

  test("do thám thấy thế của người giữ nhà và của đạo quân", () => {
    siege();
    run(game, "b", "garrison.set", { hero: "quy_tieu_that", stance: "defend" });
    run(game, "a", "scout.send", { target: { kind: "stronghold", id: "b" } });
    wait(game, MINUTE);
    const body = game.takeOutput().reports.find(({ player }) => player === "a")!.body;
    expect(body).toMatchObject({ kind: "scout", stance: "defend" });
  });

  test("đang bị đánh thì không đổi được thế", () => {
    siege();
    storm("a");
    until(game, () => game.state.world.sieges.b !== undefined);
    refuse(game, "b", "garrison.set", { hero: "quy_tieu_that", stance: "defend" }, "busy");
  });
});
