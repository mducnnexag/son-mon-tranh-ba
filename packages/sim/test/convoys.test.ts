/** Đoàn sơn tặc chở của đi ngang chỗ nấp của Đường Môn. */
import { bandit as banditSpec, convoy as config, type HeroId, sectRules, world as worldConfig } from "@smtb/config";
import { BEARINGS, type NoticeCode } from "@smtb/protocol";
import { beforeEach, describe, expect, test } from "vitest";
import { dayEnd, dayOf } from "../src/activities/day.ts";
import type { Army } from "../src/contract.ts";
import { sendConvoy } from "../src/convoys.ts";
import { Game } from "../src/game.ts";
import { newWorld } from "../src/index.ts";
import { terrainOf } from "../src/land.ts";
import { Ground, isWalkable } from "../src/terrain.ts";
import { battles, count, HOUR, join, MINUTE, noConvoys, reportsOf, run, SEED, setup, SIZE, until, wait, type World } from "./helpers.ts";

let world: World;
let game: Game;
const WOODS = { kind: "cell", x: 30, y: 30 } as const;
beforeEach(() => {
  world = setup();
  game = world.game;
  const { ground } = terrainOf(SEED, SIZE);
  for (const [x, y] of [[30, 30], [33, 24], [20, 40], [40, 38], [44, 20]] as const) ground[y * SIZE + x] = Ground.forest;
  join(game, "d", "duong_mon", 30, 34, { level: 5, troops: { guard1: 60, swift1: 60, ranged1: 80 } });
});

const army = (id: string): Army => game.state.armies.get(id)!;
const bands = (at = game): Army[] => [...at.state.armies.values()].filter((entry) => entry.owner === null);
const hide = (at = game, troops: object = at.player("d").troops, target: { x: number; y: number } = WOODS, hero: HeroId = "hac_nha"): string => {
  const id = run(at, "d", "army.send", { heroes: [hero], troops: { ...troops }, target: { kind: "cell", x: target.x, y: target.y }, mode: "ambush" }).army;
  until(at, () => at.state.armies.get(id)!.state === "ambush");
  return id;
};
/** Chờ đoàn kế tiếp lên đường. */
const next = (at = game): Army => {
  const known = new Set(bands(at).map(({ id }) => id));
  until(at, () => bands(at).some(({ id }) => !known.has(id)), 30 * HOUR);
  return bands(at).find(({ id }) => !known.has(id))!;
};
/** Điểm gần chỗ nấp nhất trên đường đi. */
function closest(path: readonly (readonly [number, number])[], spot: { x: number; y: number }): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [[ax, ay], [bx, by]] = [path[i - 1]!, path[i]!];
    for (let k = 0; k <= 40; k++) best = Math.min(best, Math.hypot(ax + ((bx - ax) * k) / 40 - spot.x, ay + ((by - ay) * k) / 40 - spot.y));
  }
  return best;
}

