import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { net as config } from "@smtb/config";
import { CloseCode, PROTOCOL_VERSION, type ServerMessage } from "@smtb/protocol";
import { afterEach, beforeEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import { Gateway } from "../src/gateway.ts";
import { MemoryStore } from "../src/store.ts";
import { GameWorld } from "../src/world.ts";

const silent = { info() {}, warn() {}, error() {} };
let server: Server;
let gateway: Gateway;
let world: GameWorld;
let port: number;

beforeEach(async () => {
  server = createServer();
  world = new GameWorld({ seed: 42, mapSize: 64, worldMs: 5_000 }, new MemoryStore(), silent);
  gateway = new Gateway(server, world);
  world.start();
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  port = (server.address() as AddressInfo).port;
});
afterEach(async () => {
  await world.stop();
  gateway.close();
  server.close();
});

function open(path = "/ws", headers: Record<string, string> = {}) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers });
  const messages: ServerMessage[] = [];
  socket.on("message", (data) => messages.push(JSON.parse(data.toString()) as ServerMessage));
  const opened = new Promise<void>((done, fail) => socket.once("open", done).once("error", fail));
  const closed = new Promise<number>((done) => socket.once("close", done));
  const until = async (count: number) => {
    while (messages.length < count) await new Promise((done) => socket.once("message", done));
    return messages;
  };
  return { socket, messages, opened, closed, until };
}

const hello = (v: number = PROTOCOL_VERSION) => JSON.stringify({ t: "hello", d: { v } });
const ping = JSON.stringify({ t: "ping", d: { sentAt: 7 } });

test("chào thì nhận thế giới, ping thì nhận giờ", async () => {
  const c = open();
  await c.opened;
  c.socket.send(hello());
  c.socket.send(ping);
  const [welcome, pong] = await c.until(2);
  expect(welcome).toMatchObject({ t: "welcome", d: { world: { seed: 42, mapSize: 64 }, clock: { running: true } } });
  expect(pong).toMatchObject({ t: "pong", d: { sentAt: 7 } });
  if (pong?.t !== "pong") throw new Error();
  expect(pong.d.clock.worldMs).toBeGreaterThanOrEqual(5_000);
  expect(gateway.online).toBe(1);
});

test.each([
  ["sai phiên bản", hello(999), "version_mismatch", CloseCode.versionMismatch],
  ["chưa chào đã gửi lệnh", ping, "hello_required", CloseCode.helloRequired],
  ["tin hỏng", "{{{", "bad_message", CloseCode.badMessage],
])("từ chối: %s", async (_name, raw, code, closeCode) => {
  const c = open();
  await c.opened;
  c.socket.send(raw);
  expect(await c.closed).toBe(closeCode);
  expect(c.messages).toEqual([{ t: "error", d: { code } }]);
  expect(gateway.online).toBe(0);
});

test("từ chối tin nhị phân và tin quá lớn", async () => {
  const binary = open();
  await binary.opened;
  binary.socket.send(Buffer.from(hello()));
  expect(await binary.closed).toBe(CloseCode.badMessage);

  const huge = open();
  await huge.opened;
  huge.socket.send("x".repeat(config.maxMessageBytes + 1));
  expect(await huge.closed).toBe(1009);
});

test("gửi dồn dập thì bị chặn rồi bị ngắt", async () => {
  const c = open();
  await c.opened;
  c.socket.send(hello());
  for (let i = 0; i < 100; i++) c.socket.send(ping);
  expect(await c.closed).toBe(CloseCode.rateLimited);
  const pongs = c.messages.filter((m) => m.t === "pong").length;
  expect(pongs).toBeGreaterThanOrEqual(config.commandBurst - 1);
  expect(pongs).toBeLessThan(config.commandBurst + 5);
});

test("trang web khác tên miền không mở được kết nối", async () => {
  await expect(open("/ws", { origin: "https://ke-xau.example" }).opened).rejects.toThrow("403");
  await expect(open("/ws", { origin: "khong-phai-url" }).opened).rejects.toThrow("403");
  await expect(open("/khac").opened).rejects.toThrow("404");
  await open("/ws", { origin: `http://127.0.0.1:${port}` }).opened;
});

test("báo cho mọi người khi giờ thế giới dừng", async () => {
  const c = open();
  await c.opened;
  c.socket.send(hello());
  await c.until(1);
  await world.stop();
  const [, clock] = await c.until(2);
  expect(clock).toMatchObject({ t: "clock", d: { running: false } });
});
