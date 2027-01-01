import { army as armyConfig } from "@smtb/config";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { positionAt } from "../src/shared.ts";
import { addBandit, addNode, count, HOUR, join, MINUTE, objectOf, refuse, reportsOf, run, setup, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
});
const only = (): Army => [...game.state.armies.values()][0]!;
const gather = (player: string, node: string, troops = { guard1: 60 }, hero: "nhat_dau" | "lao_thiet" | "quy_tieu_that" = "nhat_dau") =>
  run(game, player, "army.send", { heroes: [hero], troops, target: { kind: "node", id: node }, mode: "gather" }).army;

describe("xuất quân", () => {
  test("lệnh sai bị từ chối và không đổi gì", () => {
    join(game, "a", "thieu_lam", 20, 20, { shield: true });
    join(game, "b", "minh_giao", 40, 20, { shield: true });
    const node = addNode(game, 25, 20);
    const send = { heroes: ["nhat_dau" as const], troops: { guard1: 60 }, target: { kind: "node" as const, id: node }, mode: "gather" as const };
    refuse(game, "a", "army.send", { ...send, heroes: ["giac_hai"] }, "hero_unknown");
    refuse(game, "a", "army.send", { ...send, heroes: ["nhat_dau", "nhat_dau"] }, "hero_unknown");
    refuse(game, "a", "army.send", { ...send, troops: {} }, "army_empty");
    refuse(game, "a", "army.send", { ...send, troops: { guard1: 61 } }, "not_enough_troops");
    refuse(game, "a", "army.send", { ...send, troops: { guard1: 500 } }, "army_too_big");
    refuse(game, "a", "army.send", { ...send, target: { kind: "node", id: "nope" } }, "target_gone");
    refuse(game, "a", "army.send", { ...send, target: { kind: "post", id: "nope" } }, "bad_target");
    refuse(game, "a", "army.send", { ...send, target: { kind: "stronghold", id: "b" }, mode: "attack" }, "target_shielded");
    refuse(game, "a", "army.send", { ...send, target: { kind: "stronghold", id: "a" }, mode: "attack" }, "bad_target");
    refuse(game, "a", "army.send", { ...send, target: { kind: "stronghold", id: "b" }, mode: "reinforce" }, "bad_target");
    run(game, "a", "army.send", send);
    refuse(game, "a", "army.send", send, "army_limit");
  });

  test("số đạo theo Chính Điện: 1, rồi 2 từ cấp 3, rồi 3 từ cấp 8", () => {
    for (const [level, limit] of [[2, 1], [3, 2], [7, 2], [8, 3]] as const) {
      const id = `p${level}`;
      const player = join(game, id, "thieu_lam", 10 + level * 5, 20, { level: 10, troops: { guard1: 100 } });
      player.buildings.main_hall = level;
      const heroes = ["nhat_dau", "giac_hai", "vien_dung"] as const;
      const cell = { kind: "cell" as const, x: 30, y: 50 };
      for (let i = 0; i < limit; i++) run(game, id, "army.send", { heroes: [heroes[i]!], troops: { guard1: 10 }, target: cell, mode: "gather" });
      refuse(game, id, "army.send", { heroes: [heroes[2]], troops: { guard1: 10 }, target: cell, mode: "gather" }, "army_limit");
    }
  });

  test("một hiệp khách không ở hai nơi", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 100 } });
    const cell = { kind: "cell" as const, x: 30, y: 50 };
    const { army } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 10 }, target: cell, mode: "gather" });
    refuse(game, "a", "army.send", { heroes: ["giac_hai", "nhat_dau"], troops: { guard1: 10 }, target: cell, mode: "gather" }, "hero_busy");
    expect(game.playerView("a").heroes.find((hero) => hero.id === "nhat_dau")!.armyId).toBe(army);
  });
});

