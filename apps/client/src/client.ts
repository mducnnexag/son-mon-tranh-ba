import { Connection } from "./net/connection.ts";
import { useLink } from "./net/link.ts";
import { getSession } from "./net/session.ts";
import { apply, phase, status } from "./state/game.ts";

const socketUrl = new URL("/ws", location.href);
socketUrl.protocol = location.protocol === "https:" ? "wss:" : "ws:";

const connection = new Connection(socketUrl.href, {
  onStatus: (next) => {
    status.value = next;
    if (next === "unauthorized") phase.value = "guest";
  },
  onMessage: (message) => {
    apply(message);
    if (message.t === "welcome") phase.value = "playing";
  },
});

/** Mở kết nối vào game. Gọi sau khi đã có phiên đăng nhập, ví dụ ngay sau khi tạo nhân vật. */
export function enter(): void {
  useLink(connection);
  connection.connect();
}

export async function boot(): Promise<void> {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("mock")) {
    const { startMock } = await import("./dev/mock.ts");
    startMock();
    return;
  }
  // Điện thoại thường ngắt ngầm kết nối của tab bị ẩn, nên kiểm tra ngay khi quay lại.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) connection.check();
  });
  window.addEventListener("online", () => connection.check());

  for (;;) {
    try {
      const session = await getSession();
      if (session.player) enter();
      else phase.value = "guest";
      return;
    } catch {
      status.value = "reconnecting";
      await new Promise((done) => setTimeout(done, 2_000));
    }
  }
}
