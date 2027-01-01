import { chat as chatConfig, net as config } from "@smtb/config";
import { CloseCode, PROTOCOL_VERSION } from "@smtb/protocol";
import { GameError } from "@smtb/sim";
import { afterEach, beforeEach, expect, test } from "vitest";
import { TestClient, TestServer } from "./helpers.ts";

let server: TestServer;
beforeEach(async () => {
  server = await TestServer.start();
});
afterEach(() => server.stop());

const open = (path = "/ws", headers: Record<string, string> = {}) => new TestClient(server.port, { path, headers });
const hello = (v: number = PROTOCOL_VERSION) => JSON.stringify({ t: "hello", d: { v } });
const ping = JSON.stringify({ t: "ping", d: { sentAt: 7 } });
const view = (x0: number, y0: number, x1: number, y1: number) => ({ t: "view.set", d: { x0, y0, x1, y1 } });

// ───────────── Vào game ─────────────

test("chào thì nhận toàn bộ trạng thái, ping thì nhận giờ", async () => {
  const { id, cookie } = await server.register("Lâm Phong");
  await server.register("Bạch Vân");
  const c = open("/ws", { cookie });
  await c.opened;
  c.post(hello());
  const { d } = await c.next("welcome");
  expect(d).toMatchObject({ world: { seed: 42, mapSize: 256 }, clock: { running: true }, me: { id, name: "Lâm Phong" }, guild: null, guilds: [], reports: [], chat: [] });
  // Chưa thấy trạm nào trên bản đồ thì vẫn phải chọn được chỗ giao hàng.
  expect(d.posts).toEqual([...server.game.state.objects.values()].filter((o) => o.kind === "post"));
  expect(d.activity.contest.board).toBe("gather");
  expect(d.strongholds.map((s) => s.name)).toEqual(["Lâm Phong", "Bạch Vân"]);
  c.post(ping);
  const pong = await c.next("pong");
  expect(pong.d.sentAt).toBe(7);
  expect(pong.d.clock.worldMs).toBeGreaterThanOrEqual(5_000);
  expect(server.gateway.online).toBe(1);
});

test.each([
  ["sai phiên bản", hello(999), "version_mismatch", CloseCode.versionMismatch],
  ["chưa đăng nhập", hello(), "unauthorized", CloseCode.unauthorized],
  ["chưa chào đã gửi lệnh", ping, "hello_required", CloseCode.helloRequired],
  ["tin hỏng", "{{{", "bad_message", CloseCode.badMessage],
])("từ chối: %s", async (_name, raw, code, closeCode) => {
  const c = open();
  await c.opened;
  c.post(raw);
  expect(await c.closed).toBe(closeCode);
  expect(c.messages).toEqual([{ t: "error", d: { code } }]);
  expect(server.gateway.online).toBe(0);
});

test("cookie giả thì coi như chưa đăng nhập", async () => {
  const c = open("/ws", { cookie: "smtb_session=bịa-đặt".normalize("NFD").replace(/[^\x20-\x7e]/g, "") });
  await c.opened;
  c.post(hello());
  expect(await c.closed).toBe(CloseCode.unauthorized);
});

test("mở game ở nơi khác thì kết nối cũ bị đóng", async () => {
  const { cookie } = await server.register("Lâm Phong");
  const first = await server.connect(cookie);
  const second = await server.connect(cookie);
  expect(await first.closed).toBe(CloseCode.replaced);
  expect(server.gateway.online).toBe(1);
  expect(await second.command("train.cancel", {})).toMatchObject({ t: "ok" });
});

test("đăng xuất thì kết nối của phiên đó bị đóng", async () => {
  const { cookie } = await server.register("Lâm Phong");
  const c = await server.connect(cookie);
  await server.request("/api/logout", {}, { cookie });
  expect(await c.closed).toBe(CloseCode.unauthorized);
});

test("từ chối tin nhị phân và tin quá lớn", async () => {
  const binary = open();
  await binary.opened;
  binary.post(Buffer.from(hello()));
  expect(await binary.closed).toBe(CloseCode.badMessage);

  const huge = open();
  await huge.opened;
  huge.post("x".repeat(config.maxMessageBytes + 1));
  expect(await huge.closed).toBe(1009);
});

