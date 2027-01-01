import type { SessionInfo } from "@smtb/protocol";
import { afterEach, expect, test } from "vitest";
import { TestClient, TestServer } from "./helpers.ts";

let server: TestServer;
afterEach(() => server.stop());

const register = (name: string, invite = "", headers = {}) => server.request("/api/register", { invite, name, sect: "hoa_son" }, headers);
const error = async (response: Response) => [response.status, ((await response.json()) as { error?: string }).error];
const cookieOf = (response: Response) => response.headers.get("set-cookie")!.split(";")[0]!;

test("đăng ký, vào lại bằng cookie, mất cookie thì vào bằng mã khôi phục, rồi đăng xuất", async () => {
  server = await TestServer.start();
  expect(await (await server.request("/api/session")).json()).toEqual({ player: null, inviteRequired: false });

  const created = await register("  Lâm   Phong ");
  expect(created.status).toBe(200);
  expect(created.headers.get("set-cookie")).toMatch(/^smtb_session=[\w-]{43}; HttpOnly; SameSite=Lax; Path=\/; Max-Age=\d+$/);
  const info = (await created.json()) as SessionInfo;
  expect(info.player).toMatchObject({ name: "Lâm Phong", sect: "hoa_son" });
  expect(info.recoveryCode).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){4}[0-9A-HJKMNP-TV-Z]{4}$/);
  expect(server.game.state.players.get(info.player!.id)).toMatchObject({ name: "Lâm Phong", npc: false });

  const session = await server.request("/api/session", undefined, { cookie: cookieOf(created) });
  expect(await session.json()).toEqual({ player: info.player, inviteRequired: false });
  expect(session.headers.get("cache-control")).toBe("no-store");

  // Chép tay: chữ thường, không gạch, nhầm 0 với o và 1 với l.
  const sloppy = info.recoveryCode!.toLowerCase().replaceAll("-", " ").replaceAll("0", "o").replaceAll("1", "l");
  const recovered = await server.request("/api/recover", { code: sloppy });
  expect(await recovered.json()).toEqual({ player: info.player, inviteRequired: false });
  const cookie = cookieOf(recovered);
  expect(cookie).not.toBe(cookieOf(created));

  const out = await server.request("/api/logout", {}, { cookie });
  expect(out.headers.get("set-cookie")).toContain("smtb_session=; ");
  expect(await (await server.request("/api/session", undefined, { cookie })).json()).toMatchObject({ player: null });
  // Máy kia vẫn đăng nhập.
  expect(await (await server.request("/api/session", undefined, { cookie: cookieOf(created) })).json()).toMatchObject({ player: info.player });
});

test("chạy sau HTTPS thì cookie có `Secure`", async () => {
  server = await TestServer.start();
  expect((await register("Lâm Phong", "", { "x-forwarded-proto": "https" })).headers.get("set-cookie")).toContain("; Secure");
});

test("tên không trùng, không phân biệt hoa thường, kể cả với môn phái do máy điều khiển", async () => {
  server = await TestServer.start();
  server.game.addPlayer({ id: "n1", name: "Ô Thạch Động", sect: "minh_giao", npc: true });
  expect((await register("Lâm Phong")).status).toBe(200);
  expect(await error(await register("LÂM PHONG"))).toEqual([409, "name_taken"]);
  // Dấu tiếng Việt gửi dạng tách rời vẫn là cùng một tên.
  expect(await error(await register("lâm phong".normalize("NFD")))).toEqual([409, "name_taken"]);
  expect(await error(await register("ô thạch động"))).toEqual([409, "name_taken"]);
  expect((await register("Lam Phong")).status).toBe(200);
});

test("hai người đăng ký cùng tên cùng lúc thì chỉ một người được", async () => {
  server = await TestServer.start();
  const statuses = (await Promise.all([register("Lâm Phong"), register("lâm phong")])).map((r) => r.status);
  expect(statuses.sort()).toEqual([200, 409]);
});

