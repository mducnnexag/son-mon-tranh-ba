import {
  army as armyConfig,
  auraRadius,
  buildSeconds,
  healSeconds,
  hermitAid,
  type HeroId,
  heroes as specs,
  recruit,
  sectRules,
  trainSeconds,
  troops as troopSpecs,
  unlocks,
} from "@smtb/config";
import { beforeEach, describe, expect, test } from "vitest";
import type { Army } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { addNode, count, HOUR, join, MINUTE, objectOf, refuse, run, setup, until, wait, type World } from "./helpers.ts";

const PLENTY = { food: 1e6, wood: 1e6, iron: 1e6, silver: 1e6 };
let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
});
const army = (id: string): Army => game.state.armies.get(id)!;
function ally(a: string, ...others: string[]): void {
  game.player(a).res.silver = 1e6;
  run(game, a, "guild.create", { name: "Trúc Lâm", tag: "TL" });
  for (const other of others) run(game, other, "guild.join", { guild: game.player(a).guildId! });
}

describe("người rảnh ở nhà", () => {
  const healing = (sect: "thieu_lam" | "nga_mi") => {
    const player = join(game, `p${game.state.players.size}`, sect, 10 + 12 * game.state.players.size, 20, { level: 3, troops: { guard1: 50 }, res: PLENTY });
    player.wounded = { guard1: 100 };
    return player;
  };
  const healMs = (id: string) => {
    run(game, id, "heal.start", { troops: { guard1: 100 } });
    const { start, end } = game.player(id).healing!;
    return end - start;
  };

  test("Nga Mi chữa nhanh hơn; A Linh ở nhà thì nhanh nữa, dẫn quân đi thì thôi", () => {
    const base = healSeconds({ guard1: 100 }, 3) * 1000;
    expect(healMs(healing("thieu_lam").id)).toBe(Math.ceil(base));
    const home = healing("nga_mi");
    expect(home.garrisonHero).toBe("a_linh");
    const speed = 1 + sectRules.nga_mi.healSpeed;
    expect(healMs(home.id)).toBe(Math.ceil(base / (speed + specs.a_linh.passive!.healSpeed!)));
    const away = healing("nga_mi");
    run(game, away.id, "army.send", { heroes: ["a_linh"], troops: { guard1: 10 }, target: { kind: "cell", x: 40, y: 40 }, mode: "attack" });
    expect(healMs(away.id)).toBe(Math.ceil(base / speed));
  });

  test("Mộc Đinh ở nhà thì xây nhanh hơn, tính lúc bắt đầu xây", () => {
    const player = join(game, "a", "mac_gia", 20, 20, { level: 2, res: PLENTY });
    run(game, "a", "build.start", { building: "main_hall" });
    const { start, end } = player.builds[0]!;
    expect(end - start).toBe(Math.ceil((buildSeconds("main_hall", 3) * 1000) / (1 + specs.moc_dinh.passive!.buildSpeed!)));
  });

  test("Hắc Nha ở nhà: chim câu bay nhanh hơn và không ai hay", () => {
    join(game, "a", "duong_mon", 20, 20, { level: 2, troops: { guard1: 50 } });
    join(game, "b", "thieu_lam", 40, 20, { level: 2 });
    const scout = () => {
      run(game, "a", "scout.send", { target: { kind: "stronghold", id: "b" } });
      const bird = [...game.state.armies.values()].find((other) => other.mode === "scout")!;
      const { speed } = bird;
      until(game, () => bird.state === "return");
      const output = game.takeOutput();
      expect(output.reports.some(({ player, body }) => player === "a" && body.kind === "scout")).toBe(true);
      const noticed = output.notices.some(({ notice }) => notice.code === "scouted") || output.reports.some(({ body }) => body.kind === "scouted");
      until(game, () => !game.state.armies.has(bird.id));
      return { speed, noticed };
    };
    expect(scout()).toEqual({ speed: armyConfig.scoutSpeed * (1 + specs.hac_nha.passive!.scoutSpeed!), noticed: false });
    run(game, "a", "army.send", { heroes: ["hac_nha"], troops: { guard1: 10 }, target: { kind: "cell", x: 20, y: 40 }, mode: "attack" });
    expect(scout()).toEqual({ speed: armyConfig.scoutSpeed, noticed: true });
  });
});

