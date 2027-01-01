import { heroes, sectRules, structures } from "@smtb/config";
import type { CommandArgs, CommandName, NoticeCode, Target } from "@smtb/protocol";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army, GameError } from "../src/contract.ts";
import { Game } from "../src/game.ts";
import { terrainOf } from "../src/land.ts";
import { Ground } from "../src/terrain.ts";
import { addNode, battles, count, HOUR, join, MINUTE, noConvoys, refuse, reportsOf, run, SEED, setup, SIZE, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
const WOODS = { kind: "cell", x: 30, y: 21 } as const;
beforeEach(() => {
  world = setup();
  game = world.game;
  const { ground } = terrainOf(SEED, SIZE);
  for (let y = 21; y <= 23; y++) for (let x = 26; x <= 34; x++) ground[y * SIZE + x] = Ground.forest;
  join(game, "d", "duong_mon", 30, 30, { level: 5, troops: { ranged1: 500 } });
  join(game, "v", "thieu_lam", 14, 20, { level: 5, troops: { guard1: 300 } });
  join(game, "w", "minh_giao", 46, 20, { level: 5, troops: { guard1: 300 } });
  noConvoys(game, "d");
});
const army = (id: string): Army => game.state.armies.get(id)!;
const lurk = (target: Target = WOODS) =>
  run(game, "d", "army.send", { heroes: ["hac_nha"], troops: { ranged1: 400 }, target, mode: "ambush" }).army;
const settled = (id: string) => until(game, () => army(id).state === "ambush");
const march = (from: string, hero: "nhat_dau" | "quy_tieu_that", to: string) =>
  run(game, from, "army.send", { heroes: [hero], troops: { guard1: 200 }, target: { kind: "stronghold", id: to }, mode: "attack" }).army;
const codes = (player: string): NoticeCode[] => game.takeOutput().notices.filter((entry) => entry.player === player).map(({ notice }) => notice.code);
function ally(a: string, b: string): void {
  game.player(a).res.silver = 1e6;
  run(game, a, "guild.create", { name: "Trúc Lâm", tag: "TL" });
  run(game, b, "guild.join", { guild: game.player(a).guildId! });
}

describe("đi nấp", () => {
  test("chỉ Đường Môn, chỉ trong rừng hoặc đèo", () => {
    const order = { troops: { ranged1: 100 }, mode: "ambush" } as const;
    refuse(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 100 }, target: WOODS, mode: "ambush" }, "wrong_sect");
    refuse(game, "d", "army.send", { heroes: ["hac_nha"], ...order, target: { kind: "cell", x: 30, y: 26 } }, "bad_place");
    refuse(game, "d", "army.send", { heroes: ["hac_nha"], ...order, target: { kind: "stronghold", id: "v" } }, "bad_target");
  });

  test("vào chỗ nấp thì người lạ không thấy nữa; trên đường đi họ chỉ thấy một đạo quân thường", () => {
    const id = lurk();
    expect(game.armyView(id, "v")).toMatchObject({ mode: "reinforce", state: "march" });
    expect(game.armyView(id, "d").mode).toBe("ambush");
    expect(game.canSee("v", id)).toBe(true);
    game.takeOutput();
    settled(id);
    expect(game.takeOutput().armies.has(id)).toBe(true);
    expect(game.canSee("v", id)).toBe(false);
    expect(game.canSee("d", id)).toBe(true);
    expect(game.armyView(id, "d")).toMatchObject({ hidden: true, branch: "ranged", own: { stance: "attack" } });
    refuse(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 100 }, target: { kind: "army", id }, mode: "attack" }, "target_gone");
    refuse(game, "v", "scout.send", { target: { kind: "army", id } }, "target_gone");
  });

  test("hết giờ thì tự về; gọi về và điều đi nấp nơi khác được", () => {
    const id = lurk();
    settled(id);
    const since = game.now;
    until(game, () => army(id).state === "return", 5 * HOUR);
    expect(game.now - since).toBeGreaterThanOrEqual(sectRules.duong_mon.ambushMaxMs - 1000);
    expect(game.canSee("v", id)).toBe(true);
    until(game, () => !game.state.armies.has(id));

    const next = lurk();
    settled(next);
    run(game, "d", "army.redirect", { army: next, target: { kind: "cell", x: 27, y: 22 }, mode: "ambush" });
    expect(game.canSee("v", next)).toBe(true);
    settled(next);
    expect(game.canSee("v", next)).toBe(false);
    run(game, "d", "army.recall", { army: next });
    expect(army(next).state).toBe("return");
  });

  test("người đang đuổi theo thì mất dấu và quay về", () => {
    const id = lurk();
    const { army: hunter } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 100 }, target: { kind: "army", id }, mode: "attack" });
    settled(id);
    wait(game, 2_000);
    expect(army(hunter).state).toBe("return");
    expect(codes("v")).toContain("target_gone");
  });

  test("vào bang thì thấy quân nấp của nhau, rời bang thì hết", () => {
    const id = lurk();
    settled(id);
    game.takeOutput();
    ally("d", "v");
    expect(game.takeOutput().armies.has(id)).toBe(true);
    expect(game.canSee("v", id)).toBe(true);
    run(game, "v", "guild.leave", {});
    expect(game.takeOutput().armies.has(id)).toBe(true);
    expect(game.canSee("v", id)).toBe(false);
  });
});

