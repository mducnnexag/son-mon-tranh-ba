import { army as armyConfig, SECT_HEROES, structures as config } from "@smtb/config";
import type { CommandArgs, CommandName, Notice } from "@smtb/protocol";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army, GameError, Structure } from "../src/contract.ts";
import { Game } from "../src/game.ts";
import { positionAt } from "../src/shared.ts";
import { addNode, battles, count, HOUR, join, refuse, reportsOf, run, setup, until, wait, type World } from "./helpers.ts";

const PLENTY = { food: 1e6, wood: 1e6, iron: 1e6, silver: 1e6 };
let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
  join(game, "m", "mac_gia", 20, 20, { level: 5, troops: { guard1: 300 }, res: PLENTY });
  join(game, "v", "thieu_lam", 44, 20, { level: 5, troops: { guard1: 400, siege1: 400 } });
});
const army = (id: string): Army => game.state.armies.get(id)!;
const structure = (id: string): Structure => game.structures.get(id)!;
const build = (kind: "trap" | "tower", x: number, y: number, player = "m") => run(game, player, "structure.build", { kind, x, y }).structure;
const trap = (x: number, y: number) => {
  const id = build("trap", x, y);
  wait(game, config.trap.buildSec * 1000);
  return id;
};
const tower = (x: number, y: number) => {
  const id = build("tower", x, y);
  wait(game, config.tower.buildSec * 1000);
  return id;
};
const noticesOf = (player: string): Notice[] => game.takeOutput().notices.filter((entry) => entry.player === player).map(({ notice }) => notice);
const raid = (troops: Record<string, number> = { guard1: 200 }) =>
  run(game, "v", "army.send", { heroes: ["nhat_dau"], troops, target: { kind: "stronghold", id: "m" }, mode: "attack" }).army;
function ally(a: string, b: string): void {
  game.player(a).res.silver = 1e6;
  run(game, a, "guild.create", { name: "Trúc Lâm", tag: "TL" });
  run(game, b, "guild.join", { guild: game.player(a).guildId! });
}

describe("đặt và gỡ", () => {
  test("trừ tài nguyên, dựng xong mới có tác dụng, hết hạn thì mất", () => {
    const before = game.player("m").res.wood;
    const id = build("trap", 28, 20);
    expect(before - game.player("m").res.wood).toBeCloseTo(config.trap.cost.wood, 0);
    expect(world.events).toContainEqual({ type: "trap", player: "m" });
    const { readyAt, expiresAt } = structure(id);
    expect(readyAt).toBe(game.now + config.trap.buildSec * 1000);
    expect(expiresAt).toBe(readyAt + config.trap.lifeMs);
    expect(game.playerView("m").structures).toEqual([{ id, kind: "trap", x: 28, y: 20, readyAt, expiresAt }]);
    expect(game.objectView(id)).toMatchObject({ kind: "trap", owner: "m", ownerName: "Môn phái m", guild: null });
    game.takeOutput();
    game.advance(expiresAt);
    const output = game.takeOutput();
    expect(output.removed.objects).toContain(id);
    expect(output.players.get("m")!.has("structures")).toBe(true);
    expect(game.playerView("m").structures).toEqual([]);
  });

  test("giới hạn theo loại; phái khác không đặt được; có Mặc Linh thì thêm một bẫy, phái nào cũng vậy", () => {
    const limit = game.playerView("m").structureLimit;
    // Cấp 5 thì Mặc Linh đã theo.
    expect(game.player("m").heroes.mac_linh).toBeDefined();
    expect(limit).toEqual({ trap: 4, tower: 1 });
    for (let i = 0; i < limit.trap; i++) build("trap", 26 + 2 * i, 24);
    refuse(game, "m", "structure.build", { kind: "trap", x: 26, y: 28 }, "structure_limit");
    build("tower", 26, 28);
    refuse(game, "m", "structure.build", { kind: "tower", x: 26, y: 32 }, "structure_limit");
    game.player("v").res = { ...PLENTY };
    refuse(game, "v", "structure.build", { kind: "trap", x: 40, y: 24 }, "wrong_sect");
    game.player("v").heroes.mac_linh = { level: 1, xp: 0, slots: {} };
    build("trap", 40, 24, "v");
    refuse(game, "v", "structure.build", { kind: "trap", x: 40, y: 28 }, "structure_limit");
    refuse(game, "v", "structure.build", { kind: "tower", x: 40, y: 28 }, "wrong_sect");
  });

  test("gần nhà mình hoặc nhà đồng bang, không sát sơn môn nào, không đè lên vật khác", () => {
    const place = (x: number, y: number) => ({ kind: "trap", x, y }) as const;
    refuse(game, "m", "structure.build", place(20 + config.reach + 1, 24), "too_far");
    refuse(game, "m", "structure.build", place(22, 20), "bad_place");
    refuse(game, "m", "structure.build", place(42, 20), "bad_place");
    addNode(game, 28, 28);
    refuse(game, "m", "structure.build", place(29, 28), "bad_place");
    game.player("m").res.wood = 0;
    game.player("m").resAt = game.now;
    refuse(game, "m", "structure.build", place(28, 20), "not_enough_resources");
    game.player("m").res.wood = 1e6;
    join(game, "x", "hoa_son", 50, 50);
    refuse(game, "m", "structure.build", place(46, 46), "too_far");
    ally("m", "x");
    build("trap", 46, 46);
  });

  test("gỡ được của mình mà không được hoàn lại; không đụng được của người khác", () => {
    const id = build("trap", 28, 20);
    const held = tower(28, 26);
    const wood = game.player("m").res.wood;
    refuse(game, "v", "structure.remove", { structure: id }, "target_gone");
    refuse(game, "v", "structure.remove", { structure: held }, "not_yours");
    run(game, "m", "structure.remove", { structure: id });
    expect(game.player("m").res.wood).toBe(wood);
    expect(structure(id)).toBeUndefined();
    refuse(game, "m", "structure.remove", { structure: id }, "target_gone");
  });
});