describe("Cơ Quan", () => {
  test("Luyện Võ Trường đủ cấp mới luyện được; bậc hai cần thêm như nhánh khác", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { level: 9, res: PLENTY });
    player.buildings.training = unlocks.siege - 1;
    refuse(game, "a", "train.start", { troop: "siege1", count: 10 }, "requires_building");
    player.buildings.training = unlocks.siege;
    run(game, "a", "train.start", { troop: "siege1", count: 10 });
    wait(game, trainSeconds("siege1", 10, unlocks.siege) * 1000 + 1);
    expect(player.troops.siege1).toBe(10);
    refuse(game, "a", "train.start", { troop: "siege2", count: 10 }, "requires_building");
  });

  test("đi chậm và chở nhiều; Mặc Gia có người điều khiển thì bớt chậm", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 5, troops: { guard1: 100, siege1: 100 } });
    const go = (troops: Record<string, number>) => {
      const node = addNode(game, 30, 20, 90_000);
      const { army: id } = run(game, "a", "army.send", { heroes: ["giac_hai"], troops, target: { kind: "node", id: node }, mode: "gather" });
      const { speed } = army(id);
      until(game, () => army(id).state === "gather", HOUR);
      until(game, () => army(id).state === "return", 12 * HOUR);
      const cargo = army(id).cargo.food;
      until(game, () => !game.state.armies.has(id), HOUR);
      game.removeObject(node);
      return { speed, cargo };
    };
    const [foot, engines] = [go({ guard1: 50 }), go({ siege1: 50 })];
    expect(engines.speed / foot.speed).toBeCloseTo(1 - armyConfig.siegeSlow);
    expect(engines.cargo / foot.cargo).toBeCloseTo(troopSpecs.siege1.load / troopSpecs.guard1.load, 1);
  });
});

