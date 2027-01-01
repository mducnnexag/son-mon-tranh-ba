/** Ổ cắm mạng giả: hai đầu đều nằm trong trang, nên trình duyệt và máy chủ vẫn nói chuyện đúng như khi chạy thật. */
import type { Gateway } from "../../server/src/gateway.ts";

type ServerSocket = Parameters<Gateway["accept"]>[0];
const [CONNECTING, OPEN, CLOSED] = [0, 1, 3];

/** Dựng lớp thay cho `WebSocket` của trình duyệt. `accept` nhận đầu bên máy chủ của mỗi kết nối mới. */
export function localSocket(accept: (socket: ServerSocket) => void): typeof WebSocket {
  return class LocalSocket {
    static readonly OPEN = OPEN;
    readyState = CONNECTING;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onclose: ((event: { code: number }) => void) | null = null;
    readonly #heard = new Map<string, ((...args: unknown[]) => void)[]>();

    constructor() {
      queueMicrotask(() => {
        if (this.readyState !== CONNECTING) return;
        this.readyState = OPEN;
        const client = this;
        accept({
          OPEN,
          bufferedAmount: 0,
          get readyState() {
            return client.readyState;
          },
          on: (event: string, run: (...args: unknown[]) => void) => void this.#heard.set(event, [...(this.#heard.get(event) ?? []), run]),
          send: (data: string) => queueMicrotask(() => this.onmessage?.({ data })),
          close: (code = 1005) => this.#end(code),
          terminate: () => this.#end(1006),
          ping: () => this.#emit("pong"),
        } as unknown as ServerSocket);
        this.onopen?.();
      });
    }

    send(data: string): void {
      // Như qua mạng: bên gửi chạy xong việc của mình rồi bên kia mới nhận.
      queueMicrotask(() => this.readyState === OPEN && this.#emit("message", data, false));
    }

    close(): void {
      this.#end(1005);
    }

    #emit(event: string, ...args: unknown[]): void {
      for (const run of this.#heard.get(event) ?? []) run(...args);
    }

    #end(code: number): void {
      if (this.readyState === CLOSED) return;
      this.readyState = CLOSED;
      // Tin đã gửi trước đó phải tới nơi trước khi báo đóng.
      queueMicrotask(() => {
        this.#emit("close", code);
        this.onclose?.({ code });
      });
    }
  } as unknown as typeof WebSocket;
}
