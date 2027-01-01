import { economy, productionPerHour, raid, SECT_HEROES, sectRules } from "@smtb/config";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { battles, count, HOUR, join, MINUTE, refuse, run, setup, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
});
const army = (id: string): Army => game.state.armies.get(id)!;
const RICH = { food: 100_000, wood: 50_000, iron: 20_000, silver: 9_000 };
/** Cấp công trình của người bị cướp. */
const LEVEL = 9;

/** `b` mạnh ngang `a` về lực chiến nhưng phần lớn là công trình, nên `a` luôn thắng trận. */
function pair(sect: "thieu_lam" | "hoa_son" | "minh_giao" = "thieu_lam", victim: "thieu_lam" | "hoa_son" | "minh_giao" = "hoa_son") {
  join(game, "a", sect, 20, 20, { level: 3, troops: { ranged1: 500 } });
  join(game, "b", victim, 30, 20, { level: LEVEL, troops: { guard1: 60 }, res: RICH });
}
/** Gửi quân rồi chờ tới khi phân thắng bại. Trả về đạo đang trên đường về. */
function attack(from = "a", to = "b", troops = { ranged1: 500 }): Army {
  const { army: id } = run(game, from, "army.send", {
    heroes: [SECT_HEROES[game.player(from).sect][0]],
    troops,
    target: { kind: "stronghold", id: to },
    mode: "attack",
  });
  until(game, () => army(id).state === "return");
  return army(id);
}
const settleHome = () => until(game, () => game.state.armies.size === 0);

describe("lợi phẩm", () => {
  test("lấy tối đa 30% phần ngoài Mật Khố, không quá sức mang", () => {
    pair();
    game.player("b").res = { food: 40_000, wood: 0, iron: 0, silver: 9_000 };
    game.player("b").resAt = game.now;
    const won = attack();
    const made = (productionPerHour(LEVEL) * game.now) / HOUR;
    const exposed = 40_000 + made - productionPerHour(LEVEL) * economy.protectedHours;
    expect(won.cargo.food).toBe(Math.floor(exposed * raid.share));
    expect(won.cargo.silver).toBe(Math.floor((9_000 - LEVEL * economy.protectedSilverPerLevel) * raid.share));
    expect(game.player("b").res.food).toBeCloseTo(40_000 + made - won.cargo.food, 3);
  });

  test("kho đầy ắp thì chỉ mang được theo số quân còn lại", () => {
    pair();
    const won = attack();
    expect(won.cargo.food + won.cargo.wood + won.cargo.iron + won.cargo.silver).toBeLessThanOrEqual(count(won.troops) * 12);
    expect(won.cargo.food + won.cargo.wood + won.cargo.iron + won.cargo.silver).toBeGreaterThan(count(won.troops) * 12 - 5);
    settleHome();
    expect(game.player("a").res.food).toBeGreaterThan(won.cargo.food);
  });

  test("Minh Giáo cướp thêm 20% và ác danh gấp rưỡi", () => {
    pair("minh_giao");
    game.player("b").res = { food: 30_000, wood: 0, iron: 0, silver: 0 };
    game.player("b").resAt = game.now;
    const won = attack();
    const exposed = 30_000 + (productionPerHour(LEVEL) * game.now) / HOUR - productionPerHour(LEVEL) * economy.protectedHours;
    expect(won.cargo.food).toBe(Math.floor(exposed * raid.share * (1 + sectRules.minh_giao.loot)));
    expect(game.infamyOf("a")).toBe(12);
  });
});

describe("hệ số chênh lệch", () => {
  const withRatio = (extra: number) => {
    pair();
    const robber = game.player("a");
    // Thêm quân ở nhà để lực chiến của bên công đạt đúng hệ số cần thử.
    const need = game.power("b") / extra - game.power("a");
    robber.troops.swift1 = Math.ceil(need / 10);
    return attack();
  };

  test("từ 0,8: đủ lợi phẩm, 8 ác danh", () => {
    pair();
    expect(game.power("b") / game.power("a")).toBeGreaterThan(0.8);
    attack();
    expect(game.infamyOf("a")).toBe(8);
  });

  test("0,5 tới 0,8: nửa lợi phẩm, 16 ác danh", () => {
    game = (world = setup()).game;
    const won = withRatio(0.6);
    expect(army(won.id).cargo.food).toBeGreaterThan(0);
    expect(game.infamyOf("a")).toBe(16);
  });

  test("dưới 0,5: tay trắng, 32 ác danh, không có tàn quyển", () => {
    game = (world = setup()).game;
    game.state.world.rng = 1;
    const won = withRatio(0.4);
    expect(Object.values(won.cargo).every((n) => n === 0)).toBe(true);
    expect(game.infamyOf("a")).toBe(32);
    expect(game.player("a").fragments).toEqual({});
    expect(game.player("a").raidMisses).toBe(0);
  });

  test("môn phái máy chỉ so cấp, và mang nửa ác danh", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { ranged1: 5_000 } });
    join(game, "b", "hoa_son", 30, 20, { level: 3, troops: { guard1: 30 }, res: RICH, npc: true });
    const won = attack();
    expect(won.cargo.food).toBeGreaterThan(0);
    expect(game.infamyOf("a")).toBe(4);
    expect(game.player("b").shieldUntil - game.now).toBeLessThanOrEqual(HOUR);
  });
});

