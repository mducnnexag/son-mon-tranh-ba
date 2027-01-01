/**
 * Quân đang nấp và bẫy của người khác bang: người chơi mở công cụ trình duyệt là đọc được mọi gói tin, nên các bài ở đây
 * đọc nguyên văn từng byte đã gửi chứ không chỉ xem các trường đã biết.
 */
import type { ArmyView, MapObject } from "@smtb/protocol";
import { positionAt, type Army, type Structure } from "@smtb/sim";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RateLimit } from "../src/rate-limit.ts";
import { covers, hideDestination, toRange } from "../src/sight.ts";
import type { FakeGame } from "./fake-game.ts";
import { TestServer, type TestClient } from "./helpers.ts";

let server: TestServer;
let game: FakeGame;
beforeEach(async () => {
  server = await TestServer.start();
  ({ game } = server);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await server.stop();
});

type Player = TestClient & { id: string };
const view = (x0: number, y0: number, x1: number, y1: number) => ({ t: "view.set", d: { x0, y0, x1, y1 } });
const wholeMap = view(0, 0, 255, 255);

/** Hết một nhịp: gửi cho mọi người phần đã gộp. */
function tick(): void {
  server.world.act(() => {});
  server.world.onTick();
}
function joinGuild(...players: Player[]): void {
  const members = players.map(({ id }) => ({ id, role: "member" as const, joinedAt: 0 }));
  game.state.guilds.set("g1", { id: "g1", name: "Bang", tag: "BBB", createdAt: 0, members, defense: null, defenseReadyAt: 0 });
  for (const { id } of players) {
    game.state.players.get(id)!.guildId = "g1";
    game.touch(id, "guildId");
  }
}
const trap = (id: string, owner: string, x: number, y: number, seenBy?: string[]): Structure => ({ id, kind: "trap", owner, x, y, readyAt: 0, expiresAt: 1e9, ...(seenBy && { seenBy }) });
/** Mọi thứ đã nhận từ trước tới giờ. */
const everything = (client: TestClient): string => client.raw.join("\n");

test("người ngoài không nhận được một chữ nào về quân nấp và bẫy, qua mọi đường", async () => {
  const [owner, friend, stranger, loner] = [await server.join("Chủ Quân"), await server.join("Đồng Bang"), await server.join("Người Lạ"), await server.join("Kẻ Đuổi")];
  const comrade = await server.join("Bạn Kẻ Đuổi");
  joinGuild(owner, friend);
  game.state.guilds.set("g2", { id: "g2", name: "Bang Hai", tag: "HAI", createdAt: 0, members: [], defense: null, defenseReadyAt: 0 });
  for (const { id } of [loner, comrade]) game.state.players.get(id)!.guildId = "g2";
  stranger.post(view(0, 0, 31, 31));
  for (const client of [friend, comrade]) client.post(wholeMap);
  await Promise.all([stranger, friend, comrade].map((c) => c.settle()));

  // Xuất hiện trong nhịp, và trong lúc xử lý lệnh của chính người lạ.
  game.putArmy({ id: "BIMAT-quan", owner: owner.id, state: "ambush", mode: "ambush", path: [[10, 10]] });
  game.putObject(trap("BIMAT-bay", owner.id, 12, 12));
  await stranger.command("train.cancel", {});
  tick();
  // Người lạ đổi vùng nhìn: đi xa, trở lại, rồi xem cả bản đồ.
  for (const range of [view(200, 200, 255, 255), view(0, 0, 31, 31), wholeMap]) {
    stranger.post(range);
    await stranger.settle();
  }
  // Giao tranh và hiệu ứng có nhắc tới đạo đang nấp.
  const at = { x: 10, y: 10 };
  game.out.fights.push({ unit: ["BIMAT-quan", 900, 10, 5, 0, 0], ...at }, { unit: ["khác", 900, 10, 5, 0, 0], ...at });
  game.out.effects.push(
    { effect: { kind: "signature", unit: "khác", hero: "lao_thiet", ...at, hits: [{ unit: "BIMAT-quan", lost: 3 }, { unit: "khác-nữa", lost: 4 }], healed: [{ unit: "BIMAT-quan", count: 2 }] }, ...at },
    { effect: { kind: "signature", unit: "BIMAT-quan", hero: "lao_thiet", ...at, hits: [] }, ...at },
    { effect: { kind: "duel", ...at, a: { unit: "BIMAT-quan", hero: "lao_thiet", stance: "attack" }, b: { unit: "khác", hero: "lao_thiet", stance: "break" }, winner: "BIMAT-quan" }, ...at },
    { effect: { kind: "battle_end", ...at, winner: "BIMAT-quan" }, ...at },
  );
  // Một đạo đuổi theo nó từ trước: đồng bang của kẻ đuổi thấy đích đến của đạo ấy.
  game.putArmy({ id: "duoi-theo", owner: loner.id, path: [[40, 10], [10, 10]], start: game.now, target: { kind: "army", id: "BIMAT-quan" } });
  tick();
  // Đổi quân số, hàng hóa; rồi bẫy và quân biến mất.
  game.putArmy({ id: "BIMAT-quan", troops: { guard1: 77 } });
  tick();
  await stranger.command("train.cancel", {});
  game.state.objects.delete("BIMAT-bay");
  game.out.removed.objects.push("BIMAT-bay");
  game.removeArmy("BIMAT-quan");
  tick();

  await Promise.all([friend, stranger, loner, comrade].map((c) => c.settle()));
  for (const client of [stranger, loner, comrade]) expect(everything(client)).not.toContain("BIMAT");
  // Nhưng những gì không bí mật thì vẫn tới.
  expect((await stranger.next("fight")).d.units).toEqual([["khác", 900, 10, 5, 0, 0]]);
  expect((await stranger.next("effects")).d.list).toEqual([
    { kind: "signature", unit: "khác", hero: "lao_thiet", ...at, hits: [{ unit: "khác-nữa", lost: 4 }], healed: [] },
    { kind: "battle_end", ...at, winner: null },
  ]);
  expect((await comrade.next("see", (m) => !!m.d.armies)).d.armies).toMatchObject([{ id: "duoi-theo", own: { target: null } }]);
  // Đồng bang thì thấy cả hai, rồi được báo là đã mất.
  const seen = (await friend.next("see")).d;
  expect(seen).toMatchObject({ armies: [{ id: "BIMAT-quan", hidden: true, own: {} }], objects: [{ id: "BIMAT-bay", kind: "trap" }] });
  expect((await friend.next("see", (m) => !!m.d.gone)).d.gone!.sort()).toEqual(["BIMAT-bay", "BIMAT-quan"]);
});

