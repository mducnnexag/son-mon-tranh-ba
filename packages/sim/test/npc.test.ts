import { npc as config, raid, SECT_HEROES, SECTS, sects, troops as specs, unlocks } from "@smtb/config";
import { describe, expect, test } from "vitest";
import { Game } from "../src/game.ts";
import { isWalkable } from "../src/terrain.ts";
import { branchShares, scoreTroops } from "../src/troops.ts";
import { newWorld } from "../src/world.ts";
import { count, fakeActivities, HOUR, join, MINUTE, run, setup } from "./helpers.ts";

const modules = { activities: fakeActivities() };

describe("thế giới mới", () => {
  const state = newWorld({ seed: 77, mapSize: 128, now: 0 }, modules);

  test("cùng hạt giống cho cùng thế giới, khác hạt giống thì khác", () => {
    expect(newWorld({ seed: 77, mapSize: 128, now: 0 }, modules)).toEqual(state);
    expect(newWorld({ seed: 78, mapSize: 128, now: 0 }, modules).players).not.toEqual(state.players);
  });

  test("đủ trạm, mỏ, sơn tặc và môn phái máy của cả tám phái, không đè lên nhau", () => {
    const game = new Game(structuredClone(state), modules);
    const walkable = game.land.terrain.ground.reduce((sum, _, i) => sum + (isWalkable(game.land.terrain, i % 128, Math.floor(i / 128)) ? 1 : 0), 0);
    expect(state.players.length).toBe(Math.round(walkable / config.cellsPerSect));
    expect(new Set(state.players.map((player) => player.sect)).size).toBe(SECTS.length);
    expect(new Set(state.players.map((player) => player.name)).size).toBe(state.players.length);
    const kinds = (kind: string) => state.objects.filter((object) => object.kind === kind).length;
    expect(kinds("post")).toBeGreaterThanOrEqual(6);
    expect(kinds("node")).toBeGreaterThan(walkable * 0.008);
    expect(kinds("bandit")).toBeGreaterThan(walkable * 0.005);
    for (const object of state.objects) {
      expect(state.players.some((player) => Math.abs(player.x - object.x) <= 1 && Math.abs(player.y - object.y) <= 1)).toBe(false);
    }
  });

  test("cấp cao dần vào giữa bản đồ", () => {
    const big = newWorld({ seed: 5, mapSize: 256, now: 0 }, modules).players;
    const ring = (player: (typeof big)[number]) => Math.max(Math.abs(player.x - 127.5), Math.abs(player.y - 127.5));
    const mean = (list: typeof big) => list.reduce((sum, player) => sum + player.buildings.main_hall, 0) / list.length;
    expect(mean(big.filter((player) => ring(player) < 60))).toBeGreaterThan(mean(big.filter((player) => ring(player) > 90)) + 2);
    expect(Math.max(...big.map((player) => player.buildings.main_hall))).toBeLessThanOrEqual(config.maxLevel);
    for (const player of big) expect(player.res.silver).toBeGreaterThan(400 * player.buildings.main_hall);
  });

  test("mỗi phái đúng hiệp khách theo cấp, đông nhất là nhánh sở trường; Mặc Gia có Cơ Quan mà vẫn đủ người giữ nhà", () => {
    for (const player of state.players) {
      const level = player.buildings.main_hall;
      expect(Object.keys(player.heroes)).toEqual(SECT_HEROES[player.sect].filter((_, i) => level >= unlocks.heroes[i]!));
      expect(player.heroes[player.garrisonHero!]).toBeDefined();
      const shares = branchShares(player.troops);
      if (player.sect === "mac_gia") {
        expect(shares.siege > 0).toBe(level >= unlocks.siege);
        expect(shares.siege).toBeLessThan(0.25);
      } else expect(shares[specs[sects[player.sect].elite].branch]).toBeGreaterThan(0.45);
    }
    const habitual = state.players.filter((player) => player.garrisonStance === sects[player.sect].stance).length;
    expect(habitual / state.players.length).toBeGreaterThan(0.35);
    expect(habitual).toBeLessThan(state.players.length);
  });

  test("người mới có mỏ, sơn tặc vừa sức và có khiên", () => {
    const game = new Game(structuredClone(state), modules);
    for (let i = 0; i < 12; i++) {
      const player = game.addPlayer({ id: `p${i}`, name: `Người ${i}`, sect: "hoa_son" });
      const near = [...game.state.objects.values()].filter((object) => Math.hypot(object.x - player.x, object.y - player.y) <= 14);
      expect(near.filter((object) => object.kind === "node" && object.level <= 2).length).toBeGreaterThanOrEqual(4);
      expect(near.filter((object) => object.kind === "bandit" && object.level <= 2).length).toBeGreaterThanOrEqual(3);
      expect(player.shieldUntil).toBe(raid.newbieShieldMs);
    }
  });
});

