import {
  boonMaxCopies,
  BRANCHES,
  campaign,
  dungeon,
  dungeonChest,
  dungeonLossShare,
  floorEnemy,
  FLOORS,
  heroes,
  type HeroId,
  scaledReward,
  SECTS,
  STAGES,
  TROOPS,
  type Troops,
} from "@smtb/config";
import { expect, test } from "vitest";
import { starsFor } from "../../src/activities/trials.ts";
import { join, refuse, run, world } from "./helper.ts";

const count = (troops: Troops) => TROOPS.reduce((sum, id) => sum + (troops[id] ?? 0), 0);

test("số sao theo phần quân còn lại", () => {
  expect(starsFor(false, 1)).toBe(0);
  expect([0.01, 0.44, 0.45, 0.69, 0.7, 1].map((left) => starsFor(true, left))).toEqual([1, 1, 2, 2, 3, 3]);
});

test("hành tẩu: đi lần lượt, không tốn quân thật, thưởng lần đầu một lần", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 2 });
  const home = { ...player.troops };
  const force = { heroes: ["lao_thiet" as const], troops: { guard1: 200, swift1: 200 } };
  refuse(game, player, "not_done", "campaign.fight", { stage: 1, ...force });
  refuse(game, player, "bad_target", "campaign.fight", { stage: STAGES.length, ...force });
  refuse(game, player, "army_too_big", "campaign.fight", { stage: 0, heroes: ["lao_thiet"], troops: { guard1: 401 } });
  refuse(game, player, "hero_unknown", "campaign.fight", { stage: 0, heroes: ["giac_hai"], troops: { guard1: 400 } });
  refuse(game, player, "requires_building", "campaign.fight", { stage: 0, heroes: ["lao_thiet"], troops: { guard2: 400 } });

  const first = run(game, player, "campaign.fight", { stage: 0, ...force });
  expect(first).toMatchObject({ won: true, stars: 3 });
  expect(first.foe.name).toBe("s1_1");
  expect(first.reward).toEqual(STAGES[0]!.firstReward);
  expect(run(game, player, "campaign.fight", { stage: 0, ...force }).reward).toEqual({});
  expect(player.troops).toEqual(home);
  expect(player.act.campaign.stars).toEqual([3]);
});

test("hành tẩu: thua không mở ải sau, lên thêm sao thì có thưởng nhỏ, ải sau cần đủ cấp", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 2 });
  player.act.campaign.stars = [1, 1, 1];
  const weak = run(game, player, "campaign.fight", { stage: 2, heroes: ["lao_thiet"], troops: { guard1: 5 } });
  expect(weak).toMatchObject({ won: false, stars: 0, reward: {} });
  expect(player.act.campaign.stars).toEqual([1, 1, 1]);
  const better = run(game, player, "campaign.fight", { stage: 0, heroes: ["lao_thiet"], troops: { guard1: 400 } });
  expect(better.reward).toEqual(STAGES[0]!.repeatReward);
  refuse(game, player, "requires_main_hall", "campaign.fight", { stage: 3, heroes: ["lao_thiet"], troops: { guard1: 400 } });
});

test("quét lại cần ba sao và còn lượt", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 2 });
  player.act.campaign.stars = [3, 2];
  refuse(game, player, "not_done", "campaign.sweep", { stage: 1 });
  refuse(game, player, "not_done", "campaign.sweep", { stage: 5 });
  for (let i = 0; i < campaign.sweepsPerDay; i++) expect(run(game, player, "campaign.sweep", { stage: 0 }).reward).toEqual(STAGES[0]!.repeatReward);
  refuse(game, player, "no_attempts", "campaign.sweep", { stage: 0 });
});