test("từ thấy sang không thấy thì nhận `gone`, từ không thấy sang thấy thì nhận đầy đủ", async () => {
  const [owner, stranger] = [await server.join("Chủ Quân"), await server.join("Người Lạ")];
  stranger.post(wholeMap);
  await stranger.settle();
  const see = async () => {
    tick();
    await stranger.settle();
    return stranger.messages.splice(0).flatMap((m) => (m.t === "see" ? [m.d] : []));
  };
  game.putArmy({ id: "a1", owner: owner.id, path: [[5, 5], [9, 9]], start: game.now, speed: 0.1 });
  expect(await see()).toMatchObject([{ armies: [{ id: "a1", state: "march" }] }]);
  game.putArmy({ id: "a1", state: "ambush", path: [[9, 9]] });
  expect(await see()).toEqual([{ gone: ["a1"] }]);
  expect(await see()).toEqual([]);

  // Người lạ cử đạo tinh mắt tới gần: lõi ghi vào `seenBy`. Dù lõi quên báo thì máy chủ vẫn phải nhận ra.
  Object.assign(game.state.armies.get("a1")!, { seenBy: [stranger.id] });
  const [found] = await see();
  expect(found!.armies).toMatchObject([{ id: "a1", state: "ambush", hidden: true, path: [[9, 9]] }]);
  expect(found!.armies![0]).not.toHaveProperty("own");
  delete game.state.armies.get("a1")!.seenBy;
  expect(await see()).toEqual([{ gone: ["a1"] }]);

  // Xông ra đánh: ai cũng thấy, và thấy cả hiệu ứng.
  game.putArmy({ id: "a1", state: "fight", mode: "attack" });
  game.out.effects.push({ effect: { kind: "ambush", x: 9, y: 9, unit: "a1", target: "a2" }, x: 9, y: 9 });
  tick();
  expect((await stranger.next("see")).d.armies).toMatchObject([{ id: "a1", state: "fight" }]);
  expect((await stranger.next("effects")).d.list).toEqual([{ kind: "ambush", x: 9, y: 9, unit: "a1", target: "a2" }]);

  // Vào bang của chủ bẫy thì thấy bẫy, rời bang thì thôi.
  game.putObject(trap("t1", owner.id, 20, 20));
  expect(await see()).toEqual([]);
  joinGuild(owner, stranger);
  expect((await see()).flatMap((d) => d.objects ?? [])).toMatchObject([{ id: "t1" }]);
  game.state.players.get(stranger.id)!.guildId = null;
  expect((await see()).flatMap((d) => d.gone ?? [])).toEqual(["t1"]);
});

