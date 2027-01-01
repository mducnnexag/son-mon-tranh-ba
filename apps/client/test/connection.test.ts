import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CloseCode, PROTOCOL_VERSION, type ServerMessage } from "@smtb/protocol";
import { Connection, type ConnectionStatus } from "../src/net/connection.ts";

class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all.at(-1)!;
  }

  readyState = 0;
  sent: { t: string; d: unknown }[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;

  constructor() {
    FakeSocket.all.push(this);
  }
  send(raw: string): void {
    this.sent.push(JSON.parse(raw));
  }
  close(): void {
    this.readyState = 3;
  }

  open(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  receive(message: ServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  welcome(): void {
    this.open();
    this.receive({ t: "welcome", d: { world: { seed: 1, mapSize: 64 }, clock: { worldMs: 0, running: true } } });
  }
  pong(): void {
    this.receive({ t: "pong", d: { sentAt: 0, clock: { worldMs: 0, running: true } } });
  }
  drop(code = 1006): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  get pings(): number {
    return this.sent.filter((m) => m.t === "ping").length;
  }
}

let statuses: ConnectionStatus[];
let connection: Connection;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.spyOn(Math, "random").mockReturnValue(0.5); // không lệch ngẫu nhiên
  FakeSocket.all = [];
  statuses = [];
  connection = new Connection("ws://test/ws", { onStatus: (s) => statuses.push(s), onMessage: () => {} });
  connection.connect();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("chào bằng đúng phiên bản rồi chuyển sang trực tuyến", () => {
  FakeSocket.last.open();
  expect(FakeSocket.last.sent).toEqual([{ t: "hello", d: { v: PROTOCOL_VERSION } }]);
  expect(statuses).toEqual([]);
  FakeSocket.last.welcome();
  expect(statuses).toEqual(["online"]);
});

test("đo giờ 5 lần khi mới vào, sau đó 30 giây một lần", () => {
  const socket = FakeSocket.last;
  socket.welcome();
  const answer = setInterval(() => socket.pong(), 50);
  vi.advanceTimersByTime(1_000);
  expect(socket.pings).toBe(5);
  vi.advanceTimersByTime(30_000);
  expect(socket.pings).toBe(6);
  clearInterval(answer);
});

test("nối lại với khoảng chờ tăng dần tới 15 giây, thành công thì tính lại từ đầu", () => {
  FakeSocket.last.welcome();
  FakeSocket.last.drop();
  expect(statuses.at(-1)).toBe("reconnecting");
  for (const delay of [1_000, 2_000, 4_000, 8_000, 15_000, 15_000]) {
    const count = FakeSocket.all.length;
    vi.advanceTimersByTime(delay - 1);
    expect(FakeSocket.all.length).toBe(count);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all.length).toBe(count + 1);
    FakeSocket.last.drop();
  }
  vi.advanceTimersByTime(15_000);
  FakeSocket.last.welcome();
  expect(statuses.at(-1)).toBe("online");
  FakeSocket.last.drop();
  const count = FakeSocket.all.length;
  vi.advanceTimersByTime(1_000);
  expect(FakeSocket.all.length).toBe(count + 1);
});

test("phát hiện kết nối chết ngầm khi máy chủ không trả lời ping", () => {
  FakeSocket.last.welcome();
  vi.advanceTimersByTime(4_999);
  expect(statuses.at(-1)).toBe("online");
  vi.advanceTimersByTime(1);
  expect(statuses.at(-1)).toBe("reconnecting");
});

test("máy chủ nhận kết nối nhưng không chào lại thì cũng nối lại", () => {
  FakeSocket.last.open();
  vi.advanceTimersByTime(5_000);
  expect(statuses.at(-1)).toBe("reconnecting");
});

test("quay lại tab thì nối ngay, không đợi hết khoảng chờ", () => {
  FakeSocket.last.welcome();
  FakeSocket.last.drop();
  connection.check();
  expect(FakeSocket.all.length).toBe(2);
  vi.advanceTimersByTime(4_000); // hẹn giờ cũ không được mở thêm kết nối thứ ba
  expect(FakeSocket.all.length).toBe(2);
});

test("bản cũ thì dừng hẳn, không nối lại", () => {
  FakeSocket.last.open();
  FakeSocket.last.drop(CloseCode.versionMismatch);
  expect(statuses.at(-1)).toBe("outdated");
  connection.check();
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.all.length).toBe(1);
});
