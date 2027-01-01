import { signal } from "@preact/signals";
import { Connection } from "./net/connection.ts";
import { useLink } from "./net/link.ts";
import * as session from "./net/session.ts";
import { apply, phase, status } from "./state/game.ts";
import { keepRecoveryCode, showRecovery } from "./ui/prefs.ts";

const socketUrl = new URL("/ws", document.baseURI);
socketUrl.protocol = socketUrl.protocol === "https:" ? "wss:" : "ws:";

const connection = new Connection(socketUrl.href, {
  onStatus: (next) => {
    status.value = next;
    if (next === "unauthorized") {
      phase.value = "guest";
      // Hỏi xem vì sao bị mời ra: hết phiên, hay tài khoản bị khóa.
      void account.getSession().then((info) => (bannedUntil.value = info.bannedUntil ?? null), () => undefined);
    }
  },
  onMessage: (message) => {
    apply(message);
    if (message.t === "welcome") phase.value = "playing";
  },
});

/** Đường đăng nhập: máy chủ thật, hoặc bản giả khi mở với `?mock`. */
type Account = Pick<typeof session, "getSession" | "register" | "recover" | "logout"> & { enter(): void };
let account: Account = {
  ...session,
  enter() {
    useLink(connection);
    connection.connect();
  },
};

export const inviteRequired = signal(false);
/** Tài khoản trên máy này đang bị khóa tới lúc đó, giờ thật. */
export const bannedUntil = signal<number | null>(null);

/** Tạo nhân vật rồi vào game luôn. Ném `SessionError`. */
export async function signUp(input: Parameters<typeof session.register>[0]): Promise<void> {
  const info = await account.register(input);
  if (info.recoveryCode) {
    keepRecoveryCode(info.recoveryCode);
    showRecovery.value = true;
  }
  account.enter();
}
export async function signIn(code: string): Promise<void> {
  await account.recover(code);
  account.enter();
}
export async function signOut(): Promise<void> {
  await account.logout();
  // Tải lại là cách chắc chắn nhất để bỏ hết dữ liệu của nhân vật cũ.
  location.reload();
}
/** Giành lại phiên khi tài khoản đang mở ở nơi khác. */
export const reenter = (): void => account.enter();

export async function boot(): Promise<void> {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("mock")) {
    const { mockAccount } = await import("./dev/mock.ts");
    account = mockAccount;
  } else {
    // Điện thoại thường ngắt ngầm kết nối của tab bị ẩn, nên kiểm tra ngay khi quay lại.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) connection.check();
    });
    window.addEventListener("online", () => connection.check());
  }

  for (;;) {
    try {
      const info = await account.getSession();
      inviteRequired.value = info.inviteRequired;
      bannedUntil.value = info.bannedUntil ?? null;
      if (info.player) account.enter();
      else phase.value = "guest";
      return;
    } catch {
      status.value = "reconnecting";
      await new Promise((done) => setTimeout(done, 2_000));
    }
  }
}