describe("đánh úp", () => {
  test("địch đi ngang thì xông ra: mất khiên, cả hai được báo, báo cáo ghi là đánh úp, thắng thì về nhà", () => {
    const id = lurk();
    settled(id);
    game.player("d").shieldUntil = game.now + 10 * HOUR;
    const prey = march("v", "nhat_dau", "w");
    until(game, () => army(id).state === "fight");
    const [me, foe] = [army(id), army(prey)];
    expect(foe.state).toBe("fight");
    expect(Math.hypot(me.path[0]![0] - foe.path[0]![0], me.path[0]![1] - foe.path[0]![1])).toBeLessThanOrEqual(sectRules.duong_mon.ambushRadius);
    expect(me.fight).toMatchObject({ attacking: true, ambush: true });
    expect(me.fight!.duel).toBeDefined();
    expect(game.player("d").shieldUntil).toBe(game.now);
    expect(game.canSee("v", id)).toBe(true);
    const output = game.takeOutput();
    expect(output.effects.map(({ effect }) => effect)).toContainEqual(expect.objectContaining({ kind: "ambush", unit: id, target: prey }));
    expect(output.notices).toContainEqual({ player: "v", notice: { code: "ambushed", params: { by: "Môn phái d" } } });
    expect(output.notices).toContainEqual({ player: "d", notice: { code: "ambush_sprung", params: { victim: "Môn phái v", x: me.path[0]![0], y: me.path[0]![1] } } });
    expect(output.notices.map(({ notice }) => notice.code)).not.toContain("army_attacked");
    expect(world.events).toContainEqual({ type: "ambush", player: "d" });
    until(game, () => army(id).state === "return");
    const { reports } = game.takeOutput();
    for (const player of ["d", "v"]) expect(battles(reports.filter((entry) => entry.player === player).map(({ body }) => body))[0]).toMatchObject({ ambush: true });
  });

  test("bỏ qua chim câu, người cùng bang và quân về tay không; quân chở hàng về thì không", () => {
    const id = lurk();
    settled(id);
    run(game, "v", "scout.send", { target: { kind: "stronghold", id: "w" } });
    wait(game, 2 * MINUTE);
    expect(army(id).state).toBe("ambush");

    const go = (cargo: number) => {
      const { army: trip } = run(game, "w", "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 50 }, target: { kind: "cell", x: 42, y: 24 }, mode: "attack" });
      until(game, () => army(trip).state === "station");
      // Cho đạo này về một nơi bên kia khu rừng.
      army(trip).home = { x: 16, y: 20 };
      army(trip).cargo.food = cargo;
      run(game, "w", "army.recall", { army: trip });
      until(game, () => !game.state.armies.has(trip) || army(id).state === "fight");
    };
    go(0);
    expect(army(id).state).toBe("ambush");
    ally("d", "v");
    const { army: friend } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 50 }, target: { kind: "cell", x: 42, y: 20 }, mode: "attack" });
    until(game, () => army(friend).state === "station");
    expect(army(id).state).toBe("ambush");
    go(500);
    expect(army(id).state).toBe("fight");
  });

  test("bị phát hiện và bị đánh, giữ được chỗ thì nấp lại", () => {
    join(game, "c", "cai_bang", 30, 16, { level: 5, troops: { guard1: 100 } });
    const id = lurk();
    settled(id);
    run(game, "c", "army.send", { heroes: ["a_phuc"], troops: { guard1: 60 }, target: { kind: "army", id }, mode: "attack" });
    until(game, () => army(id).state === "fight");
    expect(army(id).fight!.ambush ?? false).toBe(false);
    until(game, () => army(id).state === "ambush");
    expect(count(army(id).troops)).toBeGreaterThan(300);
  });
});