test("đạo vừa đánh xong đã nấp ngay trong cùng một nhịp thì phần đang chờ gửi cũng bị bỏ", async () => {
  const [owner, stranger] = [await server.join("Chủ Quân"), await server.join("Người Lạ")];
  stranger.post(wholeMap);
  await stranger.settle();
  const at = { x: 9, y: 9 };
  game.putArmy({ id: "BIMAT", owner: owner.id, state: "fight", path: [[9, 9]] });
  game.out.fights.push({ unit: ["BIMAT", 900, 10, 5, 0, 0], ...at });
  game.out.effects.push({ effect: { kind: "battle_end", ...at, winner: "BIMAT" }, ...at });
  server.world.act(() => {});
  game.putArmy({ id: "BIMAT", state: "ambush" });
  tick();
  await stranger.settle();
  expect(everything(stranger)).not.toContain("BIMAT");
  expect((await stranger.next("effects")).d.list).toEqual([{ kind: "battle_end", ...at, winner: null }]);
});

test("một thứ trên bản đồ hỏng thì không ai thấy nó, còn lại vẫn chạy", async () => {
  const c = await server.join("Người Lạ");
  c.post(wholeMap);
  game.putArmy({ id: "lành", owner: null, path: [[5, 5]] });
  game.putArmy({ id: "hỏng", owner: null, path: [] });
  tick();
  expect((await c.next("see")).d.armies!.map((a) => a.id)).toEqual(["lành"]);
  expect(await c.command("train.cancel", {})).toMatchObject({ t: "ok" });
});