describe("lần đầu trong đời", () => {
  test("tới sau 2–3 phút, đạo nấp đánh úp, thắng, mang về đúng phần của một trại cùng cấp", () => {
    const id = hide();
    const since = game.now;
    game.takeOutput();
    const band = next();
    const { level } = band.convoy!;
    expect(band.convoy).toEqual({ player: "d", level, share: 1 });
    const near = game.takeOutput().notices.filter(({ notice }) => notice.code === "convoy_near");
    expect(near).toEqual([{ player: "d", notice: { code: "convoy_near", params: { from: expect.toBeOneOf([...BEARINGS]) } } }]);

    until(game, () => army(id).state === "fight", 5 * MINUTE);
    expect(game.now - since).toBeGreaterThanOrEqual(2 * MINUTE - 2_000);
    expect(game.now - since).toBeLessThanOrEqual(3 * MINUTE);
    expect(army(id).fight).toMatchObject({ attacking: true, ambush: true });
    expect(world.events).toContainEqual({ type: "ambush", player: "d" });
    const xp = game.player("d").heroes.hac_nha!.xp;

    until(game, () => army(id).state === "return");
    const { food, wood, iron, silver } = banditSpec(level).loot;
    expect(army(id).cargo).toEqual({ food, wood, iron, silver });
    expect(world.events).toContainEqual({ type: "bandit", player: "d", level });
    const [report] = battles(reportsOf(game, "d"));
    expect(report).toMatchObject({ outcome: "win", role: "attack", ambush: true, loot: { food, wood, iron, silver } });
    expect(game.player("d").heroes.hac_nha!.xp).toBeGreaterThan(xp);
    until(game, () => !game.state.armies.has(id));
    expect(bands()).toEqual([]);
    expect(game.player("d").convoys).toEqual({ day: 0, count: 1, met: true });
  });

  test("rút quân giữa chừng: đoàn cứ thế đi tiếp tới cuối đường rồi biến mất", () => {
    const id = hide();
    const band = next();
    const before = JSON.stringify([band.path, band.speed]);
    run(game, "d", "army.recall", { army: id });
    wait(game, 1_000);
    expect(army(id).state).toBe("return");
    expect(army(id)).not.toHaveProperty("convoyAt");
    expect(JSON.stringify([band.path, band.speed])).toBe(before);
    until(game, () => !game.state.armies.has(id));
    until(game, () => !game.state.armies.has(band.id));
    expect(game.takeOutput().removed.armies).toContain(band.id);
    // Không còn hẹn giờ nào sót lại sinh thêm đoàn.
    wait(game, 2 * HOUR);
    expect(bands()).toEqual([]);
    expect(count(game.player("d").troops)).toBe(200);
  });

  test("rút trước khi đoàn lên đường thì không có đoàn nào", () => {
    const id = hide();
    run(game, "d", "army.recall", { army: id });
    wait(game, HOUR);
    expect(bands()).toEqual([]);
  });

  test("rút rồi nấp lại thì vẫn là lần đầu, và chỉ đoàn mới nhất còn chở của", () => {
    hide();
    const first = next();
    run(game, "d", "army.recall", { army: game.armiesOf("d")[0]!.id });
    until(game, () => game.armiesOf("d").length === 0);
    const again = hide();
    const second = next();
    expect(first.convoy).toBeUndefined();
    expect(count(first.cargo as object)).toBe(0);
    until(game, () => army(again).state === "fight", 5 * MINUTE);
    expect(army(again).target).toEqual({ kind: "army", id: second.id });
  });

  test("đoàn bị người khác chặn mất dọc đường thì có đoàn khác thế chỗ", () => {
    const id = hide();
    const band = next();
    game.removeArmy(band);
    const since = game.now;
    next();
    expect(game.now - since).toBeLessThanOrEqual(4 * MINUTE);
    until(game, () => army(id).state === "fight", 5 * MINUTE);
  });

  test("đạo nấp nhỏ tới mấy cũng có đoàn vừa sức, chở ít đi theo", () => {
    const id = hide(game, { ranged1: 20 });
    const band = next();
    expect(band.convoy!.share).toBeLessThan(1);
    expect(band.cargo.food).toBe(Math.floor(banditSpec(1).loot.food * band.convoy!.share));
    until(game, () => army(id).state === "fight", 5 * MINUTE);
    until(game, () => army(id)?.state !== "fight");
    expect(army(id).state).toBe("return");
    expect(count(army(id).troops)).toBeGreaterThan(0);
  });

  test("bản lưu cũ: đạo đang nấp dở từ trước khi có luật này vẫn nấp yên và về nhà được", () => {
    const id = hide();
    const saved = JSON.parse(JSON.stringify(game.snapshot())) as ReturnType<Game["snapshot"]>;
    for (const entry of saved.armies) delete entry.convoyAt;
    for (const player of saved.players) delete player.convoys;
    const old = new Game(saved, { activities: game.activities });
    wait(old, 30 * MINUTE);
    expect(old.state.armies.get(id)!.state).toBe("ambush");
    wait(old, sectRules.duong_mon.ambushMaxMs);
    expect(old.armiesOf("d")).toEqual([]);
    hide(old);
    expect(next(old).convoy!.player).toBe("d");
  });
});