describe("thu thập", () => {
  /** Khai thác mười phút, trả về sản lượng. */
  const dig = (player: string, hero: HeroId, resource: "food" | "iron" = "food") => {
    const { x, y } = game.player(player);
    const node = addNode(game, x + 6, y, 90_000, resource);
    const { army: id } = run(game, player, "army.send", { heroes: [hero], troops: { guard1: 300 }, target: { kind: "node", id: node }, mode: "gather" });
    until(game, () => army(id).state === "gather");
    wait(game, 10 * MINUTE);
    run(game, player, "army.recall", { army: id });
    const dug = army(id).cargo[resource];
    until(game, () => !game.state.armies.has(id));
    return dug;
  };

  test("Cái Bang nhanh hơn; Bạch Thạch giỏi lương, Lão Thiết giỏi sắt", () => {
    const troops = { guard1: 400 };
    join(game, "t", "thieu_lam", 10, 10, { level: 3, troops });
    join(game, "c", "cai_bang", 10, 30, { level: 3, troops });
    join(game, "v", "vo_dang", 30, 10, { level: 3, troops });
    join(game, "h", "hoa_son", 30, 30, { level: 3, troops });
    const base = armyConfig.gatherPerHour / 6;
    expect(dig("t", "nhat_dau")).toBeCloseTo(base, -1);
    expect(dig("c", "a_phuc")).toBeCloseTo(base * (1 + sectRules.cai_bang.gatherSpeed), -1);
    expect(dig("v", "bach_thach")).toBeCloseTo(base * (1 + specs.bach_thach.passive!.gatherFood!), -1);
    expect(dig("v", "bach_thach", "iron")).toBeCloseTo(base, -1);
    expect(dig("h", "lao_thiet", "iron")).toBeCloseTo(base * (1 + specs.lao_thiet.passive!.gatherIron!), -1);
  });

  test("Hà Bán Thành ở gần giúp mình và đồng bang, không giúp người lạ; đi rồi thì thôi, phần đã đào không mất", () => {
    const troops = { guard1: 600 };
    join(game, "c", "cai_bang", 20, 30, { level: 5, troops });
    join(game, "t", "thieu_lam", 20, 14, { level: 5, troops });
    join(game, "x", "thieu_lam", 32, 14, { level: 5, troops });
    ally("c", "t");
    const send = (player: string, hero: "giac_hai" | "ha_ban_thanh", x: number) =>
      run(game, player, "army.send", { heroes: [hero], troops: { guard1: 500 }, target: { kind: "node", id: addNode(game, x, 22, 90_000) }, mode: "gather" }).army;
    const [friend, stranger] = [send("t", "giac_hai", 22), send("x", "giac_hai", 28)];
    until(game, () => army(friend).state === "gather" && army(stranger).state === "gather");
    wait(game, 5 * MINUTE);
    const slow = game.armyView(friend, "t").own!.gatherEndsAt!;
    game.takeOutput();
    const { army: helper } = run(game, "c", "army.send", { heroes: ["ha_ban_thanh"], troops: { guard1: 50 }, target: { kind: "cell", x: 25, y: 24 }, mode: "attack" });
    until(game, () => army(helper).state === "station");
    wait(game, 1000);
    expect(Math.hypot(3, 2)).toBeLessThan(auraRadius);
    expect([army(friend).aura, army(stranger).aura]).toEqual([specs.ha_ban_thanh.passive!.gatherAura, undefined]);
    expect(game.armyView(friend, "t").own!.gatherEndsAt!).toBeLessThan(slow);
    expect(game.takeOutput().armies.has(friend)).toBe(true);
    wait(game, 10 * MINUTE);
    const before = army(friend).gatherAt!;
    run(game, "c", "army.recall", { army: helper });
    wait(game, 1000);
    expect(army(friend).aura).toBeUndefined();
    expect(army(friend).gatherAt!).toBeGreaterThan(before);
    // Đổi tốc độ giữa chừng không sinh thêm báo cáo; cuối cùng chỉ có một báo cáo đủ cả phần trước lẫn phần sau.
    expect(game.takeOutput().reports).toEqual([]);
    run(game, "t", "army.recall", { army: friend });
    const [report] = game.takeOutput().reports;
    expect(report!.body).toMatchObject({ kind: "gather", amount: Math.floor(army(friend).cargo.food) });
    run(game, "x", "army.recall", { army: stranger });
    expect(army(friend).cargo.food / army(stranger).cargo.food).toBeGreaterThan(1.05);
  });

  test("đổi võ công giữa lúc khai thác thì tính lại từ đó, không tính ngược", () => {
    const player = join(game, "t", "minh_giao", 20, 14, { level: 5, troops: { guard1: 600 } });
    const boost = player.learned[0]!;
    const node = addNode(game, 26, 14, 90_000);
    const { army: id } = run(game, "t", "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 500 }, target: { kind: "node", id: node }, mode: "gather" });
    until(game, () => army(id).state === "gather");
    wait(game, 10 * MINUTE);
    const left = game.objectView(node);
    run(game, "t", "technique.equip", { hero: "quy_tieu_that", slot: "external", technique: null });
    run(game, "t", "technique.equip", { hero: "quy_tieu_that", slot: "external", technique: boost });
    expect(game.objectView(node)).toEqual(left);
    expect(objectOf(game, node, "node").by).toBe("t");
  });
});

describe("hành quân", () => {
  const speedTo = (player: string, hero: "a_phuc" | "nhat_dau" | "duong_song_phi", to: { x: number; y: number }, extra: Partial<Army> = {}) => {
    const { army: id } = run(game, player, "army.send", { heroes: [hero], troops: { guard1: 10 }, target: { kind: "cell", ...to }, mode: "attack" });
    until(game, () => army(id).state === "station");
    Object.assign(army(id).cargo, extra.cargo);
    run(game, player, "army.recall", { army: id });
    const { speed } = army(id);
    until(game, () => !game.state.armies.has(id));
    return speed;
  };

  test("A Phúc chở hàng về nhanh hơn, về tay không thì như thường", () => {
    join(game, "c", "cai_bang", 20, 20, { level: 3, troops: { guard1: 100 } });
    const cargo = { food: 50, wood: 0, iron: 0, silver: 0 };
    const empty = speedTo("c", "a_phuc", { x: 30, y: 20 });
    expect(speedTo("c", "a_phuc", { x: 30, y: 20 }, { cargo }) / empty).toBeCloseTo(1 + specs.a_phuc.passive!.ladenSpeed!);
  });

  test("Tô Cẩm Tú trấn giữ thì quân địch tới chậm lại, viện binh thì không", () => {
    join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 100 } });
    const host = join(game, "b", "nga_mi", 40, 20, { level: 5, troops: { guard1: 100 } });
    const attack = () => {
      const { army: id } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 10 }, target: { kind: "stronghold", id: "b" }, mode: "attack" });
      const { speed } = army(id);
      run(game, "a", "army.recall", { army: id });
      wait(game, 1000);
      return speed;
    };
    const normal = attack();
    run(game, "b", "garrison.set", { hero: "to_cam_tu" });
    expect(host.garrisonHero).toBe("to_cam_tu");
    expect(attack() / normal).toBeCloseTo(1 - specs.to_cam_tu.passive!.approachSlow!);
  });
});

