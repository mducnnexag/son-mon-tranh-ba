/** Chỗ này đặt bẫy, dựng tháp hay cho quân nấp được không. Cùng luật với máy chủ, máy chủ vẫn kiểm tra lại. */
import { sectRules, structures } from "@smtb/config";
import { Ground, isWalkable, type Terrain } from "@smtb/sim/shared";

export type PlacingKind = "trap" | "tower" | "ambush";
/**
 * - `ground`: núi, nước, mép bản đồ; với quân nấp thì là chỗ không có rừng hay đèo để ẩn.
 * - `occupied`: vướng mỏ, trại hoặc sát sơn môn.
 * - `far`: xa mọi sơn môn của mình và đồng bang quá.
 */
export type PlacingProblem = "ground" | "occupied" | "far";

type Cell = { x: number; y: number };

/** `homes`: mọi sơn môn đang thấy, `friendly` là của mình hoặc của đồng bang. */
export function placingProblem(
  kind: PlacingKind,
  terrain: Terrain,
  at: Cell,
  homes: Iterable<Cell & { friendly: boolean }>,
  objects: Iterable<Cell>,
): PlacingProblem | null {
  if (!isWalkable(terrain, at.x, at.y)) return "ground";
  if (kind === "ambush") {
    const ground = terrain.ground[at.y * terrain.size + at.x];
    return ground === Ground.forest || ground === Ground.pass ? null : "ground";
  }
  let near = false;
  for (const home of homes) {
    if (beside(at, home)) return "occupied";
    near ||= home.friendly && Math.hypot(home.x - at.x, home.y - at.y) <= structures.reach;
  }
  for (const o of objects) if (under(at, o)) return "occupied";
  return near ? null : "far";
}
/** Sát sơn môn. */
const beside = (at: Cell, home: Cell) => Math.hypot(home.x - at.x, home.y - at.y) < structures.clear || (Math.abs(home.x - at.x) <= 2 && Math.abs(home.y - at.y) <= 2);
/** Ngay trên mỏ hay trại. */
const under = (at: Cell, o: Cell) => Math.abs(o.x - at.x) <= 1 && Math.abs(o.y - at.y) <= 1;

/** Quân nấp không phải ở gần nhà, nhưng xa quá thì bóng mờ nhảy tới nơi người chơi chưa từng ngó. */
const SEEK = 40;
/** Camera nhìn từ phía nam lên, nên ô nằm ngay sau sơn môn hay trại thì bị mái che mất bóng mờ. */
const behind = (at: Cell, front: Cell, wide: number, deep: number) => Math.abs(front.x - at.x) <= wide && front.y > at.y && front.y - at.y <= deep;
/** Thà đi xa thêm chừng này ô còn hơn đặt ở chỗ khuất. */
const HIDDEN_COST = 6;
/**
 * Ô hợp lệ gần `from` nhất, để bóng mờ bắt đầu ở chỗ dùng được ngay. Đang nhìn nơi quá xa nhà thì bẫy và tháp tìm quanh
 * nhà mình. Tránh ô bị nhà che nếu quanh đó còn ô thoáng. `null` nếu không có ô nào.
 */
export function nearestSpot(kind: PlacingKind, terrain: Terrain, from: Cell, home: Cell | null, homes: readonly (Cell & { friendly: boolean })[], objects: readonly Cell[]): Cell | null {
  // Nhà dựng giữa rừng thì nấp ngay cổng cũng được phép, nhưng chẳng ai lại gợi ý như thế.
  const ok = (at: Cell) => placingProblem(kind, terrain, at, homes, objects) === null && !(kind === "ambush" && (homes.some((h) => beside(at, h)) || objects.some((o) => under(at, o))));
  const tooFar = kind !== "ambush" && !homes.some((h) => h.friendly && Math.hypot(h.x - from.x, h.y - from.y) <= structures.reach);
  const start = tooFar && home ? home : from;
  let best: Cell | null = null;
  let least = Infinity;
  // Dò từng vòng vuông. Ô ở vòng `r` cách ít nhất `r`, nên vòng đã xa hơn ô tốt nhất thì thôi.
  for (let r = 0; r <= SEEK && r < least; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : Math.max(1, 2 * r)) {
        const at = { x: start.x + dx, y: start.y + dy };
        const hidden = homes.some((h) => behind(at, h, 2, 8)) || objects.some((o) => behind(at, o, 1, 2));
        const far = Math.hypot(dx, dy) + (hidden ? HIDDEN_COST : 0);
        if (far < least && ok(at)) [best, least] = [at, far];
      }
    }
  }
  return best;
}

/** Bán kính có tác dụng, tính bằng ô: bẫy bắt, tháp che, quân nấp đánh úp. */
export const reachOf = (kind: PlacingKind): number => (kind === "ambush" ? sectRules.duong_mon.ambushRadius : structures[kind].radius);

/** Bẫy, tháp phải cách sơn môn mình hoặc đồng bang không quá chừng này ô. */
export const REACH = structures.reach;

/** Dựng được bao nhiêu phần, 1 là xong. Chỉ biết giờ xong và số giây cần dựng. */
export function builtShare(kind: "trap" | "tower", readyAt: number, now: number): number {
  return Math.min(1, Math.max(0, 1 - (readyAt - now) / (structures[kind].buildSec * 1000)));
}

/** Còn dưới một phần mười hai tuổi thọ (bẫy 1 giờ, tháp 2 giờ) thì báo cho chủ biết mà đặt lại. */
export function isExpiring(kind: "trap" | "tower", expiresAt: number, now: number): boolean {
  return expiresAt - now < structures[kind].lifeMs / 12;
}
