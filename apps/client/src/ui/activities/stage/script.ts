/**
 * Kịch bản của trận xem nhanh: đổi diễn biến trong chiến báo thành từng nhịp đánh trên sân khấu.
 * Chỉ tính toán. Mọi con số bay lên đều lấy từ diễn biến, cộng lại đúng bằng tổng quân mất.
 */
import type { HeroId } from "@smtb/config";
import type { BattleLog } from "@smtb/protocol";

/** Phần quân còn lại của hai bên tại giây `t`, nội suy giữa các mốc. */
export function shareAt(log: BattleLog, t: number): [number, number] {
  const { points } = log;
  const last = points.at(-1);
  if (!last) return [1, 1];
  if (t >= last[0]) return [last[1] / 1000, last[2] / 1000];
  const at = points.findIndex((p) => p[0] > t);
  if (at <= 0) return [points[0]![1] / 1000, points[0]![2] / 1000];
  const [a, b] = [points[at - 1]!, points[at]!];
  const k = (t - a[0]) / Math.max(0.001, b[0] - a[0]);
  return [(a[1] + (b[1] - a[1]) * k) / 1000, (a[2] + (b[2] - a[2]) * k) / 1000];
}

export type Cast = { mine: boolean; hero: HeroId; /** Diễn gọn, không dừng hình lấy đà. */ brief: boolean };
export type Beat = {
  /** Nhịp này gồm đoạn `(from, to]` giây của trận thật. */
  from: number;
  to: number;
  /** Mili giây trên sân khấu: lúc bắt đầu lấy đà, và lúc đòn chạm. */
  start: number;
  impact: number;
  /** Quân mất trong nhịp. Âm là có người đứng dậy trở lại. */
  lost: { mine: number; foe: number };
  /** Quân còn lại sau nhịp. */
  left: { mine: number; foe: number };
  cast: Cast | null;
  /** Bên ra đòn trước trong nhịp thường. */
  leads: "mine" | "foe";
};
export type Script = { beats: Beat[]; length: number };

export const INTRO = 620;
export const OUTRO = 420;
/** Các mốc của màn tỷ võ đầu trận, tính từ lúc mở màn. */
export const DUEL = { start: 480, reveal: 900, ready: 1_500, impact: 1_900, leave: 2_650, end: 3_000 };
const QUIET = { windup: 230, rest: 340 };
const FULL = { windup: 620, rest: 760 };
const BRIEF = { windup: 300, rest: 380 };
/** Mỗi bên chừng này tuyệt kỹ đầu tiên được diễn đủ, sau đó diễn gọn để trận dài không lê thê. */
const FULL_CASTS = 2;

type Count = { initial: number; left: number };
export function scriptOf(log: BattleLog, sides: { mine: Count; foe: Count }, duel = false): Script {
  const end = log.points.at(-1)?.[0] ?? 0;
  if (end <= 0) return { beats: [], length: 0 };

  const after = (at: number) => log.points.find((p) => p[0] > at)?.[0] ?? end;
  const casts = [...log.signatures]
    .sort((a, b) => a.at - b.at)
    .map((s) => ({ ...s, to: after(s.at) }));
  const quietCount = Math.min(8, Math.max(4, Math.round(end / 14)));
  const step = end / quietCount;
  const quiet = Array.from({ length: quietCount }, (_, i) => (i + 1) * step).filter((t) => !casts.some((c) => Math.abs(c.to - t) < step * 0.45));
  // Bao giờ cũng giao thủ một lần rồi mới tới tuyệt kỹ.
  if (casts[0] && casts[0].at >= 2 && !quiet.some((t) => t < casts[0]!.to)) quiet.unshift(casts[0].at * 0.7);
  // Nhịp cuối phải chạm đúng lúc trận kết thúc, dù là đòn thường hay tuyệt kỹ.
  if (!quiet.includes(end) && !casts.some((c) => c.to >= end)) quiet.push(end);
  const marks = [...casts.map((c) => ({ to: c.to, cast: c as (typeof casts)[number] | null })), ...quiet.map((to) => ({ to, cast: null }))].sort((a, b) => a.to - b.to || Number(!a.cast) - Number(!b.cast));

  // Diễn biến chỉ ghi tới phần nghìn. Cuối trận lấy đúng số quân còn lại, trừ khi sau trận có người đứng dậy thêm.
  const exact = ({ initial, left }: Count, share: number, last: boolean) => {
    const near = Math.round(share * initial);
    return last && Math.abs(near - left) <= Math.ceil(initial / 1000) ? left : near;
  };
  const count = (t: number) => {
    const [a, b] = shareAt(log, t);
    return { mine: exact(sides.mine, a, t >= end), foe: exact(sides.foe, b, t >= end) };
  };
  const shown = { mine: 0, foe: 0 };
  const left = count(0);
  let clock = duel ? DUEL.end : INTRO;
  let from = 0;
  const beats = marks.map(({ to, cast }, i): Beat => {
    const now = count(to);
    const lost = { mine: left.mine - now.mine, foe: left.foe - now.foe };
    // Hai bên cùng tung trong một khoảng thì quân mất bên nào tính cho đòn của bên kia.
    if (cast && marks.slice(i + 1).some((m) => m.cast && m.to === to && m.cast.mine !== cast.mine)) lost[cast.mine ? "mine" : "foe"] = 0;
    left.mine -= lost.mine;
    left.foe -= lost.foe;
    const brief = !!cast && shown[cast.mine ? "mine" : "foe"]++ >= FULL_CASTS;
    const pace = !cast ? QUIET : brief ? BRIEF : FULL;
    const start = clock;
    const impact = start + pace.windup;
    clock = impact + pace.rest;
    const beat: Beat = { from, to, start, impact, lost, left: { ...left }, cast: cast && { mine: cast.mine, hero: cast.hero, brief }, leads: i % 2 ? "foe" : "mine" };
    from = to;
    return beat;
  });
  return { beats, length: clock + OUTRO };
}

/** Chia một số quân thành `n` phần gần bằng nhau, cộng lại đúng bằng tổng. */
export const split = (total: number, n: number): number[] => Array.from({ length: n }, (_, i) => Math.round((total * (i + 1)) / n) - Math.round((total * i) / n));