describe("Cái Bang nghe ngóng", () => {
  test("biết rõ quân đang tới mình, và quân đang tới nhà đồng bang", () => {
    join(game, "c", "cai_bang", 20, 20, { level: 3 });
    join(game, "t", "thieu_lam", 20, 40, { level: 3 });
    join(game, "x", "minh_giao", 44, 30, { level: 5, troops: { swift1: 300 }, heroes: { quy_tieu_that: 7 } });
    const march = (to: string, hero: "quy_tieu_that" | "do_tam_dao") =>
      run(game, "x", "army.send", { heroes: [hero], troops: { swift1: 120 }, target: { kind: "stronghold", id: to }, mode: "attack" }).army;
    const mine = march("c", "quy_tieu_that");
    expect(game.playerView("c").incoming).toEqual([
      expect.objectContaining({ army: mine, target: { kind: "stronghold" }, detail: { heroes: [{ id: "quy_tieu_that", level: 7 }], troops: { swift1: 120 } } }),
    ]);
    ally("t", "c");
    game.takeOutput();
    const theirs = march("t", "do_tam_dao");
    expect(game.takeOutput().players.get("c")!.has("incoming")).toBe(true);
    expect(game.playerView("c").incoming.find((entry) => entry.army === theirs)).toMatchObject({
      target: { kind: "ally", id: "t", name: "Môn phái t" },
      detail: { troops: { swift1: 120 } },
    });
    const seen = game.playerView("t").incoming;
    expect(seen.map((entry) => entry.army)).toEqual([theirs]);
    expect(seen[0]!.detail).toBeUndefined();
    run(game, "c", "guild.leave", {});
    expect(game.playerView("c").incoming.map((entry) => entry.army)).toEqual([mine]);
  });
});

