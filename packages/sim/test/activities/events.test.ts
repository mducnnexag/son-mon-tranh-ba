import { boss, bossEscapedShare, bossHp, BOSS_REWARD, contest, DEFENSE_MILESTONES, defense, escort, guildDefense, scaledReward } from "@smtb/config";
import type { ReportBody } from "@smtb/protocol";
import { expect, test } from "vitest";
import { contestBoardOf } from "../../src/activities/day.ts";
import { type Game, type Player, rankingRows } from "../../src/index.ts";
import { DAY, HOUR, join, jump, MINUTE, notices, refuse, run, world } from "./helper.ts";

const reports = <K extends ReportBody["kind"]>(game: Game, player: Player, kind: K) =>
  game.takeOutput().reports.filter((entry) => entry.player === player.id && entry.body.kind === kind).map((entry) => entry.body as Extract<ReportBody, { kind: K }>);

/** Chạy từng giây tới khi điều kiện đúng. */
function until(game: Game, done: () => boolean, limit = HOUR): void {
  const end = game.now + limit;
  while (!done()) {
    if (game.now >= end) throw new Error("chờ quá lâu");
    game.advance(game.now + 1_000);
  }
}

const act = (game: Game) => game.state.world.act;

// ───────────── Ma Đầu ─────────────

test("ma đầu: báo trước, tới đúng giờ, máu theo người còn chơi", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 5 });
  jump(game, boss.hours[0] * HOUR - boss.noticeMs);
  expect(notices(game, "boss_soon")).toMatchObject([{ player: "all", notice: { params: { minutes: 10 } } }]);
  jump(game, boss.hours[0] * HOUR);
  expect(notices(game, "boss_here")).toHaveLength(1);
  const view = game.activityView();
  expect(view.boss).toMatchObject({ level: 5, endsAt: 4 * HOUR + boss.durationMs });
  expect(view.nextBossAt).toBe(boss.hours[1] * HOUR);
  const object = game.state.objects.get(view.boss!.id)!;
  expect(object.kind === "boss" && object.maxHp).toBe(Math.max(bossHp.min, 1_000 * bossHp.share));
  expect(player.act.activeAt).toBe(0);
});

test("ma đầu: thưởng theo hạng, mỗi người một lần", () => {
  const game = world();
  const players = ["a", "b", "c"].map((id) => join(game, id, { main_hall: 4 }));
  jump(game, 4 * HOUR);
  const id = act(game).boss!.id;
  game.emit({ type: "boss_damage", player: "b", boss: id, damage: 300.4 });
  game.emit({ type: "boss_damage", player: "a", boss: id, damage: 100 });
  game.emit({ type: "boss_damage", player: "a", boss: id, damage: 50 });
  game.emit({ type: "boss_damage", player: "c", boss: "m_khac", damage: 999 });
  expect(rankingRows(game, "boss").map((row) => [row.id, row.score])).toEqual([["b", 300], ["a", 150]]);
  game.takeOutput();
  game.endBoss(id, true);
  const output = game.takeOutput().reports.filter((entry) => entry.body.kind === "boss");
  expect(output.map((entry) => [entry.player, entry.body.kind === "boss" && entry.body.rank])).toEqual([["b", 1], ["a", 2]]);
  expect(players[1]!.items).toMatchObject({ fragment_any: 2, speed_1h: 1, speed_5m: 2 });
  expect(players[2]!.items.speed_5m ?? 0).toBe(0);
  expect(act(game).boss).toBeNull();
  game.emit({ type: "boss_end", boss: id, defeated: true });
  expect(game.takeOutput().reports).toHaveLength(0);
  expect(rankingRows(game, "boss").map((row) => row.id)).toEqual(["b", "a"]);
});

test("ma đầu: hết giờ mà chưa hạ được thì bỏ đi, thưởng còn một nửa", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4 });
  jump(game, 4 * HOUR);
  const id = act(game).boss!.id;
  game.emit({ type: "boss_damage", player: "p1", boss: id, damage: 20 });
  game.takeOutput();
  jump(game, 4 * HOUR + boss.durationMs);
  const [report] = reports(game, player, "boss");
  expect(report).toMatchObject({ rank: 1, defeated: false, damage: 20 });
  expect(report!.reward.items ?? {}).toEqual({});
  expect(report!.reward.xp).toBe(scaledReward(BOSS_REWARD, 4, bossEscapedShare).xp);
  expect(game.state.objects.has(id)).toBe(false);
  jump(game, 12 * HOUR);
  expect(act(game).boss).not.toBeNull();
});

test("ma đầu: thế giới nhảy qua cả lần xuất hiện thì bỏ lần đó", () => {
  const game = world();
  join(game);
  jump(game, 2 * DAY + 6 * HOUR);
  expect(act(game).boss).toBeNull();
  expect(act(game).nextBossAt).toBe(2 * DAY + 12 * HOUR);
});

