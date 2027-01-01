import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";

/**
 * Chạy máy chủ thật với PostgreSQL thật. Cần `TEST_DATABASE_URL` trỏ tới một máy PostgreSQL
 * mà tài khoản được phép tạo cơ sở dữ liệu. Không có thì bỏ qua.
 */
const adminUrl = process.env.TEST_DATABASE_URL;
const MAIN = fileURLToPath(new URL("../src/main.ts", import.meta.url));
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

describe.skipIf(!adminUrl)("khởi động lại với PostgreSQL", () => {
  const database = `smtb_test_${process.pid}`;
  const url = new URL(adminUrl ?? "postgres://unused");
  url.pathname = `/${database}`;
  let admin: pg.Client;
  let db: pg.Client;
  let child: ChildProcess | null = null;
  let port = 0;

  beforeAll(async () => {
    admin = new pg.Client(adminUrl);
    await admin.connect();
    await admin.query(`CREATE DATABASE ${database}`);
    db = new pg.Client(url.href);
    await db.connect();
  });
  afterEach(() => child?.kill("SIGKILL"));
  afterAll(async () => {
    await db.end();
    await admin.query(`DROP DATABASE ${database} WITH (FORCE)`);
    await admin.end();
  });

  async function boot(): Promise<void> {
    port = 20_000 + Math.floor(Math.random() * 20_000);
    child = spawn(process.execPath, [MAIN], {
      env: { ...process.env, NODE_ENV: "production", DATABASE_URL: url.href, PORT: String(port), HOST: "127.0.0.1", MAP_SIZE: "64" },
      stdio: ["ignore", "ignore", "inherit"],
    });
    for (let i = 0; i < 100; i++) {
      if (await health().catch(() => null)) return;
      await sleep(100);
    }
    throw new Error("máy chủ không khởi động");
  }
  async function health() {
    const response = await fetch(`http://127.0.0.1:${port}/healthz`);
    return (await response.json()) as { ok: boolean; worldMs: number };
  }
  async function saved() {
    const { rows } = await db.query<{ seed: number; world_ms: string }>("SELECT seed, world_ms FROM world_meta");
    return { seed: rows[0]!.seed, worldMs: Number(rows[0]!.world_ms) };
  }

  test("sập ngang mất tối đa 1 giây, và giờ không trôi khi máy chủ tắt", async () => {
    await boot();
    await sleep(2_500);
    const before = await health();
    child!.kill("SIGKILL");
    await once(child!, "exit");

    const kept = await saved();
    expect(kept.worldMs).toBeGreaterThan(0);
    // Cộng 150 ms cho thời gian ghi và thời gian hỏi.
    expect(before.worldMs - kept.worldMs).toBeLessThan(1_150);

    await sleep(1_500);
    await boot();
    const after = await health();
    expect(after.worldMs).toBeGreaterThanOrEqual(kept.worldMs);
    expect(after.worldMs - kept.worldMs).toBeLessThan(1_000);
    expect((await saved()).seed).toBe(kept.seed);
  });

  test("tắt đàng hoàng thì không mất gì", async () => {
    await boot();
    await sleep(700);
    const before = await health();
    child!.kill("SIGTERM");
    const [code] = (await once(child!, "exit")) as [number];
    expect(code).toBe(0);
    expect((await saved()).worldMs).toBeGreaterThanOrEqual(before.worldMs);
  });
}, 30_000);
