import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { PgStore } from "../src/pg-store.ts";
import { SaveVersionError, type NewAccount, type SaveBatch, type Table } from "../src/store.ts";
import { adminUrl, createDatabase } from "./database.ts";
import { emptyState } from "./fake-game.ts";

describe.skipIf(!adminUrl)("lưu trữ bằng PostgreSQL", () => {
  let database: Awaited<ReturnType<typeof createDatabase>>;
  let store: PgStore;
  const open = () => new PgStore(database.url, () => {});
  const hash = (text: string) => createHash("sha256").update(text).digest();
  const count = async (table: string) => Number((await database.db.query(`SELECT count(*) FROM ${table}`)).rows[0].count);

  beforeAll(async () => {
    database = await createDatabase("store");
    store = open();
    await store.migrate();
  });
  afterAll(async () => {
    await store.close();
    await database.drop();
  });
  beforeEach(async () => {
    await database.db.query("TRUNCATE world, players, armies, objects, guilds, rallies, reports, chat, accounts, sessions, invites, analytics, admin_actions");
    await store.create({ ...emptyState(1_000), objects: [{ id: "o1", kind: "post", x: 1, y: 2 }] });
  });

  const batch = (worldMs: number, rows: [Table, [string, object | null][]][] = [], world: object | null = null): SaveBatch => ({
    worldMs,
    world: world && JSON.stringify(world),
    rows: new Map(rows.map(([table, list]) => [table, new Map(list.map(([id, data]) => [id, data && JSON.stringify(data)]))])),
    analytics: [],
  });
  const account = (name: string): NewAccount => ({
    playerId: `p-${name}`, name, nameKey: name, sect: "hoa_son", recoveryHash: hash(`mã ${name}`), sessionHash: hash(`phiên ${name}`), sessionExpiresAt: new Date(Date.now() + 60_000),
  });

  test("hai máy chủ cập nhật bảng cùng lúc thì chỉ một máy làm", async () => {
    const other = await createDatabase("migrate");
    const [a, b] = [new PgStore(other.url, () => {}), new PgStore(other.url, () => {})];
    const applied = await Promise.all([a.migrate(), b.migrate()]);
    expect(applied.map((list) => list.length).sort()).toEqual([0, 4]);
    await Promise.all([a.close(), b.close()]);
    await other.drop();
  });

  test("ghi rồi nạp lại đúng như cũ, kể cả chữ có dấu và ký tự đặc biệt", async () => {
    const tricky = { id: 'a"1', text: 'Nháy " chéo \\ xuống\ndòng 😀 {}[],' };
    await store.save({
      ...batch(5_000, [["armies", [['a"1', tricky], ["a2", { id: "a2" }]]], ["reports", [["r1", { id: "r1", player: "p" }]]]], { ...emptyState().world, rng: 99 }),
      analytics: [{ worldMs: 5_000, player: null, name: "thử", data: { a: 1, b: "hai" } }, { worldMs: 5_000, player: "p", name: "trống", data: null }],
    });
    await store.save(batch(6_000, [["armies", [["a2", null], ['a"1', { ...tricky, n: 2 }]]], ["objects", [["o1", null]]]]));
    const saved = (await store.load())!;
    expect(saved.state.world).toMatchObject({ now: 6_000, rng: 99, seed: 42 });
    expect(saved.state.armies).toEqual([{ ...tricky, n: 2 }]);
    expect(saved.state.objects).toEqual([]);
    expect(saved.reports).toEqual([{ id: "r1", player: "p" }]);
    const { rows } = await database.db.query("SELECT player_id, name, data FROM analytics ORDER BY id");
    expect(rows).toEqual([{ player_id: null, name: "thử", data: { a: 1, b: "hai" } }, { player_id: "p", name: "trống", data: null }]);
  });

  test("một dòng lỗi thì cả lô không được ghi, lần sau ghi lại được", async () => {
    const poisoned = batch(9_000, [["armies", [["a1", { id: "a1" }]]], ["guilds", [["g1", { name: "\0" }]]]]);
    await expect(store.save(poisoned)).rejects.toThrow();
    expect(await count("armies")).toBe(0);
    expect((await store.load())!.state.world.now).toBe(1_000);
    await store.save(batch(10_000, [["armies", [["a1", { id: "a1" }]]]]));
    expect(await count("armies")).toBe(1);
  });

  test("máy chủ mới nạp thế giới rồi thì máy chủ cũ không ghi đè được", async () => {
    const newer = open();
    await newer.load();
    await expect(store.save(batch(2_000))).rejects.toThrow("máy chủ khác");
    await newer.save(batch(3_000));
    expect((await newer.load())!.state.world.now).toBe(3_000);
    await newer.close();
  });

  test("bản lưu của phiên bản khác thì không nạp, và không đụng tới máy chủ đang dùng nó", async () => {
    await database.db.query("UPDATE world SET save_version = 0");
    const before = (await database.db.query("SELECT * FROM world")).rows;
    const newer = open();
    await expect(newer.load()).rejects.toThrow(SaveVersionError);
    expect((await database.db.query("SELECT * FROM world")).rows).toEqual(before);
    await store.save(batch(4_000));
    await newer.close();
  });

  test("tài khoản, phiên và mã mời", async () => {
    expect(await store.hasInvites()).toBe(false);
    await database.db.query("INSERT INTO invites (code, max_uses) VALUES ('M1', 2)");
    expect(await store.hasInvites()).toBe(true);

    expect(await store.createAccount(account("a"), "SAI", () => {})).toBe("bad_invite");
    expect(await store.createAccount(account("a"), "M1", () => {})).toBe("ok");
    expect(await store.createAccount({ ...account("b"), nameKey: "a" }, "M1", () => {})).toBe("name_taken");
    await expect(store.createAccount(account("c"), "M1", () => { throw new Error("hết chỗ"); })).rejects.toThrow("hết chỗ");
    expect((await database.db.query("SELECT uses FROM invites")).rows).toEqual([{ uses: 1 }]);
    expect(await count("accounts")).toBe(1);
    expect(await store.createAccount(account("b"), "M1", () => {})).toBe("ok");
    expect(await store.createAccount(account("c"), "M1", () => {})).toBe("bad_invite");

    expect(await store.findByRecovery(hash("mã a"))).toMatchObject({ playerId: "p-a", sect: "hoa_son" });
    expect(await store.findByRecovery(hash("khác"))).toBeNull();
    expect(await store.findSession(hash("phiên a"))).toMatchObject({ playerId: "p-a", name: "a" });
    await store.extendSession(hash("phiên a"), new Date(Date.now() - 1));
    expect(await store.findSession(hash("phiên a"))).toBeNull();
    await store.deleteSession(hash("phiên b"));
    expect(await count("sessions")).toBe(0);
  });

  test("hai người dùng lượt cuối của một mã mời cùng lúc thì chỉ một người được", async () => {
    await database.db.query("INSERT INTO invites (code, max_uses) VALUES ('M1', 1)");
    const results = await Promise.all([store.createAccount(account("a"), "M1", () => {}), store.createAccount(account("b"), "M1", () => {})]);
    expect(results.sort()).toEqual(["bad_invite", "ok"]);
  });

  test("không lưu mã khôi phục hay mã phiên dạng đọc được", async () => {
    await store.createAccount(account("a"), null, () => {});
    const { rows } = await database.db.query("SELECT row_to_json(a)::text || row_to_json(s)::text AS all FROM accounts a, sessions s");
    expect(rows[0].all).not.toMatch(/mã a|phiên a/);
  });

  test("việc quản trị chỉ được lấy một lần, theo thứ tự", async () => {
    await database.db.query(`INSERT INTO admin_actions (action, args) VALUES ('say', '{"text":"một"}'), ('say', '{"text":"hai"}')`);
    const taken = await store.takeAdminActions();
    expect(taken.map((a) => a.args.text)).toEqual(["một", "hai"]);
    expect(taken[0]!.ageMs).toBeLessThan(5_000);
    expect(await store.takeAdminActions()).toEqual([]);
  });
}, 30_000);
