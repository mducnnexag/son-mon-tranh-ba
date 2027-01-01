import { signal } from "@preact/signals";
import type { WorldInfo } from "@smtb/protocol";
import type { ConnectionStatus } from "./net/connection.ts";

export const status = signal<ConnectionStatus>("connecting");
export const world = signal<WorldInfo | null>(null);
export const clockRunning = signal(true);
/** Giờ thế giới để hiển thị, `null` khi chưa kết nối lần nào. */
export const worldSeconds = signal<number | null>(null);
export const webglFailed = signal(false);
/** Chỉ số đo đạc, hiện khi mở trang với `?debug`. */
export const debugLine = signal("");
