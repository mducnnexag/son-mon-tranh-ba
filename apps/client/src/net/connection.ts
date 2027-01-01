import { net as config } from "@smtb/config";
import {
  CloseCode,
  PROTOCOL_VERSION,
  type CommandArgs,
  type CommandName,
  type CommandResults,
  type ControlMessage,
  type ServerMessage,
} from "@smtb/protocol";
import { CommandError, type Link } from "./link.ts";

/** `replaced`: tài khoản vừa mở ở nơi khác. `unauthorized`: phiên đăng nhập đã hết. Hai trường hợp này không tự nối lại. */
export type ConnectionStatus = "connecting" | "online" | "reconnecting" | "outdated" | "replaced" | "unauthorized";

const COMMAND_TIMEOUT_MS = 10_000;
const VIEW_GAP_MS = 250;
type View = { x0: number; y0: number; x1: number; y1: number };
type Waiting = { resolve(value: unknown): void; reject(error: CommandError): void; timer: ReturnType<typeof setTimeout> };

type Handlers = {
  onStatus(status: ConnectionStatus): void;
  onMessage(message: ServerMessage): void;
};

/** Giữ kết nối tới máy chủ: chào, gửi lệnh, đo giờ, phát hiện đứt ngầm và tự nối lại. */
export class Connection implements Link {
  #url: string;
  #handlers: Handlers;
  #socket: WebSocket | null = null;
  #status: ConnectionStatus = "connecting";
  #attempt = 0;
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  #pingTimer: ReturnType<typeof setTimeout> | undefined;
  /** Chạy khi đang chờ máy chủ trả lời. Hết giờ nghĩa là kết nối đã chết ngầm. */
  #replyTimer: ReturnType<typeof setTimeout> | undefined;
  #waiting = new Map<string, Waiting>();
  #nextId = 1;
  /** Phần đầu của mã lệnh, khác nhau giữa các lần mở trang để máy chủ không nhầm với lệnh cũ. */
  #session = Math.random().toString(36).slice(2, 8);
  #view: View | null = null;
  #viewTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(url: string, handlers: Handlers) {
    this.#url = url;
    this.#handlers = handlers;
  }

  connect(): void {
    clearTimeout(this.#retryTimer);
    this.#retryTimer = undefined;
    const socket = new WebSocket(this.#url);
    this.#socket = socket;
    this.#expectReply();
    socket.onopen = () => this.#post({ t: "hello", d: { v: PROTOCOL_VERSION } });
    socket.onmessage = (event) => this.#receive(JSON.parse(event.data as string) as ServerMessage);
    socket.onclose = (event) => this.#lost(event.code);
  }

  send<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K]> {
    if (this.#status !== "online") return Promise.reject(new CommandError("offline"));
    const id = `${this.#session}-${this.#nextId++}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new CommandError("offline"));
      }, COMMAND_TIMEOUT_MS);
      this.#waiting.set(id, { resolve: resolve as (value: unknown) => void, reject, timer });
      this.#socket?.send(JSON.stringify({ t: name, id, d: args }));
    });
  }

  setView(view: View): void {
    const last = this.#view;
    if (last && last.x0 === view.x0 && last.y0 === view.y0 && last.x1 === view.x1 && last.y1 === view.y1) return;
    this.#view = view;
    this.#viewTimer ??= setTimeout(() => {
      this.#viewTimer = undefined;
      this.#sendView();
    }, VIEW_GAP_MS);
  }

  #sendView(): void {
    if (this.#view && this.#status === "online") this.#post({ t: "view.set", d: this.#view });
  }

  #post(message: ControlMessage): void {
    if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }

  /** Gọi khi người chơi quay lại tab hoặc máy có mạng trở lại. */
  check(): void {
    if (this.#status === "online") this.#ping();
    else if (this.#retryTimer !== undefined) this.connect();
  }

  #receive(message: ServerMessage): void {
    clearTimeout(this.#replyTimer);
    this.#replyTimer = undefined;
    if (message.t === "welcome") {
      this.#attempt = 0;
      this.#setStatus("online");
    }
    if (message.t === "ok" || message.t === "fail") {
      const waiting = this.#waiting.get(message.id);
      if (!waiting) return;
      this.#waiting.delete(message.id);
      clearTimeout(waiting.timer);
      if (message.t === "ok") waiting.resolve(message.d);
      else waiting.reject(new CommandError(message.d.code));
      return;
    }
    this.#handlers.onMessage(message);
    if (message.t === "welcome") {
      this.#syncClock(config.syncBurst);
      this.#sendView();
    }
  }

  /** Đo vài lần liền khi mới vào, sau đó đo thưa. */
  #syncClock(burstLeft: number): void {
    clearTimeout(this.#pingTimer);
    this.#ping();
    const wait = burstLeft > 1 ? config.syncBurstGapMs : config.syncIntervalMs;
    this.#pingTimer = setTimeout(() => this.#syncClock(Math.max(1, burstLeft - 1)), wait);
  }

  #ping(): void {
    this.#post({ t: "ping", d: { sentAt: performance.now() } });
    this.#expectReply();
  }

  #expectReply(): void {
    this.#replyTimer ??= setTimeout(() => this.#lost(0), config.pongTimeoutMs);
  }

  #lost(closeCode: number): void {
    const socket = this.#socket;
    if (!socket) return;
    this.#socket = null;
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
    clearTimeout(this.#pingTimer);
    clearTimeout(this.#replyTimer);
    this.#replyTimer = undefined;
    for (const waiting of this.#waiting.values()) {
      clearTimeout(waiting.timer);
      waiting.reject(new CommandError("offline"));
    }
    this.#waiting.clear();

    const final = { [CloseCode.versionMismatch]: "outdated", [CloseCode.replaced]: "replaced", [CloseCode.unauthorized]: "unauthorized" } as const;
    if (closeCode in final) {
      this.#setStatus(final[closeCode as keyof typeof final]);
      return;
    }
    this.#setStatus("reconnecting");
    const delays = config.reconnectDelaysMs;
    const delay = delays[Math.min(this.#attempt++, delays.length - 1)]!;
    // Lệch ngẫu nhiên để máy chủ khởi động lại không bị mọi người nối vào cùng lúc.
    this.#retryTimer = setTimeout(() => this.connect(), delay * (0.8 + Math.random() * 0.4));
  }

  #setStatus(status: ConnectionStatus): void {
    if (this.#status === status) return;
    this.#status = status;
    this.#handlers.onStatus(status);
  }
}
