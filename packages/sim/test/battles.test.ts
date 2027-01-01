import { bandit, bossForce, escort as escortConfig } from "@smtb/config";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { addBandit, addNode, battles, count, HOUR, join, MINUTE, objectOf, refuse, reportsOf, run, setup, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
});
const army = (id: string): Army => game.state.armies.get(id)!;
const full = { guard1: 60, swift1: 60, ranged1: 60 };

describe("sơn tặc", () => {
  test("thắng thì có lợi phẩm, kinh nghiệm, báo cáo; trại mọc lại nơi khác", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { res: {} });
    const camp = addBandit(game, 26, 20);
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: full, target: { kind: "bandit", id: camp }, mode: "attack" });
    until(game, () => game.objectView(camp).kind === "bandit" && (game.objectView(camp) as { fighting: boolean }).fighting);
    wait(game, 5000);
    const shown = game.takeOutput();
    expect(shown.fights.map(({ unit }) => unit[0])).toContain(camp);
    expect(shown.effects.map(({ effect }) => effect.kind)).toContain("battle_start");
    until(game, () => !game.state.objects.has(camp));
    until(game, () => game.state.armies.size === 0);
    const [report] = battles(reportsOf(game, "a"));
    const spec = bandit(1);
    expect(report).toMatchObject({ outcome: "win", role: "attack", place: { kind: "bandit", level: 1, x: 26, y: 20 }, loot: spec.loot, xp: spec.xp });
    expect(report!.foe).toMatchObject({ initial: spec.troops, left: 0 });
    expect(report!.me.left + report!.me.wounded + report!.me.dead).toBe(180);
    expect(report!.log.points.length).toBeGreaterThan(5);
    expect(player.res.silver).toBe(spec.loot.silver);
    expect(player.heroes.nhat_dau!.xp).toBe(spec.xp);
    expect(player.stats.bandits).toBe(1);
    expect(world.events).toContainEqual({ type: "bandit", player: "a", level: 1 });
    expect(count(player.troops) + count(player.wounded)).toBe(180 - report!.me.dead);
    expect(game.state.world.respawns).toHaveLength(1);
  });

  test("thua thì tàn quân mang người bị thương về, sơn tặc hồi đủ", () => {
    const player = join(game, "a", "thieu_lam", 20, 20);
    const camp = addBandit(game, 26, 20, 6);
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 60 }, target: { kind: "bandit", id: camp }, mode: "attack" });
    until(game, () => game.state.armies.size === 0);
    const [report] = battles(reportsOf(game, "a"));
    expect(report).toMatchObject({ outcome: "loss", me: { left: 0 } });
    expect(count(player.wounded)).toBe(report!.me.wounded);
    expect(objectOf(game, camp, "bandit").fight).toBeUndefined();
    expect(objectOf(game, camp, "bandit").left).toBeUndefined();
  });

  test("hai người cùng đánh một trại thì chia lợi phẩm", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "hoa_son", 32, 20);
    const camp = addBandit(game, 26, 20, 2);
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: full, target: { kind: "bandit", id: camp }, mode: "attack" });
    run(game, "b", "army.send", { heroes: ["lao_thiet"], troops: full, target: { kind: "bandit", id: camp }, mode: "attack" });
    until(game, () => !game.state.objects.has(camp));
    const { reports } = game.takeOutput();
    const loot = reports.map(({ body }) => (body.kind === "battle" ? body.loot.silver : 0));
    expect(reports).toHaveLength(2);
    expect(loot[0]! + loot[1]!).toBeGreaterThanOrEqual(bandit(2).loot.silver - 2);
    expect(Math.min(...loot)).toBeGreaterThan(0);
  });
});

