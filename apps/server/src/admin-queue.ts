import { emptyChange, type GameWorld, type Log } from "./world.ts";
import type { Reward } from "@smtb/config";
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
  #restart: () => void;
  #waiting: AdminAction[] = [];
  #timer: NodeJS.Timeout;

  /** `restart` tắt máy chủ để trình quản lý (Docker) bật lại. */
  constructor(store: Store, world: GameWorld, gateway: { signOut(player: string): void }, log: Log, restart: () => void = () => {}) {
    this.#restart = restart;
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
      const taken = [...this.#waiting.splice(0), ...(await this.#store.takeAdminActions())];
      for (const action of taken) {
        // Giờ thế giới đang dừng thì chưa trao quà được. Giữ lại, lần sau làm tiếp.
        if (action.action === "gift" && !this.#world.clock.running) {
          this.#waiting.push(action);
          continue;
        }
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
      case "gift": {
        // Máy chủ đang tắt thì quà chờ tới lúc bật lại, không mất.
        const { players } = this.#world.game.state;
        const receivers = args.player === "all" ? [...players.values()].filter((p) => !p.npc).map((p) => p.id) : [String(args.player)];
        for (const player of receivers) {
          if (!players.has(player)) continue;
          const reward = this.#world.act(() => this.#world.game.give(player, args.reward as Reward));
          this.#world.track(player, "gift");
          this.#world.onChange({ ...emptyChange(), notices: [{ player, notice: { code: "server_message", params: { text: String(args.text) }, reward } }] });
        }
        break;
      }
      case "restart":
        // Lệnh để lại từ trước khi máy chủ này bật thì đã xong rồi, không tắt thêm lần nữa.
        if (ageMs < performance.now()) this.#restart();
        break;
    }
  }
}
