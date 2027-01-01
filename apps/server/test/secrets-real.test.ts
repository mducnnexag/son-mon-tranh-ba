/** Như `secrets.test.ts` nhưng với lõi thật: phục kích và bẫy chạy đúng luật từ đầu tới cuối, trên đường truyền thật. */
import { BUILDINGS, ITEMS, SECT_HEROES, SECTS, type SectId, type Troops } from "@smtb/config";
import type { ArmyView, CommandArgs, CommandName, Target } from "@smtb/protocol";
import { Game, GameError, Ground, newWorld, WorldClock, type Player } from "@smtb/sim";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RateLimit } from "../src/rate-limit.ts";
import { TestServer, type TestClient } from "./helpers.ts";

const MAP_SIZE = 96;
let server: TestServer<Game>;
let game: Game;
let skipped = 0;
/** Gửi những gì đã đổi cho mọi người. Nhịp thật của máy chủ không tự gửi, để nó không chen vào giữa hai bước. */
let flush = () => {};
beforeEach(async () => {
  skipped = 0;
  // Giờ thật đứng yên, chỉ trôi khi bài kiểm thử cho trôi: máy nhanh hay chậm đều ra cùng một diễn biến.
  const { now, start } = WorldClock.prototype;
  vi.spyOn(WorldClock.prototype, "start").mockImplementation(function (this: WorldClock) {
    start.call(this, 0);
  });
  vi.spyOn(WorldClock.prototype, "now").mockImplementation(function (this: WorldClock) {
    return now.call(this, skipped);
  });
  vi.spyOn(RateLimit.prototype, "take").mockReturnValue(true);
  game = new Game(newWorld({ seed: 7, mapSize: MAP_SIZE, now: 0 }));
  server = await new TestServer(game).listen();
  flush = server.world.onTick;
  server.world.onTick = () => {};
});
afterEach(async () => {
  await server.stop();
  vi.restoreAllMocks();
});

type Seat = TestClient & { id: string; player: Player };
const wholeMap = { t: "view.set", d: { x0: 0, y0: 0, x1: MAP_SIZE - 1, y1: MAP_SIZE - 1 } };
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

async function join(name: string, sect: SectId): Promise<Seat> {
  const client = await server.join(name, sect);
  const player = game.state.players.get(client.id)!;
  server.world.act(() => {
    for (const building of BUILDINGS) player.buildings[building] = 8;
    game.unlockHeroes(player);
    for (const id of SECT_HEROES[sect]) player.heroes[id] = { level: 8, xp: 0, slots: {} };
    player.troops = { guard1: 4_000, swift1: 4_000, ranged1: 4_000, siege1: 500 };
    for (const item of ITEMS) player.items[item] = 30;
    Object.assign(player.res, { food: 1e6, wood: 1e6, iron: 1e6, silver: 1e6 });
    player.shieldUntil = 0;
    game.touchAll(player.id);
  });
  client.post(wholeMap);
  return Object.assign(client, { player });
}

/** Cho giờ thế giới trôi nhanh, mỗi bước một nhịp, rồi gửi cho mọi người. */
function skip(seconds: number, done = () => false): void {
  for (let i = 0; i < seconds && !done(); i++) {
    skipped += 1_000;
    server.world.act(() => {});
    flush();
  }
}
const cellsNear = (at: { x: number; y: number }, reach: number) =>
  Array.from({ length: (2 * reach + 1) ** 2 }, (_, i) => ({ x: at.x + (i % (2 * reach + 1)) - reach, y: at.y + Math.floor(i / (2 * reach + 1)) - reach })).sort((a, b) => distance(a, at) - distance(b, at));
/** Dùng đúng những gì một gói tin có thể mang: mã nằm giữa hai dấu nháy. */
const mentions = (raw: readonly string[], id: string) => raw.filter((text) => text.includes(`"${id}"`));

