import { buildCost, buildSeconds, economy, healCost, healSeconds, productionPerHour, raid, SECT_HEROES, trainCost, trainSeconds, unlocks } from "@smtb/config";
import { beforeEach, describe, expect, test } from "vitest";
import type { Player } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { addNode, HOUR, join, MINUTE, refuse, run, setup, until, wait, type World } from "./helpers.ts";

const PLENTY = { food: 1e6, wood: 1e6, iron: 1e6, silver: 1e6 };
let world: World;
let game: Game;
beforeEach(() => {
  world = setup();
  game = world.game;
});
const codes = () => game.takeOutput().notices.map(({ notice }) => notice.code);

describe("khởi đầu", () => {
  test("mọi công trình cấp 1, có quân, một hiệp khách giữ nhà và một ngoại công phái mình", () => {
    const player = join(game, "a", "hoa_son", 20, 20, { shield: true });
    expect(Object.values(player.buildings)).toEqual(Array(8).fill(1));
    expect(player.troops).toEqual(economy.startTroops);
    expect(Object.keys(player.heroes)).toEqual(["lao_thiet"]);
    expect(player.garrisonHero).toBe("lao_thiet");
    expect(player.learned).toEqual(["lien_phong_kiem"]);
    expect(player.heroes.lao_thiet!.slots).toEqual({ external: "lien_phong_kiem" });
    expect(player.shieldUntil).toBe(raid.newbieShieldMs);
  });
});

describe("sản lượng", () => {
  test("cộng dồn theo giờ và dừng ở trần", () => {
    join(game, "a", "hoa_son", 20, 20, { res: { food: 100 } });
    wait(game, 2 * HOUR);
    run(game, "a", "train.start", { troop: "guard1", count: 1 });
    expect(game.player("a").res.food).toBeCloseTo(100 + 2 * productionPerHour(1) - 10);
    wait(game, 100 * HOUR);
    game.settle(game.player("a"));
    expect(game.player("a").res.food).toBeCloseTo(productionPerHour(1) * economy.storageHours);
  });

  test("phần thưởng vượt trần được giữ nguyên, mỏ nhà không cộng thêm", () => {
    join(game, "a", "hoa_son", 20, 20);
    game.give("a", { res: { food: 50_000 } });
    const before = game.player("a").res.food;
    wait(game, 5 * HOUR);
    game.settle(game.player("a"));
    expect(game.player("a").res.food).toBe(before);
  });

  test("ngân lượng không tự sinh ra", () => {
    join(game, "a", "hoa_son", 20, 20);
    wait(game, 10 * HOUR);
    game.settle(game.player("a"));
    expect(game.player("a").res.silver).toBe(economy.start.silver);
  });

  test("nâng mỏ thì giờ trước tính giá cũ, giờ sau tính giá mới", () => {
    const player = join(game, "a", "hoa_son", 20, 20, { level: 3, res: { ...PLENTY, food: 2_000, wood: 2_000, iron: 2_000 } });
    run(game, "a", "build.start", { building: "main_hall" });
    const left = game.player("a").res.food;
    const end = player.builds[0]!.end;
    game.advance(end);
    run(game, "a", "build.start", { building: "farm" });
    const cost = buildCost("farm", 4).food;
    const farmEnd = player.builds[0]!.end;
    game.advance(farmEnd + HOUR);
    game.settle(player);
    expect(player.res.food).toBeCloseTo(left - cost + (productionPerHour(3) * farmEnd) / HOUR + productionPerHour(4), 3);
  });
});