describe("nếp sống của môn phái máy", () => {
  test("hồi quân và ngân lượng dần sau khi bị cướp, không vượt mức đầy", () => {
    const game = new Game(newWorld({ seed: 77, mapSize: 128, now: 0 }, modules), modules);
    const victim = game.npcs[0]!;
    const full = count(victim.troops);
    victim.troops = {};
    victim.res.silver = 0;
    game.advance(30 * MINUTE);
    expect(count(victim.troops)).toBeGreaterThan(full * 0.2);
    expect(victim.res.silver).toBeGreaterThan(0);
    game.advance(8 * HOUR);
    const away = game.armiesOf(victim.id).reduce((sum, army) => sum + count(army.troops), 0);
    expect(count(victim.troops) + away).toBeGreaterThanOrEqual(full * 0.95);
    expect(count(victim.troops) + away).toBeLessThanOrEqual(full);
  });

  test("thỉnh thoảng có đạo đi thu thập", () => {
    const game = new Game(newWorld({ seed: 77, mapSize: 128, now: 0 }, modules), modules);
    let seen = 0;
    for (let i = 0; i < 180; i++) {
      game.advance(game.now + MINUTE);
      if ([...game.state.armies.values()].some((army) => army.mode === "gather")) seen++;
    }
    expect(seen).toBeGreaterThan(20);
  });

  /** Người `a` vừa cướp môn phái máy `n`; đếm số lần bị trả đũa trong vài giờ. */
  function grudge(shieldUntil: number, troops: number) {
    const { game } = setup();
    const robber = join(game, "a", "thieu_lam", 20, 20, { level: 2, troops: { guard1: troops } });
    const npc = join(game, "n", "hoa_son", 32, 20, { level: 5, npc: true, troops: { swift1: 650 } });
    robber.raidLog = [{ victim: npc.id, at: 0 }];
    robber.shieldUntil = shieldUntil;
    const sent: number[] = [];
    while (game.now < 5 * HOUR) {
      game.advance(game.now + 10_000);
      for (const army of game.state.armies.values()) {
        if (army.owner === "n" && army.mode === "attack" && army.state === "march") {
          expect(scoreTroops(army.troops)).toBeLessThanOrEqual(scoreTroops(robber.troops) * config.revengePower + 1);
          sent.push(game.now);
          army.target = null;
          game.removeArmy(army);
        }
      }
    }
    return sent.length;
  }

  test("trả đũa người đã cướp mình bằng quân yếu hơn, không đụng người còn khiên", () => {
    expect(grudge(0, 300)).toBeGreaterThan(0);
    expect(grudge(10 * HOUR, 300)).toBe(0);
    expect(grudge(0, 10)).toBe(0);
  });
});

test("đánh môn phái máy gần nhà là đánh thật: có lợi phẩm và hồi lại được", () => {
  const { game } = setup();
  join(game, "a", "thieu_lam", 20, 20, { level: 3, troops: { guard1: 200, swift1: 200, ranged1: 200 } });
  const npc = join(game, "n", "hoa_son", 32, 20, { level: 2, npc: true, troops: { swift1: 180 }, res: { food: 40_000, silver: 3_000 } });
  const { army } = run(game, "a", "army.send", { heroes: ["nhat_dau"], troops: { guard1: 200, swift1: 200, ranged1: 200 }, target: { kind: "stronghold", id: "n" }, mode: "attack" });
  game.advance(10 * MINUTE);
  expect(game.state.armies.has(army)).toBe(false);
  expect(game.player("a").stats.raids).toBe(1);
  expect(npc.shieldUntil).toBeGreaterThan(game.now);
  expect(npc.shieldUntil).toBeLessThanOrEqual(game.now + config.raidedShieldMs);
});