test("mã mời: từ cấu hình thì dùng nhiều lần, từ bảng thì có hạn lượt", async () => {
  server = await TestServer.start({ inviteCodes: ["banbe-2027"] });
  server.store.invites.set("ABCD-1234", 1);
  expect(await (await server.request("/api/session")).json()).toMatchObject({ inviteRequired: true });
  expect(await error(await register("Một"))).toEqual([403, "bad_invite"]);
  expect(await error(await register("Một", "sai"))).toEqual([403, "bad_invite"]);
  expect((await register("Một", "BanBe-2027")).status).toBe(200);
  expect((await register("Hai", "banbe-2027")).status).toBe(200);
  // Trùng tên thì không mất lượt mời.
  expect(await error(await register("Hai", "abcd-1234"))).toEqual([409, "name_taken"]);
  expect((await register("Ba Ba", "abcd-1234")).status).toBe(200);
  expect(await error(await register("Bốn", "abcd-1234"))).toEqual([403, "bad_invite"]);
});

test.each([
  ["tên có ký tự lạ", "/api/register", { invite: "", name: "<b>Lâm</b>", sect: "hoa_son" }],
  ["tên quá ngắn", "/api/register", { invite: "", name: " a ", sect: "hoa_son" }],
  ["phái không có", "/api/register", { invite: "", name: "Lâm Phong", sect: "con_luan" }],
  ["thừa trường", "/api/register", { invite: "", name: "Lâm Phong", sect: "hoa_son", npc: true }],
  ["mã quá ngắn", "/api/recover", { code: "123" }],
  ["không phải đối tượng", "/api/recover", "chuỗi"],
])("dữ liệu sai: %s", async (_name, path, body) => {
  server = await TestServer.start();
  expect(await error(await server.request(path, body))).toEqual([400, "bad_input"]);
});