describe("rút lui giữa trận", () => {
  test("chịu thêm một nhịp đòn rồi mới đi được", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const camp = addBandit(game, 26, 20, 3);
    const { army: id } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: full, target: { kind: "bandit", id: camp }, mode: "attack" });
    until(game, () => army(id).state === "fight");
    wait(game, 10_000);
    const before = count(army(id).troops);
    const left = count(objectOf(game, camp, "bandit").left!);
    run(game, "a", "army.recall", { army: id });
    expect(count(army(id).troops)).toBeLessThan(before);
    expect(army(id).state).toBe("return");
    expect(left).toBeGreaterThan(0);
    expect(objectOf(game, camp, "bandit").fight).toBeUndefined();
    expect(battles(reportsOf(game, "a"))).toMatchObject([{ outcome: "loss", role: "attack" }]);
  });

  test("bên kia được đuổi theo đạo bỏ chạy", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 300 } });
    join(game, "b", "minh_giao", 30, 20, { level: 3, troops: { swift1: 500 } });
    const node = addNode(game, 40, 20);
    const { army: prey } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 300 }, target: { kind: "node", id: node }, mode: "gather" });
    const { army: hunter } = run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 500 }, target: { kind: "army", id: prey }, mode: "attack" });
    until(game, () => army(prey).state === "fight");
    wait(game, 5000);
    run(game, "a", "army.recall", { army: prey });
    expect(army(hunter)).toMatchObject({ state: "march", target: { kind: "army", id: prey } });
    until(game, () => army(hunter).state === "fight" && army(prey).state === "fight");
    expect(battles(reportsOf(game, "b"))[0]).toMatchObject({ outcome: "draw", role: "attack" });
  });
});

describe("đánh đạo đang thu thập", () => {
  test("thắng thì lấy hàng và chịu 2 ác danh, mỏ trống lại", () => {
    join(game, "a", "thieu_lam", 20, 20, { troops: { guard1: 60 } });
    const robber = join(game, "b", "hoa_son", 32, 20, { level: 3, troops: { ranged1: 400 } });
    const node = addNode(game, 26, 20);
    const { army: prey } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 60 }, target: { kind: "node", id: node }, mode: "gather" });
    wait(game, 2 * MINUTE);
    run(game, "b", "army.send", { heroes: ["lao_thiet"], troops: { ranged1: 400 }, target: { kind: "node", id: node }, mode: "attack" });
    until(game, () => army(prey).state === "fight");
    const cargo = army(prey).cargo.food;
    expect(cargo).toBeGreaterThan(300);
    until(game, () => army(prey).state === "return");
    expect(objectOf(game, node, "node").by).toBeNull();
    expect(army(prey).cargo.food).toBe(0);
    const { reports } = game.takeOutput();
    const mine = battles(reports.filter((entry) => entry.player === "b").map((entry) => entry.body))[0]!;
    expect(mine).toMatchObject({ outcome: "win", role: "attack", infamy: 2, place: { kind: "node" }, loot: { food: Math.floor(cargo) } });
    expect(battles(reports.filter((entry) => entry.player === "a").map((entry) => entry.body))[0]).toMatchObject({ outcome: "loss", role: "defend" });
    expect(game.infamyOf("b")).toBe(2);
    expect(robber.stats.fieldWins).toBe(1);
    expect(world.events).toContainEqual({ type: "field_win", player: "b", victim: "a" });
  });

  test("giữ được mỏ thì đào tiếp", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 400 } });
    join(game, "b", "minh_giao", 32, 20, { troops: { swift1: 50 } });
    const node = addNode(game, 26, 20);
    const { army: id } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 400 }, target: { kind: "node", id: node }, mode: "gather" });
    wait(game, MINUTE);
    run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 50 }, target: { kind: "army", id }, mode: "attack" });
    until(game, () => army(id).state === "fight");
    until(game, () => army(id).state === "gather");
    expect(army(id).cargo.food).toBeGreaterThan(0);
    expect(objectOf(game, node, "node").by).toBe("a");
    expect(battles(reportsOf(game, "a"))[0]).toMatchObject({ outcome: "win", role: "defend" });
  });
});

