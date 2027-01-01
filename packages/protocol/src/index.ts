import type { ClientMessage } from "./schema.ts";

export type { ClientMessage };

/** Tăng lên mỗi khi tin nhắn hoặc cách sinh bản đồ thay đổi không tương thích. */
export const PROTOCOL_VERSION = 1;

export type WorldInfo = {
  seed: number;
  mapSize: number;
};

/** Trạng thái đồng hồ thế giới tại lúc máy chủ gửi. */
export type ClockState = {
  worldMs: number;
  running: boolean;
};

export type ErrorCode = "bad_message" | "version_mismatch" | "hello_required" | "rate_limited";

export type ServerMessage =
  | { t: "welcome"; d: { world: WorldInfo; clock: ClockState } }
  | { t: "pong"; d: { sentAt: number; clock: ClockState } }
  | { t: "clock"; d: ClockState }
  | { t: "error"; id?: string; d: { code: ErrorCode } };

/** Mã đóng kết nối, nằm trong khoảng 4000–4999 dành cho ứng dụng. */
export const CloseCode = {
  versionMismatch: 4001,
  helloRequired: 4002,
  rateLimited: 4003,
  /** Tin sai định dạng. */
  badMessage: 4004,
} as const;