test("bí cảnh: mỗi tầng thắng phải chọn phúc duyên, rời hang giữ trọn phần thưởng", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4 });
  const enter = () => run(game, player, "dungeon.start", { heroes: ["tham_tieu_lau"], troops: { guard1: 270, swift1: 270, ranged1: 260 } });
  refuse(game, player, "nothing_to_do", "dungeon.fight", {});
  refuse(game, player, "nothing_to_do", "dungeon.leave", {});
  enter();
  refuse(game, player, "busy", "dungeon.start", { heroes: ["tham_tieu_lau"], troops: { guard1: 100 } });
  refuse(game, player, "nothing_to_do", "dungeon.choose", { index: 0 });

  for (let floor = 1; floor <= 3; floor++) {
    expect(run(game, player, "dungeon.fight", {}).won).toBe(true);
    const view = game.playerView(player.id).dungeon.run!;
    expect(view.floor).toBe(floor + 1);
    expect(view.offers).toHaveLength(dungeon.boonOffers);
    expect(new Set(view.offers).size).toBe(dungeon.boonOffers);
    expect(count(view.troops)).toBeLessThanOrEqual(view.initial);
    expect(view).not.toHaveProperty("start");
    refuse(game, player, "busy", "dungeon.fight", {});
    refuse(game, player, "bad_target", "dungeon.choose", { index: 5 });
    run(game, player, "dungeon.choose", { index: 0 });
  }
  expect(player.act.dungeon.best).toBe(3);
  const { reward } = run(game, player, "dungeon.leave", {});
  expect(reward).toEqual(scaledReward(dungeonChest(3), 4));
  expect(player.act.dungeon.run).toBeNull();
  enter();
  run(game, player, "dungeon.leave", {});
  refuse(game, player, "no_attempts", "dungeon.start", { heroes: ["tham_tieu_lau"], troops: { guard1: 100 } });
});

test("bí cảnh: thua thì chuyến đi hết và còn nửa rương; qua tầng cuối thì được trọn", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4 });
  const base = { heroes: ["tham_tieu_lau" as const], boons: [], offers: null, size: 800, mainHall: 4 };
  player.act.dungeon.run = { ...base, floor: 5, troops: { guard1: 3 }, start: { guard1: 800 }, initial: 800 };
  const lost = run(game, player, "dungeon.fight", {});
  expect(lost).toMatchObject({ won: false, stars: 0, reward: scaledReward(dungeonChest(4), 4, 0.5) });
  expect(player.act.dungeon).toMatchObject({ run: null, best: 0 });

  const strong = Array.from({ length: 8 }, () => "sharp_brush");
  player.act.dungeon.run = { ...base, floor: FLOORS.length, boons: strong, troops: { guard1: 8_000 }, start: { guard1: 8_000 }, initial: 8_000 };
  const cleared = run(game, player, "dungeon.fight", {});
  expect(cleared.won).toBe(true);
  expect(cleared.reward.items?.fragment_any).toBe(2);
  expect(cleared.reward.res).toEqual(scaledReward(dungeonChest(FLOORS.length), 4).res);
  expect(player.act.dungeon).toMatchObject({ run: null, best: FLOORS.length });
});

test("phúc duyên hồi quân đúng phần đã mất, và không mời quá số lần cho phép", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4 });
  const run1 = {
    floor: 4,
    heroes: ["tham_tieu_lau" as const],
    troops: { guard1: 200 } as Troops,
    initial: 800,
    boons: ["sharp_brush", "sharp_brush"],
    offers: ["ginger_tea", "hawk_eye", "sharp_brush"] as string[] | null,
    start: { guard1: 400, swift1: 400 },
    size: 800,
    mainHall: 4,
  };
  player.act.dungeon.run = structuredClone(run1);
  run(game, player, "dungeon.choose", { index: 0 });
  expect(player.act.dungeon.run!.troops).toEqual({ guard1: 280, swift1: 160 });

  for (let i = 0; i < 30; i++) {
    player.act.dungeon.run = { ...structuredClone(run1), floor: 1, troops: { guard1: 800 }, offers: null };
    run(game, player, "dungeon.fight", {});
    const offers = player.act.dungeon.run!.offers!;
    expect(offers).not.toContain("sharp_brush");
    expect(boonMaxCopies).toBe(2);
  }
});

test("đang đi dở bí cảnh thì sang ngày vẫn đi tiếp được", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4 });
  run(game, player, "dungeon.start", { heroes: ["tham_tieu_lau"], troops: { guard1: 800 } });
  game.state.world.now = 86_400_000;
  expect(run(game, player, "dungeon.fight", {}).won).toBe(true);
  expect(player.act.dungeon.runs).toBe(dungeon.runsPerDay);
});

