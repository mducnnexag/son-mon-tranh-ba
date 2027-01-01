/**
 * Tìm đường cho đạo quân. Tọa độ tính bằng ô, số nguyên là tâm ô: ô chứa điểm `p` là `Math.round(p)`.
 * Mọi điểm trên đường trả về, kể cả giữa hai điểm gấp, đều nằm trên ô đi được và không cắt góc vật chắn.
 */
import { army, map, type Modifiers, type Troops } from "@smtb/config";
import { Ground, isWalkable, type Terrain } from "./terrain.ts";
import { branchShares } from "./troops.ts";

type Point = { x: number; y: number };

/** Thời gian đi qua một ô rừng so với đồng bằng. */
const FOREST_COST = 1 / (1 - map.forestSlow);
const DIAGONAL = Math.SQRT2;
/** Đi thẳng mà không lâu hơn mức tối thiểu quá chừng này thì khỏi tìm đường. */
const STRAIGHT_TOLERANCE = 1.02;

/** Bộ đệm dùng lại giữa các lần tìm, vì mỗi giây có thể có hàng trăm đạo cần tính lại đường. */
let cells = 0;
let cost = new Float64Array(0);
let parent = new Int32Array(0);
/** Lần tìm gần nhất đã chạm tới ô, và đã chốt ô. */
let touched = new Int32Array(0);
let closed = new Int32Array(0);
let heapCell = new Int32Array(0);
let heapKey = new Float64Array(0);
let heapSize = 0;
let search = 0;

function prepare(count: number): void {
  if (count !== cells) {
    cells = count;
    cost = new Float64Array(count);
    parent = new Int32Array(count);
    touched = new Int32Array(count);
    closed = new Int32Array(count);
    // Một ô có thể vào hàng đợi nhiều lần, tối đa một lần cho mỗi hàng xóm.
    heapCell = new Int32Array(count * 8);
    heapKey = new Float64Array(count * 8);
    search = 0;
  }
  heapSize = 0;
  search++;
}

function push(cell: number, key: number): void {
  let i = heapSize++;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heapKey[up]! <= key) break;
    heapKey[i] = heapKey[up]!;
    heapCell[i] = heapCell[up]!;
    i = up;
  }
  heapKey[i] = key;
  heapCell[i] = cell;
}

function pop(): number {
  const top = heapCell[0]!;
  const key = heapKey[--heapSize]!;
  const cell = heapCell[heapSize]!;
  let i = 0;
  for (;;) {
    let child = 2 * i + 1;
    if (child >= heapSize) break;
    if (child + 1 < heapSize && heapKey[child + 1]! < heapKey[child]!) child++;
    if (heapKey[child]! >= key) break;
    heapKey[i] = heapKey[child]!;
    heapCell[i] = heapCell[child]!;
    i = child;
  }
  heapKey[i] = key;
  heapCell[i] = cell;
  return top;
}

/**
 * Đường nhanh nhất từ `from` tới `to`, gồm cả hai đầu, hoặc `null` nếu không tới được.
 * Hai đầu có thể là số lẻ, ví dụ khi đổi hướng giữa đường.
 */
