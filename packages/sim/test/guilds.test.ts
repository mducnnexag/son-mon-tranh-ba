import { guild as config } from "@smtb/config";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army, Guild, Rally } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { addBandit, battles, count, HOUR, join, MINUTE, refuse, run, setup, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
});
const army = (id: string): Army => game.state.armies.get(id)!;
const theGuild = (): Guild => [...game.state.guilds.values()][0]!;
const theRally = (): Rally => [...game.state.rallies.values()][0]!;
const RICH = { food: 1e5, wood: 1e5, iron: 1e5, silver: 9_000 };

/** Bang gồm `a` (bang chủ), `b`, `c`. */
function band(level = 5) {
  join(game, "a", "thieu_lam", 20, 20, { level, troops: { guard1: 1_000 }, res: RICH });
  join(game, "b", "hoa_son", 30, 20, { level, troops: { swift1: 1_000 }, res: RICH });
  join(game, "c", "minh_giao", 40, 20, { level, troops: { ranged1: 1_000 }, res: RICH });
  run(game, "a", "guild.create", { name: "Liên Minh Núi", tag: "LMN" });
  run(game, "b", "guild.join", { guild: theGuild().id });
  run(game, "c", "guild.join", { guild: theGuild().id });
  game.takeOutput();
  world.events.length = 0;
}

describe("lập và giữ bang", () => {
  test("cần Chính Điện cấp 3 và ngân lượng; tên và ký hiệu không trùng", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 2, res: RICH });
    refuse(game, "a", "guild.create", { name: "Bang Một", tag: "B1" }, "requires_main_hall");
    game.player("a").buildings.main_hall = 3;
    game.player("a").res.silver = config.createCost - 1;
    refuse(game, "a", "guild.create", { name: "Bang Một", tag: "B1" }, "not_enough_silver");
    game.player("a").res.silver = config.createCost;
    run(game, "a", "guild.create", { name: "Bang Một", tag: "B1" });
    refuse(game, "a", "guild.create", { name: "Bang Hai", tag: "B2" }, "already_in_guild");
    expect(game.strongholdView("a").guild).toBe("B1");
    join(game, "b", "thieu_lam", 30, 20, { level: 3, res: RICH });
    refuse(game, "b", "guild.create", { name: "BANG MỘT", tag: "XX" }, "guild_name_taken");
    refuse(game, "b", "guild.create", { name: "Khác", tag: "b1" }, "guild_name_taken");
    refuse(game, "b", "guild.leave", {}, "not_in_guild");
    refuse(game, "b", "guild.join", { guild: "nope" }, "target_gone");
  });

  test("đủ 25 người thì đầy", () => {
    band();
    for (let i = 0; i < config.maxMembers - 3; i++) theGuild().members.push({ id: "a", role: "member", joinedAt: 0 });
    join(game, "d", "thieu_lam", 50, 50);
    refuse(game, "d", "guild.join", { guild: theGuild().id }, "guild_full");
  });

  test("chức vụ: chỉ bang chủ phong chức, phó bang chủ đuổi được bang chúng", () => {
    band();
    refuse(game, "b", "guild.kick", { player: "c" }, "no_permission");
    refuse(game, "b", "guild.role", { player: "c", role: "deputy" }, "no_permission");
    run(game, "a", "guild.role", { player: "b", role: "deputy" });
    refuse(game, "b", "guild.kick", { player: "a" }, "no_permission");
    run(game, "b", "guild.kick", { player: "c" });
    expect(game.player("c").guildId).toBeNull();
    expect(game.takeOutput().notices).toContainEqual({ player: "c", notice: { code: "guild_kicked", params: { guild: "Liên Minh Núi" } } });
    run(game, "a", "guild.role", { player: "b", role: "leader" });
    expect(theGuild().members.map(({ id, role }) => [id, role])).toEqual([["a", "deputy"], ["b", "leader"]]);
  });

  test("bang chủ rời thì người kế nhiệm lên thay, không còn ai thì bang tan", () => {
    band();
    const { id } = theGuild();
    run(game, "a", "guild.leave", {});
    expect(theGuild().members[0]).toMatchObject({ id: "b", role: "leader" });
    run(game, "b", "guild.leave", {});
    run(game, "c", "guild.leave", {});
    expect(game.state.guilds.size).toBe(0);
    expect(game.takeOutput().removed.guilds).toEqual([id]);
  });

  test("rời bang thì viện binh hai chiều quay về", () => {
    band();
    const send = (from: "a" | "b", hero: "nhat_dau" | "lao_thiet", to: string, troops: object) =>
      run(game, from, "army.send", { heroes: [hero], troops, target: { kind: "stronghold", id: to }, mode: "reinforce" }).army;
    const out = send("a", "nhat_dau", "b", { guard1: 100 });
    const back = send("b", "lao_thiet", "a", { swift1: 100 });
    wait(game, MINUTE);
    expect(army(out).state).toBe("station");
    expect(game.guildView(theGuild().id, "a", new Set()).reinforcements).toHaveLength(2);
    run(game, "b", "guild.leave", {});
    expect([army(out).state, army(back).state]).toEqual(["return", "return"]);
  });

  test("một sơn môn nhận tối đa bốn đạo viện binh", () => {
    join(game, "host", "thieu_lam", 30, 30, { level: 3, res: RICH });
    run(game, "host", "guild.create", { name: "Liên Minh Núi", tag: "LMN" });
    for (let i = 0; i < 5; i++) {
      join(game, `m${i}`, "thieu_lam", 10 + 10 * i, 10, { troops: { guard1: 10 } });
      run(game, `m${i}`, "guild.join", { guild: theGuild().id });
      const args = { heroes: ["nhat_dau" as const], troops: { guard1: 10 }, target: { kind: "stronghold" as const, id: "host" }, mode: "reinforce" as const };
      if (i < 4) run(game, `m${i}`, "army.send", args);
      else refuse(game, `m${i}`, "army.send", args, "target_occupied");
    }
  });
});

