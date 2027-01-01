import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import type { MapObject, SessionInfo } from "@smtb/protocol";
import type { Army, Player } from "@smtb/sim";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { adminUrl, createDatabase } from "./database.ts";
import { TestClient } from "./helpers.ts";

const MAIN = fileURLToPath(new URL("../src/main.ts", import.meta.url));
const ADMIN = fileURLToPath(new URL("../src/admin.ts", import.meta.url));
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Chạy máy chủ thật với lõi thật và PostgreSQL thật, rồi tắt ngang. */
describe.skipIf(!adminUrl)("khởi động lại với PostgreSQL", () => {
  let database: Awaited<ReturnType<typeof createDatabase>>;
  let child: ChildProcess | null = null;
  let port = 0;

  beforeAll(async () => {
    database = await createDatabase("restart");
  });
  afterEach(() => child?.kill("SIGKILL"));
  afterAll(() => database.drop());

  const environment = () => ({ ...process.env, NODE_ENV: "production", DATABASE_URL: database.url, PORT: String(port), HOST: "127.0.0.1", MAP_SIZE: "64", WORLD_SEED: "7" });
  async function boot(): Promise<void> {
    port = 20_000 + Math.floor(Math.random() * 20_000);
    child = spawn(process.execPath, [MAIN], { env: environment(), stdio: ["ignore", "ignore", "inherit"] });
    for (let i = 0; i < 150; i++) {
      if (await health().catch(() => null)) return;
      await sleep(100);
    }
    throw new Error("máy chủ không khởi động");
  }
  async function crash(): Promise<void> {
    child!.kill("SIGKILL");
    await once(child!, "exit");
  }
  async function admin(...args: string[]): Promise<string> {
    const cli = spawn(process.execPath, [ADMIN, ...args], { env: environment(), stdio: ["ignore", "pipe", "inherit"] });
    let output = "";
    cli.stdout.on("data", (data) => (output += data));
    await once(cli, "close");
    return output;
  }
  async function health() {
    const response = await fetch(`http://127.0.0.1:${port}/healthz`);
    return (await response.json()) as { ok: boolean; worldMs: number };
  }
  const savedMs = async () => Number((await database.db.query("SELECT world_ms FROM world")).rows[0].world_ms);
  const saved = async <T>(table: string, id: string) =>
    (await database.db.query<{ data: T }>(`SELECT data FROM ${table} WHERE id = $1`, [id])).rows[0]?.data;
  const api = (path: string, body: object) =>
    fetch(`http://127.0.0.1:${port}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  async function register(name: string) {
    const response = await api("/api/register", { invite: "", name, sect: "hoa_son" });
    expect(response.status).toBe(200);
    const info = (await response.json()) as SessionInfo;
    return { id: info.player!.id, code: info.recoveryCode!, cookie: response.headers.get("set-cookie")!.split(";")[0]! };
  }
  async function enter(cookie: string) {
    const client = new TestClient(port, { headers: { cookie } });
    await client.opened;
    client.hello();
    return { client, welcome: (await client.next("welcome")).d };
  }

  test("sập ngang mất tối đa 1 giây, và giờ không trôi khi máy chủ tắt", async () => {
    await boot();
    await sleep(2_500);
    const before = await health();
    await crash();
    const kept = await savedMs();
    expect(kept).toBeGreaterThan(0);
    // Cộng 150 ms cho thời gian ghi và thời gian hỏi.
    expect(before.worldMs - kept).toBeLessThan(1_150);

    await sleep(1_500);
    await boot();
    const after = await health();
    expect(after.worldMs).toBeGreaterThanOrEqual(kept);
    expect(after.worldMs - kept).toBeLessThan(1_000);
  });

  test("hai người đăng ký, hành quân, sập ngang rồi bật lại: quân và tài nguyên khớp nhau, đi tiếp được", async () => {
    await boot();
    const a = await register("Lâm Phong");
    const b = await register("Bạch Vân");
    const { client, welcome } = await enter(a.cookie);
    await enter(b.cookie);
    const { me } = welcome;
    client.post({ t: "view.set", d: { x0: 0, y0: 0, x1: 63, y1: 63 } });
    const objects = (await client.next("see", (m) => !!m.d.objects)).d.objects!;
    const far = (o: MapObject) => Math.hypot(o.x - me.x, o.y - me.y);
    const nodes = objects.filter((o) => o.kind === "node").sort((x, y) => far(y) - far(x));
    const troops = { guard1: 30, swift1: 20 };
    let army = "";
    // Mỏ xa nhất mà đi tới được.
    for (const node of nodes) {
      const reply = await client.command("army.send", { heroes: [me.heroes[0]!.id], troops, target: { kind: "node", id: node.id }, mode: "gather" });
      if (reply.t === "ok") army = (reply.d as { army: string }).army;
      if (army) break;
      await sleep(120);
    }
    expect(army).not.toBe("");
    expect(await client.command("build.start", { building: "main_hall" })).toMatchObject({ t: "ok" });
    await client.command("chat.send", { channel: "world", text: "Ta đi đây 😀" });
    await sleep(1_300);
    await crash();

    const player = (await saved<Player>("players", a.id))!;
    const marching = (await saved<Army>("armies", army))!;
    expect(marching.troops).toEqual(troops);
    expect(player.troops.guard1! + marching.troops.guard1!).toBe(me.troops.guard1);
    expect(player.troops.swift1! + marching.troops.swift1!).toBe(me.troops.swift1);
    expect(player.builds).toHaveLength(1);
    expect(player.res.food).toBeLessThan(me.res.food);

    await boot();
    const again = await enter(a.cookie);
    expect(again.welcome.me).toMatchObject({ id: a.id, troops: player.troops, builds: [{ building: "main_hall" }] });
    expect(again.welcome.strongholds.map((s) => s.id)).toEqual(expect.arrayContaining([a.id, b.id]));
    expect(again.welcome.chat.map((m) => m.text)).toEqual(["Ta đi đây 😀"]);
    const seen = (await again.client.next("see", (m) => !!m.d.armies)).d.armies![0]!;
    expect(seen).toMatchObject({ id: army, state: "march", own: { troops } });
    expect(await again.client.command("army.recall", { army })).toMatchObject({ t: "ok" });
    // Người kia vào lại bằng mã khôi phục.
    expect(((await (await api("/api/recover", { code: b.code })).json()) as SessionInfo).player!.id).toBe(b.id);
  });

  test("công cụ quản trị: mã mời, cấm chat, cấp lại mã khôi phục, thông báo", async () => {
    await boot();
    const { cookie, code: oldCode } = await register("Ô Thạch");
    const { client } = await enter(cookie);

    const invite = (await admin("invite", "--uses", "1", "--note", "thử")).trim();
    expect((await api("/api/register", { invite: "", name: "Không Mời", sect: "hoa_son" })).status).toBe(403);
    expect((await api("/api/register", { invite: invite.toLowerCase(), name: "Có Mời", sect: "hoa_son" })).status).toBe(200);
    expect((await api("/api/register", { invite, name: "Hết Lượt", sect: "hoa_son" })).status).toBe(403);
    expect(await admin("players")).toContain("Ô Thạch");

    expect(await admin("say", "Bảo trì sau 5 phút")).toContain("Đã gửi");
    expect((await client.next("notice", (m) => m.d.code === "server_message")).d.params).toEqual({ text: "Bảo trì sau 5 phút" });
    expect(await admin("mute", "ô thạch", "10")).toContain("10 phút");
    expect(await client.command("chat.send", { channel: "world", text: "a" })).toMatchObject({ d: { code: "muted" } });

    const newCode = /: (\S+)/.exec(await admin("recovery", "Ô Thạch"))![1]!;
    expect(await client.closed).toBe(4005);
    expect((await api("/api/recover", { code: oldCode })).status).toBe(403);
    expect((await api("/api/recover", { code: newCode })).status).toBe(200);
    const { rows } = await database.db.query("SELECT args::text FROM admin_actions");
    expect(rows.map((r) => r.args).join()).not.toContain(newCode);
  });

  test("tắt đàng hoàng thì không mất gì", async () => {
    await boot();
    await sleep(700);
    const before = await health();
    child!.kill("SIGTERM");
    const [code] = (await once(child!, "exit")) as [number];
    expect(code).toBe(0);
    expect(await savedMs()).toBeGreaterThanOrEqual(Math.floor(before.worldMs));
  });

  test("bản lưu của phiên bản khác: máy chủ nói rõ cách xử lý rồi dừng, không đổi gì", async () => {
    await boot();
    await crash();
    await database.db.query("UPDATE world SET save_version = 0");
    const before = (await database.db.query("SELECT * FROM world")).rows;
    child = spawn(process.execPath, [MAIN], { env: environment(), stdio: ["ignore", "pipe", "inherit"] });
    let output = "";
    child.stdout!.on("data", (data) => (output += data));
    const [code] = (await once(child, "close")) as [number];
    expect(code).toBe(1);
    expect(output).toMatch(/phiên bản 0, máy chủ này chỉ đọc được phiên bản \d+.*deploy\/compose\.yaml/);
    await expect(health()).rejects.toThrow();
    expect((await database.db.query("SELECT * FROM world")).rows).toEqual(before);
  });
}, 60_000);