export function findPath(terrain: Terrain, from: Point, to: Point): [number, number][] | null {
  const { size, ground } = terrain;
  from = settle(terrain, from);
  to = settle(terrain, to);
  const sx = Math.round(from.x);
  const sy = Math.round(from.y);
  const tx = Math.round(to.x);
  const ty = Math.round(to.y);
  if (!isWalkable(terrain, sx, sy) || !isWalkable(terrain, tx, ty)) return null;

  const length = distance(from, to);
  if (segmentCost(terrain, from.x, from.y, to.x, to.y) <= length * STRAIGHT_TOLERANCE) {
    return length > 0 ? [[from.x, from.y], [to.x, to.y]] : [[from.x, from.y]];
  }

  prepare(size * size);
  const start = sy * size + sx;
  const goal = ty * size + tx;
  const estimate = (x: number, y: number) => {
    const dx = Math.abs(x - tx);
    const dy = Math.abs(y - ty);
    return dx > dy ? dx + (DIAGONAL - 1) * dy : dy + (DIAGONAL - 1) * dx;
  };
  const open = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return false;
    const kind = ground[y * size + x];
    return kind !== Ground.water && kind !== Ground.mountain;
  };

  cost[start] = 0;
  parent[start] = -1;
  touched[start] = search;
  push(start, estimate(sx, sy));
  while (heapSize > 0) {
    const cell = pop();
    if (cell === goal) return straighten(terrain, trace(size, goal), from, to);
    if (closed[cell] === search) continue;
    closed[cell] = search;
    const x = cell % size;
    const y = (cell - x) / size;
    const here = cost[cell]!;
    const weight = ground[cell] === Ground.forest ? FOREST_COST : 1;
    const visit = (nx: number, ny: number, steps: number) => {
      const next = ny * size + nx;
      if (closed[next] === search) return;
      // Nửa đầu bước đi nằm ở ô này, nửa sau ở ô kế.
      const g = here + (steps * (weight + (ground[next] === Ground.forest ? FOREST_COST : 1))) / 2;
      if (touched[next] === search && cost[next]! <= g) return;
      touched[next] = search;
      cost[next] = g;
      parent[next] = cell;
      push(next, g + estimate(nx, ny));
    };
    const west = open(x - 1, y);
    const east = open(x + 1, y);
    const north = open(x, y - 1);
    const south = open(x, y + 1);
    if (west) visit(x - 1, y, 1);
    if (east) visit(x + 1, y, 1);
    if (north) visit(x, y - 1, 1);
    if (south) visit(x, y + 1, 1);
    if (north && west && open(x - 1, y - 1)) visit(x - 1, y - 1, DIAGONAL);
    if (north && east && open(x + 1, y - 1)) visit(x + 1, y - 1, DIAGONAL);
    if (south && west && open(x - 1, y + 1)) visit(x - 1, y + 1, DIAGONAL);
    if (south && east && open(x + 1, y + 1)) visit(x + 1, y + 1, DIAGONAL);
  }
  return null;
}

/** Điểm lẻ nằm đúng cạnh ô có thể bị làm tròn sang ô cấm kề bên; khi đó dời về ô đi được sát nó. */
function settle(terrain: Terrain, point: Point): Point {
  if (isWalkable(terrain, Math.round(point.x), Math.round(point.y))) return point;
  for (const x of [Math.floor(point.x), Math.ceil(point.x)]) {
    for (const y of [Math.floor(point.y), Math.ceil(point.y)]) if (isWalkable(terrain, x, y)) return { x, y };
  }
  return point;
}

/** Lần ngược từ đích về đầu, chỉ giữ chỗ đổi hướng. */
function trace(size: number, goal: number): [number, number][] {
  const points: [number, number][] = [];
  let lastStep = 0;
  for (let cell = goal; cell !== -1; cell = parent[cell]!) {
    const step = parent[cell]! - cell;
    if (step !== lastStep || parent[cell] === -1) points.push([cell % size, Math.floor(cell / size)]);
    lastStep = step;
  }
  return points.reverse();
}

/** Kéo căng đường: bỏ điểm gấp nào mà đi thẳng vẫn tới được và không chậm hơn. */
function straighten(terrain: Terrain, points: [number, number][], from: Point, to: Point): [number, number][] {
  points[0] = [from.x, from.y];
  if (points.length === 1) points.push([to.x, to.y]);
  else points[points.length - 1] = [to.x, to.y];

  // Thời gian đi dọc đường gốc tới từng điểm gấp.
  const elapsed = [0];
  for (let i = 1; i < points.length; i++) elapsed.push(elapsed[i - 1]! + segmentCost(terrain, ...points[i - 1]!, ...points[i]!));

  const out = [points[0]!];
  let at = 0;
  while (at < points.length - 1) {
    let next = points.length - 1;
    while (next > at + 1 && segmentCost(terrain, ...points[at]!, ...points[next]!) > elapsed[next]! - elapsed[at]! + 1e-9) next--;
    out.push(points[next]!);
    at = next;
  }
  return out;
}