describe("Nga Mi chữa giúp", () => {
  const clinic = () => {
    join(game, "n", "nga_mi", 20, 20, { level: 3, res: PLENTY });
    const patient = join(game, "t", "thieu_lam", 20, 40, { level: 9, troops: { guard1: 50 } });
    patient.wounded = { guard1: 300, guard2: 40 };
    return patient;
  };
  const LIMIT = sectRules.nga_mi.aidPerClinic * 3;

  test("quân nặng nhất khỏi trước, trừ bạc người chữa, chờ rồi mới chữa tiếp được", () => {
    const patient = clinic();
    ally("n", "t");
    const silver = game.player("n").res.silver;
    game.takeOutput();
    expect(run(game, "n", "guild.aid", { player: "t" })).toEqual({ healed: LIMIT });
    expect(patient.troops).toEqual({ guard1: 50 + LIMIT - 40, guard2: 40 });
    expect(count(patient.wounded)).toBe(340 - LIMIT);
    expect(silver - game.player("n").res.silver).toBeCloseTo(LIMIT * sectRules.nga_mi.aidSilverPerTroop, 0);
    const output = game.takeOutput();
    expect(output.notices).toContainEqual({ player: "t", notice: { code: "aided", params: { by: "Môn phái n", count: LIMIT } } });
    const { x, y } = game.player("t");
    expect(output.effects.map(({ effect }) => effect)).toContainEqual({ kind: "aid", x, y, stronghold: "t", count: LIMIT });
    expect(output.guilds.size).toBe(1);
    expect(game.guildView(patient.guildId!, "n", new Set()).roster.find(({ id }) => id === "t")).toMatchObject({ sect: "thieu_lam", wounded: 340 - LIMIT });
    expect(game.playerView("n").aidReadyAt).toBe(game.now + sectRules.nga_mi.aidCooldownMs);
    refuse(game, "n", "guild.aid", { player: "t" }, "on_cooldown");
    wait(game, sectRules.nga_mi.aidCooldownMs);
    expect(run(game, "n", "guild.aid", { player: "t" }).healed).toBe(340 - LIMIT);
  });

  test("các lý do bị từ chối", () => {
    const patient = clinic();
    refuse(game, "n", "guild.aid", { player: "t" }, "not_in_guild");
    ally("n", "t");
    game.player("n").wounded = { guard1: 5 };
    refuse(game, "n", "guild.aid", { player: "n" }, "bad_target");
    refuse(game, "t", "guild.aid", { player: "n" }, "wrong_sect");
    refuse(game, "n", "guild.aid", { player: "nobody" }, "target_gone");
    patient.wounded = {};
    refuse(game, "n", "guild.aid", { player: "t" }, "nothing_to_do");
    patient.wounded = { guard1: 500 };
    game.player("n").res.silver = 0;
    refuse(game, "n", "guild.aid", { player: "t" }, "not_enough_silver");
  });

  describe("môn phái ẩn cư", () => {
    const hermit = (level = 5) => {
      join(game, "n", "nga_mi", 20, 20, { level: 3, res: PLENTY });
      return join(game, "h", "cai_bang", 44, 44, { level, npc: true, troops: { guard1: 80 } });
    };

    test("không cần bang, lúc nào cũng có người ốm; nhận quà và bớt ác danh, quân và kho của họ y nguyên", () => {
      const host = hermit();
      game.addInfamy("n", 10);
      const before = { ...game.player("n").res };
      const theirs = JSON.stringify(host);
      const infamy = game.infamyOf("n");
      const { healed, silver, reward } = hermitAid(3, 5);
      expect(healed).toBe(5 * sectRules.nga_mi.hermit.patients);
      game.takeOutput();
      expect(run(game, "n", "guild.aid", { player: "h" })).toEqual({ healed, reward });
      const { res } = game.player("n");
      expect(before.silver - res.silver).toBeCloseTo(silver, 0);
      expect(res.food - before.food).toBeCloseTo(reward.res!.food!, 0);
      expect(res.wood - before.wood).toBeCloseTo(reward.res!.wood!, 0);
      expect(game.infamyOf("n")).toBeCloseTo(infamy + sectRules.nga_mi.hermit.infamy, 5);
      expect(JSON.stringify(host)).toBe(theirs);
      expect([...game.takeOutput().players.get("n")!]).toContain("aidReadyAt");
      expect(world.events).toContainEqual({ type: "aid", player: "n" });
    });

    test("chữa được nhiều tới đâu thì theo Dược Lư, mà không quá số người ốm ở đó", () => {
      expect(hermitAid(1, 8).healed).toBe(sectRules.nga_mi.aidPerClinic);
      expect(hermitAid(9, 2).healed).toBe(2 * sectRules.nga_mi.hermit.patients);
    });

    test("ác danh không xuống dưới 0, và không có thì không kể", () => {
      hermit();
      expect(run(game, "n", "guild.aid", { player: "h" }).reward).not.toHaveProperty("infamy");
      expect(game.infamyOf("n")).toBe(0);
      wait(game, sectRules.nga_mi.aidCooldownMs);
      game.addInfamy("n", 0.5);
      // Người chơi thấy số làm tròn lên: đang thấy 1 thì báo bớt 1, không báo bớt 2.
      expect(game.infamyOf("n")).toBe(1);
      expect(run(game, "n", "guild.aid", { player: "h" }).reward!.infamy).toBe(-1);
      expect(game.infamyOf("n")).toBe(0);
    });

    test("dùng chung thời gian chờ với chữa giúp đồng bang", () => {
      hermit();
      join(game, "t", "thieu_lam", 20, 40, { level: 9 }).wounded = { guard1: 100 };
      ally("n", "t");
      run(game, "n", "guild.aid", { player: "h" });
      expect(game.playerView("n").aidReadyAt).toBe(game.now + sectRules.nga_mi.aidCooldownMs);
      refuse(game, "n", "guild.aid", { player: "t" }, "on_cooldown");
      wait(game, sectRules.nga_mi.aidCooldownMs);
      run(game, "n", "guild.aid", { player: "t" });
      refuse(game, "n", "guild.aid", { player: "h" }, "on_cooldown");
      wait(game, sectRules.nga_mi.aidCooldownMs);
      // Lần nào tới cũng có người ốm.
      expect(run(game, "n", "guild.aid", { player: "h" }).healed).toBeGreaterThan(0);
    });

    test("các lý do bị từ chối", () => {
      hermit();
      join(game, "t", "thieu_lam", 20, 40, { level: 5, troops: { guard1: 300 } });
      refuse(game, "t", "guild.aid", { player: "h" }, "wrong_sect");
      // Người thật thì vẫn phải cùng bang như trước.
      refuse(game, "n", "guild.aid", { player: "t" }, "not_in_guild");
      game.player("n").res.silver = 0;
      refuse(game, "n", "guild.aid", { player: "h" }, "not_enough_silver");
      game.player("n").res.silver = 1e5;
      run(game, "t", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 300 }, target: { kind: "stronghold", id: "h" }, mode: "attack" });
      until(game, () => game.state.world.sieges.h !== undefined);
      refuse(game, "n", "guild.aid", { player: "h" }, "busy");
    });
  });
});