describe("bẫy", () => {
  test("người ngoài không thấy, đồng bang thì thấy; Cái Bang tới gần thì nhận ra", () => {
    join(game, "x", "hoa_son", 50, 50);
    join(game, "c", "cai_bang", 30, 30, { troops: { guard1: 50 } });
    const near = build("trap", 30, 26);
    const far = build("trap", 30, 10);
    wait(game, 1000);
    for (const id of [near, far]) expect([game.canSee("m", id), game.canSee("x", id)]).toEqual([true, false]);
    expect([game.canSee("c", near), game.canSee("c", far)]).toEqual([true, false]);
    game.takeOutput();
    ally("m", "x");
    expect(game.takeOutput().objects.has(far)).toBe(true);
    expect(game.canSee("x", far)).toBe(true);
  });

  test("địch đi vào thì bị thương, đứng yên một lúc rồi đi tiếp đúng đường; bẫy mất; hai bên được báo", () => {
    const id = trap(32, 20);
    const attack = raid();
    const { path, speed } = army(attack);
    const eta = game.now + (Math.hypot(path[0]![0] - path.at(-1)![0], path[0]![1] - path.at(-1)![1]) / speed) * 1000;
    until(game, () => structure(id) === undefined);
    const caught = army(attack);
    // Mặc Linh làm bẫy nặng thêm nửa phần.
    const lost = Math.round(200 * config.trap.hurt * 1.5);
    expect([count(caught.troops), count(caught.wounded)]).toEqual([200 - lost, lost]);
    const output = game.takeOutput();
    expect(output.effects.map(({ effect }) => effect)).toContainEqual({ kind: "trap", x: 32, y: 20, unit: attack, lost });
    expect(output.notices).toContainEqual({ player: "v", notice: { code: "trap_hit", params: { by: "Môn phái m", lost } } });
    expect(output.notices).toContainEqual({ player: "m", notice: { code: "trap_sprung", params: { victim: "Môn phái v", lost } } });
    expect(output.removed.objects).toContain(id);
    // Trình duyệt tính vị trí từ `path`, `start`, `speed`: đứng yên tới hết giờ rồi đi tiếp.
    const view = game.armyView(attack, "m");
    const here = positionAt(view, game.now);
    expect(Math.hypot(here.x - 32, here.y - 20)).toBeLessThanOrEqual(config.trap.radius + 0.01);
    expect(positionAt(view, game.now + config.trap.holdSec * 1000)).toMatchObject({ x: here.x, y: here.y, arrived: false });
    expect(positionAt(view, game.now + (config.trap.holdSec + 5) * 1000).x).toBeLessThan(here.x - 0.5);
    const incoming = game.playerView("m").incoming[0]!;
    expect(incoming.arriveAt).toBeGreaterThan(eta + config.trap.holdSec * 1000 - 1100);
    expect(incoming.arriveAt).toBeLessThan(eta + config.trap.holdSec * 1000 + 1100);
    until(game, () => army(attack).state === "fight");
    expect(Math.abs(game.now - incoming.arriveAt)).toBeLessThanOrEqual(1000);
  });

  test("đang kẹt mà gọi về thì vẫn phải gỡ xong mới đi", () => {
    const id = trap(32, 20);
    const attack = raid();
    until(game, () => structure(id) === undefined);
    const free = army(attack).start;
    run(game, "v", "army.recall", { army: attack });
    expect(army(attack).start).toBe(free);
    const { x } = positionAt(army(attack), game.now);
    game.advance(free);
    expect(positionAt(army(attack), game.now).x).toBeCloseTo(x);
    wait(game, 5_000);
    expect(positionAt(army(attack), game.now).x).toBeGreaterThan(x);
  });

  test("mỗi bẫy chỉ bắt một đạo; quân nhà, đồng bang, chim câu và môn phái máy đi khai thác thì không sập; chưa dựng xong cũng không", () => {
    join(game, "n", "hoa_son", 44, 30, { level: 5, npc: true, troops: { swift1: 200 } });
    join(game, "x", "hoa_son", 44, 12, { level: 5, troops: { guard1: 200 } });
    ally("m", "x");
    const id = build("trap", 32, 20);
    const through = (player: string, hero: "moc_dinh" | "lao_thiet", mode: "gather" | "attack") => {
      const node = addNode(game, player === "m" ? 38 : 24, 20);
      const { army: trip } = run(game, player, "army.send", {
        heroes: [hero],
        troops: player === "m" || player === "x" ? { guard1: 50 } : { swift1: 50 },
        target: mode === "gather" ? { kind: "node", id: node } : { kind: "cell", x: 24, y: 24 },
        mode,
      });
      return trip;
    };
    const early = raid({ guard1: 50 });
    until(game, () => positionAt(army(early), game.now).x < 30);
    expect(structure(id)).toBeDefined();
    wait(game, config.trap.buildSec * 1000);
    through("m", "moc_dinh", "gather");
    through("x", "lao_thiet", "attack");
    run(game, "v", "scout.send", { target: { kind: "stronghold", id: "m" } });
    const gatherer = through("n", "lao_thiet", "gather");
    until(game, () => army(gatherer).state === "gather");
    expect(structure(id)).toBeDefined();
  });

  test("bẫy không xóa sổ được đạo nhỏ", () => {
    const id = trap(32, 20);
    const lone = raid({ guard1: 1 });
    until(game, () => structure(id) === undefined);
    expect(count(army(lone).troops)).toBe(1);
  });
});

