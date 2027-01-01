import { emptyChange, type GameWorld, type Log } from "./world.ts";
import type { AdminAction, Store } from "./store.ts";

const POLL_MS = 2_000;
/** Lời nhắn để lâu hơn mức này (máy chủ đang tắt) thì không còn đúng lúc nữa. */
const STALE_MS = 5 * 60_000;

/** Nhận việc quản trị từ cơ sở dữ liệu, do `admin.ts` đưa vào. */
export class AdminQueue {
  #store: Store;
  #world: GameWorld;
  #gateway: { signOut(player: string): void };
  #log: Log;
  #timer: NodeJS.Timeout;

  constructor(store: Store, world: GameWorld, gateway: { signOut(player: string): void }, log: Log) {
    this.#store = store;
    this.#world = world;
    this.#gateway = gateway;
    this.#log = log;
    this.#timer = setInterval(() => void this.poll(), POLL_MS);
  }

  close(): void {
    clearInterval(this.#timer);
  }

  async poll(): Promise<void> {
    try {
      for (const action of await this.#store.takeAdminActions()) {
        this.#run(action);
        this.#log.info({ ...action }, "đã làm việc quản trị");
      }
    } catch (error) {
      this.#log.warn({ err: error }, "không đọc được việc quản trị");
    }
  }

  #run({ action, args, ageMs }: AdminAction): void {
    switch (action) {
      case "say":
        if (ageMs > STALE_MS) return;
        this.#world.onChange({ ...emptyChange(), notices: [{ player: "all", notice: { code: "server_message", params: { text: String(args.text) } } }] });
        break;
      case "mute":
        this.#world.chat.mute(String(args.player), Number(args.until));
        break;
      case "sign_out":
        this.#gateway.signOut(String(args.player));
        break;
    }
  }
}