function distance(a: Point, b: Point): number {
  return Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
}

/**
 * Thời gian đi thẳng từ A tới B tính theo ô đồng bằng (rừng lâu hơn), hoặc `Infinity` nếu vướng ô cấm.
 * Đi đúng qua góc ô thì cả hai ô bên cạnh cũng phải đi được.
 */
function segmentCost(terrain: Terrain, ax: number, ay: number, bx: number, by: number): number {
  const { size, ground } = terrain;
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.sqrt(dx * dx + dy * dy);
  let x = Math.round(ax);
  let y = Math.round(ay);
  const endX = Math.round(bx);
  const endY = Math.round(by);
  if (!isWalkable(terrain, x, y) || !isWalkable(terrain, endX, endY)) return Infinity;

  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  // `t` chạy từ 0 tới 1 dọc đoạn thẳng; `tx`, `ty` là lúc chạm cạnh ô kế theo mỗi trục.
  const perX = dx === 0 ? Infinity : Math.abs(1 / dx);
  const perY = dy === 0 ? Infinity : Math.abs(1 / dy);
  let tx = dx === 0 ? Infinity : (x + stepX / 2 - ax) / dx;
  let ty = dy === 0 ? Infinity : (y + stepY / 2 - ay) / dy;
  let t = 0;
  let total = 0;
  while (x !== endX || y !== endY) {
    const weight = ground[y * size + x] === Ground.forest ? FOREST_COST : 1;
    const gap = tx - ty;
    const corner = gap < 1e-9 && gap > -1e-9;
    const until = Math.min(1, corner ? tx : Math.min(tx, ty));
    if (corner && (!isWalkable(terrain, x + stepX, y) || !isWalkable(terrain, x, y + stepY))) return Infinity;
    total += (until - t) * weight;
    t = until;
    if (corner || gap < 0) {
      x += stepX;
      tx += perX;
    }
    if (corner || gap > 0) {
      y += stepY;
      ty += perY;
    }
    // Sai số làm tròn ở sát góc có thể bước quá đích.
    if (!isWalkable(terrain, x, y) || (endX - x) * stepX < 0 || (endY - y) * stepY < 0) return Infinity;
  }
  total += (1 - t) * (ground[y * size + x] === Ground.forest ? FOREST_COST : 1);
  return total * length;
}

/**
 * Hệ số tốc độ trung bình trên cả đường, từ `1 − forestSlow` (toàn rừng) tới 1 (không có rừng).
 * Vị trí đạo quân được tính với tốc độ không đổi, nên rừng làm chậm đều cả chuyến.
 */
export function terrainSpeed(terrain: Terrain, path: readonly (readonly [number, number])[]): number {
  let length = 0;
  let time = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!;
    const [bx, by] = path[i]!;
    const cost = segmentCost(terrain, ax, ay, bx, by);
    const straight = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
    length += straight;
    time += cost === Infinity ? straight : cost;
  }
  return time > 0 ? length / time : 1;
}

/** Hoàn cảnh của chuyến đi: đang về, đang mang tài nguyên về, đi tiếp viện. */
export type Trip = { returning?: boolean; laden?: boolean; reinforcing?: boolean };

/** Tốc độ của đạo (ô mỗi giây) chưa tính địa hình; nhân thêm `terrainSpeed` của đường sẽ đi. */
export function travelSpeed(troops: Troops, modifiers: Modifiers = {}, trip: Trip = {}): number {
  const shares = branchShares(troops);
  const bonus =
    shares.swift * army.swiftSpeedBonus -
    shares.siege * army.siegeSlow * (1 - Math.min(1, modifiers.siegeHaste ?? 0)) +
    (modifiers.marchSpeed ?? 0) +
    (trip.returning ? (modifiers.returnSpeed ?? 0) : 0) +
    (trip.laden ? (modifiers.ladenSpeed ?? 0) : 0) +
    (trip.reinforcing ? (modifiers.reinforceSpeed ?? 0) : 0);
  return army.baseSpeed * (1 + bonus);
}