describe("bẫy ẩn không lộ ra qua lệnh của người không thấy nó", () => {
  const TRAP = { x: 30, y: 26 };
  /** Người lạ là Mặc Gia ở gần, đủ mọi thứ để ra mọi lệnh. Hai thế giới chỉ khác nhau ở chỗ đặt bẫy. */
  function stage(at: { x: number; y: number }) {
    const other = setup();
    join(other.game, "m", "mac_gia", 20, 20, { level: 5, res: PLENTY });
    const s = join(other.game, "s", "mac_gia", 44, 30, { level: 8, troops: { guard1: 600 }, res: PLENTY });
    s.items.relocate = 1;
    const id = run(other.game, "m", "structure.build", { kind: "trap", ...at }).structure;
    wait(other.game, config.trap.buildSec * 1000);
    other.game.takeOutput();
    return { game: other.game, trap: id };
  }
  /** Mọi thứ người lạ nhận được sau khi ra lệnh: câu trả lời, hiệu ứng, thông báo, bảng của mình, quân của mình. */
  function answer<K extends CommandName>(at: { x: number; y: number }, name: K, args: CommandArgs[K]) {
    const { game: there, trap: id } = stage(at);
    let reply: unknown;
    try {
      reply = there.execute("s", name, args);
    } catch (error) {
      reply = (error as GameError).code;
    }
    const { effects, notices } = there.takeOutput();
    const mine = notices.filter(({ player }) => player === "s");
    const armies = there.armiesOf("s").map((own) => there.armyView(own.id, "s"));
    return { seen: { reply, effects, mine, armies, view: there.playerView("s"), home: there.strongholdView("s") }, left: there.structures.has(id), lost: notices.filter(({ player }) => player === "m") };
  }

  const force = { heroes: [SECT_HEROES.mac_gia[0]], troops: { guard1: 100 } };
  const around = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: TRAP.x + dx, y: TRAP.y + dy })));
  const orders: { [K in CommandName]?: CommandArgs[K][] } = {
    "structure.build": around.flatMap((cell) => [{ kind: "trap" as const, ...cell }, { kind: "tower" as const, ...cell }]),
    relocate: around,
    "army.send": around.map((cell) => ({ ...force, target: { kind: "cell" as const, ...cell }, mode: "attack" as const })),
  };
  for (const [name, list] of Object.entries(orders) as [CommandName, CommandArgs[CommandName][]][]) {
    test(`${name}: có hay không có bẫy ẩn thì câu trả lời y hệt nhau`, () => {
      for (const args of list) {
        const hit = answer(TRAP, name, args);
        expect(hit.seen).toEqual(answer({ x: 24, y: 12 }, name, args).seen);
        expect(typeof hit.seen.reply, JSON.stringify(args)).not.toBe("string");
      }
    });
  }

  test("dời nhà hay dựng tháp đè lên thì bẫy hỏng, chỉ chủ bẫy được báo; đặt bẫy chung ô thì cả hai cùng còn", () => {
    const lost = [{ player: "m", notice: { code: "trap_lost", params: { by: "Môn phái s" } } }];
    for (const cell of around) expect(answer(TRAP, "relocate", cell)).toMatchObject({ left: false, lost });
    expect(answer(TRAP, "structure.build", { kind: "tower", ...TRAP })).toMatchObject({ left: false, lost });
    expect(answer(TRAP, "structure.build", { kind: "tower", x: TRAP.x + 1, y: TRAP.y })).toMatchObject({ left: true, lost: [] });
    expect(answer(TRAP, "structure.build", { kind: "trap", ...TRAP })).toMatchObject({ left: true, lost: [] });
  });

  test("hai bẫy chung ô: gỡ một cái thì ô đó vẫn đúng với cái còn lại, mỗi cái bắt một đạo", () => {
    const { game: there, trap: id } = stage(TRAP);
    const second = run(there, "s", "structure.build", { kind: "trap", ...TRAP }).structure;
    run(there, "s", "structure.remove", { structure: second });
    refuse(there, "m", "structure.build", { kind: "trap", ...TRAP }, "bad_place");
    const again = run(there, "s", "structure.build", { kind: "trap", ...TRAP }).structure;
    wait(there, config.trap.buildSec * 1000);
    join(there, "h", "hoa_son", 50, 14, { level: 5, troops: { guard1: 300 } });
    // `join` dọn hết vật trên bản đồ, nên đặt lại hai bẫy.
    expect([there.structures.has(id), there.structures.has(again)]).toEqual([false, false]);
    for (const player of ["m", "s"]) run(there, player, "structure.build", { kind: "trap", ...TRAP });
    wait(there, config.trap.buildSec * 1000);
    run(there, "h", "army.send", { heroes: [SECT_HEROES.hoa_son[0]], troops: { guard1: 200 }, target: { kind: "cell", ...TRAP }, mode: "attack" });
    until(there, () => there.structures.size === 1);
    expect(there.armiesOf("h")[0]!.start).toBeGreaterThan(there.now);
    until(there, () => there.structures.size === 0);
  });

  test("đang thấy bẫy thì vẫn bị chặn như cũ: của mình, của đồng bang, hoặc đã nhận ra", () => {
    build("trap", TRAP.x, TRAP.y);
    const around = { kind: "trap", x: TRAP.x + 1, y: TRAP.y } as const;
    refuse(game, "m", "structure.build", around, "bad_place");
    refuse(game, "m", "relocate", TRAP, "bad_place");
    const mate = join(game, "x", "mac_gia", 44, 40, { level: 5, res: PLENTY });
    build("trap", TRAP.x, TRAP.y);
    ally("m", "x");
    refuse(game, "x", "structure.build", around, "bad_place");
    refuse(game, "x", "relocate", TRAP, "bad_place");
    expect(mate.relocations).toBeGreaterThan(0);
    join(game, "c", "cai_bang", 30, 32);
    build("trap", TRAP.x, TRAP.y);
    wait(game, 1000);
    expect(game.canSee("c", [...game.structures.keys()][0]!)).toBe(true);
    refuse(game, "c", "relocate", TRAP, "bad_place");
  });

  test("người mới được dựng nhà ngay trên bẫy thì bẫy cũng hỏng", () => {
    const id = build("trap", TRAP.x, TRAP.y);
    game.takeOutput();
    game.addPlayer({ id: "n", name: "Tân Khách", sect: "hoa_son", at: TRAP });
    expect(structure(id)).toBeUndefined();
    expect(noticesOf("m")).toEqual([{ code: "trap_lost", params: { by: "Tân Khách" } }]);
  });
});