describe("hành quân", () => {
  test("tới nơi đúng từng mili giây dù thế giới chạy thưa hay dày", () => {
    const outcomes = [1000, 60_000, 977].map((step) => {
      const { game } = setup();
      join(game, "a", "thieu_lam", 20, 20);
      const node = addNode(game, 33, 27);
      game.execute("a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 60 }, target: { kind: "node", id: node }, mode: "gather" });
      while (game.now < HOUR) game.advance(Math.min(HOUR, game.now + step));
      game.takeOutput();
      return JSON.stringify(game.snapshot());
    });
    expect(outcomes[1]).toBe(outcomes[0]);
    expect(outcomes[2]).toBe(outcomes[0]);
  });

  test("tốc độ gốc 0,25 ô mỗi giây, toàn Khinh Công nhanh hơn 15%", () => {
    join(game, "a", "thieu_lam", 20, 20);
    gather("a", addNode(game, 30, 20));
    expect(only().speed).toBeCloseTo(armyConfig.baseSpeed);
    expect(game.armyView(only().id, "a").own!.arriveAt).toBe(40_000);
    wait(game, 20_000);
    expect(positionAt(only(), game.now).x).toBeCloseTo(25);
    game.advance(39_999);
    expect(only().state).toBe("march");
    game.advance(40_000);
    expect(only().state).toBe("gather");
    join(game, "b", "thieu_lam", 20, 40);
    gather("b", addNode(game, 30, 40), { swift1: 10 } as never);
    expect([...game.state.armies.values()][1]!.speed).toBeCloseTo(armyConfig.baseSpeed * 1.15);
  });

  test("rút quân giữa đường thì về nhà với đủ quân", () => {
    const player = join(game, "a", "thieu_lam", 20, 20);
    const army = gather("a", addNode(game, 40, 20));
    expect(player.troops.guard1).toBeUndefined();
    wait(game, 20_000);
    run(game, "a", "army.recall", { army });
    refuse(game, "a", "army.recall", { army }, "nothing_to_do");
    wait(game, 20_000);
    expect(game.state.armies.size).toBe(0);
    expect(player.troops).toEqual({ guard1: 60, swift1: 60, ranged1: 60 });
  });

  test("đổi hướng từ chỗ đang đứng; không điều được quân người khác", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "thieu_lam", 50, 50);
    const army = gather("a", addNode(game, 40, 20));
    const other = addNode(game, 25, 30);
    wait(game, 20_000);
    refuse(game, "b", "army.recall", { army }, "not_yours");
    run(game, "a", "army.redirect", { army, target: { kind: "node", id: other }, mode: "gather" });
    expect(only().path[0]).toEqual([25, 20]);
    wait(game, 40_000);
    expect(only().state).toBe("gather");
  });

  test("đang bị giữ chân giữa trận thì không rút và không đổi hướng được, hết hạn thì được", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 600 } });
    const { army: id } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 500 }, target: { kind: "bandit", id: addBandit(game, 26, 20, 6) }, mode: "attack" });
    until(game, () => only().state === "fight");
    only().fight!.buffs.push({ kind: "hold", value: 1, until: game.now + 5_000, by: "b" });
    refuse(game, "a", "army.recall", { army: id }, "busy");
    refuse(game, "a", "army.redirect", { army: id, target: { kind: "cell", x: 10, y: 10 }, mode: "attack" }, "busy");
    wait(game, 5_000);
    run(game, "a", "army.recall", { army: id });
    expect(only().state).toBe("return");
  });

  test("đóng quân ở ô trống tới khi được gọi về", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const { army } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 10 }, target: { kind: "cell", x: 24, y: 20 }, mode: "attack" });
    wait(game, HOUR);
    expect(only()).toMatchObject({ state: "station", path: [[24, 20]] });
    run(game, "a", "army.recall", { army });
    wait(game, MINUTE);
    expect(game.state.armies.size).toBe(0);
  });
});

describe("thu thập", () => {
  test("đầy sức mang thì tự về, tài nguyên vào kho", () => {
    const player = join(game, "a", "hoa_son", 20, 20, { res: {} });
    const node = addNode(game, 24, 20, 12_000, "silver");
    gather("a", node, { guard1: 60 }, "lao_thiet");
    wait(game, 16_000);
    expect(objectOf(game, node, "node").by).toBe("a");
    // 60 quân mang 600 đơn vị, mỏ nhả 12.000 mỗi giờ: 3 phút.
    expect(game.armyView(only().id, "a").own!.gatherEndsAt).toBe(16_000 + 3 * MINUTE);
    wait(game, MINUTE);
    expect(game.objectView(node)).toMatchObject({ left: 11_800 });
    wait(game, 2 * MINUTE);
    expect(only().state).toBe("return");
    expect(objectOf(game, node, "node")).toMatchObject({ left: 11_400, by: null });
    wait(game, 16_000);
    expect(player.res.silver).toBeCloseTo(600);
    expect(player.stats.gathered).toBe(600);
    expect(world.events).toContainEqual({ type: "gather", player: "a", resource: "silver", amount: 600 });
    expect(reportsOf(game, "a")).toContainEqual({ kind: "gather", resource: "silver", amount: 600, x: 24, y: 20 });
  });

  test("Nhất Đậu mang thêm 20%, Lão Thiết đào huyền thiết nhanh hơn 25%", () => {
    join(game, "a", "thieu_lam", 20, 20);
    gather("a", addNode(game, 24, 20));
    wait(game, 16_000);
    expect(game.armyView(only().id, "a").own!.gatherEndsAt! - game.now).toBe((720 / 12_000) * HOUR);
    join(game, "b", "hoa_son", 20, 40);
    const id = gather("b", addNode(game, 24, 40, 12_000, "iron"), { guard1: 60 }, "lao_thiet");
    wait(game, 16_000);
    expect(game.armyView(id, "b").own!.gatherEndsAt! - game.now).toBe((600 / 15_000) * HOUR);
  });

  test("mỗi mỏ một đạo; tới sau thì quay về", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "hoa_son", 35, 20);
    const node = addNode(game, 24, 20);
    gather("b", node, { guard1: 60 }, "lao_thiet");
    gather("a", node);
    wait(game, 20_000);
    refuse(game, "b", "army.redirect", { army: only().id, target: { kind: "node", id: node }, mode: "gather" }, "target_occupied");
    wait(game, 30_000);
    const codes = game.takeOutput().notices.filter((entry) => entry.player === "b").map((entry) => entry.notice.code);
    expect(codes).toContain("target_gone");
    expect(objectOf(game, node, "node").by).toBe("a");
  });

  test("mỏ cạn thì biến mất và mọc lại chỗ khác sau 5–15 phút", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const node = addNode(game, 24, 20, 300);
    gather("a", node);
    wait(game, 16_000 + (300 / 12_000) * HOUR);
    expect(game.state.objects.has(node)).toBe(false);
    expect(only()).toMatchObject({ state: "return", cargo: { food: 300 } });
    wait(game, 5 * MINUTE - 1000);
    expect(game.state.objects.size).toBe(0);
    wait(game, 10 * MINUTE + 1000);
    expect([...game.state.objects.values()].map((object) => object.kind)).toEqual(["node"]);
  });

  test("gọi về sớm thì mang phần đã đào được", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const army = gather("a", addNode(game, 24, 20));
    wait(game, 16_000 + MINUTE);
    run(game, "a", "army.recall", { army });
    expect(only().cargo.food).toBeCloseTo(200);
  });
});