test("trang web khác tên miền không mở được kết nối", async () => {
  await expect(open("/ws", { origin: "https://ke-xau.example" }).opened).rejects.toThrow("403");
  await expect(open("/ws", { origin: "khong-phai-url" }).opened).rejects.toThrow("403");
  await expect(open("/khac").opened).rejects.toThrow("404");
  await open("/ws", { origin: `http://127.0.0.1:${server.port}` }).opened;
});

// ───────────── Lệnh ─────────────

test("gửi dồn dập thì lệnh bị từ chối rồi kết nối bị ngắt, nối lại cũng không được thêm lượt", async () => {
  const { cookie } = await server.register("Lâm Phong");
  const c = await server.connect(cookie);
  for (let i = 0; i < 100; i++) c.post({ t: "train.cancel", id: `c${i}`, d: {} });
  expect(await c.closed).toBe(CloseCode.rateLimited);
  const count = (t: string) => c.messages.filter((m) => m.t === t).length;
  expect(count("ok")).toBeGreaterThanOrEqual(config.commandBurst - 1);
  expect(count("ok")).toBeLessThan(config.commandBurst + 5);
  expect(c.messages).toContainEqual(expect.objectContaining({ t: "fail", d: { code: "rate_limited" } }));

  const again = await server.connect(cookie);
  expect(await again.command("train.cancel", {})).toMatchObject({ t: "fail", d: { code: "rate_limited" } });
});

test("lệnh đúng thì nhận kết quả, lệnh bị từ chối thì nhận mã lỗi, lõi hỏng thì báo lỗi chung", async () => {
  const c = await server.join("Lâm Phong");
  server.game.onExecute = (_player, name) => {
    if (name === "army.send") return { army: "a1" };
    if (name === "train.start") throw new GameError("not_enough_resources");
    throw new TypeError("lõi hỏng");
  };
  const send = { heroes: ["lao_thiet" as const], troops: { guard1: 10 }, target: { kind: "cell" as const, x: 1, y: 1 }, mode: "attack" as const };
  expect(await c.command("army.send", send)).toMatchObject({ t: "ok", d: { army: "a1" } });
  expect(await c.command("train.start", { troop: "guard1", count: 1 })).toMatchObject({ t: "fail", d: { code: "not_enough_resources" } });
  expect(await c.command("train.cancel", {})).toMatchObject({ t: "fail", d: { code: "unknown" } });
  expect(await c.command("army.send", send)).toMatchObject({ t: "ok" });
});

test("lệnh gửi lại cùng mã thì nhận kết quả cũ, kể cả sau khi nối lại", async () => {
  const { cookie } = await server.register("Lâm Phong");
  let turn = 0;
  server.game.onExecute = () => ({ army: `a${++turn}` });
  const args = { heroes: ["lao_thiet" as const], troops: {}, target: { kind: "cell" as const, x: 1, y: 1 }, mode: "attack" as const };
  const c = await server.connect(cookie);
  const first = await c.command("army.send", args, "x-1");
  expect(await c.command("army.send", args, "x-1")).toEqual(first);
  c.socket.terminate();
  await c.closed;
  const again = await server.connect(cookie);
  expect(await again.command("army.send", args, "x-1")).toEqual(first);
  expect(await again.command("army.send", args, "x-2")).toMatchObject({ d: { army: "a2" } });
  expect(server.game.executed).toHaveLength(2);
});

test("mã lệnh của người này không lẫn với người khác", async () => {
  const [a, b] = [await server.join("Lâm Phong"), await server.join("Bạch Vân")];
  server.game.onExecute = (player) => ({ army: player });
  const args = { heroes: ["lao_thiet" as const], troops: {}, target: { kind: "cell" as const, x: 1, y: 1 }, mode: "attack" as const };
  expect(await a.command("army.send", args, "trùng")).toMatchObject({ d: { army: a.id } });
  expect(await b.command("army.send", args, "trùng")).toMatchObject({ d: { army: b.id } });
});

