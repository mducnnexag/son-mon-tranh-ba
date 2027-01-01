import type { CommandArgs, CommandErrorCode, CommandName, CommandResults } from "@smtb/protocol";

/** Lệnh bị máy chủ từ chối, hoặc không gửi được (`offline`). */
export class CommandError extends Error {
  readonly code: CommandErrorCode | "offline";
  constructor(code: CommandErrorCode | "offline") {
    super(code);
    this.code = code;
  }
}

/** Đường tới máy chủ: thật (`Connection`) hoặc giả (`dev/mock.ts`). */
export interface Link {
  send<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K]>;
  /** Báo vùng đang nhìn, tính bằng ô. Gọi thoải mái, lớp này tự gộp bớt. */
  setView(view: { x0: number; y0: number; x1: number; y1: number }): void;
}

let current: Link | null = null;
export function useLink(link: Link): void {
  current = link;
}

/** Gửi lệnh và chờ máy chủ trả lời. Ném `CommandError` nếu bị từ chối. */
export function send<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K]> {
  return current ? current.send(name, args) : Promise.reject(new CommandError("offline"));
}
export function setView(view: { x0: number; y0: number; x1: number; y1: number }): void {
  current?.setView(view);
}