test("giúp đỡ: mỗi người một lượt cho mỗi công trình, giảm 1% và ít nhất một phút", () => {
  band(8);
  run(game, "a", "build.start", { building: "main_hall" });
  const queue = game.player("a").builds[0]!;
  const total = queue.end - queue.start;
  expect(game.guildView(theGuild().id, "b", new Set()).helps).toMatchObject([{ player: "a", queue: queue.id, helps: 0, mine: false, helped: false }]);
  expect(run(game, "b", "guild.help", {})).toEqual({ helped: 1 });
  expect(queue.end - queue.start).toBe(total - Math.max(60_000, total * 0.01));
  refuse(game, "b", "guild.help", {}, "nothing_to_do");
  refuse(game, "a", "guild.help", {}, "nothing_to_do");
  run(game, "c", "guild.help", {});
  expect(game.playerView("a").builds[0]!.helps).toBe(2);
  expect(world.events).toContainEqual({ type: "help", player: "b", count: 1 });
});

describe("tập kết", () => {
  const camp = (level = 4) => ({ kind: "bandit" as const, id: addBandit(game, 20, 34, level) });

  test("điều kiện mở và góp quân", () => {
    band(4);
    const target = camp();
    const create = { target, heroes: ["nhat_dau" as const], troops: { guard1: 100 }, waitSec: 120 as const };
    refuse(game, "a", "rally.create", create, "requires_main_hall");
    for (const id of ["a", "b", "c"]) game.player(id).buildings.main_hall = 5;
    refuse(game, "a", "rally.create", { ...create, target: { kind: "cell", x: 5, y: 5 } }, "bad_target");
    run(game, "a", "rally.create", create);
    expect(game.takeOutput().notices).toContainEqual({ player: "b", notice: { code: "rally_started", params: { name: "Môn phái a", target: "Sơn tặc cấp 4" } } });
    expect(game.player("a").troops.guard1).toBe(900);
    expect(game.playerView("a").heroes.find((hero) => hero.id === "nhat_dau")!.armyId).toBe(theRally().id);
    refuse(game, "a", "rally.join", { rally: theRally().id, heroes: ["giac_hai"], troops: { guard1: 10 } }, "busy");
    refuse(game, "b", "rally.join", { rally: "nope", heroes: ["lao_thiet"], troops: { swift1: 10 } }, "rally_closed");
    run(game, "b", "rally.join", { rally: theRally().id, heroes: ["lao_thiet"], troops: { swift1: 100 } });
    join(game, "x", "thieu_lam", 50, 50, { level: 5, troops: { guard1: 10 } });
    refuse(game, "x", "rally.join", { rally: theRally().id, heroes: ["nhat_dau"], troops: { guard1: 10 } }, "rally_closed");
  });

  test("hủy thì quân về nhà ngay; người góp chỉ rút phần của mình", () => {
    band();
    run(game, "a", "rally.create", { target: camp(), heroes: ["nhat_dau"], troops: { guard1: 100 }, waitSec: 120 });
    run(game, "b", "rally.join", { rally: theRally().id, heroes: ["lao_thiet"], troops: { swift1: 100 } });
    refuse(game, "c", "rally.cancel", { rally: theRally().id }, "no_permission");
    run(game, "b", "rally.cancel", { rally: theRally().id });
    expect(game.player("b").troops.swift1).toBe(1_000);
    expect(theRally().parts).toHaveLength(1);
    run(game, "a", "rally.cancel", { rally: theRally().id });
    expect(game.player("a").troops.guard1).toBe(1_000);
    expect(game.state.rallies.size).toBe(0);
  });

  test("hết giờ thì đi chung, theo đạo chậm nhất; chia tổn thất và chiến lợi phẩm theo phần góp", () => {
    band();
    const target = camp(6);
    run(game, "a", "rally.create", { target, heroes: ["nhat_dau"], troops: { guard1: 600 }, waitSec: 120 });
    run(game, "b", "rally.join", { rally: theRally().id, heroes: ["lao_thiet"], troops: { swift1: 300 } });
    wait(game, 2 * MINUTE);
    expect(game.state.rallies.size).toBe(0);
    const [joint] = [...game.state.armies.values()];
    expect(joint).toMatchObject({ owner: "a", mode: "rally", troops: { guard1: 600, swift1: 300 } });
    expect(joint!.speed).toBeCloseTo(0.25);
    expect(game.armyView(joint!.id, "b").own).toBeDefined();
    until(game, () => game.state.armies.size === 0);
    const { reports } = game.takeOutput();
    const [mine, theirs] = ["a", "b"].map((id) => battles(reports.filter((entry) => entry.player === id).map((entry) => entry.body))[0]!);
    expect(mine).toMatchObject({ outcome: "win", role: "attack" });
    expect(mine!.loot.silver).toBeCloseTo(theirs!.loot.silver * 2, -1);
    const back = (id: string) => count(game.player(id).troops) + count(game.player(id).wounded);
    expect(back("a") + back("b") + back("c")).toBe(3_000 - mine!.me.dead);
    expect(game.player("a").troops.swift1).toBeUndefined();
    expect(game.player("b").troops.guard1).toBeUndefined();
    expect(game.player("b").stats.bandits).toBe(1);
    expect(game.player("b").heroes.lao_thiet!.xp + game.player("b").heroes.lao_thiet!.level).toBeGreaterThan(1);
    expect(world.events.filter((event) => event.type === "rally")).toEqual([
      { type: "rally", player: "a", won: true },
      { type: "rally", player: "b", won: true },
    ]);
  });

  test("mục tiêu có khiên lúc xuất phát thì tập kết tan, quân về đủ", () => {
    band();
    const foe = join(game, "x", "hoa_son", 50, 50, { level: 3 });
    run(game, "a", "rally.create", { target: { kind: "stronghold", id: "x" }, heroes: ["nhat_dau"], troops: { guard1: 600 }, waitSec: 120 });
    foe.shieldUntil = HOUR;
    wait(game, 2 * MINUTE);
    expect(game.state.armies.size).toBe(0);
    expect(game.player("a").troops.guard1).toBe(1_000);
    expect(game.takeOutput().notices).toContainEqual({ player: "a", notice: { code: "rally_cancelled" } });
  });
});

test("chặn người khác được lưu; lệnh của máy chủ bị lõi từ chối; xem hồ sơ", () => {
  band();
  run(game, "a", "chat.block", { player: "b", blocked: true });
  run(game, "a", "chat.block", { player: "b", blocked: true });
  expect(game.playerView("a").blocked).toEqual(["b"]);
  run(game, "a", "chat.block", { player: "b", blocked: false });
  expect(game.playerView("a").blocked).toEqual([]);
  refuse(game, "a", "chat.block", { player: "a", blocked: true }, "bad_target");
  refuse(game, "a", "chat.send", { channel: "world", text: "xin chào" }, "unknown");
  refuse(game, "a", "ranking.get", { board: "power" }, "unknown");
  refuse(game, "a", "report.read", { ids: [] }, "unknown");
  refuse(game, "nope", "guild.leave", {}, "unknown");
  expect(run(game, "a", "profile.get", { player: "b" })).toMatchObject({ id: "b", guildName: "Liên Minh Núi", guild: "LMN", raids: 0, learned: 1 });
});