describe("ác danh", () => {
  test("giảm 1 mỗi giờ; từ 50 bị truy nã", () => {
    join(game, "a", "thieu_lam", 20, 20);
    game.addInfamy("a", 51);
    expect(game.strongholdView("a").wanted).toBe(true);
    expect(game.takeOutput().notices.map((entry) => entry.notice.code)).toContain("wanted");
    wait(game, HOUR);
    expect(game.infamyOf("a")).toBe(50);
    game.takeOutput();
    wait(game, HOUR - 1);
    expect(game.takeOutput().strongholds.has("a")).toBe(false);
    wait(game, 1);
    expect(game.infamyOf("a")).toBe(49);
    expect(game.strongholdView("a").wanted).toBe(false);
    expect(game.takeOutput().strongholds.has("a")).toBe(true);
    game.addInfamy("a", 500);
    expect(game.infamyOf("a")).toBe(100);
    wait(game, 200 * HOUR);
    expect(game.infamyOf("a")).toBe(0);
  });

  test("cướp kẻ bị truy nã được thêm 10%, không tăng ác danh", () => {
    pair();
    game.player("b").res = { food: 30_000, wood: 0, iron: 0, silver: 0 };
    game.player("b").resAt = game.now;
    game.addInfamy("b", 80);
    const won = attack();
    const exposed = 30_000 + (productionPerHour(LEVEL) * game.now) / HOUR - productionPerHour(LEVEL) * economy.protectedHours;
    expect(won.cargo.food).toBe(Math.floor(exposed * raid.share * 1.1));
    expect(game.infamyOf("a")).toBe(0);
  });
});

describe("khiên", () => {
  test("bị cướp thì có khiên 4 giờ, trong lúc đó không ai đánh được", () => {
    pair();
    attack();
    expect(game.player("b").shieldUntil).toBe(game.now + raid.raidedShieldMs - (game.now % 1000));
    settleHome();
    refuse(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { ranged1: 100 }, target: { kind: "stronghold", id: "b" }, mode: "attack" }, "target_shielded");
  });

  test("đi đánh người thật thì mất khiên, đánh môn phái máy thì không", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { level: 4, shield: true });
    player.shieldUntil = 9 * HOUR;
    join(game, "b", "hoa_son", 40, 20);
    join(game, "c", "hoa_son", 40, 40, { npc: true });
    const send = (hero: "nhat_dau" | "giac_hai", id: string) =>
      run(game, "a", "army.send", { heroes: [hero], troops: { ranged1: 30 }, target: { kind: "stronghold", id }, mode: "attack" });
    send("nhat_dau", "c");
    expect(player.shieldUntil).toBe(9 * HOUR);
    send("giac_hai", "b");
    expect(player.shieldUntil).toBe(game.now);
  });

  test("môn phái máy vừa bị người khác cướp thì đạo đang trên đường vẫn đánh được, người vừa cướp thì không", () => {
    const troops = { ranged1: 300 };
    join(game, "a", "thieu_lam", 20, 20, { level: 8, troops: { ranged1: 600 } });
    join(game, "c", "hoa_son", 10, 20, { level: 8, troops: { ranged1: 600 } });
    join(game, "b", "hoa_son", 30, 20, { level: LEVEL, npc: true, troops: { guard1: 60 }, res: RICH });
    const send = (from: string, hero: number) =>
      run(game, from, "army.send", { heroes: [SECT_HEROES[game.player(from).sect][hero]!], troops, target: { kind: "stronghold", id: "b" }, mode: "attack" }).army;
    const first = send("a", 0);
    until(game, () => army(first).state === "fight");
    const again = send("a", 1);
    const other = send("c", 0);
    until(game, () => army(first).state === "return");
    expect([army(again).state, army(other).state]).toEqual(["march", "march"]);
    expect(game.player("b").shieldUntil).toBeGreaterThan(game.now);
    until(game, () => game.state.armies.size === 0);
    expect(army(again)).toBeUndefined();
    expect(army(other)).toBeUndefined();
    expect([game.player("a").stats.raids, game.player("c").stats.raids]).toEqual([1, 1]);
  });

  test("mục tiêu có khiên khi quân còn trên đường thì quân quay về", () => {
    pair();
    const { army: id } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { ranged1: 500 }, target: { kind: "stronghold", id: "b" }, mode: "attack" });
    wait(game, 5_000);
    game.player("b").shieldUntil = HOUR;
    until(game, () => army(id).state !== "march");
    expect(army(id).state).toBe("return");
    expect(count(army(id).troops)).toBe(500);
  });
});