test("giờ thế giới dừng thì báo cho mọi người, lệnh trả `paused` và gửi lại được sau đó", async () => {
  const c = await server.join("Lâm Phong");
  await server.world.stop();
  expect((await c.next("clock")).d.running).toBe(false);
  expect(await c.command("train.cancel", {}, "x")).toMatchObject({ t: "fail", d: { code: "paused" } });
  expect(await c.command("chat.send", { channel: "world", text: "alo" })).toMatchObject({ d: { code: "paused" } });
  server.world.start();
  expect(await c.command("train.cancel", {}, "x")).toMatchObject({ t: "ok" });
});

test("lỗi khi phục vụ một người không kéo theo người khác", async () => {
  const [a, b] = [await server.join("Lâm Phong"), await server.join("Bạch Vân")];
  // Trạng thái hỏng: thuộc một bang không tồn tại.
  server.game.state.players.get(a.id)!.guildId = "ma";
  server.game.touch(a.id, "guildId");
  expect(await a.closed).toBe(1011);
  expect(await b.command("train.cancel", {})).toMatchObject({ t: "ok" });
});

test("chuỗi mà cơ sở dữ liệu không lưu được thì bị chặn ở cửa", async () => {
  for (const text of ["\\u0000", "\\ud800"]) {
    const c = await server.join(text === "\\u0000" ? "Một" : "Hai");
    c.post(`{"t":"guild.create","id":"1","d":{"name":"Bang ${text}","tag":"ABC"}}`);
    expect(await c.closed).toBe(CloseCode.badMessage);
  }
  expect(server.game.executed).toEqual([]);
});

// ───────────── Gửi thay đổi ─────────────

test("người ra lệnh thấy thay đổi trước câu trả lời, và chỉ nhận phần thật sự đổi", async () => {
  const c = await server.join("Lâm Phong");
  const other = await server.join("Bạch Vân");
  server.game.onExecute = (player) => {
    (server.game.state.players.get(player) as { power?: number }).power = 99;
    server.game.touch(player, "power", "name");
    return null;
  };
  c.messages.length = 0;
  await c.command("train.cancel", {});
  expect(c.messages.slice(0, 2)).toEqual([
    { t: "me", d: { power: 99 } },
    { t: "strongholds", d: { set: expect.arrayContaining([expect.objectContaining({ id: c.id, power: 99 })]), gone: [] } },
  ]);
  // Người khác nhận ở nhịp sau, và không nhận phần `me` của người khác.
  await other.next("strongholds", (m) => m.d.set!.some((s) => s.power === 99));
  expect(other.messages.some((m) => m.t === "me")).toBe(false);
});

test("đổi `res` thì luôn kèm `resAt`", async () => {
  const c = await server.join("Lâm Phong");
  server.game.onExecute = (player) => {
    Object.assign(server.game.state.players.get(player)!, { res: { food: 1 }, resAt: 77 });
    server.game.touch(player, "res");
    return null;
  };
  await c.command("train.cancel", {});
  expect((await c.next("me")).d).toEqual({ res: { food: 1 }, resAt: 77 });
});

test("vật trên bản đồ chỉ gửi khi ở trong vùng nhìn, nới thêm một mảnh", async () => {
  const c = await server.join("Lâm Phong");
  const { game } = server;
  const post = (id: string, x: number, y: number) => game.putObject({ id, kind: "post", x, y });
  post("gần", 10, 10);
  post("kề", 63, 10);
  post("xa", 64, 10);
  c.post(view(0, 0, 31, 31));
  const see = await c.next("see");
  expect(see.d.objects?.map((o) => o.id)).toEqual(["gần", "kề"]);

  c.post(view(64, 0, 95, 31));
  const moved = await c.next("see");
  expect(moved.d).toEqual({ objects: [expect.objectContaining({ id: "xa" })], gone: ["gần"] });

  game.state.objects.delete("xa");
  game.out.removed.objects.push("xa");
  expect((await c.next("see")).d).toEqual({ gone: ["xa"] });
});