describe("những lần sau", () => {
  /** Người này từng đánh úp được một đoàn rồi, hôm nay đã gặp `today` đoàn. */
  const veteran = (today = 0) => void (game.player("d").convoys = { day: dayOf(game.now), count: today, met: true });

  test("thưa và không biết trước: hẹn trong khoảng đã định, mỗi lần một khác", () => {
    veteran();
    const delays = Array.from({ length: 6 }, () => {
      const id = hide();
      const delay = army(id).convoyAt! - game.now;
      run(game, "d", "army.recall", { army: id });
      until(game, () => game.armiesOf("d").length === 0);
      return delay;
    });
    expect(Math.min(...delays)).toBeGreaterThanOrEqual(config.laterMs[0]);
    expect(Math.max(...delays)).toBeLessThanOrEqual(config.laterMs[1]);
    expect(new Set(delays).size).toBe(6);
  });

  test("mỗi ngày chỉ chừng ấy đoàn, kể cả khi bỏ lỡ; sang ngày lại có", () => {
    veteran();
    // Nấp suốt ngày, không để đạo nào đánh được đoàn nào: gỡ từng đoàn ngay khi nó lên đường.
    const sent: number[] = [];
    while (game.now < worldConfig.dayMs * 2 - HOUR) {
      if (game.armiesOf("d").length === 0) hide();
      wait(game, 5_000);
      for (const band of bands()) {
        sent.push(dayOf(game.now));
        game.removeArmy(band);
      }
    }
    expect([0, 1].map((day) => sent.filter((entry) => entry === day).length)).toEqual([config.perDay, config.perDay]);
  });

  test("hết lượt hôm nay thì đoàn kế tiếp hẹn sang ngày mai", () => {
    veteran(config.perDay);
    const id = hide();
    expect(army(id).convoyAt!).toBeGreaterThanOrEqual(dayEnd(game.now) + config.laterMs[0]);
  });

  test("hai đạo cùng nấp cũng không có thêm đoàn", () => {
    veteran(config.perDay - 1);
    hide(game, { ranged1: 40 });
    hide(game, { guard1: 30 }, { x: 33, y: 24 }, "duong_co_hong");
    let sent = 0;
    for (let i = 0; i < 180 * 12; i++) {
      wait(game, 5_000);
      for (const band of bands()) {
        sent++;
        game.removeArmy(band);
      }
    }
    expect(sent).toBe(1);
  });
});

describe("người ngoài", () => {
  test("không gói tin nào nói đó là đoàn chở của, kể cả với người đang nấp", () => {
    join(game, "v", "thieu_lam", 50, 50);
    const id = hide();
    const band = next();
    for (const viewer of ["v", "d"]) {
      const view = game.armyView(band.id, viewer);
      expect(Object.keys(view).sort()).toEqual(["branch", "guild", "hero", "id", "mode", "owner", "ownerName", "path", "sect", "size", "speed", "start", "state"]);
      expect(view).toMatchObject({ owner: null, mode: "attack", state: "march" });
    }
    expect(JSON.stringify(game.armyView(id, "d"))).not.toContain("convoy");
    expect(JSON.stringify(game.playerView("d"))).not.toContain("convoy");
    expect(game.takeOutput().notices.filter(({ player }) => player === "v")).toEqual([]);
  });

  test("đoàn không sập bẫy của người khác cùng nấp dọc đường", () => {
    join(game, "e", "duong_mon", 8, 52, { level: 5, troops: { ranged1: 300 } });
    noConvoys(game, "e");
    terrainOf(SEED, SIZE).ground[56 * SIZE + 8] = Ground.forest;
    const theirs = run(game, "e", "army.send", { heroes: ["hac_nha"], troops: { ranged1: 300 }, target: { kind: "cell", x: 8, y: 56 }, mode: "ambush" }).army;
    until(game, () => army(theirs).state === "ambush");
    const mine = hide();
    // Đặt họ ngay trên đường, trước khi đoàn tới chỗ của mình.
    const { path } = next();
    army(theirs).path = [path.find(([x, y]) => Math.hypot(x - path[0]![0], y - path[0]![1]) > 2 && Math.hypot(x - WOODS.x, y - WOODS.y) > 3)!];
    until(game, () => army(mine).state === "fight", 5 * MINUTE);
    expect(army(theirs).state).toBe("ambush");
  });

  test("ai cũng chặn đánh được như một đạo sơn tặc thường", () => {
    join(game, "v", "thieu_lam", 32, 20, { level: 6, troops: { swift1: 500 } });
    const id = hide();
    const band = next();
    // Người Đường Môn rút đi để đoàn đi hết đường.
    run(game, "d", "army.recall", { army: id });
    const { army: hunter } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { swift1: 500 }, target: { kind: "army", id: band.id }, mode: "attack" });
    until(game, () => army(hunter).state === "return");
    expect(army(hunter).cargo.food).toBe(banditSpec(band.convoy!.level).loot.food);
  });
});