describe("nhận ra", () => {
  test("Cái Bang thấy quanh nhà và quanh đạo của mình, và được báo khi thấy thêm hoặc mất dấu", () => {
    join(game, "c", "cai_bang", 30, 14, { level: 5, troops: { guard1: 100 } });
    join(game, "e", "cai_bang", 56, 50, { level: 5, troops: { guard1: 100 } });
    const id = lurk({ kind: "cell", x: 30, y: 21 });
    settled(id);
    expect(Math.hypot(0, 21 - 14)).toBeGreaterThan(sectRules.cai_bang.detect);
    expect(game.canSee("c", id)).toBe(false);
    const { army: patrol } = run(game, "c", "army.send", { heroes: ["a_phuc"], troops: { guard1: 50 }, target: { kind: "cell", x: 30, y: 17 }, mode: "attack" });
    game.takeOutput();
    until(game, () => game.canSee("c", id));
    expect(game.takeOutput().armies.has(id)).toBe(true);
    expect(game.canSee("e", id)).toBe(false);
    expect(army(id).state).toBe("ambush");
    run(game, "c", "army.recall", { army: patrol });
    until(game, () => !game.canSee("c", id));
    expect(game.takeOutput().armies.has(id)).toBe(true);
  });

  test("Mạc Thiên Lý nhận ra xa hơn, kể cả ở phái khác, nhưng phải đang ở nhà hoặc đang dẫn quân", () => {
    const keeper = join(game, "c", "hoa_son", 30, 11, { level: 5, troops: { guard1: 100 }, heroes: { mac_thien_ly: 1 } });
    expect(heroes.mac_thien_ly.passive?.detect).toBeGreaterThan(sectRules.cai_bang.detect);
    const id = lurk();
    settled(id);
    expect(game.canSee("c", id)).toBe(true);
    run(game, "c", "army.send", { heroes: ["mac_thien_ly"], troops: { guard1: 50 }, target: { kind: "cell", x: 30, y: 2 }, mode: "attack" });
    until(game, () => !game.canSee("c", id));
    expect(keeper.heroes.mac_thien_ly).toBeDefined();
  });

  test("tháp thấy giúp cả bang của chủ tháp", () => {
    join(game, "m", "mac_gia", 20, 30, { level: 5, res: { wood: 1e6, iron: 1e6, silver: 1e6 } });
    ally("v", "m");
    run(game, "m", "structure.build", { kind: "tower", x: 27, y: 25 });
    const id = lurk();
    settled(id);
    expect(game.canSee("v", id)).toBe(false);
    wait(game, structures.tower.buildSec * 1000 + 1000);
    expect(game.canSee("v", id)).toBe(true);
    expect(game.canSee("m", id)).toBe(true);
    expect(game.canSee("w", id)).toBe(false);
    run(game, "v", "guild.leave", {});
    expect(game.canSee("v", id)).toBe(false);
  });

  test("nạp lại từ bản lưu thì vẫn thấy như cũ", () => {
    join(game, "c", "cai_bang", 30, 16, { level: 5 });
    const id = lurk();
    settled(id);
    expect(game.canSee("c", id)).toBe(true);
    const copy = JSON.parse(JSON.stringify(game.snapshot())) as ReturnType<Game["snapshot"]>;
    const again = new Game(copy, { activities: game.activities });
    expect(again.canSee("c", id)).toBe(true);
    expect(again.canSee("v", id)).toBe(false);
  });
});

