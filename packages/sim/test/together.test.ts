/** Lõi chạy cùng mô-đun hoạt động thật, qua những việc cần cả hai phần khớp nhau. */
import { escort as config, scaledReward, ESCORT_BONUS, raid } from "@smtb/config";
import type { ReportBody } from "@smtb/protocol";
import { beforeEach, describe, expect, test } from "vitest";
import { activities } from "../src/activities/index.ts";
import type { Army } from "../src/contract.ts";
import { Game } from "../src/game.ts";
import { battles, count, join, MINUTE, refuse, run, setup, until, wait } from "./helpers.ts";

let game: Game;
/** Mọi báo cáo và sự kiện từ đầu bài, vì mỗi lần lấy đầu ra là xóa. */
let inbox: { player: string; body: ReportBody }[];
beforeEach(() => {
  game = setup(activities).game;
  inbox = [];
});
const army = (id: string): Army => game.state.armies.get(id)!;
const reports = <K extends ReportBody["kind"]>(player: string, kind: K) => {
  inbox.push(...game.takeOutput().reports);
  return inbox.filter((entry) => entry.player === player && entry.body.kind === kind).map((entry) => entry.body as Extract<ReportBody, { kind: K }>);
};

describe("xe tiêu trên đường", () => {
  const TIER = 1;
  const LEVEL = 5;
  const silver = config.tiers[TIER]!.silverPerLevel * LEVEL;
  function depart(guards: number): string {
    join(game, "a", "thieu_lam", 20, 20, { level: LEVEL, troops: { guard1: 1_000 }, res: {} });
    game.addObject({ id: "post", kind: "post", x: 50, y: 20 });
    return run(game, "a", "escort.send", { tier: TIER, post: "post", heroes: ["nhat_dau"], troops: { guard1: guards } }).army;
  }
  const ambush = (troops: number) => {
    join(game, "b", "minh_giao", 34, 26, { level: LEVEL, troops: { ranged1: 1_000 }, res: {} });
    const target = [...game.state.armies.values()].find((item) => item.escort)!.id;
    return run(game, "b", "army.send", { heroes: ["quy_tieu_that"], troops: { ranged1: troops }, target: { kind: "army", id: target }, mode: "attack" }).army;
  };

  test("bị chặn đánh và thua: kẻ cướp mang hàng về, chủ hàng được đền một phần, mất một lượt", () => {
    const cart = depart(450);
    const thief = ambush(1_000);
    expect(game.playerView("a").incoming).toMatchObject([{ army: thief, target: { kind: "army", id: cart } }]);
    until(game, () => army(cart).state === "fight");
    const [meeting] = army(cart).path;
    expect(meeting![0]).toBeGreaterThan(21);
    expect(meeting![0]).toBeLessThan(50);
    until(game, () => army(thief).state === "return");

    expect(army(thief).cargo.silver).toBe(silver * config.robbedShare);
    expect(reports("a", "escort")).toEqual([{ kind: "escort", outcome: "robbed", silver: silver * config.consolation, byName: "Môn phái b" }]);
    expect(battles(reports("b", "battle"))[0]).toMatchObject({ outcome: "win", role: "attack", loot: { silver: silver * config.robbedShare } });
    expect(battles(reports("a", "battle"))[0]).toMatchObject({ outcome: "loss", role: "defend" });
    expect(game.playerView("a").escort.left).toBe(config.perDay - 1);

    const before = game.player("b").res.silver;
    until(game, () => game.state.armies.size === 0);
    game.settle(game.player("b"));
    expect(game.player("b").res.silver).toBeGreaterThanOrEqual(before + silver * config.robbedShare);
    // Không có báo cáo giao hàng nào sau khi đã mất hàng.
    expect(reports("a", "escort")).toHaveLength(1);
    expect(count(game.player("a").troops) + count(game.player("a").wounded)).toBeLessThan(1_000);
  });

  test("đánh lui được kẻ cướp thì đi tiếp đúng tốc độ xe hàng và giao đủ", () => {
    const cart = depart(1_000);
    const { speed } = army(cart);
    const thief = ambush(60);
    until(game, () => army(cart).state === "fight");
    until(game, () => army(cart).state === "march");
    expect(army(cart)).toMatchObject({ target: { kind: "post", id: "post" }, escort: { silver } });
    expect(army(cart).speed).toBeCloseTo(speed);
    expect(army(thief).state).toBe("return");
    const saved = new Game(JSON.parse(JSON.stringify(game.snapshot())), { activities });
    for (const world of [game, saved]) until(world, () => world.state.armies.get(cart)!.state === "return");
    expect(saved.now).toBe(game.now);
    expect(reports("a", "escort")).toEqual([{ kind: "escort", outcome: "done", silver }]);
    expect(game.player("a").items.speed_5m).toBe(scaledReward(ESCORT_BONUS[TIER]!, LEVEL).items!.speed_5m);
    expect(army(cart).cargo.silver).toBe(0);
  });

  test("không đủ quân hoặc trạm không có thì không mất lượt", () => {
    depart(1_000);
    refuse(game, "a", "escort.send", { tier: TIER, post: "post", heroes: ["giac_hai"], troops: { guard1: 10 } }, "not_enough_troops");
    join(game, "c", "hoa_son", 20, 50, { level: LEVEL, troops: { guard1: 1_000 } });
    refuse(game, "c", "escort.send", { tier: TIER, post: "post", heroes: ["lao_thiet"], troops: { guard1: 10 } }, "army_too_small");
    refuse(game, "c", "escort.send", { tier: TIER, post: "nope", heroes: ["lao_thiet"], troops: { guard1: 900 } }, "bad_target");
    expect(game.playerView("c").escort.left).toBe(config.perDay);
  });
});

