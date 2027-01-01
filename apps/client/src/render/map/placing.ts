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
    const dx = Math.abs(home.x - at.x);
    const dy = Math.abs(home.y - at.y);
    if (Math.hypot(dx, dy) < structures.clear || (dx <= 2 && dy <= 2)) return "occupied";
    near ||= home.friendly && Math.hypot(dx, dy) <= structures.reach;
  }
  for (const o of objects) if (Math.abs(o.x - at.x) <= 1 && Math.abs(o.y - at.y) <= 1) return "occupied";
  return near ? null : "far";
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