describe("xây", () => {
  test("trừ tài nguyên, chờ đúng thời gian rồi lên cấp", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { res: PLENTY });
    run(game, "a", "build.start", { building: "main_hall" });
    expect(player.res.food).toBe(PLENTY.food - buildCost("main_hall", 2).food);
    wait(game, buildSeconds("main_hall", 2) * 1000 - 1);
    expect(player.buildings.main_hall).toBe(1);
    wait(game, 1);
    expect(player.buildings.main_hall).toBe(2);
    expect(player.builds).toEqual([]);
    expect(world.events).toContainEqual({ type: "build", player: "a", building: "main_hall", level: 2 });
    expect(codes()).toContain("build_done");
  });

  test("công trình khác không vượt cấp Chính Điện", () => {
    join(game, "a", "thieu_lam", 20, 20, { res: PLENTY });
    refuse(game, "a", "build.start", { building: "farm" }, "requires_main_hall");
  });

  test("hai hàng chờ, mỗi công trình một hàng", () => {
    join(game, "a", "thieu_lam", 20, 20, { res: PLENTY });
    game.player("a").buildings.main_hall = 3;
    run(game, "a", "build.start", { building: "farm" });
    refuse(game, "a", "build.start", { building: "farm" }, "busy");
    run(game, "a", "build.start", { building: "mine" });
    refuse(game, "a", "build.start", { building: "wall" }, "queue_full");
  });

  test("thiếu tài nguyên hoặc đã tối đa thì bị từ chối", () => {
    join(game, "a", "thieu_lam", 20, 20, { res: { food: 10 } });
    refuse(game, "a", "build.start", { building: "main_hall" }, "not_enough_resources");
    join(game, "b", "thieu_lam", 40, 20, { level: 10, res: PLENTY });
    refuse(game, "b", "build.start", { building: "main_hall" }, "max_level");
  });

  test("hủy thì nhận lại 80%", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { res: { food: 1_000, wood: 1_000, iron: 1_000 } });
    run(game, "a", "build.start", { building: "main_hall" });
    run(game, "a", "build.cancel", { queue: player.builds[0]!.id });
    expect(player.res.food).toBeCloseTo(1_000 - 200 + 160);
    expect(player.builds).toEqual([]);
    wait(game, HOUR);
    expect(player.buildings.main_hall).toBe(1);
  });

  test("còn dưới một phút thì hoàn tất miễn phí", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { level: 2, res: PLENTY });
    run(game, "a", "build.start", { building: "main_hall" });
    const queue = player.builds[0]!.id;
    wait(game, (buildSeconds("main_hall", 3) - economy.freeFinishSec) * 1000 - 1);
    refuse(game, "a", "build.finish", { queue }, "not_done");
    wait(game, 1);
    run(game, "a", "build.finish", { queue });
    expect(player.buildings.main_hall).toBe(3);
    refuse(game, "a", "build.finish", { queue }, "nothing_to_do");
  });

  test("Chính Điện cấp 3, 5, 7, 9 mở hiệp khách, cấp 5 hết khiên người mới", () => {
    const player = join(game, "a", "minh_giao", 20, 20, { level: 2, res: PLENTY, shield: true });
    const raise = () => {
      run(game, "a", "build.start", { building: "main_hall" });
      game.advance(player.builds[0]!.end);
    };
    raise();
    expect(Object.keys(player.heroes)).toEqual(["quy_tieu_that", "do_tam_dao"]);
    expect(codes()).toContain("hero_joined");
    raise();
    expect(player.shieldUntil).toBeGreaterThan(game.now);
    raise();
    expect(player.shieldUntil).toBe(game.now);
    expect(codes()).toContain("shield_lost");
    for (let level = 6; level <= 9; level++) {
      raise();
      expect(Object.keys(player.heroes)).toEqual(SECT_HEROES.minh_giao.slice(0, unlocks.heroes.filter((need) => need <= level).length));
    }
  });
});

describe("luyện và chữa", () => {
  test("luyện tốn đúng giá, đúng giờ, hủy nhận lại 80%", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { troops: {}, res: { food: 1_000, wood: 1_000, iron: 1_000 } });
    run(game, "a", "train.start", { troop: "swift1", count: 50 });
    expect(player.res.food).toBe(1_000 - trainCost("swift1", 50).food);
    refuse(game, "a", "train.start", { troop: "swift1", count: 1 }, "queue_full");
    run(game, "a", "train.cancel", {});
    expect(player.res.food).toBe(1_000 - 500 + 400);
    refuse(game, "a", "train.cancel", {}, "nothing_to_do");
    run(game, "a", "train.start", { troop: "swift1", count: 10 });
    wait(game, trainSeconds("swift1", 10, 1) * 1000);
    expect(player.troops).toEqual({ swift1: 10 });
    expect(world.events).toContainEqual({ type: "train", player: "a", troop: "swift1", count: 10 });
  });

  test("bậc Nội Môn cần Diễn Võ Trường cấp 6; mỗi cấp giảm 4% thời gian", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { level: 5, res: PLENTY });
    refuse(game, "a", "train.start", { troop: "guard2", count: 10 }, "requires_building");
    refuse(game, "a", "train.start", { troop: "guard1", count: 5_000 }, "army_too_big");
    player.buildings.training = 6;
    run(game, "a", "train.start", { troop: "guard2", count: 10 });
    expect(player.training!.end - player.training!.start).toBeCloseTo(10 * 12 * 0.8 * 1000, -1);
  });

  test("chữa tốn một nửa và đưa người bị thương trở lại", () => {
    const player = join(game, "a", "thieu_lam", 20, 20, { troops: {}, res: PLENTY });
    player.wounded = { guard1: 30 };
    refuse(game, "a", "heal.start", { troops: { guard1: 31 } }, "not_enough_troops");
    refuse(game, "a", "heal.start", { troops: {} }, "nothing_to_do");
    run(game, "a", "heal.start", { troops: { guard1: 20 } });
    expect(player.res.food).toBe(PLENTY.food - healCost({ guard1: 20 }).food);
    expect(player.res.food).toBe(PLENTY.food - 100);
    expect(player.wounded).toEqual({ guard1: 10 });
    expect(healSeconds({ guard1: 20 }, 1)).toBe(60);
    wait(game, 60_000);
    expect(player.troops).toEqual({ guard1: 20 });
    expect(world.events).toContainEqual({ type: "heal", player: "a", count: 20 });
  });
});

