/** Khung một nhãn trên màn hình, tính bằng điểm ảnh CSS. */
export type Box = { x: number; y: number; width: number; height: number; priority: number; shown: boolean };

/** Nhãn đang hiện được ưu tiên thêm một chút để không nhấp nháy khi hai nhãn ngang nhau. */
const KEEP = 0.5;

/**
 * Chọn nhãn nào được hiện: ưu tiên cao trước, nhãn nào đè lên nhãn đã chọn thì bỏ, tối đa `limit` nhãn.
 * `x, y` là góc trên bên trái. Trả về chỉ số trong `boxes`.
 */
export function chooseLabels(boxes: readonly Box[], limit: number, gap = 2): Set<number> {
  const order = boxes.map((_, i) => i).sort((a, b) => score(boxes[b]!) - score(boxes[a]!) || a - b);
  const chosen: Box[] = [];
  const result = new Set<number>();
  for (const i of order) {
    if (result.size >= limit) break;
    const box = boxes[i]!;
    const hit = chosen.some(
      (other) =>
        box.x < other.x + other.width + gap &&
        other.x < box.x + box.width + gap &&
        box.y < other.y + other.height + gap &&
        other.y < box.y + box.height + gap,
    );
    if (hit) continue;
    chosen.push(box);
    result.add(i);
  }
  return result;
}

/**
 * Nhãn nào cũng cần thấy thì đè nhau sẽ nhích ra hai bên thay vì giấu bớt. Trả về độ lệch ngang của từng khung.
 * Bề rộng chữ mỗi máy mỗi khác, nên đừng trông vào chỗ hở vài điểm ảnh giữa hai nhãn. Đè quá nửa thì để nguyên.
 */
export function spreadLabels(boxes: readonly Box[], gap = 3): number[] {
  const shift = boxes.map(() => 0);
  for (let round = 0; round < 6; round++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i]!, boxes[j]!];
        if (a.y >= b.y + b.height + gap || b.y >= a.y + a.height + gap) continue;
        const between = b.x + shift[j]! + b.width / 2 - (a.x + shift[i]! + a.width / 2);
        const over = (a.width + b.width) / 2 + gap - Math.abs(between);
        if (over <= 0.01 || over > Math.min(a.width, b.width) / 2) continue;
        const push = (between < 0 ? -over : over) / 2;
        shift[i]! -= push;
        shift[j]! += push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return shift;
}

const score = (box: Box): number => box.priority + (box.shown ? KEEP : 0);
