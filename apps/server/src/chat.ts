import { chat as config } from "@smtb/config";
import { GameError, type Player } from "@smtb/sim";
import { shortId } from "./reports.ts";
import type { StoredChat, Table } from "./store.ts";

/** Ký tự điều khiển và ký tự đảo chiều chữ: không hiện ra nhưng làm hỏng dòng chữ của người khác. */
const HIDDEN = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;

/** Trò chuyện: kênh chung và kênh của từng bang, mỗi kênh giữ `chat.history` tin gần nhất. */
export class ChatBook {
  #byId = new Map<string, StoredChat>();
  /** Khóa là mã bang, hoặc chuỗi rỗng cho kênh chung. Cũ nhất đứng đầu. */
  #channels = new Map<string, StoredChat[]>();
  #lastSentAt = new Map<string, number>();
  /** Bị cấm chat tới lúc nào, theo giờ thật. */
  #mutedUntil = new Map<string, number>();
  #touch: (table: Table, id: string) => void;

  constructor(saved: StoredChat[], touch: (table: Table, id: string) => void) {
    this.#touch = touch;
    for (const message of saved.sort((a, b) => a.at - b.at)) this.#insert(message);
  }

  get(id: string): StoredChat | undefined {
    return this.#byId.get(id);
  }

  mute(player: string, until: number): void {
    this.#mutedUntil.set(player, until);
  }

  /** `tag` là hiệu của bang, hiện cạnh tên. */
  send(player: Player, tag: string | null, channel: "world" | "guild", raw: string, at: number): StoredChat {
    const text = raw.replace(HIDDEN, "").trim();
    if (!text) throw new GameError("nothing_to_do");
    if ((this.#mutedUntil.get(player.id) ?? 0) > Date.now()) throw new GameError("muted");
    if (channel === "guild" && !player.guildId) throw new GameError("not_in_guild");
    if (at - (this.#lastSentAt.get(player.id) ?? -Infinity) < config.minGapMs) throw new GameError("too_fast");
    this.#lastSentAt.set(player.id, at);
    const message: StoredChat = {
      id: shortId("m"),
      at,
      channel,
      from: player.id,
      name: player.name,
      sect: player.sect,
      guild: tag,
      text,
      ...(channel === "guild" && { guildId: player.guildId! }),
    };
    this.#insert(message);
    this.#touch("chat", message.id);
    return message;
  }

  /** Các tin người này được thấy, cũ nhất đứng đầu. */
  history(player: Player): StoredChat[] {
    const channels = [this.#channels.get(""), player.guildId ? this.#channels.get(player.guildId) : undefined];
    return channels.flatMap((list) => list ?? []).filter((m) => canSee(player, m)).sort((a, b) => a.at - b.at);
  }

  /** Bang đã giải tán thì bỏ luôn kênh của bang đó. */
  dropGuild(guildId: string): void {
    for (const message of this.#channels.get(guildId) ?? []) {
      this.#byId.delete(message.id);
      this.#touch("chat", message.id);
    }
    this.#channels.delete(guildId);
  }

  #insert(message: StoredChat): void {
    this.#byId.set(message.id, message);
    const key = message.guildId ?? "";
    const list = this.#channels.get(key) ?? [];
    this.#channels.set(key, list);
    list.push(message);
    if (list.length <= config.history) return;
    const old = list.shift()!;
    this.#byId.delete(old.id);
    this.#touch("chat", old.id);
  }
}

export function canSee(player: Player, message: StoredChat): boolean {
  if (message.channel === "guild" && message.guildId !== player.guildId) return false;
  return !player.blocked.includes(message.from);
}