test("phục kích và bẫy với luật thật: đồng bang thấy, Cái Bang ở gần nhận ra, người lạ không có một byte nào", async () => {
  const lurker = await join("Dạ Ảnh", "duong_mon");
  const builder = await join("Mộc Công", "mac_gia");
  const friend = await join("Lâm Phong", "hoa_son");
  const stranger = await join("Ô Thạch", "minh_giao");
  const beggar = await join("Túy Ca", "cai_bang");
  expect(await lurker.command("guild.create", { name: "Thanh Long", tag: "TLB" })).toMatchObject({ t: "ok" });
  const guild = lurker.player.guildId!;
  for (const mate of [builder, friend]) expect(await mate.command("guild.join", { guild })).toMatchObject({ t: "ok" });

  // Đi tới chỗ nấp: ai cũng thấy một đạo quân đang đi, nhưng không biết nó định làm gì.
  const troops = { guard1: 400, swift1: 400 };
  let army = "";
  let hideout = { x: 0, y: 0 };
  for (const cell of cellsNear(lurker.player, 20)) {
    if (game.land.groundAt(cell.x, cell.y) !== Ground.forest || distance(cell, lurker.player) < 4) continue;
    const reply = await lurker.command("army.send", { heroes: ["duong_song_phi"], troops, target: { kind: "cell", ...cell }, mode: "ambush" });
    if (reply.t === "ok") [army, hideout] = [(reply.d as { army: string }).army, cell];
    if (army) break;
  }
  expect(army).not.toBe("");
  skip(1);
  const marching = (await stranger.next("see", (m) => !!m.d.armies?.some((a) => a.id === army))).d.armies!.find((a) => a.id === army)!;
  expect(JSON.stringify(marching)).not.toMatch(/ambush|hidden|"own"/);

  skip(400, () => game.state.armies.get(army)!.state === "ambush");
  expect(game.state.armies.get(army)!.state).toBe("ambush");
  await stranger.settle();
  expect(stranger.messages.flatMap((m) => (m.t === "see" ? (m.d.gone ?? []) : []))).toContain(army);
  for (const client of [stranger, friend]) client.raw.length = client.messages.length = 0;

  // Đặt bẫy: dời người Cái Bang tới gần đó trước.
  const traps: string[] = [];
  for (const cell of cellsNear(builder.player, 14)) {
    if ((await beggar.command("relocate", cell)).t === "ok") break;
  }
  for (const cell of cellsNear(beggar.player, 5)) {
    const reply = await builder.command("structure.build", { kind: "trap", ...cell });
    if (reply.t === "ok") traps.push((reply.d as { structure: string }).structure);
    if (traps.length) break;
  }
  expect(traps).toHaveLength(1);
  const secrets = [army, ...traps];
  skip(90);

  // Người lạ nhìn đi nhìn lại, mở mọi bảng, đoán mò mã. Mã có thật hay không thì câu trả lời phải y hệt nhau.
  for (const range of [{ x0: 0, y0: 0, x1: 9, y1: 9 }, wholeMap.d]) stranger.post({ t: "view.set", d: range });
  for (const board of ["power", "raids", "bandits", "arena", "contest", "boss", "guilds"] as const) await stranger.command("ranking.get", { board });
  for (const { id } of [lurker, builder]) await stranger.command("profile.get", { player: id });
  const force = { heroes: ["quy_tieu_that" as const], troops: { guard1: 500 } };
  for (const [secret, kind, fake] of [[army, "army", "a999"], [traps[0]!, "structure", "s999"]] as const) {
    const ask = async (id: string) => [
      (await stranger.command("army.send", { ...force, target: { kind, id }, mode: "attack" })).d,
      (await stranger.command("scout.send", { target: { kind, id } })).d,
      (await stranger.command("structure.remove", { structure: id })).d,
      (await stranger.command("rally.create", { ...force, target: { kind, id }, waitSec: 120 })).d,
    ];
    expect(await ask(secret)).toEqual(await ask(fake));
  }
  skip(3);
  await Promise.all([stranger, friend, beggar].map((c) => c.settle()));
  for (const id of secrets) expect(mentions(stranger.raw, id)).toEqual([]);
  // Nối lại cũng không lòi ra.
  const { cookie } = await server.register("Ô Thạch Hai", "nga_mi");
  const fresh = await server.connect(cookie);
  fresh.post(wholeMap);
  skip(2);
  await fresh.settle();
  for (const id of secrets) expect(mentions(fresh.raw, id)).toEqual([]);
  expect(mentions(friend.raw, traps[0]!)).not.toEqual([]);
  expect(mentions(beggar.raw, traps[0]!)).not.toEqual([]);

  // Người lạ đi ngang chỗ nấp: bị đánh úp, lúc đó mới thấy.
  const beside = cellsNear(hideout, 2).find((cell) => game.land.isWalkable(cell.x, cell.y) && distance(cell, hideout) >= 1)!;
  expect(await stranger.command("army.send", { ...force, target: { kind: "cell", ...beside }, mode: "attack" })).toMatchObject({ t: "ok" });
  skip(900, () => game.state.armies.get(army)?.state !== "ambush");
  await stranger.settle();
  const effects = stranger.messages.flatMap((m) => (m.t === "effects" ? m.d.list : []));
  expect(effects).toContainEqual(expect.objectContaining({ kind: "ambush", unit: army }));
  const revealed = stranger.messages.flatMap((m): ArmyView[] => (m.t === "see" ? (m.d.armies ?? []) : [])).find((a) => a.id === army)!;
  expect(revealed).toMatchObject({ state: "fight", ownerName: "Dạ Ảnh" });
  expect(revealed).not.toHaveProperty("own");
}, 60_000);