test("ma đầu: một người đủ quân hạ được thật, trong vài phút giao chiến", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4, troops: { guard1: 300, swift1: 300, ranged1: 200 } });
  player.heroes.lao_thiet!.level = player.heroes.tham_tieu_lau!.level = 7;
  jump(game, 4 * HOUR);
  const { id } = act(game).boss!;
  run(game, player, "army.send", { mode: "attack", target: { kind: "boss", id }, heroes: ["lao_thiet", "tham_tieu_lau"], troops: { guard1: 300, swift1: 300, ranged1: 200 } });
  until(game, () => Object.keys(act(game).boss!.damage).length > 0);
  const start = game.now;
  until(game, () => act(game).boss === null);
  const list = reports(game, player, "boss");
  expect(list).toMatchObject([{ rank: 1, defeated: true }]);
  expect(game.now - start).toBeGreaterThan(20_000);
  expect(game.now - start).toBeLessThan(5 * MINUTE);
});

// ───────────── Áp Tiêu ─────────────

const force = { heroes: ["lao_thiet" as const], troops: { guard1: 400 } };
function nearestPost(game: Game, player: Player): string {
  const posts = [...game.state.objects.values()].filter((object) => object.kind === "post");
  return posts.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0]!.id;
}

test("áp tiêu: cần đủ cấp, đủ quân, còn lượt", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 2, troops: { guard1: 1_000 } });
  const post = nearestPost(game, player);
  refuse(game, player, "requires_main_hall", "escort.send", { tier: 0, post, ...force });
  player.buildings.main_hall = 4;
  refuse(game, player, "bad_target", "escort.send", { tier: 5, post, ...force });
  refuse(game, player, "bad_target", "escort.send", { tier: 0, post: "khong_co", ...force });
  refuse(game, player, "army_too_small", "escort.send", { tier: 2, post, ...force });
  refuse(game, player, "not_enough_troops", "escort.send", { tier: 0, post, heroes: ["lao_thiet"], troops: { swift1: 700 } });
  player.act.escort.left = 0;
  refuse(game, player, "no_attempts", "escort.send", { tier: 0, post, ...force });
});

test("áp tiêu: tới trạm thì được đủ bạc một lần, quân về nhà nguyên vẹn", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4, troops: { guard1: 400 }, silver: 0 });
  run(game, player, "escort.send", { tier: 1, post: nearestPost(game, player), ...force });
  expect(player.act.escort.left).toBe(escort.perDay - 1);
  until(game, () => [...game.state.armies.values()].every((army) => army.owner !== player.id), 4 * HOUR);
  const list = reports(game, player, "escort");
  expect(list).toEqual([{ kind: "escort", outcome: "done", silver: escort.tiers[1].silverPerLevel * 4 }]);
  expect(player.res.silver).toBeGreaterThanOrEqual(list[0]!.silver);
  expect(player.troops.guard1).toBe(400);
  expect(player.items.speed_5m).toBe(1);
});

test("áp tiêu: bị cướp dọc đường thì chỉ còn tiền đền", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4, troops: { guard1: 400 }, silver: 0 });
  const robber = join(game, "p2", { main_hall: 6, troops: { swift1: 1_200 } }, "minh_giao");
  const { army } = run(game, player, "escort.send", { tier: 1, post: nearestPost(game, player), ...force });
  game.emit({ type: "escort_robbed", player: player.id, by: robber.id, silver: 960 });
  expect(reports(game, player, "escort")).toEqual([{ kind: "escort", outcome: "robbed", silver: 192, byName: robber.name }]);
  expect(player.act.escort.left).toBe(escort.perDay - 1);
  expect(game.state.armies.has(army)).toBe(true);
});

// ───────────── Thủ Sơn ─────────────

function guildOf(game: Game, ...players: Player[]): string {
  const [leader, ...rest] = players;
  leader!.res.silver = 5_000;
  run(game, leader!, "guild.create", { name: "Hội Đốt Đuốc", tag: "DUOC" });
  for (const player of rest) run(game, player, "guild.join", { guild: leader!.guildId! });
  return leader!.guildId!;
}

test("thủ sơn: chỉ bang chủ hoặc phó bang, mỗi ngày một lần", () => {
  const game = world();
  const leader = join(game, "p1", { main_hall: 4 });
  const member = join(game, "p2", { main_hall: 4 });
  refuse(game, leader, "not_in_guild", "defense.start", {});
  const id = guildOf(game, leader, member);
  refuse(game, member, "no_permission", "defense.start", {});
  run(game, leader, "guild.role", { player: member.id, role: "deputy" });
  run(game, member, "defense.start", {});
  expect(game.state.guilds.get(id)!.defense).toMatchObject({ wave: 0, hostPlayer: member.id });
  expect(game.guildView(id, leader.id, new Set()).defense).toMatchObject({ wave: 0, host: member.id });
  refuse(game, leader, "busy", "defense.start", {});
  game.state.guilds.get(id)!.defense = null;
  refuse(game, leader, "on_cooldown", "defense.start", {});
  jump(game, DAY);
  run(game, leader, "defense.start", {});
});