test("JSON hỏng và mã khôi phục sai", async () => {
  server = await TestServer.start();
  const broken = await fetch(`http://127.0.0.1:${server.port}/api/register`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  expect(await error(broken)).toEqual([400, "bad_input"]);
  expect(await error(await server.request("/api/recover", { code: "AAAA-AAAA-AAAA-AAAA-AAAA" }))).toEqual([403, "bad_code"]);
});

test("trang khác tên miền không gửi được POST", async () => {
  server = await TestServer.start();
  expect((await register("Lâm Phong", "", { origin: "https://ke-xau.example" })).status).toBe(403);
  expect((await register("Lâm Phong", "", { origin: `http://127.0.0.1:${server.port}` })).status).toBe(200);
});

test("giới hạn số lần đăng ký và khôi phục theo từng địa chỉ", async () => {
  server = await TestServer.start({ relaxLimits: false });
  const from = (ip: string) => ({ "x-forwarded-for": ip });
  const tries = async (count: number, run: (i: number) => Promise<Response>) => {
    const statuses = [];
    for (let i = 0; i < count; i++) statuses.push((await run(i)).status);
    return statuses;
  };
  const registered = await tries(21, (i) => register(`Người ${i}`, "", from("1.1.1.1")));
  expect(registered.slice(0, 20).every((s) => s === 200)).toBe(true);
  expect(registered[20]).toBe(429);
  expect((await register("Người khác", "", from("2.2.2.2"))).status).toBe(200);
  // Người chơi tự ghi thêm địa chỉ vào đầu tiêu đề cũng không thoát được.
  expect((await register("Người khác", "", from("9.9.9.9, 1.1.1.1"))).status).toBe(429);
  const recovered = await tries(11, () => server.request("/api/recover", { code: "AAAA-AAAA" }, from("1.1.1.1")));
  expect(recovered.at(-1)).toBe(429);
});

test("hết chỗ trên bản đồ thì không tạo tài khoản", async () => {
  server = await TestServer.start();
  expect(await error(await register("Hết Chỗ"))).toEqual([503, "world_full"]);
  expect(await server.store.listAccounts()).toEqual([]);
});

test("máy chủ sập ngay sau khi đăng ký thì lần sau dựng lại nhân vật từ tài khoản", async () => {
  server = await TestServer.start();
  const { id, cookie } = await server.register("Lâm Phong");
  server.game.state.players.delete(id);
  await server.accounts.restore();
  expect(server.game.state.players.get(id)).toMatchObject({ name: "Lâm Phong", sect: "hoa_son" });
  await server.connect(cookie);
});

test("số liệu máy của người chơi chỉ nhận khi đã đăng nhập và đúng kiểu", async () => {
  server = await TestServer.start();
  const { cookie } = await server.register("Lâm Phong");
  expect((await server.request("/api/metrics", { fps: 30, loadMs: 900 })).status).toBe(400);
  expect((await server.request("/api/metrics", { fps: "30", loadMs: 900 }, { cookie })).status).toBe(400);
  expect((await server.request("/api/metrics", { fps: 29.7, loadMs: 900 }, { cookie, "user-agent": "Android Mobile" })).status).toBe(204);
  await server.world.stop();
  expect(server.store.analytics.at(-1)).toMatchObject({ name: "device", data: { fps: 30, loadMs: 900, phone: true } });
});

test("khảo sát: phải đang đăng nhập, đúng mẫu, và chỉ vào bảng đo lường", async () => {
  server = await TestServer.start();
  const { id, cookie } = await server.register("Lâm Phong");
  const answer = { round: "early", fun: 2, again: "maybe", issues: ["waiting", "lost"], note: " Chờ lâu\n\u001b[31mquá " };
  const send = (body: unknown, headers: Record<string, string> = { cookie }) => server.request("/api/survey", body, headers).then((r) => r.status);
  expect(await send(answer, {})).toBe(400);
  for (const wrong of [{ ...answer, fun: 6 }, { ...answer, fun: 1.5 }, { ...answer, issues: ["waiting", "waiting"] }, { ...answer, issues: ["khác"] }, { ...answer, note: "a".repeat(501) }, { ...answer, player: "p-khac" }]) expect(await send(wrong)).toBe(400);
  expect(await send(answer)).toBe(204);
  for (let i = 0; i < 4; i++) expect(await send(answer)).toBe(204);
  expect(await send(answer)).toBe(429);
  await server.world.stop();
  expect(server.store.analytics.filter((row) => row.name === "survey")).toHaveLength(5);
  expect(server.store.analytics.find((row) => row.name === "survey")).toMatchObject({ player: id, data: { round: "early", fun: 2, again: "maybe", issues: "waiting,lost", note: "Chờ lâu [31mquá" } });
});

test("tài khoản bị khóa: phiên cũ và mã khôi phục đều không vào được, hết hạn thì vào lại", async () => {
  server = await TestServer.start();
  const { id, cookie, info } = await server.register("Lâm Phong");
  const until = Date.now() + 60_000;
  server.store.bans.set(id, new Date(until));
  expect(await (await server.request("/api/session", undefined, { cookie })).json()).toEqual({ player: null, inviteRequired: false, bannedUntil: until });
  expect(await error(await server.request("/api/recover", { code: info.recoveryCode }))).toEqual([403, "banned"]);
  expect((await server.request("/api/survey", { round: "free", fun: 1, again: "no", issues: [], note: "" }, { cookie })).status).toBe(400);
  const barred = new TestClient(server.port, { headers: { cookie } });
  await barred.opened;
  barred.hello();
  expect(await barred.closed).toBe(4005);
  server.store.bans.set(id, new Date(Date.now() - 1));
  expect(await (await server.request("/api/session", undefined, { cookie })).json()).toMatchObject({ player: { id } });
  expect((await server.request("/api/recover", { code: info.recoveryCode })).status).toBe(200);
});