test("đạo quân đi vào rồi ra khỏi vùng nhìn", async () => {
  const c = await server.join("Lâm Phong");
  const { game } = server;
  c.post(view(0, 0, 31, 31));
  // 40 ô mỗi giây: đi qua mép vùng nhìn (x = 64) trong vài nhịp.
  game.putArmy({ id: "a1", owner: null, path: [[250, 5], [0, 5], [250, 5]], start: game.now, speed: 80 });
  expect((await c.next("see", (m) => !!m.d.armies)).d.armies![0]!.id).toBe("a1");
  expect((await c.next("see", (m) => !!m.d.gone)).d).toEqual({ gone: ["a1"] });
}, 10_000);

test("đạo của mình và đạo đã được báo là nhắm vào mình luôn được gửi, dù chưa nhìn tới", async () => {
  const c = await server.join("Lâm Phong");
  const foe = await server.join("Bạch Vân");
  const { game } = server;
  game.putArmy({ id: "của-mình", owner: c.id, path: [[200, 200]] });
  game.putArmy({ id: "lén-tới", owner: foe.id, path: [[200, 200]], target: { kind: "stronghold", id: c.id } });
  game.putArmy({ id: "người-dưng", owner: foe.id, path: [[200, 200]] });
  expect((await c.next("see")).d.armies!.map((a) => a.id)).toEqual(["của-mình"]);
  // Lõi báo trễ cho tới khi trinh sát phát hiện. Trước đó máy chủ không được để lộ.
  Object.assign(game.state.players.get(c.id)!, { incoming: ["lén-tới"] });
  game.touch(c.id, "incoming");
  expect((await c.next("see")).d.armies!.map((a) => a.id)).toEqual(["lén-tới"]);
});

test("KHÔNG lộ quân số, hàng mang theo và đích đến của đạo người khác", async () => {
  const c = await server.join("Lâm Phong");
  const foe = await server.join("Bạch Vân");
  const { game } = server;
  c.post(view(0, 0, 255, 255));
  foe.post(view(0, 0, 255, 255));
  // 1.000 ô đường, mỗi phút đi 60 ô.
  const path: [number, number][] = [[10, 10], [30, 10], [30, 200]];
  game.putArmy({ id: "a1", owner: foe.id, path, start: game.now, speed: 1, troops: { guard1: 4_321 }, target: { kind: "stronghold", id: c.id } });

  const mine = (await foe.next("see", (m) => !!m.d.armies)).d.armies![0]!;
  expect(mine.own).toMatchObject({ troops: { guard1: 4_321 }, target: { id: c.id } });
  expect(mine.path).toEqual(path);

  const theirs = (await c.next("see", (m) => !!m.d.armies)).d.armies![0]!;
  expect(theirs).not.toHaveProperty("own");
  expect(theirs.path.slice(0, 2)).toEqual(path.slice(0, 2));
  // Điểm cuối chỉ là chỗ đạo quân sẽ tới sau một phút, không phải đích.
  expect(theirs.path).toHaveLength(3);
  expect(theirs.path[2]![1]).toBeGreaterThan(45);
  expect(theirs.path[2]![1]).toBeLessThan(55);

  // Quân số đổi thì chủ nhận bản mới, người ngoài không nhận gì.
  game.putArmy({ id: "a1", troops: { guard1: 4_000 } });
  await foe.next("see");
  await c.settle();
  expect(JSON.stringify(c.messages)).not.toContain("a1");
  expect(JSON.stringify(c.messages)).not.toMatch(/4321|4000/);
});

test("người cùng bang thấy chi tiết quân của nhau, rời bang thì thôi", async () => {
  const [a, b] = [await server.join("Lâm Phong"), await server.join("Bạch Vân")];
  const { game } = server;
  const members = [a.id, b.id].map((id) => ({ id, role: "member" as const, joinedAt: 0 }));
  game.state.guilds.set("g1", { id: "g1", name: "Bang", tag: "BBB", createdAt: 0, members, defense: null, defenseReadyAt: 0 });
  for (const id of [a.id, b.id]) {
    game.state.players.get(id)!.guildId = "g1";
    game.touch(id, "guildId");
  }
  game.out.guilds.add("g1");
  expect((await a.next("guild")).d!.roster.map((m) => m.online)).toEqual([true, true]);
  a.post(view(0, 0, 255, 255));
  game.putArmy({ id: "a1", owner: b.id, troops: { guard1: 5 } });
  expect((await a.next("see")).d.armies![0]!.own!.troops).toEqual({ guard1: 5 });

  game.state.players.get(a.id)!.guildId = null;
  game.touch(a.id, "guildId");
  expect((await a.next("guild")).d).toBeNull();
  expect((await a.next("see")).d.armies![0]).not.toHaveProperty("own");
});

