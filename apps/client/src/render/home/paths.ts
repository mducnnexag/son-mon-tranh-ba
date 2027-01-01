/** Lối đi trong sơn môn: các điểm mốc trên ba thềm núi, nối với nhau thành một cây. */
export type Spot = { x: number; y: number; z: number };

/** Mặt lối đi lát đá trên ba thềm của model núi. */
const FOOT = 0.735;
const WAIST = 3.135;
const SUMMIT = 5.835;

const spot = (x: number, y: number, z: number): Spot => ({ x, y, z });
export const SPOTS = {
  gate: spot(0, FOOT, 9.3),
  yard: spot(0, FOOT, 6.9),
  fields: spot(0, FOOT, 5),
  bend: spot(-0.25, FOOT, 3.6),
  lowerStairs: spot(0, FOOT, 2.36),
  lowerTop: spot(0, WAIST, -0.42),
  waist: spot(0, WAIST, -1.2),
  waistBack: spot(0, WAIST, -2.5),
  upperStairs: spot(0, WAIST, -3.06),
  upperTop: spot(0, SUMMIT, -5.92),
  summit: spot(-0.4, SUMMIT, -6.55),
  farm: spot(-1.5, FOOT, 5),
  lumber: spot(1.5, FOOT, 4.5),
  mine: spot(1.9, FOOT, 2.9),
  training: spot(-1.4, WAIST, -1.2),
  clinic: spot(1.5, WAIST, -2.75),
  library: spot(2.4, SUMMIT, -6.85),
  hall: spot(-1, SUMMIT, -6.9),
} as const;
export type SpotId = keyof typeof SPOTS;

const LINKS: readonly (readonly [SpotId, SpotId])[] = [
  ["gate", "yard"], ["yard", "fields"], ["fields", "bend"], ["bend", "lowerStairs"], ["lowerStairs", "lowerTop"], ["lowerTop", "waist"],
  ["waist", "waistBack"], ["waistBack", "upperStairs"], ["upperStairs", "upperTop"], ["upperTop", "summit"],
  ["fields", "farm"], ["fields", "lumber"], ["bend", "mine"], ["waist", "training"], ["waistBack", "clinic"], ["summit", "library"], ["summit", "hall"],
];

/** Nơi đệ tử ghé lại. */
export const ERRANDS: readonly SpotId[] = ["gate", "farm", "lumber", "mine", "training", "clinic", "library", "hall"];

/** Các mốc phải đi qua từ `from` tới `to`, kể cả hai đầu. */
export function route(from: SpotId, to: SpotId): SpotId[] {
  const before = new Map<SpotId, SpotId | null>([[from, null]]);
  const queue: SpotId[] = [from];
  for (const here of queue) {
    if (here === to) break;
    for (const [a, b] of LINKS) {
      const next = a === here ? b : b === here ? a : null;
      if (next === null || before.has(next)) continue;
      before.set(next, here);
      queue.push(next);
    }
  }
  const path: SpotId[] = [];
  for (let at: SpotId | null = to; at !== null; at = before.get(at) ?? null) path.unshift(at);
  return path;
}

/** Chiều dài đường đi, tính cả độ dốc. */
export function pathLength(path: readonly SpotId[]): number {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += span(SPOTS[path[i - 1]!], SPOTS[path[i]!]);
  return sum;
}
const span = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

/** Chỗ đứng và hướng mặt sau khi đi được `distance` trên đường. `side`: lệch sang phải chừng này. */
export function along(path: readonly SpotId[], distance: number, side: number, out: { x: number; y: number; z: number; yaw: number }): void {
  let left = Math.max(0, distance);
  for (let i = 1; i < path.length; i++) {
    const a = SPOTS[path[i - 1]!];
    const b = SPOTS[path[i]!];
    const length = span(a, b);
    if (left > length && i < path.length - 1) {
      left -= length;
      continue;
    }
    const t = Math.min(1, left / length);
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / flat;
    const dz = (b.z - a.z) / flat;
    out.x = a.x + (b.x - a.x) * t - dz * side;
    out.y = a.y + (b.y - a.y) * t;
    out.z = a.z + (b.z - a.z) * t + dx * side;
    out.yaw = Math.atan2(dx, dz);
    return;
  }
  Object.assign(out, SPOTS[path[0]!], { yaw: 0 });
}
