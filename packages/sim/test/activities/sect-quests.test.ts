/** Việc riêng của từng phái ở hồi 2, và toán sơn tặc tới gõ cổng cho việc giữ nhà. */
import { CHAPTERS, map, questsOf, SECTS, type SectId, structures, visitors } from "@smtb/config";
import { expect, test } from "vitest";
import { Game, type Player } from "../../src/index.ts";
import { Ground } from "../../src/terrain.ts";
import { HOUR, join, MINUTE, notices, refuse, run, world } from "./helper.ts";

const SECOND = 1;
const own = (sect: SectId) => `c2_${sect}`;
const shared = CHAPTERS[SECOND]!.quests.filter((quest) => !quest.sect).map(({ id }) => id);

/** Nhận thưởng hồi 1 đúng như người chơi, để hồi 2 mở ra theo đường thật. */
function openSecond(game: Game, sect: SectId, troops = { guard1: 70, swift1: 70, ranged1: 70 }): Player {
  const player = join(game, "p1", { main_hall: 3, training: 2, troops, silver: 2_000 }, sect);
  for (const quest of player.act.main) quest.progress = quest.goal;
  for (const quest of [...player.act.main]) run(game, player, "quest.claim", { quest: quest.id });
  run(game, player, "chapter.claim", {});
  expect(player.act.chapter).toBe(SECOND);
  game.takeOutput();
  return player;
}
const quest = (player: Player, id: string) => player.act.main.find((entry) => entry.id === id)!;
const done = (player: Player, id: string) => quest(player, id).progress >= quest(player, id).goal;
function until(game: Game, happened: () => boolean, limit: number): void {
  const end = game.now + limit;
  while (!happened()) {
    if (game.now >= end) throw new Error("chờ quá lâu mà chưa xảy ra");
    game.advance(game.now + 1_000);
  }
}

test.each(SECTS)("%s: mở hồi 2 thì thấy đủ việc chung và đúng một việc của phái mình", (sect) => {
  const player = openSecond(world(), sect);
  const ids = player.act.main.map(({ id }) => id);
  expect(ids).toEqual(questsOf(CHAPTERS[SECOND], sect).map(({ id }) => id));
  expect(ids.filter((id) => !shared.includes(id))).toEqual([own(sect)]);
  expect(ids.filter((id) => shared.includes(id))).toEqual(shared);
  expect(done(player, own(sect))).toBe(false);
});

test("chữa 12 người là đủ việc chữa thương của hồi 2", () => {
  const game = world();
  const player = openSecond(game, "hoa_son");
  game.emit({ type: "heal", player: player.id, count: 11 });
  expect(done(player, "c2_4")).toBe(false);
  game.emit({ type: "heal", player: player.id, count: 1 });
  expect(done(player, "c2_4")).toBe(true);
});

// ───────────── Bản lưu cũ ─────────────

test("bản lưu cũ dở hồi 2: kẹt ở 18/20 thì được tính xong, không có việc của phái vẫn nhận được thưởng chương", () => {
  for (const sect of SECTS) {
    const before = world();
    const player = openSecond(before, sect);
    const saved = JSON.parse(JSON.stringify(before.snapshot())) as ReturnType<Game["snapshot"]>;
    const row = saved.players.find(({ id }) => id === player.id)!;
    row.act.main = shared.map((id) => ({ id, progress: id === "c2_4" ? 18 : 0, goal: id === "c2_4" ? 20 : 5, claimed: false }));
    delete row.act.visitAt;

    const game = new Game(saved);
    const me = game.player(player.id);
    game.advance(game.now + 5_000);
    expect(quest(me, "c2_4")).toMatchObject({ progress: 12, goal: 12 });
    expect(notices(game, "quest_done").length).toBeGreaterThan(0);
    run(game, me, "quest.claim", { quest: "c2_4" });
    refuse(game, me, "nothing_to_do", "quest.claim", { quest: "việc không có" });
    for (const entry of me.act.main) Object.assign(entry, { progress: entry.goal });
    for (const entry of me.act.main) if (!entry.claimed) run(game, me, "quest.claim", { quest: entry.id });
    run(game, me, "chapter.claim", {});
    expect(me.act.chapter).toBe(SECOND + 1);
    expect(me.act.main.map(({ id }) => id)).toEqual(questsOf(CHAPTERS[SECOND + 1], sect).map(({ id }) => id));
  }
});