describe("Khách Điếm", () => {
  test("mời bằng Tín Vật, người mới vào cấp 1, dùng được ngay", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 50 } });
    player.items.token = recruit.cost[2] + 1;
    expect(run(game, "a", "hero.recruit", { hero: "ha_ban_thanh" })).toBeNull();
    expect(player.heroes.ha_ban_thanh).toEqual({ level: 1, xp: 0, slots: {} });
    expect(player.items.token).toBe(1);
    const output = game.takeOutput();
    expect(output.notices).toContainEqual({ player: "a", notice: { code: "hero_recruited", params: { hero: "ha_ban_thanh" } } });
    expect([...output.players.get("a")!]).toEqual(expect.arrayContaining(["heroes", "items", "power"]));
    expect(world.events).toContainEqual({ type: "recruit", player: "a", hero: "ha_ban_thanh" });
    run(game, "a", "army.send", { heroes: ["ha_ban_thanh"], troops: { guard1: 10 }, target: { kind: "cell", x: 30, y: 30 }, mode: "attack" });
  });

  test("giá theo phẩm và các lý do bị từ chối", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { level: 2 });
    player.items.token = 1_000;
    refuse(game, "a", "hero.recruit", { hero: "a_phuc" }, "requires_main_hall");
    player.buildings.main_hall = recruit.minMainHall;
    refuse(game, "a", "hero.recruit", { hero: "nhat_dau" }, "already_known");
    refuse(game, "a", "hero.recruit", { hero: "vien_dung" }, "wrong_sect");
    for (const hero of ["a_phuc", "ha_ban_thanh", "mac_thien_ly", "duong_vo_anh"] as const) {
      const cost = recruit.cost[specs[hero].rank];
      player.items.token = cost - 1;
      refuse(game, "a", "hero.recruit", { hero }, "not_enough_tokens");
      player.items.token = cost;
      run(game, "a", "hero.recruit", { hero });
      expect(player.items.token).toBeUndefined();
    }
  });

  test("đang bị truy nã thì hiệp khách chính phái không theo, phái khác thì vẫn theo", () => {
    const player = join(game, "a", "minh_giao", 20, 20, { level: 3 });
    player.items.token = 1_000;
    game.addInfamy("a", 90);
    refuse(game, "a", "hero.recruit", { hero: "a_linh" }, "hero_refuses");
    run(game, "a", "hero.recruit", { hero: "a_phuc" });
    game.addInfamy("a", -90);
    run(game, "a", "hero.recruit", { hero: "a_linh" });
  });
});