describe("vật phẩm", () => {
  let player: Player;
  beforeEach(() => {
    player = join(game, "a", "thieu_lam", 20, 20, { level: 5, res: PLENTY });
    player.items = { speed_5m: 9, speed_1h: 1, xp_small: 2, res_pack: 1, shield_8h: 1, relocate: 1, fragment_any: 3 };
  });

  test("tăng tốc chỉ dùng đúng số cần", () => {
    run(game, "a", "build.start", { building: "main_hall" });
    const needed = Math.ceil(buildSeconds("main_hall", 6) / 300);
    player.items.speed_5m = needed + 4;
    run(game, "a", "item.use", { item: "speed_5m", count: needed + 4, on: { kind: "build", queue: player.builds[0]!.id } });
    expect(player.buildings.main_hall).toBe(6);
    expect(player.items.speed_5m).toBe(4);
    refuse(game, "a", "item.use", { item: "speed_5m", count: 1, on: { kind: "train" } }, "nothing_to_do");
    refuse(game, "a", "item.use", { item: "speed_1h", count: 2, on: { kind: "train" } }, "not_enough_items");
  });

  test("đan dược, rương, khiên", () => {
    expect(run(game, "a", "item.use", { item: "xp_small", count: 2, on: { kind: "hero", hero: "nhat_dau" } })).toEqual({ reward: { xp: 200 } });
    expect(player.heroes.nhat_dau).toMatchObject({ level: 2, xp: 100 });
    refuse(game, "a", "item.use", { item: "res_pack", count: 2 }, "not_enough_items");
    const { reward } = run(game, "a", "item.use", { item: "res_pack", count: 1 });
    expect(reward.res!.food).toBe(2 * productionPerHour(5));
    run(game, "a", "item.use", { item: "shield_8h", count: 1 });
    expect(player.shieldUntil).toBe(8 * HOUR);
    expect(player.items).not.toHaveProperty("shield_8h");
  });

  test("tàn quyển vô danh đổi thành mảnh đang truy tầm", () => {
    refuse(game, "a", "item.use", { item: "fragment_any", count: 1 }, "no_tracking");
    run(game, "a", "technique.track", { technique: "van_dai_bo" });
    run(game, "a", "item.use", { item: "fragment_any", count: 3 });
    expect(player.fragments).toEqual({ van_dai_bo: 3 });
  });
});

describe("dời sơn môn", () => {
  test("miễn phí hai lần, sau đó tốn Dời Sơn Lệnh", () => {
    const player = join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "thieu_lam", 50, 50);
    refuse(game, "a", "relocate", { x: 50, y: 45 }, "bad_place");
    refuse(game, "a", "relocate", { x: 1, y: 1 }, "bad_place");
    refuse(game, "a", "relocate", { x: 20, y: 20 }, "nothing_to_do");
    addNode(game, 30, 30);
    refuse(game, "a", "relocate", { x: 31, y: 31 }, "bad_place");
    run(game, "a", "relocate", { x: 21, y: 20 });
    run(game, "a", "relocate", { x: 40, y: 20 });
    expect(player).toMatchObject({ x: 40, y: 20, relocations: 0 });
    refuse(game, "a", "relocate", { x: 20, y: 20 }, "not_enough_items");
    player.items.relocate = 1;
    run(game, "a", "relocate", { x: 20, y: 20 });
    expect(player.items).toEqual({});
  });

  test("còn quân ở ngoài thì không dời được", () => {
    join(game, "a", "thieu_lam", 20, 20);
    const node = addNode(game, 25, 20);
    run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 10 }, target: { kind: "node", id: node }, mode: "gather" });
    refuse(game, "a", "relocate", { x: 40, y: 20 }, "busy");
  });

  test("quân đang kéo tới thì lỡ mục tiêu và quay về", () => {
    join(game, "a", "thieu_lam", 20, 20);
    join(game, "b", "minh_giao", 45, 20);
    run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 50 }, target: { kind: "stronghold", id: "a" }, mode: "attack" });
    wait(game, MINUTE);
    run(game, "a", "relocate", { x: 20, y: 50 });
    expect([...game.state.armies.values()][0]).toMatchObject({ state: "return", target: null });
    until(game, () => game.state.armies.size === 0);
    expect(game.player("b").troops.guard1).toBe(60);
  });
});

describe("hiệp khách giữ nhà", () => {
  test("chỉ người đang ở nhà, đi ra thì thôi giữ, về thì giữ lại", () => {
    const player = join(game, "a", "thieu_lam", 20, 20);
    refuse(game, "a", "garrison.set", { hero: "vien_dung" }, "hero_unknown");
    const node = addNode(game, 23, 20);
    const { army } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 10 }, target: { kind: "node", id: node }, mode: "gather" });
    expect(player.garrisonHero).toBeNull();
    refuse(game, "a", "garrison.set", { hero: "nhat_dau" }, "hero_busy");
    run(game, "a", "army.recall", { army });
    wait(game, MINUTE);
    expect(player.garrisonHero).toBe("nhat_dau");
    run(game, "a", "garrison.set", { hero: null });
    expect(player.garrisonHero).toBeNull();
  });
});