test("hiệp khách đang ở ngoài vẫn đánh ải được, vì là quân ảo", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 2 });
  run(game, player, "army.send", { mode: "gather", target: { kind: "cell", x: player.x, y: player.y + 3 }, heroes: ["lao_thiet"], troops: { guard1: 10 } });
  expect(game.whereIsHero(player.id, "lao_thiet")).not.toBeNull();
  expect(run(game, player, "campaign.fight", { stage: 0, heroes: ["lao_thiet"], troops: { guard1: 400 } }).won).toBe(true);
});

/** Hiệp khách cấp mấy khi Chính Điện tới cấp này, theo nhịp chơi đo được. */
const heroLevel = (hall: number) => 2 * hall - 1;

test("hành tẩu: phái nào dùng đúng nhánh khắc cũng qua được mọi ải ngay khi mở", () => {
  for (const sect of SECTS) {
    const game = world();
    STAGES.forEach((stage, index) => {
      const hall = stage.minMainHall;
      const player = game.state.players.get(sect) ?? join(game, sect, {}, sect);
      player.buildings.main_hall = hall;
      game.unlockHeroes(player);
      for (const hero of Object.values(player.heroes)) hero.level = heroLevel(hall);
      const foe = game.enemySide(stage.id, stage.enemy);
      const size = game.armySize(player.id);
      const wins = BRANCHES.filter((branch) => branch !== "siege").some((branch) =>
        (Object.keys(player.heroes) as HeroId[]).some((hero) => game.simulate(game.sideOf(player.id, [hero], { [`${branch}${hall >= 6 ? 2 : 1}`]: size }), foe).won),
      );
      expect(wins, `${sect} ải ${index + 1}`).toBe(true);
    });
  }
});

test("đối thủ dùng đủ tám kiểu tuyệt kỹ, có cả Cơ Quan, đủ người của năm phái mới", () => {
  const enemies = [...STAGES.map((stage) => stage.enemy), ...FLOORS.map((_, i) => floorEnemy(i + 1, 1_000, 5))];
  const leaders = enemies.flatMap(({ hero }) => hero ?? []);
  expect(new Set(leaders.flatMap((id) => heroes[id].active?.kind ?? [])).size).toBe(8);
  expect(enemies.some(({ troops }) => (troops.siege ?? 0) > 0)).toBe(true);
  expect(new Set(leaders.map((id) => heroes[id].sect)).size).toBe(SECTS.length);
});

test("Tín Vật không nhân theo cấp; thua bí cảnh thì vật phẩm còn nửa, bỏ phần lẻ", () => {
  for (const level of [1, 5, 10]) expect(scaledReward({ items: { token: 3 } }, level).items).toEqual({ token: 3 });
  expect(scaledReward(dungeonChest(6), 4).items).toEqual({ token: 1 });
  expect(scaledReward(dungeonChest(12), 4).items).toEqual({ token: 2 });
  expect(scaledReward(dungeonChest(11), 4, dungeonLossShare).items).toEqual({});
  expect(scaledReward({ items: { token: 5, xp_small: 1 } }, 4, 0.5).items).toEqual({ token: 2 });
});

test("thẻ tăng tốc trong thưởng nhiều dần theo cấp", () => {
  const cards = [1, 4, 5, 6, 10].map((level) => scaledReward({ items: { speed_5m: 3, speed_1h: 1, xp_small: 2 } }, level).items);
  expect(cards).toEqual([
    { xp_small: 2, speed_5m: 1 },
    { xp_small: 2, speed_5m: 3 },
    { xp_small: 2, speed_5m: 3, speed_1h: 1 },
    { xp_small: 2, speed_5m: 3, speed_1h: 1 },
    { xp_small: 2, speed_5m: 5, speed_1h: 1 },
  ]);
  expect(scaledReward({ items: { fragment_any: 1 } }, 1).items).toEqual({ fragment_any: 1 });
});