test("bản lưu cũ đã nhận thưởng việc chữa thương thì không bị mở lại", () => {
  const game = world();
  const player = openSecond(game, "hoa_son");
  Object.assign(quest(player, "c2_4"), { progress: 20, goal: 20, claimed: true });
  game.advance(game.now + 3_000);
  expect(quest(player, "c2_4")).toMatchObject({ progress: 20, goal: 20, claimed: true });
  refuse(game, player, "already_claimed", "quest.claim", { quest: "c2_4" });
});

// ───────────── Từng việc ─────────────

test("Nga Mi: chữa giúp một môn phái ẩn cư là xong", () => {
  const game = world();
  const player = openSecond(game, "nga_mi");
  run(game, player, "guild.aid", { player: game.npcs[0]!.id });
  expect(done(player, "c2_nga_mi")).toBe(true);
});

test("Mặc Gia: số của có sẵn lúc đó đủ đặt một cái bẫy, đặt xong là xong", () => {
  const game = world();
  const player = openSecond(game, "mac_gia");
  const { wood, iron } = structures.trap.cost;
  expect(player.res.wood).toBeGreaterThanOrEqual(wood);
  expect(player.res.iron).toBeGreaterThanOrEqual(iron);
  for (let r = 4; r <= 8 && !done(player, "c2_mac_gia"); r++) {
    for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]] as const) {
      try {
        run(game, player, "structure.build", { kind: "trap", x: player.x + dx, y: player.y + dy });
        break;
      } catch {
        // Ô này không đặt được, thử ô khác.
      }
    }
  }
  expect(done(player, "c2_mac_gia")).toBe(true);
});

test("Hoa Sơn: mang hai chục người, chọn đúng thế khắc thì thắng tỷ võ dù thua trận", () => {
  const game = world();
  const player = openSecond(game, "hoa_son");
  const host = game.npcs.find((npc) => npc.garrisonHero && npc.garrisonStance && npc.shieldUntil <= game.now)!;
  const counter = { attack: "defend", defend: "break", break: "attack" } as const;
  const { army } = run(game, player, "army.send", { heroes: ["lao_thiet"], troops: { guard1: 20 }, target: { kind: "stronghold", id: host.id }, mode: "attack", stance: counter[host.garrisonStance!] });
  until(game, () => done(player, "c2_hoa_son"), 2 * HOUR);
  until(game, () => !game.state.armies.has(army), 2 * HOUR);
  expect(Object.values(player.troops).reduce((sum, n) => sum + n, 0)).toBeGreaterThanOrEqual(190);
});

test("Đường Môn: cho quân vào rừng gần nhà, vài phút sau đánh úp được đoàn chở của", () => {
  const game = world();
  const player = openSecond(game, "duong_mon");
  let spot: { x: number; y: number } | null = null;
  for (let r = 1; r < 30 && !spot; r++) {
    for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) {
      const at = { x: player.x + dx, y: player.y + dy };
      const ground = game.land.groundAt(at.x, at.y);
      if (ground === Ground.forest || ground === Ground.pass) spot = at;
    }
  }
  const { army } = run(game, player, "army.send", { heroes: ["hac_nha"], troops: player.troops, target: { kind: "cell", ...spot! }, mode: "ambush" });
  until(game, () => game.state.armies.get(army)!.state === "ambush", 10 * MINUTE);
  until(game, () => done(player, "c2_duong_mon"), 3 * MINUTE);
  expect(notices(game, "convoy_near")).toHaveLength(1);
  until(game, () => !game.state.armies.has(army), HOUR);
  expect(player.stats.bandits).toBe(1);
});

// ───────────── Khách gõ cổng ─────────────