describe("tháp", () => {
  test("che cho quân mình và đồng bang đánh trong vùng", () => {
    const losses = (covered: boolean) => {
      world = setup();
      game = world.game;
      join(game, "m", "mac_gia", 20, 20, { level: 5, troops: { guard1: 300 }, res: PLENTY });
      join(game, "v", "thieu_lam", 44, 20, { level: 5, troops: { guard1: 400 } });
      if (covered) tower(24, 20);
      else wait(game, config.tower.buildSec * 1000);
      run(game, "m", "garrison.set", { hero: "moc_dinh", stance: null });
      raid({ guard1: 200 });
      until(game, () => game.state.world.sieges.m !== undefined);
      wait(game, 15_000);
      return 300 - count(game.player("m").troops);
    };
    const [bare, covered] = [losses(false), losses(true)];
    expect(bare).toBeGreaterThan(10);
    expect(covered / bare).toBeGreaterThan(0.82);
    expect(covered / bare).toBeLessThan(0.97);
  });

  test("ai cũng thấy và phá được; chủ tháp được báo; có Cơ Quan thì nhanh hơn", () => {
    const id = tower(28, 20);
    expect(game.canSee("v", id)).toBe(true);
    refuse(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 50 }, target: { kind: "structure", id }, mode: "gather" }, "bad_target");
    refuse(game, "m", "army.send", { heroes: ["moc_dinh"], troops: { guard1: 50 }, target: { kind: "structure", id }, mode: "attack" }, "bad_target");
    const wreck = (troops: Record<string, number>) => {
      const { army: crew } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops, target: { kind: "structure", id }, mode: "attack" });
      until(game, () => army(crew).state === "demolish");
      const span = army(crew).demolishAt! - game.now;
      return { crew, span };
    };
    game.player("v").shieldUntil = game.now + 10 * HOUR;
    const slow = wreck({ guard1: 200 });
    expect(slow.span).toBe(config.tower.demolishSec * 1000);
    expect(game.player("v").shieldUntil).toBeLessThanOrEqual(game.now);
    expect(noticesOf("m")).toContainEqual({ code: "tower_attacked", params: { by: "Môn phái v", x: 28, y: 20 } });
    run(game, "v", "army.recall", { army: slow.crew });
    until(game, () => game.state.armies.size === 0);

    const fast = wreck({ siege1: 200 });
    expect(fast.span).toBeCloseTo((config.tower.demolishSec * 1000) / (1 + armyConfig.siegeWallBreak), -1);
    until(game, () => structure(id) === undefined);
    expect(army(fast.crew).state).toBe("return");
    const output = game.takeOutput();
    expect(output.effects.map(({ effect }) => effect)).toContainEqual({ kind: "structure_down", x: 28, y: 20, structure: "tower" });
    expect(output.notices).toContainEqual({ player: "m", notice: { code: "tower_down", params: { by: "Môn phái v" } } });
  });

  test("chủ tháp tới đánh được đạo đang phá; đạo đó thắng thì phá lại từ đầu, tháp bị gỡ thì bỏ về", () => {
    const id = tower(28, 20);
    const { army: crew } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 300 }, target: { kind: "structure", id }, mode: "attack" });
    until(game, () => army(crew).state === "demolish");
    run(game, "m", "army.send", { heroes: ["moc_dinh"], troops: { guard1: 30 }, target: { kind: "army", id: crew }, mode: "attack" });
    until(game, () => army(crew).state === "fight");
    expect(army(crew).demolishAt).toBeUndefined();
    until(game, () => army(crew).state === "demolish");
    expect(army(crew).demolishAt! - game.now).toBeGreaterThan(config.tower.demolishSec * 1000 - 2000);
    expect(battles(reportsOf(game, "v"))[0]).toMatchObject({ outcome: "win", role: "defend" });
    run(game, "m", "structure.remove", { structure: id });
    expect(army(crew).state).toBe("return");
    expect(noticesOf("v")).toContainEqual({ code: "target_gone" });
  });

  test("tháp hết hạn giữa lúc bị phá cũng không kẹt đạo nào", () => {
    const id = build("tower", 28, 20);
    game.advance(structure(id).expiresAt - 90_000);
    const { army: crew } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 300 }, target: { kind: "structure", id }, mode: "attack" });
    wait(game, 90_000);
    expect(structure(id)).toBeUndefined();
    expect(army(crew).state).toBe("return");
  });
});

test("nạp lại từ bản lưu thì bẫy, tháp vẫn hẹn giờ như cũ", () => {
  const id = build("trap", 28, 20);
  const again = new Game(JSON.parse(JSON.stringify(game.snapshot())), { activities: game.activities });
  expect(again.structures.has(id)).toBe(true);
  again.advance(structure(id).expiresAt);
  expect(again.structures.has(id)).toBe(false);
});
