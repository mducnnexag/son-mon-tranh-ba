/** Chỗ này dựng sơn môn được không. Cùng luật với máy chủ, máy chủ vẫn kiểm tra lại. */
import { map } from "@smtb/config";
import { canPlaceStronghold, type Terrain } from "@smtb/sim/shared";
import { distance } from "./march.ts";

type Cell = { x: number; y: number };
export type SiteProblem = { kind: "ground" } | { kind: "occupied" } | { kind: "near"; name: string };

export function siteProblem(terrain: Terrain, at: Cell, others: Iterable<Cell & { name: string }>, objects: Iterable<Cell>): SiteProblem | null {
  if (!canPlaceStronghold(terrain, at.x, at.y)) return { kind: "ground" };
  for (const o of objects) if (Math.abs(o.x - at.x) <= 1 && Math.abs(o.y - at.y) <= 1) return { kind: "occupied" };
  for (const other of others) if (distance(other, at) < map.strongholdSpacing) return { kind: "near", name: other.name };
  return null;
}