describe("đuổi theo một đoàn sắp hết đường", () => {
  test("đoàn biến mất thì kẻ đuổi được báo và quay về", () => {
    join(game, "v", "thieu_lam", 2, 2, { level: 6, troops: { siege1: 100 } });
    const id = hide();
    const band = next();
    run(game, "d", "army.recall", { army: id });
    const { army: hunter } = run(game, "v", "army.send", { heroes: ["nhat_dau"], troops: { siege1: 100 }, target: { kind: "army", id: band.id }, mode: "attack" });
    // Kéo đích tới ngay trước mặt đoàn để nó hết đường trước khi bị đuổi kịp.
    wait(game, 10_000);
    const [x, y] = band.path[0]!;
    Object.assign(band, { path: [[x, y], [x + 1, y]], start: game.now });
    game.timers.set(`army:${band.id}`, game.now + 2_000);
    game.takeOutput();
    until(game, () => !game.state.armies.has(band.id), MINUTE);
    wait(game, 2_000);
    expect(army(hunter).state).toBe("return");
    expect(codes("v")).toContain("target_gone");
    until(game, () => !game.state.armies.has(hunter));
    expect(count(game.player("v").troops)).toBe(100);
  });

  test("đang bị chặn đánh mà đoàn biến mất: đánh xong thì về, không đứng lại", () => {
    join(game, "v", "minh_giao", 50, 30, { level: 6, troops: { swift1: 400 } });
    join(game, "c", "hoa_son", 42, 34, { level: 6, troops: { guard1: 200 } });
    hide();
    const band = next();
    const { army: hunter } = run(game, "v", "army.send", { heroes: ["quy_tieu_that"], troops: { swift1: 400 }, target: { kind: "army", id: band.id }, mode: "attack" });
    run(game, "c", "army.send", { heroes: ["lao_thiet"], troops: { guard1: 200 }, target: { kind: "army", id: hunter }, mode: "attack" });
    until(game, () => army(hunter).state === "fight");
    game.removeArmy(band);
    until(game, () => army(hunter).fight === undefined);
    expect([army(hunter).state, count(army(hunter).troops) > 0]).toEqual(["return", true]);
    until(game, () => !game.state.armies.has(hunter));
  });
});

const codes = (player: string): NoticeCode[] => game.takeOutput().notices.filter((entry) => entry.player === player).map(({ notice }) => notice.code);

test("lưu rồi nạp lại lúc đang hẹn và lúc đoàn đang đi thì chạy tiếp giống hệt", () => {
  const id = hide();
  const copies = [new Game(JSON.parse(JSON.stringify(game.snapshot())), { activities: game.activities })];
  next();
  copies.push(new Game(JSON.parse(JSON.stringify(game.snapshot())), { activities: game.activities }));
  wait(game, 30 * MINUTE);
  expect(game.state.armies.has(id)).toBe(false);
  for (const copy of copies) {
    copy.advance(game.now);
    expect(JSON.stringify(copy.snapshot())).toBe(JSON.stringify(game.snapshot()));
  }
});