describe("đuổi theo", () => {
  test("đón đầu một đạo đang đi rồi giao chiến, đạo thắng đi tiếp việc cũ", () => {
    join(game, "a", "thieu_lam", 20, 20, { troops: { guard1: 200 }, level: 3 });
    join(game, "b", "minh_giao", 30, 40, { troops: { swift1: 50 } });
    const node = addNode(game, 20, 50);
    const target = gather("a", node, { guard1: 200 });
    run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 50 }, target: { kind: "army", id: target }, mode: "attack" });
    until(game, () => game.state.armies.get(target)!.state === "fight");
    const [me, foe] = [...game.state.armies.values()].map((army) => army.path[0]!);
    expect(Math.hypot(me![0] - foe![0], me![1] - foe![1])).toBeLessThanOrEqual(1.5);
    until(game, () => game.state.armies.get(target)!.state === "march");
    until(game, () => game.state.armies.get(target)!.state === "gather");
    expect(count(game.state.armies.get(target)!.troops)).toBeGreaterThan(150);
  });

  test("mục tiêu về tới nhà thì thôi", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 55, 20);
    const target = gather("a", addNode(game, 23, 20));
    const { army } = run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 50 }, target: { kind: "army", id: target }, mode: "attack" });
    wait(game, 20_000);
    run(game, "a", "army.recall", { army: target });
    wait(game, 15_000);
    expect(game.state.armies.get(army)!.state).toBe("return");
  });

  test("đang đuổi thì bị chặn đánh, mục tiêu về nhà trong lúc đó: thắng xong phải về, không đứng lại mãi", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 50, 20, { troops: { swift1: 400 }, level: 6 });
    join(game, "c", "hoa_son", 38, 24, { troops: { guard1: 200 }, level: 6 });
    const target = gather("a", addNode(game, 23, 20));
    const attack = (from: string, hero: "quy_tieu_that" | "lao_thiet", troops: object, id: string) =>
      run(game, from, "army.send", { heroes: [hero], troops, target: { kind: "army", id }, mode: "attack" }).army;
    const hunter = attack("b", "quy_tieu_that", { swift1: 400 }, target);
    attack("c", "lao_thiet", { guard1: 200 }, hunter);
    until(game, () => game.state.armies.get(hunter)!.state === "fight");
    run(game, "a", "army.recall", { army: target });
    until(game, () => !game.state.armies.has(target));
    expect(game.state.armies.get(hunter)!.state).toBe("fight");
    until(game, () => game.state.armies.get(hunter)!.fight === undefined);
    const won = game.state.armies.get(hunter)!;
    expect([won.state, count(won.troops) > 0]).toEqual(["return", true]);
    until(game, () => !game.state.armies.has(hunter));
  });
});

