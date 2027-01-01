/** Trò chuyện: khung thu nhỏ trên HUD và khung đầy đủ hai kênh. Lời nói luôn là chữ thuần. */
import { computed, effect, signal } from "@preact/signals";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { chat as rules } from "@smtb/config";
import type { ChatMessage } from "@smtb/protocol";
import { chat, guild, me, worldNow } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { ago, Button, Crest, Empty, Icon, run, Sheet, Tabs } from "../kit/index.tsx";
import { chatText as text } from "../text-b.ts";

type Channel = ChatMessage["channel"];

export const chatOpen = signal(false);
const channel = signal<Channel>("world");
/** Bảng khác mở ra thì nhường chỗ. */
effect(() => {
  if (panel.value) chatOpen.value = false;
});
export function openChat(to?: Channel): void {
  panel.value = null;
  if (to) channel.value = to;
  chatOpen.value = true;
}

// ───────────── Chưa đọc ─────────────

const KEY = "smtb.chat-seen";
function load(): Record<Channel, number> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Record<Channel, number>>;
    return { world: Number(saved.world) || 0, guild: Number(saved.guild) || 0 };
  } catch {
    return { world: 0, guild: 0 };
  }
}
const seen = signal(load());

/** Giờ thế giới chạy lại từ đầu khi sang mùa mới, nên mốc nằm ở tương lai thì coi như chưa đọc gì. */
export function countUnread(messages: readonly ChatMessage[], seenAt: number, now: number, self: string): number {
  const since = seenAt > now + 60_000 ? 0 : seenAt;
  return messages.filter((m) => m.at > since && m.from !== self).length;
}
const unread = computed<Record<Channel, number>>(() => {
  const self = me.value?.id ?? "";
  const of = (c: Channel) => countUnread(chat.value.filter((m) => m.channel === c), seen.value[c], worldNow(), self);
  return { world: of("world"), guild: guild.value ? of("guild") : 0 };
});
function markSeen(c: Channel): void {
  const last = chat.peek().filter((m) => m.channel === c).at(-1);
  if (!last || seen.peek()[c] === last.at) return;
  seen.value = { ...seen.peek(), [c]: last.at };
  try {
    localStorage.setItem(KEY, JSON.stringify(seen.peek()));
  } catch {
    // Trình duyệt không cho lưu thì số chưa đọc chỉ nhớ tới lúc đóng trang.
  }
}

// ───────────── Khung thu nhỏ ─────────────

export function ChatDock() {
  const player = me.value;
  if (!player || chatOpen.value) return null;
  const visible = chat.value.filter((m) => !player.blocked.includes(m.from) && (m.channel === "world" || guild.value));
  const last = visible.slice(-3);
  const { world, guild: guildCount } = unread.value;
  const count = world + guildCount;
  return (
    <button type="button" class="b-dock" onClick={() => openChat(guildCount > 0 && world === 0 ? "guild" : undefined)} aria-label={count ? `${text.open}, ${text.unread(count)}` : text.open} data-testid="chat-dock">
      <Icon name="chat" />
      <span class="b-dock-lines">
        {last.length === 0 ? (
          <span>{text.emptyWorld}</span>
        ) : (
          last.map((m) => (
            <span key={m.id} data-channel={m.channel}>
              <b>{m.from === player.id ? text.me : m.name}</b> {m.text}
            </span>
          ))
        )}
      </span>
      {count > 0 && <i class="dot num">{count > 99 ? "99+" : count}</i>}
    </button>
  );
}

// ───────────── Khung đầy đủ ─────────────

/** Gộp các lời liền nhau của một người để bớt lặp tên. */
const joins = (a: ChatMessage | undefined, b: ChatMessage): boolean => !!a && a.from === b.from && b.at - a.at < 180_000;

export function ChatPanel() {
  const player = me.value;
  const c = channel.value;
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [away, setAway] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = chat.value.filter((m) => m.channel === c && !player?.blocked.includes(m.from));
  const locked = c === "guild" && !guild.value;
  const last = list.at(-1);

  const toEnd = () => {
    const body = end.current?.parentElement;
    if (body) body.scrollTop = body.scrollHeight;
  };
  useLayoutEffect(() => {
    // Đang đọc lại tin cũ thì đừng kéo người ta xuống.
    if (!away || last?.from === player?.id) toEnd();
    markSeen(c);
  }, [c, last?.id]);
  useLayoutEffect(() => {
    const body = end.current?.parentElement;
    if (!body) return;
    const onScroll = () => setAway(body.scrollHeight - body.scrollTop - body.clientHeight > 80);
    body.addEventListener("scroll", onScroll, { passive: true });
    return () => body.removeEventListener("scroll", onScroll);
  }, []);

  if (!player) return null;
  const submit = async (e: Event) => {
    e.preventDefault();
    const words = draft.trim();
    if (!words || sending) return;
    setSending(true);
    const sent = await run("chat.send", { channel: c, text: words });
    setSending(false);
    if (sent !== undefined) setDraft("");
    field.current?.focus();
  };
  return (
    <Sheet
      title={text.title}
      onClose={() => (chatOpen.value = false)}
      testid="chat-panel"
      tabs={
        <Tabs
          value={c}
          onChange={(next) => (channel.value = next)}
          tabs={[
            { id: "world", label: text.world, badge: c === "world" ? 0 : unread.value.world },
            { id: "guild", label: text.guild, badge: c === "guild" ? 0 : unread.value.guild },
          ]}
        />
      }
      footer={
        !locked && (
          <form class="b-say" onSubmit={submit}>
            <input
              ref={field}
              class="field"
              value={draft}
              maxLength={rules.maxLength}
              placeholder={text.placeholder}
              aria-label={text.placeholder}
              enterkeyhint="send"
              autocomplete="off"
              onInput={(e) => setDraft(e.currentTarget.value)}
              data-testid="chat-input"
            />
            <Button type="submit" kind="good" disabled={!draft.trim() || sending} testid="chat-send">
              {text.send}
            </Button>
          </form>
        )
      }
    >
      {locked ? (
        <div class="b-locked-chat">
          <Empty icon="guild">{text.noGuild}</Empty>
          <Button kind="primary" onClick={() => (panel.value = { kind: "guild" })}>
            {text.findGuild}
          </Button>
        </div>
      ) : list.length === 0 ? (
        <Empty icon="chat">{c === "world" ? text.emptyWorld : text.emptyGuild}</Empty>
      ) : (
        <ol class="b-chat" data-testid={`chat-${c}`}>
          {list.map((m, i) => {
            const mine = m.from === player.id;
            const follows = joins(list[i - 1], m);
            return (
              <li key={m.id} data-mine={mine || undefined} data-follows={follows || undefined}>
                {!mine && !follows && <Crest sect={m.sect} size={34} />}
                <div>
                  {!follows && (
                    <span class="b-chat-who">
                      {mine ? (
                        <b>{text.me}</b>
                      ) : (
                        <button type="button" onClick={() => (panel.value = { kind: "profile", player: m.from })} data-testid={`chat-name-${m.id}`}>
                          {m.guild && c === "world" && <span class="muted">[{m.guild}] </span>}
                          <b>{m.name}</b>
                        </button>
                      )}
                      <small class="muted">{ago((worldNow() - m.at) / 1000)}</small>
                    </span>
                  )}
                  <p>{m.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {away && (
        <button type="button" class="b-latest" onClick={toEnd}>
          {text.latest}
        </button>
      )}
      <div ref={end} />
    </Sheet>
  );
}