describe("tàn quyển", () => {
  /** Cho `a` cướp nhiều người khác nhau của cùng một phái. */
  function spree(times: number, sect: "hoa_son" | "minh_giao" = "hoa_son") {
    const gained: number[] = [];
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { ranged1: 500 } });
    for (let i = 0; i < times; i++) {
      game.player("a").troops = { ranged1: 500 };
      join(game, `v${i}`, sect, 30 + 10 * (i % 3), 20 + 10 * Math.floor(i / 3), { level: 6, troops: {}, res: RICH });
      attack("a", `v${i}`);
      settleHome();
      gained.push(Object.values(game.player("a").fragments).reduce((sum, n) => sum + n, 0));
    }
    return gained;
  }

  test("trượt hai lần liên tiếp thì lần ba chắc chắn nhận", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { ranged1: 500 } });
    join(game, "b", "hoa_son", 30, 20, { level: 6, troops: {}, res: RICH });
    game.player("a").raidMisses = 2;
    attack();
    expect(Object.values(game.player("a").fragments)).toEqual([1]);
    expect(game.player("a").raidMisses).toBe(0);
  });

  test("không bao giờ trượt quá hai lần, trung bình trên 60%", () => {
    const gained = spree(9);
    let dry = 0;
    gained.forEach((total, i) => {
      dry = total === (gained[i - 1] ?? 0) ? dry + 1 : 0;
      expect(dry).toBeLessThanOrEqual(2);
    });
    expect(gained.at(-1)).toBeGreaterThanOrEqual(4);
  });

  test("đúng chiêu đang truy tầm nếu cùng phái, khác phái thì mảnh ngẫu nhiên của phái ấy", () => {
    pair();
    run(game, "a", "technique.track", { technique: "van_dai_bo" });
    game.player("a").raidMisses = 2;
    attack();
    expect(game.player("a").fragments).toEqual({ van_dai_bo: 1 });

    game = (world = setup()).game;
    pair("thieu_lam", "minh_giao");
    run(game, "a", "technique.track", { technique: "van_dai_bo" });
    game.player("a").raidMisses = 2;
    attack();
    const [got] = Object.keys(game.player("a").fragments);
    expect(["huyet_diem_cong", "doat_menh_trao", "da_hanh_bo"]).toContain(got);
  });

  test("cùng một cặp, từ lần cướp thứ ba trong 24 giờ thì không còn mảnh", () => {
    pair();
    const robber = game.player("a");
    robber.raidLog = [{ victim: "b", at: game.now }, { victim: "b", at: game.now }];
    robber.raidMisses = 2;
    attack();
    expect(robber.fragments).toEqual({});
    settleHome();
    wait(game, 25 * HOUR);
    robber.troops = { ranged1: 500 };
    attack();
    expect(Object.values(robber.fragments)).toEqual([1]);
    expect(robber.raidLog).toHaveLength(1);
  });

  test("người bị cướp không mất mảnh hay võ công", () => {
    pair();
    const victim = game.player("b");
    victim.fragments = { da_hanh_bo: 2 };
    const before = structuredClone({ fragments: victim.fragments, learned: victim.learned });
    attack();
    expect({ fragments: victim.fragments, learned: victim.learned }).toEqual(before);
  });
});