/** Bản đồ mà một trình duyệt dựng được từ các gói tin. */
class Atlas {
  readonly armies = new Map<string, ArmyView>();
  readonly objects = new Map<string, MapObject>();
  #read = 0;
  read(client: TestClient): void {
    for (const message of client.messages.slice(this.#read)) {
      if (message.t !== "see") continue;
      for (const army of message.d.armies ?? []) this.armies.set(army.id, army);
      for (const object of message.d.objects ?? []) this.objects.set(object.id, object);
      for (const id of message.d.gone ?? []) {
        // Báo mất một thứ chưa từng thấy cũng là để lộ rằng nó có ở đó.
        expect(this.armies.delete(id) || this.objects.delete(id), `"gone" nhắc tới ${id} mà người này chưa từng thấy`).toBe(true);
      }
    }
    this.#read = client.messages.length;
  }
}

test("chơi ngẫu nhiên: trình duyệt luôn biết đúng những gì được biết, không hơn không kém", async () => {
  // Bài này bấm nhanh hơn người thật nhiều.
  vi.spyOn(RateLimit.prototype, "take").mockReturnValue(true);
  let seed = 7;
  const random = () => (seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0) / 2 ** 32;
  const int = (max: number) => Math.floor(random() * max);
  const pick = <T>(list: readonly T[]): T => list[int(list.length)]!;
  const clients: Player[] = [];
  for (const name of ["Một", "Hai", "Ba", "Bốn", "Năm"]) clients.push(await server.join(name));
  const players = clients.map(({ id }) => game.state.players.get(id)! as unknown as { id: string; guildId: string | null; incoming: string[] });
  const atlases = clients.map(() => new Atlas());
  const ranges = clients.map(() => null as ReturnType<typeof toRange> | null);
  for (const id of ["g1", "g2"]) game.state.guilds.set(id, { id, name: id, tag: id, createdAt: 0, members: [], defense: null, defenseReadyAt: 0 });
  const cell = (): [number, number] => [int(256), int(256)];
  const watchers = () => (random() < 0.4 ? { seenBy: [pick([...players.map((p) => p.id), "g1", "g2"])] } : {});

  for (let step = 0; step < 400; step++) {
    // Bài này cầm lái thời gian, chạy trước đồng hồ thật, để biết chính xác từng đạo đang ở đâu.
    const now = game.now + 1_000 + int(20_000);
    game.state.world.now = now;
    for (let change = int(4); change >= 0; change--) {
      const id = `a${int(14)}`;
      const army = game.state.armies.get(id);
      switch (int(8)) {
        case 0:
          if (army) game.removeArmy(id);
          break;
        case 1:
          // Nấp, và có thể bị ai đó nhận ra.
          game.putArmy({ id, state: "ambush", path: [cell()], seenBy: [], ...watchers() } as Partial<Army> & { id: string });
          break;
        case 2:
          game.putObject({ ...trap(`t${int(8)}`, pick(players).id, ...cell()), ...watchers() });
          break;
        case 3: {
          const gone = `t${int(8)}`;
          if (game.state.objects.delete(gone)) game.out.removed.objects.push(gone);
          break;
        }
        case 4: {
          // Vào bang, rời bang. Lõi báo lại quân của người đó, như `guilds.ts`.
          const player = pick(players);
          player.guildId = pick(["g1", "g2", null]);
          game.touch(player.id, "guildId");
          for (const a of game.state.armies.values()) if (a.owner === player.id) game.out.armies.add(a.id);
          break;
        }
        case 5: {
          const player = pick(players);
          player.incoming = [...game.state.armies.keys()].filter(() => random() < 0.2);
          game.touch(player.id, "incoming");
          break;
        }
        default:
          game.putArmy({
            id,
            owner: army ? army.owner : pick([...players.map((p) => p.id), null]),
            state: pick(["march", "return", "fight"]),
            path: Array.from({ length: 1 + int(4) }, cell),
            start: now,
            speed: 0.2 + random() * 3,
            troops: { guard1: int(900) },
            target: pick([{ kind: "army", id: `a${int(14)}` }, { kind: "structure", id: `t${int(8)}` }, { kind: "cell", x: 1, y: 1 }]),
            ...(random() < 0.2 && { parts: [{ player: pick(players).id, heroes: [], troops: {} }] }),
          });
      }
    }
    // Lõi đổi gì thì máy chủ biết ngay, như sau mỗi lệnh.
    server.world.act(() => {});
    if (random() < 0.5) {
      const mover = int(clients.length);
      const [x, y] = cell();
      const range = { x0: x, y0: y, x1: Math.min(255, x + int(90)), y1: Math.min(255, y + int(90)) };
      clients[mover]!.post({ t: "view.set", d: range });
      await clients[mover]!.settle();
      ranges[mover] = toRange(range);
    }
    if (random() < 0.3) await pick(clients).command("train.cancel", {});
    tick();
    await Promise.all(clients.map((c) => c.settle()));

    clients.forEach((client, i) => {
      const atlas = atlases[i]!;
      atlas.read(client);
      const me = players[i]!;
      const where = `bước ${step}, người ${i}`;
      const expected = [...game.state.armies.values()].filter((army) => {
        const mine = army.owner === me.id || army.parts?.some((part) => part.player === me.id);
        const at = positionAt(army, now);
        return game.canSee(me.id, army.id) && (mine || covers(ranges[i]!, at.x, at.y) || me.incoming?.includes(army.id));
      });
      expect([...atlas.armies.keys()].sort(), where).toEqual(expected.map((a) => a.id).sort());
      for (const army of expected) {
        const known = atlas.armies.get(army.id)!;
        const mine = army.owner === me.id || army.parts?.some((part) => part.player === me.id);
        const ally = army.owner !== null && me.guildId !== null && game.state.players.get(army.owner)!.guildId === me.guildId;
        const full = game.armyView(army.id);
        if (mine || ally) {
          const { target } = full.own!;
          // Đích đến có thể vừa nấp sau lần gửi trước, lúc đó người này đã biết mã ấy rồi.
          expect({ ...known, own: { ...known.own, target: known.own!.target && target } }, where).toEqual({ ...full, own: { ...full.own, target: known.own!.target && target } });
        } else {
          expect(known, where).not.toHaveProperty("own");
          // Chỗ đứng tính ra phải đúng, và không thấy trước quá một phút.
          expect(positionAt(known, now), where).toMatchObject({ x: expect.closeTo(positionAt(army, now).x, 1), y: expect.closeTo(positionAt(army, now).y, 1) });
          expect(known.path.length, where).toBeLessThanOrEqual(hideDestination(full, now).view.path.length);
          expect(known.state, where).toBe(army.state);
        }
      }
      const objects = [...game.state.objects.values()].filter((o) => covers(ranges[i]!, o.x, o.y) && game.canSee(me.id, o.id));
      expect([...atlas.objects.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), where).toEqual(objects.map((o) => game.objectView(o.id)).sort((a: MapObject, b: MapObject) => (a.id < b.id ? -1 : 1)));
    });
  }
}, 60_000);
