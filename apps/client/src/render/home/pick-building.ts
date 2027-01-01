import type { BuildingId } from "@smtb/config";

/** Khung một công trình trên màn hình, điểm ảnh CSS. `depth`: cách camera bao xa. */
export type Spotted = { building: BuildingId; x0: number; y0: number; x1: number; y1: number; depth: number };

const MIN_SIDE = 44;

/** Công trình dưới ngón tay: khung nhỏ được nới tới 44 điểm, khung chồng nhau thì lấy cái có tâm gần ngón tay hơn. */
export function pickBuilding(list: readonly Spotted[], x: number, y: number): BuildingId | null {
  let best: BuildingId | null = null;
  let bestScore = Infinity;
  for (const box of list) {
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const w = Math.max(MIN_SIDE, box.x1 - box.x0) / 2;
    const h = Math.max(MIN_SIDE, box.y1 - box.y0) / 2;
    const dx = Math.abs(x - cx) / w;
    const dy = Math.abs(y - cy) / h;
    if (dx > 1 || dy > 1) continue;
    // Nhà đứng trước che nhà đứng sau, nên được ưu tiên nhẹ.
    const score = Math.hypot(dx, dy) + box.depth * 0.01;
    if (score < bestScore) {
      bestScore = score;
      best = box.building;
    }
  }
  return best;
}