/** Bản đồ thật, có núi và sông. */
describe("đường đi trên bản đồ thật", () => {
  const lair = (at: Game): { x: number; y: number } | null => {
    const me = at.player("d");
    for (let i = 0; i < 2_000; i++) {
      const spot = { x: me.x + at.randomInt(-14, 14), y: me.y + at.randomInt(-14, 14) };
      const ground = at.land.groundAt(spot.x, spot.y);
      if (ground === Ground.forest || ground === Ground.pass) return spot;
    }
    return null;
  };

  test.each([1, 2, 3, 11, 21, 33])("hạt giống %i: đi được thật, dài, nhiều khúc, ngang sát chỗ nấp và tới đúng hẹn", (seed) => {
    for (const mapSize of [64, 96]) {
      const real = new Game(newWorld({ seed, mapSize, now: 0 }));
      real.addPlayer({ id: "d", name: "Độc Phong", sect: "duong_mon" }).troops = { guard1: 60, swift1: 60, ranged1: 80 };
      const spot = lair(real);
      if (!spot) continue;
      const id = hide(real, real.player("d").troops, spot);
      const since = real.now;
      until(real, () => bands(real).some((entry) => entry.convoy), 2 * MINUTE);
      const { path, speed } = bands(real).find((entry) => entry.convoy)!;
      for (let i = 1; i < path.length; i++) {
        const [[ax, ay], [bx, by]] = [path[i - 1]!, path[i]!];
        for (let k = 0; k <= 20; k++) expect(isWalkable(real.land.terrain, Math.round(ax + ((bx - ax) * k) / 20), Math.round(ay + ((by - ay) * k) / 20))).toBe(true);
      }
      expect(closest(path, spot)).toBeLessThanOrEqual(sectRules.duong_mon.ambushRadius);
      expect(Math.hypot(path[0]![0] - spot.x, path[0]![1] - spot.y)).toBeGreaterThan(sectRules.duong_mon.ambushRadius * 1.5);
      const length = path.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - path[i]![0], y - path[i]![1]), 0);
      expect(length).toBeGreaterThan(15);
      expect(speed).toBeLessThan(0.6);
      // Ngoài chỗ nấp còn nhiều chỗ khác dọc đường nấp được, nên đường đi không chỉ ra ai đang ở đâu.
      const covers = new Set<number>();
      for (const [x, y] of path) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ([Ground.forest, Ground.pass].includes(real.land.groundAt(Math.round(x) + dx, Math.round(y) + dy) as never)) covers.add((Math.round(y) + dy) * mapSize + Math.round(x) + dx);
      expect(covers.size).toBeGreaterThan(5);
      until(real, () => real.state.armies.get(id)!.state === "fight", 5 * MINUTE);
      expect(real.now - since).toBeLessThanOrEqual(3 * MINUTE);
    }
  });
});

test("nấp sát mép bản đồ thì đường đoàn đi không có số -0, kẻo lưu rồi đọc lại ra thế giới khác", () => {
  const { ground } = terrainOf(SEED, SIZE);
  for (let y = 8; y < 40; y++) for (let x = 0; x < 12; x++) ground[y * SIZE + x] = Ground.plain;
  for (let y = 23; y <= 25; y++) for (let x = 5; x <= 7; x++) ground[y * SIZE + x] = Ground.forest;
  hide(game, { guard1: 60 }, { x: 6, y: 24 });
  for (let i = 0; i < 400; i++) {
    const spot = game.armiesOf("d")[0]!;
    sendConvoy(game, spot);
    for (const band of bands()) {
      expect(band.path.flat().filter((n) => Object.is(n, -0))).toEqual([]);
      game.removeArmy(band);
    }
    expect(game.freeCellNear(-0.3, 20, 3)).toSatisfy((cell: { x: number }) => !Object.is(cell.x, -0));
  }
});