test("đặt bẫy, dựng tháp, dời nhà đè lên bẫy ẩn: trả lời như ô trống, chỉ chủ bẫy được báo", async () => {
  const owner = await join("Mộc Công", "mac_gia");
  const stranger = await join("Ô Thạch", "mac_gia");
  const trapOn = async (cell: { x: number; y: number }) => {
    const reply = await owner.command("structure.build", { kind: "trap", ...cell });
    return reply.t === "ok" ? (reply.d as { structure: string }).structure : null;
  };
  // Dời lại gần để hai nhà cùng với tới một chỗ, rồi tìm một ô mà chủ bẫy đặt được.
  for (const cell of cellsNear(owner.player, 22)) if (distance(cell, owner.player) > 18 && (await stranger.command("relocate", cell)).t === "ok") break;
  const middle = { x: Math.round((owner.player.x + stranger.player.x) / 2), y: Math.round((owner.player.y + stranger.player.y) / 2) };
  const secrets: string[] = [];
  const fresh = async (fits: (cell: { x: number; y: number }) => boolean = () => true) => {
    for (const cell of cellsNear(middle, 7)) {
      if (!fits(cell)) continue;
      const id = await trapOn(cell);
      if (!id) continue;
      secrets.push(id);
      skip(2);
      return { id, cell };
    }
    throw new Error("không còn chỗ đặt bẫy");
  };
  const told = async () => {
    skip(2);
    await Promise.all([owner.settle(), stranger.settle()]);
    const codes = (seat: Seat) => seat.messages.flatMap((m) => (m.t === "notice" ? [(m.d as { code: string }).code] : [])).filter((code) => code === "trap_lost").length;
    return [codes(owner), codes(stranger)];
  };

  const shared = await fresh();
  const twin = await stranger.command("structure.build", { kind: "trap", ...shared.cell });
  expect(twin).toMatchObject({ t: "ok" });
  expect(game.structures.has(shared.id)).toBe(true);
  expect(await told()).toEqual([0, 0]);
  await stranger.command("structure.remove", { structure: (twin.d as { structure: string }).structure });
  expect(await stranger.command("structure.build", { kind: "tower", ...shared.cell })).toMatchObject({ t: "ok" });
  expect(game.structures.has(shared.id)).toBe(false);
  expect(await told()).toEqual([1, 0]);

  // Chỗ này phải đặt vừa cả sơn môn, để lời từ chối (nếu có) chỉ có thể là do cái bẫy.
  const under = await fresh(({ x, y }) => game.land.canPlaceStronghold(game, x, y, stranger.id));
  expect(await stranger.command("relocate", under.cell)).toMatchObject({ t: "ok" });
  expect(game.structures.has(under.id)).toBe(false);
  expect(await told()).toEqual([2, 0]);
  for (const id of secrets) expect(mentions(stranger.raw, id)).toEqual([]);
}, 60_000);

/** Đặt `SECRET_STEPS` lớn hơn để chạy lâu. */
const STEPS = Number(process.env.SECRET_STEPS ?? 250);