describe("do thám và cảnh báo", () => {
  test("chim câu bay thẳng, báo về tình hình, bên kia biết bị dòm ngó", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 50, 20, { res: { food: 777 } });
    refuse(game, "a", "scout.send", { target: { kind: "cell", x: 3, y: 3 } }, "bad_target");
    run(game, "a", "scout.send", { target: { kind: "stronghold", id: "b" } });
    expect(game.playerView("a").heroes[0]!.armyId).toBeNull();
    wait(game, 20_000);
    const { reports, notices } = game.takeOutput();
    expect(notices).toContainEqual({ player: "b", notice: { code: "scouted", params: { by: "Môn phái a" } } });
    expect(reports.find((report) => report.player === "a")!.body).toMatchObject({
      kind: "scout",
      sect: "minh_giao",
      troops: { guard1: 60, swift1: 60, ranged1: 60 },
      heroes: [{ id: "quy_tieu_that", level: 1 }],
      wall: 1,
      reinforcements: 0,
      away: 0,
      learned: ["doat_menh_trao"],
    });
    expect(reports.find((report) => report.player === "b")!.body).toEqual({ kind: "scouted", byName: "Môn phái a" });
    expect(world.events).toContainEqual({ type: "scout", player: "a" });
    wait(game, 20_000);
    expect(game.state.armies.size).toBe(0);
  });

  test("báo cả số quân của chủ nhà đang ở ngoài, không nói họ ở đâu", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 50, 20);
    run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 50 }, target: { kind: "node", id: addNode(game, 54, 20) }, mode: "gather" });
    const [out] = [...game.state.armies.values()];
    run(game, "a", "scout.send", { target: { kind: "stronghold", id: "b" } });
    wait(game, 20_000);
    const seen = reportsOf(game, "a").find((body) => body.kind === "scout")!;
    expect(seen).toMatchObject({ kind: "scout", away: count(out!.troops) });
    expect(count((seen as { troops: object }).troops as never) + count(out!.troops)).toBe(180);
  });

  test("tối đa ba chim cùng lúc, không tính vào số đạo", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 50, 20);
    for (let i = 0; i < 3; i++) run(game, "a", "scout.send", { target: { kind: "stronghold", id: "b" } });
    refuse(game, "a", "scout.send", { target: { kind: "stronghold", id: "b" } }, "army_limit");
    gather("a", addNode(game, 24, 20));
  });

  test("người bị nhắm tới thấy ngay, Dạ Hành Bộ làm chậm 20 giây", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const thief = join(game, "b", "minh_giao", 50, 20);
    const attack = { heroes: ["quy_tieu_that" as const], troops: { swift1: 50 }, target: { kind: "stronghold" as const, id: "a" }, mode: "attack" as const };
    const first = run(game, "b", "army.send", attack).army;
    expect(game.playerView("a").incoming).toMatchObject([{ army: first, fromName: "Môn phái b", target: { kind: "stronghold" }, rally: false }]);
    run(game, "b", "army.recall", { army: first });
    expect(game.playerView("a").incoming).toEqual([]);
    wait(game, 1000);
    thief.heroes.quy_tieu_that!.slots.lightness = "da_hanh_bo";
    run(game, "b", "army.send", attack);
    game.takeOutput();
    wait(game, 19_999);
    expect(game.playerView("a").incoming).toEqual([]);
    expect(game.takeOutput().players.get("a")?.has("incoming")).toBeFalsy();
    wait(game, 1);
    expect(game.playerView("a").incoming).toHaveLength(1);
    expect(game.takeOutput().players.get("a")?.has("incoming")).toBe(true);
  });

  test("nhắm vào đạo đang đi thì chủ đạo cũng được báo", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 50, 20);
    const target = gather("a", addNode(game, 24, 40));
    run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 50 }, target: { kind: "army", id: target }, mode: "attack" });
    expect(game.playerView("a").incoming).toMatchObject([{ target: { kind: "army", id: target } }]);
  });
});

test("kẻ đuổi theo hết mục tiêu thì cảnh báo cũng hết", () => {
  join(game, "a", "thieu_lam", 20, 20);
  join(game, "b", "minh_giao", 55, 20);
  const target = gather("a", addNode(game, 23, 20));
  run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 50 }, target: { kind: "army", id: target }, mode: "attack" });
  wait(game, 1_000);
  run(game, "a", "army.recall", { army: target });
  game.takeOutput();
  while (game.state.armies.has(target)) game.advance(game.now + 10);
  expect(game.playerView("a").incoming).toEqual([]);
  expect(game.takeOutput().players.get("a")?.has("incoming")).toBe(true);
});

test("sơn tặc bị diệt thì đạo khác đang tới quay về", () => {
  join(game, "a", "thieu_lam", 20, 20);
  const bandit = addBandit(game, 40, 20);
  run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 60 }, target: { kind: "bandit", id: bandit }, mode: "attack" });
  wait(game, 5000);
  game.removeObject(bandit);
  expect(only().state).toBe("return");
});