test("có hay không có quân nấp ở đó thì mọi lệnh của người lạ cho câu trả lời và đường đi y hệt nhau", () => {
  const spot = { x: WOODS.x, y: WOODS.y };
  const answer = (hideout: { x: number; y: number }, name: CommandName, args: CommandArgs[CommandName]) => {
    const { game: there } = setup();
    const { ground } = terrainOf(SEED, SIZE);
    for (const { x, y } of [spot, { x: 30, y: 50 }]) ground[y * SIZE + x] = Ground.forest;
    join(there, "d", "duong_mon", 30, 36, { level: 5, troops: { ranged1: 500 } });
    noConvoys(there, "d");
    const s = join(there, "s", "duong_mon", 14, 20, { level: 8, troops: { guard1: 300 }, heroes: { mac_linh: 1 }, res: { wood: 1e6, iron: 1e6 } });
    s.items.relocate = 1;
    const node = addNode(there, spot.x, spot.y);
    const hidden = run(there, "d", "army.send", { heroes: ["hac_nha"], troops: { ranged1: 400 }, target: { kind: "cell", ...hideout }, mode: "ambush" }).army;
    wait(there, 10 * MINUTE);
    expect([there.state.armies.get(hidden)!.state, there.canSee("s", hidden)]).toEqual(["ambush", false]);
    there.takeOutput();
    const order = JSON.parse(JSON.stringify(args).replace("NODE", node)) as never;
    let reply: unknown;
    try {
      reply = there.execute("s", name, order);
    } catch (error) {
      reply = (error as GameError).code;
    }
    const { effects, notices } = there.takeOutput();
    const armies = there.armiesOf("s").map(({ id }) => there.armyView(id, "s"));
    return { reply, effects, notices: notices.filter(({ player }) => player === "s"), armies, view: there.playerView("s") };
  };
  const force = { heroes: ["hac_nha" as const], troops: { guard1: 100 } };
  const orders: [CommandName, CommandArgs[CommandName]][] = [
    ["army.send", { ...force, target: { kind: "cell", ...spot }, mode: "attack" }],
    ["army.send", { ...force, target: { kind: "cell", ...spot }, mode: "ambush" }],
    ["army.send", { ...force, target: { kind: "node", id: "NODE" }, mode: "gather" }],
    ["army.send", { ...force, target: { kind: "node", id: "NODE" }, mode: "attack" }],
    ["army.send", { ...force, target: { kind: "cell", x: 44, y: 22 }, mode: "attack" }],
    ["relocate", { x: spot.x - 2, y: spot.y + 2 }],
    ["structure.build", { kind: "trap", x: spot.x - 2, y: spot.y }],
  ];
  const replies = orders.map(([name, args]) => {
    const here = answer(spot, name, args);
    expect(here).toEqual(answer({ x: 30, y: 50 }, name, args));
    return typeof here.reply === "string" ? here.reply : "ok";
  });
  expect(replies).toEqual(["ok", "ok", "ok", "bad_target", "ok", "ok", "ok"]);
});

test("báo cáo không lộ gì về quân nấp cho người ngoài", () => {
  const id = lurk();
  settled(id);
  wait(game, MINUTE);
  expect(reportsOf(game, "v")).toEqual([]);
});
