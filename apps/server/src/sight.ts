import { world as config } from "@smtb/config";
import type { ArmyView } from "@smtb/protocol";

/** Một khoảng mảnh bản đồ, gồm cả hai đầu. */
export type Range = { x0: number; y0: number; x1: number; y1: number };

export const chunkOf = (cell: number): number => Math.floor(cell / config.chunkSize);

/** Các mảnh mà vùng nhìn chạm tới, nới thêm một mảnh để kéo bản đồ không thấy chỗ trống. */
export function toRange(view: { x0: number; y0: number; x1: number; y1: number }): Range {
  return { x0: chunkOf(view.x0) - 1, y0: chunkOf(view.y0) - 1, x1: chunkOf(view.x1) + 1, y1: chunkOf(view.y1) + 1 };
}

export function covers(range: Range | null, x: number, y: number): boolean {
  return coversChunk(range, chunkOf(x), chunkOf(y));
}

export function coversChunk(range: Range | null, cx: number, cy: number): boolean {
  return range !== null && cx >= range.x0 && cx <= range.x1 && cy >= range.y0 && cy <= range.y1;
}

export function sameRange(a: Range | null, b: Range | null): boolean {
  return a === b || (a !== null && b !== null && a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1);
}

/** Người khác thấy trước chừng này đường đi của một đạo quân. */
const AHEAD_MS = 60_000;
/** Phần thấy trước còn ít hơn chừng này thì gửi tiếp. Phải dư hơn nhiều so với một nhịp và độ trễ mạng. */
const REFRESH_MS = 15_000;

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * Điểm cuối của đường đi chính là đích đến, mà đích của quân người khác phải do thám mới biết.
 * Nên chỉ gửi phần đường sẽ đi trong một phút tới. `refreshAt` là lúc phải gửi tiếp, `null` nếu đã hết đường.
 */
export function hideDestination(army: ArmyView, now: number): { view: ArmyView; refreshAt: number | null } {
  const { own: _own, ...view } = army;
  const until = Math.max(now, army.start) + AHEAD_MS;
  let left = ((until - army.start) / 1000) * army.speed;
  for (let i = 1; i < army.path.length; i++) {
    const [ax, ay] = army.path[i - 1]!;
    const [bx, by] = army.path[i]!;
    const length = Math.hypot(bx - ax, by - ay);
    if (left < length) {
      const t = left / length;
      const cut: [number, number] = [round(ax + (bx - ax) * t), round(ay + (by - ay) * t)];
      return { view: { ...view, path: [...army.path.slice(0, i), cut] }, refreshAt: until - REFRESH_MS };
    }
    left -= length;
  }
  return { view, refreshAt: null };
}