describe("giữ nhà", () => {
  test("thủ thắng: quân công tan, người bị thương của nhà không mất dù Dược Lư đầy", () => {
    join(game, "a", "thieu_lam", 20, 20, { troops: { guard1: 100 } });
    const host = join(game, "b", "minh_giao", 30, 20, { level: 3, troops: { guard1: 500 } });
    host.wounded = { swift1: 1_500 };
    attack("a", "b", { guard1: 100 } as never);
    expect(host.wounded.swift1).toBe(1_500);
    expect(host.wounded.guard1).toBeGreaterThan(0);
    const { reports } = game.takeOutput();
    expect(battles(reports.filter((entry) => entry.player === "b").map((entry) => entry.body))[0]).toMatchObject({ outcome: "win", role: "defend" });
    expect(host.shieldUntil).toBe(0);
  });

  test("bị thương từ xa về quá sức chứa Dược Lư thì mất phần dư", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { troops: { guard1: 100 } });
    join(game, "b", "minh_giao", 30, 20, { level: 3, troops: { guard1: 500 } });
    player.wounded = { swift1: 490 };
    attack("a", "b", { guard1: 100 } as never);
    settleHome();
    expect(count(player.wounded)).toBe(500);
  });

  test("viện binh cùng thủ, thắng rồi ở lại", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { swift1: 500 } });
    const host = join(game, "b", "hoa_son", 30, 20, { level: 3, troops: { guard1: 200 }, res: { silver: 5_000 } });
    join(game, "c", "hoa_son", 30, 32, { level: 3, troops: { guard1: 400 } });
    run(game, "b", "guild.create", { name: "Liên Minh", tag: "LM" });
    run(game, "c", "guild.join", { guild: host.guildId! });
    const { army: help } = run(game, "c", "army.send", { heroes: ["lao_thiet"], troops: { guard1: 400 }, target: { kind: "stronghold", id: "b" }, mode: "reinforce" });
    wait(game, MINUTE);
    expect(army(help).state).toBe("station");
    expect(world.events).toContainEqual({ type: "reinforce", player: "c", host: "b" });
    refuse(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { swift1: 10 }, target: { kind: "army", id: help }, mode: "attack" }, "bad_target");
    const { army: foe } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { swift1: 500 }, target: { kind: "stronghold", id: "b" }, mode: "attack" });
    until(game, () => army(foe).state === "fight");
    expect(army(help).state).toBe("fight");
    expect(game.strongholdView("b").underAttack).toBe(true);
    until(game, () => army(foe).state === "return");
    wait(game, 1000);
    expect(army(help).state).toBe("station");
    expect(count(army(help).troops)).toBeLessThan(400);
    expect(game.strongholdView("b").underAttack).toBe(false);
    run(game, "c", "army.recall", { army: help });
    until(game, () => !game.state.armies.has(help));
  });

  test("viện binh rút giữa trận thì bên công vẫn đánh tiếp sơn môn", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { swift1: 500 } });
    const host = join(game, "b", "hoa_son", 30, 20, { level: 3, troops: { guard1: 300 }, res: { silver: 5_000 } });
    join(game, "c", "hoa_son", 30, 32, { level: 3, troops: { guard1: 400 } });
    run(game, "b", "guild.create", { name: "Liên Minh", tag: "LM" });
    run(game, "c", "guild.join", { guild: host.guildId! });
    const { army: help } = run(game, "c", "army.send", { heroes: ["lao_thiet"], troops: { guard1: 400 }, target: { kind: "stronghold", id: "b" }, mode: "reinforce" });
    wait(game, MINUTE);
    const { army: foe } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { swift1: 500 }, target: { kind: "stronghold", id: "b" }, mode: "attack" });
    until(game, () => army(foe).state === "fight");
    wait(game, 5_000);
    game.takeOutput();
    run(game, "c", "army.recall", { army: help });
    expect(army(help).state).toBe("return");
    expect(army(foe)).toMatchObject({ state: "fight", fight: { attacking: true } });
    expect(game.takeOutput().reports.map((entry) => entry.player)).toEqual(["c"]);
    expect(game.strongholdView("b").underAttack).toBe(true);
  });

  test("đang bị vây thì không đưa quân ra được", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { swift1: 500 } });
    join(game, "b", "hoa_son", 30, 20, { level: 3, troops: { guard1: 500 } });
    const { army: foe } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { swift1: 500 }, target: { kind: "stronghold", id: "b" }, mode: "attack" });
    until(game, () => army(foe).state === "fight");
    refuse(game, "b", "army.send", { heroes: ["lao_thiet"], troops: { guard1: 10 }, target: { kind: "cell", x: 40, y: 20 }, mode: "attack" }, "busy");
  });
});

test("ghi đủ số liệu để trả lời ba câu hỏi đo lường: cân bằng phái và nhánh, lần cướp, mảnh tàn quyển", () => {
  pair();
  game.player("a").raidMisses = 2;
  attack();
  const seen = new Map(game.takeOutput().analytics.map((entry) => [entry.name, entry]));
  expect(seen.get("battle")).toMatchObject({
    player: "a",
    data: { place: "stronghold", won: true, troops: 500, sect: "thieu_lam", foeSect: "hoa_son", branch: "ranged", foeBranch: "guard" },
  });
  expect(seen.get("battle")!.data!.ratio).toBeLessThan(0.5);
  expect(seen.get("raid")).toMatchObject({ player: "a", data: { victim: "b", npc: false } });
  expect(seen.get("fragment")).toMatchObject({ player: "a", data: { technique: expect.any(String) } });
});