describe("tập kết nhiều người đánh một sơn môn", () => {
  const PARTS = { a: 1_500, b: 1_000, c: 500 } as const;
  const HEROES = { a: "nhat_dau", b: "lao_thiet", c: "quy_tieu_that" } as const;
  const PEOPLE = ["a", "b", "c"] as const;

  /** Ba người cùng bang góp quân; `x` giữ nhà cùng một đạo viện binh của `y`. */
  function gatherAll(home: number, guests: number) {
    join(game, "a", "thieu_lam", 20, 20, { level: 9, troops: { guard1: 2_000 }, res: { silver: 9_000 } });
    join(game, "b", "hoa_son", 26, 20, { level: 9, troops: { swift1: 2_000 }, res: {} });
    join(game, "c", "minh_giao", 20, 26, { level: 9, troops: { ranged1: 2_000 }, res: {} });
    join(game, "x", "hoa_son", 44, 20, { level: 9, troops: { guard1: home }, res: { food: 90_000, wood: 90_000, iron: 90_000, silver: 20_000 } });
    join(game, "y", "hoa_son", 44, 30, { level: 9, troops: { swift1: 1_000 }, res: {} });
    for (const [leader, mates, tag] of [["a", ["b", "c"], "CONG"], ["x", ["y"], "THU"]] as const) {
      run(game, leader, "guild.create", { name: `Bang ${tag}`, tag });
      for (const mate of mates) run(game, mate, "guild.join", { guild: game.player(leader).guildId! });
    }
    if (guests > 0) run(game, "y", "army.send", { heroes: ["lao_thiet"], troops: { swift1: guests }, target: { kind: "stronghold", id: "x" }, mode: "reinforce" });
    run(game, "a", "rally.create", { target: { kind: "stronghold", id: "x" }, heroes: [HEROES.a], troops: { guard1: PARTS.a }, waitSec: 120 });
    const [rally] = [...game.state.rallies.keys()];
    run(game, "b", "rally.join", { rally: rally!, heroes: [HEROES.b], troops: { swift1: PARTS.b } });
    run(game, "c", "rally.join", { rally: rally!, heroes: [HEROES.c], troops: { ranged1: PARTS.c } });
    wait(game, 2 * MINUTE);
    return [...game.state.armies.values()].find((item) => item.mode === "rally")!;
  }
  const people = (id: string) => count(game.player(id).troops) + count(game.player(id).wounded);

  test("thắng: lợi phẩm, tổn thất và công trạng chia theo phần góp", () => {
    const joint = gatherAll(600, 300);
    expect(count(joint.troops)).toBe(3_000);
    expect(game.playerView("x").incoming).toMatchObject([{ rally: true, fromName: "Môn phái a" }]);
    expect(game.armyView(joint.id, "c").own).toBeDefined();
    expect(game.armyView(joint.id, "x").own).toBeUndefined();

    until(game, () => joint.state === "fight");
    expect([...game.state.armies.values()].filter((item) => item.state === "fight")).toHaveLength(2);
    until(game, () => joint.state === "return");
    const cargo = { ...joint.cargo };
    expect(cargo.food).toBeGreaterThan(0);
    expect(game.player("x").shieldUntil).toBeGreaterThan(game.now);

    const reward = PEOPLE.map((id) => battles(reports(id, "battle"))[0]!);
    for (const body of reward) expect(body).toMatchObject({ outcome: "win", role: "attack", place: { kind: "stronghold" } });
    const total = reward.reduce((sum, body) => sum + body.loot.food, 0);
    expect(Math.abs(total - cargo.food)).toBeLessThanOrEqual(3);
    expect(reward[0]!.loot.food / reward[2]!.loot.food).toBeCloseTo(PARTS.a / PARTS.c, 2);
    expect(battles(reports("x", "battle"))[0]).toMatchObject({ outcome: "loss", role: "defend" });
    expect(battles(reports("y", "battle"))[0]).toMatchObject({ outcome: "loss", role: "defend" });

    until(game, () => !game.state.armies.has(joint.id));
    const lost = PEOPLE.map((id) => 2_000 - people(id));
    expect(lost.reduce((a, b) => a + b, 0)).toBe(reward[0]!.me.dead);
    for (const id of PEOPLE) {
      const player = game.player(id);
      expect(player.stats.raids).toBe(1);
      expect(player.raidLog.map((entry) => entry.victim)).toEqual(["x"]);
      expect(player.heroes[HEROES[id]]!.xp + player.heroes[HEROES[id]]!.level).toBeGreaterThan(1);
      expect(player.garrisonHero).toBe(HEROES[id]);
      // Mỗi người chỉ nhận lại đúng loại quân của mình.
      const kinds = { a: "guard1", b: "swift1", c: "ranged1" } as const;
      expect(Object.keys({ ...player.troops, ...player.wounded })).toEqual([kinds[id]]);
    }
    // Ác danh của phái Minh Giáo gấp rưỡi hai người còn lại.
    const base = raid.tiers.find((tier) => tier.ratio <= (joint.fight?.ratio ?? 1))!.infamy;
    expect(game.infamyOf("a")).toBeLessThanOrEqual(raid.tiers.at(-1)!.infamy);
    expect(game.infamyOf("a")).toBeGreaterThanOrEqual(base);
    expect(game.infamyOf("c")).toBe(Math.ceil(game.infamyOf("a") * 1.5));
  });

  test("thua: cả ba mất quân theo phần góp, không ai được lợi phẩm", () => {
    const joint = gatherAll(2_000, 1_000);
    until(game, () => joint.state === "return");
    until(game, () => !game.state.armies.has(joint.id));
    for (const id of PEOPLE) {
      expect(battles(reports(id, "battle"))[0]).toMatchObject({ outcome: "loss", role: "attack", loot: { food: 0 } });
      expect(game.player(id).stats.raids).toBe(0);
      expect(people(id)).toBeLessThan(2_000);
    }
    expect(2_000 - people("a")).toBeGreaterThan(2_000 - people("c"));
    expect(battles(reports("x", "battle"))[0]).toMatchObject({ outcome: "win", role: "defend" });
    expect(battles(reports("y", "battle"))[0]).toMatchObject({ outcome: "win", role: "defend" });
    expect(game.player("x").shieldUntil).toBe(0);
  });
});