describe("luật riêng trong trận", () => {
  test("Huyết Diễm Công: thắng trận thì 5% người bị thương trở lại", () => {
    const player = join(game, "a", "minh_giao", 20, 20, { level: 3, troops: { guard1: 400 } });
    player.heroes.quy_tieu_that!.slots.internal = "huyet_diem_cong";
    const camp = addBandit(game, 24, 20, 3);
    const { army: id } = run(game, "a", "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 400 }, target: { kind: "bandit", id: camp }, mode: "attack" });
    let before = 0;
    until(game, () => {
      if (army(id).state === "fight") before = count(army(id).troops);
      return army(id).state === "return";
    });
    expect(count(army(id).troops)).toBeGreaterThan(before - 5);
    expect(battles(reportsOf(game, "a"))[0]!.me.left).toBe(count(army(id).troops));
  });
});

describe("ma đầu", () => {
  test("mỗi đạo đánh bằng sức riêng, sát thương cộng cho đúng người, hạ được thì báo kết thúc", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 600 } });
    join(game, "b", "hoa_son", 32, 20, { level: 3, troops: { guard1: 300 } });
    const boss = game.spawnBoss({ level: 2, hp: 500, endsAt: HOUR, near: { x: 26, y: 20 } });
    for (const [id, hero, guard1] of [["a", "nhat_dau", 600], ["b", "lao_thiet", 300]] as const) {
      run(game, id, "army.send", { heroes: [hero], troops: { guard1 }, target: { kind: "boss", id: boss }, mode: "attack" });
    }
    until(game, () => !game.state.objects.has(boss));
    const dealt = (player: string) =>
      world.events.reduce((sum, event) => (event.type === "boss_damage" && event.player === player ? sum + event.damage : sum), 0);
    expect(dealt("a") + dealt("b")).toBeCloseTo(500, 5);
    expect(dealt("a")).toBeGreaterThan(dealt("b") * 1.5);
    expect(world.events).toContainEqual({ type: "boss_end", boss, defeated: true });
    expect(battles(reportsOf(game, "a"))[0]).toMatchObject({ outcome: "win", place: { kind: "boss", level: 2 } });
    expect(bossForce.perLevel).toBeGreaterThan(0);
  });

  test("đông người đánh cùng lúc: hiệu ứng lên ma đầu không phình ra, độc chỉ tính cho người hạ, diễn biến gộp về một mã", () => {
    const sides = [["a", "duong_mon", "on_nhuoc_lan"], ["b", "duong_mon", "on_nhuoc_lan"], ["c", "cai_bang", "mac_thien_ly"], ["d", "cai_bang", "mac_thien_ly"]] as const;
    sides.forEach(([id, sect, hero], i) => {
      join(game, id, sect, 20 + 12 * (i % 2), 14 + 12 * Math.floor(i / 2), { level: 7, troops: { guard1: 900 }, heroes: { [hero]: 10 } });
    });
    const boss = game.spawnBoss({ level: 1, hp: 1e7, endsAt: 2 * HOUR, near: { x: 26, y: 20 } });
    for (const [id, , hero] of sides) run(game, id, "army.send", { heroes: [hero], troops: { guard1: 900 }, target: { kind: "boss", id: boss }, mode: "attack" });
    until(game, () => [...game.state.armies.values()].every(({ state }) => state === "fight"));
    game.takeOutput();
    const kinds = new Set<string>();
    for (let i = 0; i < 90; i++) {
      wait(game, 1000);
      const { buffs } = objectOf(game, boss, "boss").fight!;
      const keys = buffs.map(({ kind, by }) => `${kind}:${by}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const { kind, by } of buffs) {
        kinds.add(kind);
        expect(game.state.armies.has(by!)).toBe(true);
      }
      const output = game.takeOutput();
      for (const { unit } of output.fights) expect(unit[0]).not.toContain("/");
      for (const { effect } of output.effects) if (effect.kind === "signature") for (const hit of effect.hits) expect(hit.unit).toBe(boss);
    }
    expect([...kinds].sort()).toEqual(["poison", "weaken"]);
  });

  test("hết giờ thì biến mất, quân rút về", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 1_000 } });
    const boss = game.spawnBoss({ level: 1, hp: 1e6, endsAt: MINUTE, near: { x: 26, y: 20 } });
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 1_000 }, target: { kind: "boss", id: boss }, mode: "attack" });
    wait(game, MINUTE);
    expect(world.events).toContainEqual({ type: "boss_end", boss, defeated: false });
    expect([...game.state.armies.values()][0]!.state).toBe("return");
  });
});

describe("áp tiêu và quân máy", () => {
  const post = () => {
    game.addObject({ id: "post", kind: "post", x: 40, y: 20 });
    return game.launchEscort({ player: "a", tier: 1, silver: 1_000, post: "post", heroes: ["nhat_dau"], troops: { guard1: 60 }, speed: 0.8 });
  };

  test("tới trạm thì phát escort_done rồi quay về", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const id = post();
    expect(army(id).speed).toBeCloseTo(0.25 * 0.8);
    refuse(game, "a", "army.redirect", { army: id, target: { kind: "cell", x: 5, y: 5 }, mode: "attack" }, "bad_target");
    wait(game, 100_000);
    expect(world.events).toContainEqual({ type: "escort_done", player: "a", army: id, tier: 1, silver: 1_000 });
    expect(army(id).state).toBe("return");
  });

  test("bị cướp dọc đường thì kẻ cướp lấy phần hàng", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 30, 24, { level: 3, troops: { ranged1: 500 } });
    const id = post();
    const { army: robber } = run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { ranged1: 500 }, target: { kind: "army", id }, mode: "attack" });
    until(game, () => army(robber).state === "return");
    expect(army(robber).cargo.silver).toBe(1_000 * escortConfig.robbedShare);
    expect(world.events).toContainEqual({ type: "escort_robbed", player: "a", by: "b", silver: 1_000 });
    expect(world.events.some((event) => event.type === "escort_done")).toBe(false);
  });

  test("quân máy có dấu riêng báo thắng thua một lần, không lấy tài nguyên", () => {
    const host = join(game, "a", "thieu_lam", 20, 20, { shield: true, res: { food: 90_000 } });
    const weak = game.launchNpcArmy({ from: { x: 30, y: 20 }, target: { kind: "stronghold", id: "a" }, troops: { guard1: 20 }, heroLevel: 1, tag: "wave:1" });
    expect(game.playerView("a").incoming).toMatchObject([{ fromName: "Sơn tặc", fromSect: null }]);
    until(game, () => !game.state.armies.has(weak));
    expect(world.events.filter((event) => event.type === "tagged_army_end")).toEqual([{ type: "tagged_army_end", army: weak, tag: "wave:1", won: false }]);
    const strong = game.launchNpcArmy({ from: { x: 30, y: 20 }, target: { kind: "stronghold", id: "a" }, troops: { guard1: 900 }, heroLevel: 5, tag: "wave:2" });
    until(game, () => !game.state.armies.has(strong));
    expect(world.events.filter((event) => event.type === "tagged_army_end").at(-1)).toEqual({ type: "tagged_army_end", army: strong, tag: "wave:2", won: true });
    game.settle(host);
    expect(host.res.food).toBe(90_000);
    expect(count(host.wounded)).toBeGreaterThan(150);
    expect(game.state.world.sieges).toEqual({});
  });
});

describe("Ma Đầu chỉ đánh ngã", () => {
  test("cả đạo tan mà không ai chết, chín phần mười tự đứng dậy theo về", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 1_000 } });
    const boss = game.spawnBoss({ level: 6, hp: 1e6, endsAt: HOUR, near: { x: 26, y: 20 } });
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 1_000 }, target: { kind: "boss", id: boss }, mode: "attack" });
    until(game, () => [...game.state.armies.values()].some((a) => a.state === "return"));
    const [back] = [...game.state.armies.values()];
    expect(count(back!.dead)).toBe(0);
    expect(count(back!.troops)).toBe(900);
    expect(count(back!.wounded)).toBe(100);
    until(game, () => game.state.armies.size === 0);
    expect(count(game.player("a").troops)).toBe(900);
    expect(count(game.player("a").wounded)).toBe(100);
  });

  test("gọi về giữa trận cũng vậy", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 1_000 } });
    const boss = game.spawnBoss({ level: 3, hp: 1e6, endsAt: HOUR, near: { x: 26, y: 20 } });
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 1_000 }, target: { kind: "boss", id: boss }, mode: "attack" });
    const only = () => [...game.state.armies.values()][0]!;
    until(game, () => only().state === "fight" && count(only().troops) < 700);
    run(game, "a", "army.recall", { army: only().id });
    expect(count(only().dead)).toBe(0);
    expect(count(only().troops)).toBeGreaterThan(900);
    expect(count(only().troops) + count(only().wounded)).toBe(1_000);
  });
});

describe("quân về nhà giữa lúc bị đánh", () => {
  test("nhập trận luôn, và chiến báo của hai bên đều tính cả họ", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 400 } });
    const host = join(game, "b", "minh_giao", 30, 20, { level: 3, troops: { guard1: 200 } });
    const mine = addNode(game, 32, 23);
    const { army: outside } = run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 70 }, target: { kind: "node", id: mine }, mode: "gather" });
    until(game, () => army(outside).state === "gather");
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 400 }, target: { kind: "stronghold", id: "b" }, mode: "attack" });
    until(game, () => game.state.world.sieges.b !== undefined);
    expect(game.state.world.sieges.b!.fight.initial).toBe(130);
    run(game, "b", "army.recall", { army: outside });
    until(game, () => !game.state.armies.has(outside));
    expect(game.state.world.sieges.b!.fight.initial).toBe(200);
    until(game, () => game.state.world.sieges.b === undefined);
    const [raid] = battles(reportsOf(game, "a"));
    for (const side of [raid!.me, raid!.foe]) expect(side.left + side.wounded + side.dead).toBe(side.initial);
    expect(raid!.foe).toMatchObject({ initial: 200, troops: { guard1: 200 } });
    expect(count(host.troops)).toBe(raid!.foe.left);
  });
});