test("thủ sơn: giữ đủ tám đợt thì cả bang được trọn thưởng", () => {
  const game = world();
  const host = join(game, "p1", { main_hall: 4, wall: 4, troops: { guard1: 4_000, swift1: 4_000, ranged1: 4_000 } });
  const mate = join(game, "p2", { main_hall: 4 });
  const id = guildOf(game, host, mate);
  const food = mate.res.food;
  run(game, host, "defense.start", {});
  until(game, () => game.state.guilds.get(id)!.defense === null, 40 * MINUTE);
  const output = game.takeOutput();
  const ends = output.reports.filter((entry) => entry.body.kind === "guild_defense");
  expect(ends.map((entry) => entry.player).sort()).toEqual(["p1", "p2"]);
  expect(ends[0]!.body).toMatchObject({ waves: guildDefense.waves, points: 100 });
  const tokens = DEFENSE_MILESTONES.reduce((sum, { reward }) => sum + (reward.items?.token ?? 0), 0);
  expect(mate.items).toMatchObject({ ...DEFENSE_MILESTONES[2]!.reward.items, token: tokens });
  expect(mate.res.food).toBeGreaterThan(food);
  expect(act(game).defenses).toEqual({});
  expect(output.notices.filter((entry) => entry.player === "p2" && entry.notice.code === "defense_wave")).toHaveLength(guildDefense.waves + 1);
});

test("thủ sơn: nhà trống thì thua cả tám đợt, không mất tài nguyên và vẫn kết thúc", () => {
  const game = world();
  const host = join(game, "p1", { main_hall: 4, troops: { guard1: 1 } });
  const id = guildOf(game, host);
  host.res = { food: 20_000, wood: 20_000, iron: 20_000, silver: 9_000 };
  run(game, host, "defense.start", {});
  until(game, () => game.state.guilds.get(id)!.defense === null, 40 * MINUTE);
  expect(host.res.food).toBeGreaterThanOrEqual(20_000);
  const [report] = reports(game, host, "guild_defense");
  expect(report?.points ?? 0).toBeLessThan(30);
});

test("thủ sơn: bang giải tán giữa chừng thì dọn sạch", () => {
  const game = world();
  const host = join(game, "p1", { main_hall: 4 });
  guildOf(game, host);
  run(game, host, "defense.start", {});
  run(game, host, "guild.leave", {});
  game.advance(game.now + 2_000);
  expect(act(game).defenses).toEqual({});
});

test("điểm các đợt cộng lại đúng một trăm", () => {
  expect(defense.points.reduce((sum, points) => sum + points, 0)).toBe(100);
  expect(defense.waves).toHaveLength(guildDefense.waves);
});

// ───────────── Quần Hùng Bảng ─────────────

test("quần hùng bảng: đúng chủ đề mới có điểm, hết ngày trao thưởng một lần rồi xóa", () => {
  const game = world();
  const [a, b, c] = ["a", "b", "c"].map((id) => join(game, id)) as [Player, Player, Player];
  expect(act(game).contest.board).toBe("gather");
  game.emit({ type: "gather", player: "a", resource: "food", amount: 500 });
  game.emit({ type: "gather", player: "b", resource: "iron", amount: 900.6 });
  game.emit({ type: "bandit", player: "c", level: 5 });
  expect(rankingRows(game, "contest").map((row) => [row.id, row.score, row.rank])).toEqual([["b", 901, 1], ["a", 500, 2]]);
  game.takeOutput();
  jump(game, DAY);
  const output = game.takeOutput().reports.filter((entry) => entry.body.kind === "contest");
  expect(output.map((entry) => [entry.player, entry.body.kind === "contest" && entry.body.rank])).toEqual([["b", 1], ["a", 2]]);
  expect(b.items.fragment_any).toBe(2);
  expect(a.items.fragment_any).toBe(1);
  expect(c.items.fragment_any ?? 0).toBe(0);
  expect(act(game).contest).toMatchObject({ day: 1, board: "bandit" });
  expect(game.playerView("b").contest.score).toBe(0);
  game.advance(game.now + 5_000);
  expect(game.takeOutput().reports.filter((entry) => entry.body.kind === "contest")).toHaveLength(0);
  game.emit({ type: "bandit", player: "c", level: 5 });
  expect(rankingRows(game, "contest")).toMatchObject([{ id: "c", score: 50 }]);
});

test("quần hùng bảng: vắng nhiều ngày thì điểm cũ không lẫn vào chủ đề mới", () => {
  const game = world();
  const player = join(game);
  game.emit({ type: "gather", player: player.id, resource: "food", amount: 500 });
  jump(game, 6 * DAY);
  // Sáu ngày là trọn một vòng, chủ đề trở về như cũ nhưng điểm phải là điểm mới.
  expect(act(game).contest.board).toBe("gather");
  expect(rankingRows(game, "contest")).toHaveLength(0);
  game.emit({ type: "gather", player: player.id, resource: "food", amount: 20 });
  expect(game.playerView(player.id).contest.score).toBe(20);
});

test("mỗi chủ đề đều có lượt", () => {
  expect(new Set(contest.boards.map((_, day) => contestBoardOf(day))).size).toBe(contest.boards.length);
});

test("bảng không thuộc hoạt động thì trả về rỗng", () => {
  expect(rankingRows(world(), "power")).toEqual([]);
});