test("tám phái đánh nhau ngẫu nhiên: sau mỗi nhịp, không gói tin nào nhắc tới thứ người nhận không được thấy", async () => {
  let seed = Number(process.env.SECRET_SEED ?? 11);
  const random = () => (seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0) / 2 ** 32;
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const seats: Seat[] = [];
  for (const sect of [...SECTS, "duong_mon", "mac_gia"] as const) seats.push(await join(`Người ${seats.length}`, sect));
  const run = <K extends CommandName>(seat: Seat, name: K, args: CommandArgs[K]) => {
    try {
      server.world.execute(seat.id, name, args);
      return true;
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      return false;
    }
  };
  for (const [leader, mates] of [[0, [2, 5]], [1, [7, 8]]] as const) {
    run(seats[leader]!, "guild.create", { name: `Bang ${leader}`, tag: `BH${leader}` });
    for (const mate of mates) run(seats[mate]!, "guild.join", { guild: seats[leader]!.player.guildId! });
  }

  const aim = (): Target => {
    const kind = pick(["stronghold", "army", "army", "cell", "structure", "node", "bandit"] as const);
    if (kind === "cell") return { kind, x: int(0, MAP_SIZE - 1), y: int(0, MAP_SIZE - 1) };
    if (kind === "stronghold") return { kind, id: pick(seats).id };
    const ids = kind === "army" ? [...game.state.armies.keys()] : [...game.state.objects.values()].filter((o) => (kind === "structure" ? o.kind === "tower" || o.kind === "trap" : o.kind === kind)).map((o) => o.id);
    return { kind, id: pick(ids) ?? "x" };
  };
  const seen = { ambush: 0, trap: 0, hidden: 0, revealed: 0 };
  let checked = 0;
  for (let step = 0; step < STEPS; step++) {
    for (let i = int(1, 4); i > 0; i--) {
      const seat = pick(seats);
      const { player } = seat;
      const mine = game.armiesOf(player.id);
      const near = { x: Math.round(player.x + int(-14, 14)), y: Math.round(player.y + int(-14, 14)) };
      const force: { heroes: Player["garrisonHero"][]; troops: Troops } = { heroes: [pick(SECT_HEROES[player.sect])], troops: { guard1: int(20, 500), swift1: int(0, 400), siege1: int(0, 50) } };
      const send = { heroes: force.heroes as CommandArgs["army.send"]["heroes"], troops: force.troops };
      player.troops = { guard1: 4_000, swift1: 4_000, siege1: 500 };
      if (player.sect === "duong_mon" && random() < 0.7) {
        const forest = cellsNear(near, 4).find((c) => game.land.groundAt(c.x, c.y) === Ground.forest);
        if (forest) run(seat, "army.send", { ...send, target: { kind: "cell", ...forest }, mode: "ambush" });
      } else if (player.sect === "mac_gia" && random() < 0.6) run(seat, "structure.build", { kind: pick(["trap", "trap", "tower"]), ...near });
      else if (random() < 0.12 && mine.length) run(seat, "army.recall", { army: pick(mine).id });
      else if (random() < 0.15 && mine.length) run(seat, "army.redirect", { army: pick(mine).id, target: aim(), mode: pick(["attack", "ambush"]) });
      else if (random() < 0.1) run(seat, "scout.send", { target: aim() });
      else if (random() < 0.05 && game.state.guilds.size) run(seat, pick(["guild.join", "guild.leave"]), { guild: pick([...game.state.guilds.keys()]) } as never);
      else if (random() < 0.08) run(seat, "rally.create", { ...send, target: aim(), waitSec: 120 });
      else run(seat, "army.send", { ...send, target: aim(), mode: pick(["attack", "attack", "gather"]) });
    }
    if (random() < 0.3) {
      const [x, y] = [int(0, MAP_SIZE - 1), int(0, MAP_SIZE - 1)];
      pick(seats).post(random() < 0.5 ? wholeMap : { t: "view.set", d: { x0: x, y0: y, x1: Math.min(MAP_SIZE - 1, x + 20), y1: Math.min(MAP_SIZE - 1, y + 20) } });
    }
    await Promise.all(seats.map((seat) => seat.settle()));
    for (const seat of seats) seat.raw.length = seat.messages.length = 0;
    skipped += int(1, 12) * 1_000;
    server.world.act(() => {});
    flush();
    // Chốt lại ngay lúc gửi: ai đang không được thấy gì.
    const secrets = [...game.state.armies.values(), ...game.state.objects.values()].filter(({ id }) => !game.canSee("", id));
    const forbidden = seats.map((seat) => secrets.filter(({ id }) => !game.canSee(seat.id, id)).map(({ id }) => id));
    seen.hidden += secrets.length;
    await Promise.all(seats.map((seat) => seat.settle()));
    seats.forEach((seat, i) => {
      // `gone` được nhắc tới thứ vừa biến khỏi mắt, vì trước đó người này đã thấy nó.
      const raw = seat.messages.filter((m) => m.t !== "pong").map((m) => JSON.stringify(m.t === "see" ? { ...m, d: { ...m.d, gone: [] } } : m));
      for (const id of forbidden[i]!) expect(mentions(raw, id), `bước ${step}, ${seat.player.name} (${seat.player.sect})`).toEqual([]);
      checked += forbidden[i]!.length;
      for (const message of seat.messages) {
        if (message.t === "effects") for (const { kind } of message.d.list) if (kind === "ambush" || kind === "trap") seen[kind]++;
        if (message.t === "see") seen.revealed += [...(message.d.armies ?? []), ...(message.d.objects ?? [])].filter((x) => "hidden" in x || ("kind" in x && x.kind === "trap")).length;
      }
    });
  }
  if (process.env.SECRET_STEPS) console.log({ ...seen, checked, hours: game.now / 3_600_000 });
  // Bài này chỉ có nghĩa nếu thật sự có quân nấp, bẫy, và có người được thấy chúng.
  expect(checked).toBeGreaterThan(STEPS);
  for (const [what, times] of Object.entries(seen)) expect(times, what).toBeGreaterThan(0);
}, 600_000);
