import { afterEach, expect, it } from "vitest";
import type { ServerMessage } from "@smtb/protocol";
import { PROTOCOL_VERSION } from "@smtb/protocol";
import { memoryDisk } from "../solo/disk.ts";
import { isNeighbour } from "../solo/neighbours.ts";
import { type LocalServer, openWorld } from "../solo/world.ts";

const open: LocalServer[] = [];
async function start(disk = memoryDisk()): Promise<LocalServer> {
  const server = await openWorld(disk);
  open.push(server);
  return server;
}
afterEach(async () => {
  for (const server of open.splice(0)) await server.stop();
});

const session = async (server: LocalServer) => (await server.api("/api/session")).json();
const register = (server: LocalServer, name: string) => server.api("/api/register", { method: "POST", body: JSON.stringify({ invite: "", name, sect: "hoa_son" }) });

/** Nối như trình duyệt: chào rồi đợi câu trả lời của từng lệnh. */
async function connect(server: LocalServer) {
  const socket = new server.Socket("ws://trong-trang/ws");
  const heard: ServerMessage[] = [];
  const waiting: { fits(message: ServerMessage): boolean; done(message: ServerMessage): void }[] = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data as string) as ServerMessage;
    heard.push(message);
    for (const entry of waiting.splice(0)) entry.fits(message) ? entry.done(message) : waiting.push(entry);
  };
  const next = (fits: (message: ServerMessage) => boolean) => new Promise<ServerMessage>((done) => waiting.push({ fits, done }));
  const welcome = next((message) => message.t === "welcome" || message.t === "error");
  socket.onopen = () => socket.send(JSON.stringify({ t: "hello", d: { v: PROTOCOL_VERSION } }));
  const first = await welcome;
  let count = 0;
  return {
    first,
    heard,
    send(name: string, args: object) {
      const id = `lenh-${count++}`;
      const answer = next((message) => "id" in message && message.id === id);
      socket.send(JSON.stringify({ t: name, id, d: args }));
      return answer;
    },
  };
}

it("lập môn phái, chơi qua đúng đường lệnh của bản thật, đóng rồi mở lại vẫn còn nguyên", async () => {
  const disk = memoryDisk();
  const server = await start(disk);
  expect(await session(server)).toEqual({ player: null, inviteRequired: false });
  expect((await register(server, "x")).status).toBe(400);
  const { player } = await (await register(server, "Thanh Phong")).json();
  expect(player).toMatchObject({ name: "Thanh Phong", sect: "hoa_son" });

  const seat = await connect(server);
  expect(seat.first).toMatchObject({ t: "welcome", d: { me: { id: player.id } } });
  expect(await seat.send("build.start", { building: "main_hall" })).toMatchObject({ t: "ok" });
  expect(await seat.send("build.start", { building: "farm" })).toMatchObject({ t: "fail" });
  await server.controls.skip(30);
  expect(server.game.state.players.get(player.id)!.buildings.main_hall).toBe(2);
  expect(server.controls.diary()).toMatch(/tua 30 phút/);
  const now = server.game.now;
  await server.stop();

  const again = await start(disk);
  expect(await session(again)).toMatchObject({ player: { id: player.id } });
  expect(again.game.now).toBeGreaterThanOrEqual(now);
  expect(again.game.state.players.get(player.id)!.buildings.main_hall).toBe(2);
  expect((await connect(again)).first).toMatchObject({ t: "welcome", d: { me: { id: player.id } } });
});

it("chưa lập môn phái mà nối thì bị từ chối, trùng tên hàng xóm cũng vậy", async () => {
  const server = await start();
  await server.controls.skip(10);
  expect((await connect(server)).first).toMatchObject({ t: "error", d: { code: "unauthorized" } });
  expect((await register(server, "ông lái đò")).status).toBe(409);
});

it("hàng xóm tự phát triển, lập bang, và nửa xóm theo bang của người thật", async () => {
  const server = await start();
  const { player } = await (await register(server, "Thanh Phong")).json();
  await server.controls.skip(150);
  const { players, guilds } = server.game.state;
  const near = [...players.values()].filter(({ id }) => isNeighbour(id));
  expect(near).toHaveLength(12);
  expect(Math.max(...near.map((entry) => entry.buildings.main_hall))).toBeGreaterThanOrEqual(4);
  expect([...guilds.values()].map(({ name }) => name)).toContain("Hội Cây Đa");

  const me = players.get(player.id)!;
  me.buildings.main_hall = 5;
  me.res.silver = 5_000;
  const seat = await connect(server);
  expect(await seat.send("guild.create", { name: "Trăng Khuya", tag: "TK" })).toMatchObject({ t: "ok" });
  await server.controls.skip(2);
  expect(guilds.get(me.guildId!)!.members).toHaveLength(7);
}, 60_000);