test("giao tranh và hiệu ứng lọc theo vùng nhìn", async () => {
  const c = await server.join("Lâm Phong");
  const { out } = server.game;
  c.post(view(0, 0, 31, 31));
  await c.settle();
  out.fights.push({ unit: ["gần", 500, 10, 3, 0, 1], x: 5, y: 5 }, { unit: ["xa", 500, 10, 3, 0, 0], x: 200, y: 200 }, { unit: [c.id, 900, 1, 0, 2, 0], x: 200, y: 200 });
  out.effects.push({ effect: { kind: "battle_start", x: 5, y: 5 }, x: 5, y: 5 }, { effect: { kind: "battle_start", x: 200, y: 200 }, x: 200, y: 200 });
  expect((await c.next("fight")).d.units).toEqual([["gần", 500, 10, 3, 0, 1], [c.id, 900, 1, 0, 2, 0]]);
  expect((await c.next("effects")).d.list).toEqual([{ kind: "battle_start", x: 5, y: 5 }]);
});

test("chiến báo và thông báo chỉ tới đúng người, chiến báo đọc rồi thì nhớ", async () => {
  const { id, cookie } = await server.register("Lâm Phong");
  const a = await server.connect(cookie);
  const b = await server.join("Bạch Vân");
  const { out } = server.game;
  out.reports.push({ player: id, body: { kind: "scouted", byName: "Ai đó" } });
  out.notices.push({ player: id, notice: { code: "train_done" } }, { player: "all", notice: { code: "boss_here" } });
  const report = (await a.next("report")).d;
  expect(report).toMatchObject({ kind: "scouted", read: false });
  expect(report).not.toHaveProperty("player");
  expect((await a.next("notice")).d.code).toBe("train_done");
  expect((await b.next("notice")).d.code).toBe("boss_here");
  await b.settle();
  expect(b.messages.some((m) => m.t === "report" || m.t === "notice")).toBe(false);

  // Người khác không đánh dấu hộ được.
  await b.command("report.read", { ids: [report.id] });
  expect(server.world.reports.list(id)[0]!.read).toBe(false);
  await a.command("report.read", { ids: [report.id] });
  a.socket.close();
  const again = new TestClient(server.port, { headers: { cookie } });
  await again.opened;
  again.post(hello());
  expect((await again.next("welcome")).d.reports).toEqual([{ ...report, read: true }]);
});

// ───────────── Trò chuyện ─────────────

test("chat tới mọi người trừ người đã chặn, có giới hạn nhịp và cấm chat", async () => {
  const [a, b, c] = [await server.join("Lâm Phong"), await server.join("Bạch Vân"), await server.join("Ô Thạch")];
  server.game.state.players.get(c.id)!.blocked.push(a.id);
  expect(await a.command("chat.send", { channel: "world", text: "Chào\u202e <b>cả nhà</b>" })).toMatchObject({ t: "ok", d: null });
  const message = (await b.next("chat")).d;
  expect(message).toMatchObject({ channel: "world", from: a.id, name: "Lâm Phong", text: "Chào <b>cả nhà</b>" });
  expect(await a.next("chat")).toMatchObject({ d: message });
  await c.settle();
  expect(c.messages.some((m) => m.t === "chat")).toBe(false);

  expect(await a.command("chat.send", { channel: "world", text: "nữa" })).toMatchObject({ d: { code: "too_fast" } });
  expect(await b.command("chat.send", { channel: "guild", text: "ai đó" })).toMatchObject({ d: { code: "not_in_guild" } });
  server.world.chat.mute(b.id, Date.now() + 60_000);
  expect(await b.command("chat.send", { channel: "world", text: "a" })).toMatchObject({ d: { code: "muted" } });
});