const callers = (game: Game) => [...game.state.armies.values()].filter((army) => army.tag === "visitors");

test("Thiếu Lâm: toán sơn tặc tới dù đang có khiên, đẩy lui xong là xong việc, không mất gì và không tới nữa", () => {
  const game = world();
  const player = openSecond(game, "thieu_lam");
  expect(player.shieldUntil).toBeGreaterThan(game.now + HOUR);
  until(game, () => callers(game).length > 0, visitors.firstMs + 5_000);
  expect(game.playerView(player.id).incoming).toHaveLength(1);
  const shield = player.shieldUntil;
  const before = { ...player.res };
  until(game, () => done(player, "c2_thieu_lam"), 5 * MINUTE);
  for (const key of ["food", "wood", "iron"] as const) expect(player.res[key]).toBeGreaterThanOrEqual(before[key]);
  expect(player.shieldUntil).toBe(shield);
  game.advance(game.now + 5_000);
  expect(player.act.visitAt).toBeUndefined();
  game.advance(game.now + visitors.againMs * 2);
  expect(callers(game)).toEqual([]);
});

test("Thiếu Lâm: để nhà trống hay đi vắng thì chưa ai tới, có quân ở nhà lại thì tới", () => {
  const game = world();
  const player = openSecond(game, "thieu_lam", { guard1: visitors.minHome - 1, swift1: 0, ranged1: 0 });
  game.advance(game.now + visitors.firstMs + MINUTE);
  expect(callers(game)).toEqual([]);
  player.act.activeAt = game.now - visitors.presentMs - 1_000;
  player.troops = { guard1: 100 };
  game.advance(game.now + visitors.againMs * 2);
  expect(callers(game)).toEqual([]);
  // Người chơi bấm một việc gì đó: đang có mặt.
  game.emit({ type: "heal", player: player.id, count: 1 });
  until(game, () => callers(game).length > 0, MINUTE);
});

test("Thiếu Lâm: thua lượt đầu thì vài phút sau toán khác tới, thua cũng không mất của", () => {
  const game = world();
  const player = openSecond(game, "thieu_lam");
  until(game, () => callers(game).length > 0, visitors.firstMs + 5_000);
  player.troops = {};
  const before = { ...player.res };
  until(game, () => callers(game).length === 0, 10 * MINUTE);
  expect(done(player, "c2_thieu_lam")).toBe(false);
  expect(player.res.food).toBeGreaterThanOrEqual(before.food);
  player.troops = { guard1: 100, ranged1: 100 };
  game.emit({ type: "heal", player: player.id, count: 1 });
  until(game, () => done(player, "c2_thieu_lam"), visitors.againMs + 5 * MINUTE);
});

test("phái khác không có ai tới gõ cổng", () => {
  const game = world();
  const player = openSecond(game, "vo_dang");
  game.advance(game.now + 10 * MINUTE);
  expect(callers(game)).toEqual([]);
  expect(player.act.visitAt).toBeUndefined();
});

test("mở hồi 2 thì quanh nhà lại đủ trại sơn tặc cấp 2, dù trước đó đã bị dẹp sạch", () => {
  const game = world();
  const near = (player: Player) => [...game.state.objects.values()].filter((o) => o.kind === "bandit" && o.level === 2 && Math.hypot(o.x - player.x, o.y - player.y) <= map.starterRadius).length;
  const first = join(game, "p0", {}, "hoa_son");
  for (const object of [...game.state.objects.values()]) if (object.kind === "bandit") game.removeObject(object.id);
  expect(near(first)).toBe(0);
  const player = openSecond(game, "thieu_lam");
  for (const object of [...game.state.objects.values()]) if (object.kind === "bandit") game.removeObject(object.id);
  for (const q of first.act.main) q.progress = q.goal;
  for (const q of [...first.act.main]) run(game, first, "quest.claim", { quest: q.id });
  run(game, first, "chapter.claim", {});
  expect(near(first)).toBeGreaterThanOrEqual(map.starterBandits[2]!);
  expect(player.act.chapter).toBe(SECOND);
});
