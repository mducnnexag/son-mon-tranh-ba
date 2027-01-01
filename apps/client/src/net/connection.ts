import { net as config } from "@smtb/config";
import { CloseCode, PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from "@smtb/protocol";

export type ConnectionStatus = "connecting" | "online" | "reconnecting" | "outdated";

type Handlers = {
  onStatus(status: ConnectionStatus): void;
  onMessage(message: ServerMessage): void;
};

/** Giữ kết nối tới máy chủ: chào, đo giờ, phát hiện đứt ngầm và tự nối lại. */
export class Connection {
  #url: string;
  #handlers: Handlers;
  #socket: WebSocket | null = null;
  #status: ConnectionStatus = "connecting";
  #attempt = 0;
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  #pingTimer: ReturnType<typeof setTimeout> | undefined;
  /** Chạy khi đang chờ máy chủ trả lời. Hết giờ nghĩa là kết nối đã chết ngầm. */
  #replyTimer: ReturnType<typeof setTimeout> | undefined;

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
    socket.onopen = () => this.send({ t: "hello", d: { v: PROTOCOL_VERSION } });
    socket.onmessage = (event) => this.#receive(JSON.parse(event.data as string) as ServerMessage);
    socket.onclose = (event) => this.#lost(event.code);
  }

  send(message: ClientMessage): void {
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
    this.#handlers.onMessage(message);
    if (message.t === "welcome") this.#syncClock(config.syncBurst);
  }

  /** Đo vài lần liền khi mới vào, sau đó đo thưa. */
  #syncClock(burstLeft: number): void {
    clearTimeout(this.#pingTimer);
    this.#ping();
    const wait = burstLeft > 1 ? config.syncBurstGapMs : config.syncIntervalMs;
    this.#pingTimer = setTimeout(() => this.#syncClock(Math.max(1, burstLeft - 1)), wait);
  }

  #ping(): void {
    this.send({ t: "ping", d: { sentAt: performance.now() } });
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

    if (closeCode === CloseCode.versionMismatch) {
      this.#setStatus("outdated");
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
