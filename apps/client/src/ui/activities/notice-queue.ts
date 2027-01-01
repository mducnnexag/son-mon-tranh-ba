/** Xếp hàng thông báo: mỗi lúc một câu, việc gấp đi trước, tin cùng một chuyện gộp làm một. */
import type { Notice } from "@smtb/protocol";
import type { Panel } from "../../state/ui.ts";
import { noticeView, type NoticeView } from "./notice-text.ts";

export type Waiting = { key: string; /** 0 là gấp, 2 là tin nhẹ. */ rank: 0 | 1 | 2; view: NoticeView; /** Người để cảm ơn bằng một chạm. */ thank?: string; /** Chỗ vừa xảy ra chuyện, để bay tới xem. */ at?: { x: number; y: number } };

const LIMIT = 4;
const matters = new Set<Notice["code"]>(["raid_won", "fragment_gained", "encounter_found", "boss_here", "boss_soon", "rally_started", "defense_wave", "defense_end", "guild_joined", "ambush_sprung", "convoy_near", "trap_sprung", "aided"]);

/** Tin mà màn hình đã tự nói rồi, hiện thêm chỉ che mất chỗ cần bấm. */
export function alreadyShown(notice: Notice, panel: Panel | null): boolean {
  // Thẻ nhiệm vụ đã đổi màu và mời nhận thưởng.
  if (notice.code === "quest_done") return notice.params?.kind === "main" || panel?.kind === "quests";
  if (notice.code === "build_done") return panel?.kind === "building" && panel.building === notice.params?.building;
  return false;
}

export function enqueue(queue: readonly Waiting[], notice: Notice): readonly Waiting[] {
  const view = noticeView(notice);
  if (!view) return queue;
  const { technique, hero, building, troop, by, name, x, y } = notice.params ?? {};
  const key = [notice.code, technique ?? hero ?? building ?? troop ?? by ?? name ?? ""].join(":");
  const rank = view.tone === "bad" ? 0 : matters.has(notice.code) ? 1 : 2;
  const waiting: Waiting = { key, rank, view, ...(notice.code === "aided" && typeof by === "string" && { thank: by }), ...(typeof x === "number" && typeof y === "number" && { at: { x, y } }) };
  const rest = queue.filter((w) => w.key !== key);
  const at = rest.findIndex((w) => w.rank > rank);
  const next = at < 0 ? [...rest, waiting] : [...rest.slice(0, at), waiting, ...rest.slice(at)];
  // Dồn quá nhiều thì bỏ bớt tin nhẹ ở cuối, không để người chơi ngồi đọc chuyện cũ.
  return next.slice(0, LIMIT) as Waiting[];
}

/** Hiện câu này bao lâu (mili giây). Còn tin khác đang đợi thì hiện nhanh hơn. */
export const showFor = (w: Waiting, more: boolean): number => (w.thank || w.at ? 6_000 : w.rank === 0 ? (more ? 3_500 : 5_000) : more ? 2_200 : w.rank === 1 ? 4_000 : 2_800);