test("tin trong bang chỉ người trong bang thấy, người vào sau thấy lịch sử", async () => {
  const [a, b] = [await server.join("Lâm Phong"), await server.join("Bạch Vân")];
  const { game } = server;
  game.state.guilds.set("g1", { id: "g1", name: "Bang", tag: "BBB", createdAt: 0, members: [], defense: null, defenseReadyAt: 0 });
  const player = game.state.players.get(a.id)!;
  player.guildId = "g1";
  await a.command("chat.send", { channel: "guild", text: "kín" });
  const message = (await a.next("chat")).d;
  expect(message).toMatchObject({ channel: "guild", guild: "BBB", text: "kín" });
  expect(message).not.toHaveProperty("guildId");
  await new Promise((done) => setTimeout(done, 1_100));
  expect(b.messages.some((m) => m.t === "chat")).toBe(false);
  expect(server.world.chat.history(player).map((m) => m.text)).toEqual(["kín"]);
  expect(server.world.chat.history(game.state.players.get(b.id)!)).toEqual([]);

  for (let i = 1; i <= chatConfig.history + 5; i++) server.world.chat.send(player, null, "world", `tin ${i}`, game.now + i * 10_000);
  const world = server.world.chat.history(player).filter((m) => m.channel === "world");
  expect(world).toHaveLength(chatConfig.history);
  expect(world.at(-1)!.text).toBe(`tin ${chatConfig.history + 5}`);
});

test("lời nhắn của quản trị tới mọi người, lời nhắn đã cũ thì bỏ", async () => {
  const c = await server.join("Lâm Phong");
  const { AdminQueue } = await import("../src/admin-queue.ts");
  const queue = new AdminQueue(server.store, server.world, server.gateway, { info() {}, warn() {}, error() {} });
  queue.close();
  server.store.adminActions.push({ action: "say", args: { text: "Cũ" }, ageMs: 3_600_000 }, { action: "say", args: { text: "Bảo trì sau 5 phút" }, ageMs: 10 });
  await queue.poll();
  expect((await c.next("notice")).d).toEqual({ code: "server_message", params: { text: "Bảo trì sau 5 phút" } });
});

test("quà của quản trị: tặng một người, tặng tất cả, giờ đang dừng thì chờ", async () => {
  const [a, b] = [await server.join("Lâm Phong"), await server.join("Bạch Vân")];
  const { AdminQueue } = await import("../src/admin-queue.ts");
  let restarts = 0;
  const queue = new AdminQueue(server.store, server.world, server.gateway, { info() {}, warn() {}, error() {} }, () => restarts++);
  queue.close();
  const gift = (player: string, silver: number) => ({ action: "gift", args: { player, text: "Đền bù", reward: { res: { silver } } }, ageMs: 10 });
  const given = () => server.game.executed.filter((entry) => entry.name === "give").map(({ player, args }) => [player, args]);

  server.store.adminActions.push(gift(a.id, 50), gift("p-khong-co", 50));
  await queue.poll();
  expect((await a.next("notice")).d).toEqual({ code: "server_message", params: { text: "Đền bù" }, reward: { res: { silver: 50 } } });
  expect(given()).toEqual([[a.id, { res: { silver: 50 } }]]);

  await server.world.stop();
  server.store.adminActions.push(gift("all", 7));
  await queue.poll();
  expect(given()).toHaveLength(1);
  server.world.start();
  await queue.poll();
  await queue.poll();
  expect(given().slice(1)).toEqual([[a.id, { res: { silver: 7 } }], [b.id, { res: { silver: 7 } }]]);

  // Lệnh khởi động lại để lại từ đời máy chủ trước thì bỏ qua, không thì tắt bật mãi.
  server.store.adminActions.push({ action: "restart", args: {}, ageMs: performance.now() + 60_000 });
  await queue.poll();
  expect(restarts).toBe(0);
  server.store.adminActions.push({ action: "restart", args: {}, ageMs: 10 });
  await queue.poll();
  expect(restarts).toBe(1);
});
