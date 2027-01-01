/**
 * Rải sơn môn, mỏ, sơn tặc và trạm tiêu cục. Các hàm ở đây không giữ trạng thái: số ngẫu nhiên lấy từ `rng`
 * (trả về [0, 1)), còn ô đã có vật thì đọc từ `occupied` gồm các khóa `cellKey`. Bên gọi tự thêm vật mới vào đó.
 */
import { map, RESOURCES, type ResourceId } from "@smtb/config";
import { canPlaceStronghold, Ground, isWalkable, type Terrain } from "./terrain.ts";

export type Cell = { x: number; y: number };
export type Rng = () => number;
export type Occupied = ReadonlySet<number>;
export type NodeSpawn = Cell & { resource: ResourceId; level: number; left: number };
export type BanditSpawn = Cell & { level: number };
type Leveled = Cell & { level: number };

/** Chỗ ở tốt cách hàng xóm gần nhất chừng này ô: đủ gần để có việc mà làm, đủ xa để không dính sát. */
const NEIGHBOUR_DISTANCE = 18;
/** Người mới không được đặt vào vùng giữa bản đồ, nơi toàn mỏ và sơn tặc cấp cao (0 là tâm, 1 là mép). */
const NEWCOMER_RING = 0.35;
/** Số ô đi bộ tới được quanh sơn môn mới, ít hơn thì coi là kẹt trong hốc núi. */
const MIN_ROOM = 220;
const SITE_TRIES = 60;
/** Cấp dao động quanh mức của khu vực. */
const LEVEL_JITTER = 1.2;
/** Mỏ bạc hiếm hơn vì ngân lượng dùng để tham ngộ. */
const RESOURCE_WEIGHTS: Record<ResourceId, number> = { food: 0.3, wood: 0.3, iron: 0.25, silver: 0.15 };

export function cellKey(terrain: Terrain, x: number, y: number): number {
  return y * terrain.size + x;
}

/** Khóa của các ô một vật chiếm. Sơn môn chiếm 3 × 3 quanh tâm, vật khác chiếm một ô. */
export function footprint(terrain: Terrain, { x, y }: Cell, stronghold = false): number[] {
  const reach = stronghold ? (map.strongholdSize - 1) / 2 : 0;
  const keys: number[] = [];
  for (let cy = y - reach; cy <= y + reach; cy++) for (let cx = x - reach; cx <= x + reach; cx++) keys.push(cellKey(terrain, cx, cy));
  return keys;
}

/** Gần tâm bản đồ tới đâu: 0 ở mép, 1 ở đúng tâm. */
function centrality(terrain: Terrain, x: number, y: number): number {
  const half = (terrain.size - 1) / 2;
  return 1 - Math.max(Math.abs(x - half), Math.abs(y - half)) / half;
}

function levelAt(terrain: Terrain, rng: Rng, { x, y }: Cell, max: number): number {
  const level = centrality(terrain, x, y) * max + (rng() - 0.5) * 2 * LEVEL_JITTER;
  return Math.max(1, Math.min(max, 1 + Math.floor(level)));
}

/** Ô đặt được một vật: đồng bằng hoặc rừng, và quanh nó một ô không có gì, để vật không chồng lên nhau. */
function isFree(terrain: Terrain, occupied: Occupied, x: number, y: number): boolean {
  if (x < 1 || y < 1 || x >= terrain.size - 1 || y >= terrain.size - 1) return false;
  const kind = terrain.ground[cellKey(terrain, x, y)];
  if (kind !== Ground.plain && kind !== Ground.forest) return false;
  for (let cy = y - 1; cy <= y + 1; cy++) for (let cx = x - 1; cx <= x + 1; cx++) if (occupied.has(cellKey(terrain, cx, cy))) return false;
  return true;
}

function randomFreeCell(terrain: Terrain, rng: Rng, occupied: Occupied): Cell | null {
  for (let i = 0; i < 400; i++) {
    const x = Math.floor(rng() * terrain.size);
    const y = Math.floor(rng() * terrain.size);
    if (isFree(terrain, occupied, x, y)) return { x, y };
  }
  return null;
}

/** Ô trống gần `(x, y)` nhất có thể, trong bán kính cho trước. Các ô xa như nhau thì chọn ngẫu nhiên. */
export function freeCellNear(terrain: Terrain, rng: Rng, occupied: Occupied, x: number, y: number, radius: number): Cell | null {
  // Cộng 0 để số âm nhỏ không làm tròn ra `-0`.
  const cx = Math.round(x) + 0;
  const cy = Math.round(y) + 0;
  for (let ring = 0; ring <= radius; ring++) {
    const found: Cell[] = [];
    for (let dy = -ring; dy <= ring; dy++) {
      const edge = Math.abs(dy) === ring;
      for (let dx = -ring; dx <= ring; dx += edge ? 1 : Math.max(1, 2 * ring)) {
        if (isFree(terrain, occupied, cx + dx, cy + dy)) found.push({ x: cx + dx, y: cy + dy });
      }
    }
    if (found.length > 0) return found[Math.floor(rng() * found.length)]!;
  }
  return null;
}

// ───────────── Sơn môn ─────────────

/** Các ô trống trong `starterRadius` mà đi bộ không phải vòng xa, gần trước xa sau. */
function surroundings(terrain: Terrain, occupied: Occupied, home: Cell): Cell[] {
  const { size } = terrain;
  const radius = map.starterRadius;
  const maxSteps = radius * 2;
  const seen = new Map<number, number>([[cellKey(terrain, home.x, home.y), 0]]);
  const queue: Cell[] = [home];
  const out: Cell[] = [];
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head]!;
    const steps = seen.get(y * size + x)!;
    if (Math.max(Math.abs(x - home.x), Math.abs(y - home.y)) >= 4 && isFree(terrain, occupied, x, y)) out.push({ x, y });
    if (steps >= maxSteps) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      const key = ny * size + nx;
      if (seen.has(key) || !isWalkable(terrain, nx, ny) || distance({ x: nx, y: ny }, home) > radius) continue;
      seen.set(key, steps + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return out;
}

/**
 * Chỗ cho sơn môn mới, hoặc `null` nếu bản đồ hết chỗ. Ưu tiên nơi gần người khác nhưng không dính sát,
 * ngoài vùng giữa bản đồ, và còn đủ đất trống xung quanh để đặt mỏ với sơn tặc cho người mới.
 */
export function findStrongholdSite(terrain: Terrain, rng: Rng, strongholds: readonly Cell[], occupied: Occupied): Cell | null {
  let best: Cell | null = null;
  let bestScore = Infinity;
  const consider = (x: number, y: number) => {
    if (!canSettle(terrain, strongholds, occupied, x, y)) return false;
    const near = strongholds.reduce((min, other) => Math.min(min, distance(other, { x, y })), Infinity);
    const ring = 1 - centrality(terrain, x, y);
    let score = near === Infinity ? Math.abs(ring - 0.65) * 20 : Math.abs(near - NEIGHBOUR_DISTANCE);
    if (ring < NEWCOMER_RING) score += 1_000 + (NEWCOMER_RING - ring) * 100;
    if (score >= bestScore) return true;
    if (surroundings(terrain, occupied, { x, y }).length < MIN_ROOM) score += 200;
    if (score < bestScore) {
      best = { x, y };
      bestScore = score;
    }
    return true;
  };

  let found = 0;
  for (let i = 0; i < SITE_TRIES * 20 && found < SITE_TRIES; i++) {
    if (consider(Math.floor(rng() * terrain.size), Math.floor(rng() * terrain.size))) found++;
  }
  // Bản đồ gần đầy: bỏ may rủi, xét hết mọi ô.
  if (!best) for (let y = 0; y < terrain.size; y++) for (let x = 0; x < terrain.size; x++) consider(x, y);
  return best;
}

/** Dựng hoặc dời sơn môn tới tâm `(x, y)` được không: đủ đất, không đè lên vật khác, đủ xa các sơn môn khác. */
export function canSettle(terrain: Terrain, strongholds: readonly Cell[], occupied: Occupied, x: number, y: number): boolean {
  if (!canPlaceStronghold(terrain, x, y)) return false;
  if (footprint(terrain, { x, y }, true).some((key) => occupied.has(key))) return false;
  return strongholds.every((other) => distance(other, { x, y }) >= map.strongholdSpacing);
}

/**
 * Mỏ và sơn tặc cấp 1–2 cần thêm để người mới ở `home` có đủ việc trong `starterRadius`.
 * `nodes` và `bandits` là những gì đang có trên bản đồ.
 */
export function starterSpawns(
  terrain: Terrain,
  rng: Rng,
  home: Cell,
  nodes: readonly Leveled[],
  bandits: readonly Leveled[],
  occupied: Occupied,
): { nodes: NodeSpawn[]; bandits: BanditSpawn[] } {
  const near = (o: Leveled) => distance(o, home) <= map.starterRadius;
  const taken = new Set(occupied);
  for (const key of footprint(terrain, home, true)) taken.add(key);
  const cells = surroundings(terrain, taken, home);
  const place = (): Cell | null => {
    while (cells.length > 0) {
      const [cell] = cells.splice(Math.floor(rng() * cells.length), 1);
      if (!isFree(terrain, taken, cell!.x, cell!.y)) continue;
      taken.add(cellKey(terrain, cell!.x, cell!.y));
      return cell!;
    }
    return null;
  };

  const out: { nodes: NodeSpawn[]; bandits: BanditSpawn[] } = { nodes: [], bandits: [] };
  for (let i = nodes.filter((o) => o.level <= 2 && near(o)).length; i < map.starterNodes; i++) {
    const cell = place();
    // Đủ loại trước: lương thực, gỗ, huyền thiết, ngân lượng.
    if (cell) out.nodes.push(nodeSpawn(cell, RESOURCES[i % RESOURCES.length]!, rng() < 0.6 ? 1 : 2));
  }
  for (const [level, count] of Object.entries(map.starterBandits).map(([key, n]) => [Number(key), n] as const)) {
    for (let i = bandits.filter((o) => o.level === level && near(o)).length; i < count; i++) {
      const cell = place();
      if (cell) out.bandits.push({ ...cell, level });
    }
  }
  return out;
}

// ───────────── Mỏ, sơn tặc, trạm tiêu cục ─────────────

/** Số mỏ và sơn tặc nên có trên bản đồ này. */
export function spawnTargets(terrain: Terrain): { nodes: number; bandits: number } {
  let walkable = 0;
  for (const kind of terrain.ground) if (kind !== Ground.water && kind !== Ground.mountain) walkable++;
  return { nodes: Math.round((walkable / 1000) * map.nodesPer1000), bandits: Math.round((walkable / 1000) * map.banditsPer1000) };
}

/** Trữ lượng đầy của một mỏ. */
export function nodeCapacity(resource: ResourceId, level: number): number {
  return Math.round(map.nodeBase * level * map.nodeShare[resource]);
}

function nodeSpawn(cell: Cell, resource: ResourceId, level: number): NodeSpawn {
  return { ...cell, resource, level, left: nodeCapacity(resource, level) };
}

/** Một mỏ mới ở chỗ trống bất kỳ, cấp cao dần vào giữa. `null` nếu hết chỗ. */
export function spawnNode(terrain: Terrain, rng: Rng, occupied: Occupied): NodeSpawn | null {
  const cell = randomFreeCell(terrain, rng, occupied);
  if (!cell) return null;
  let roll = rng();
  const resource = RESOURCES.find((id) => (roll -= RESOURCE_WEIGHTS[id]) < 0) ?? "food";
  return nodeSpawn(cell, resource, levelAt(terrain, rng, cell, map.nodeMaxLevel));
}

/** Một trại sơn tặc mới ở chỗ trống bất kỳ, cấp cao dần vào giữa. `null` nếu hết chỗ. */
export function spawnBandit(terrain: Terrain, rng: Rng, occupied: Occupied): BanditSpawn | null {
  const cell = randomFreeCell(terrain, rng, occupied);
  return cell && { ...cell, level: levelAt(terrain, rng, cell, map.banditMaxLevel) };
}

/** Trạm tiêu cục rải đều khắp bản đồ: mỗi trạm mới chọn chỗ xa các trạm đã có nhất trong số ô thử. */
export function spawnPosts(terrain: Terrain, rng: Rng, occupied: Occupied, count: number = map.posts): Cell[] {
  const posts: Cell[] = [];
  const margin = Math.min(terrain.size / 2, 10);
  for (let n = 0; n < count; n++) {
    let best: Cell | null = null;
    let bestDistance = -1;
    for (let i = 0; i < 40; i++) {
      const cell = randomFreeCell(terrain, rng, occupied);
      if (!cell) break;
      const edge = Math.min(cell.x, cell.y, terrain.size - 1 - cell.x, terrain.size - 1 - cell.y);
      if (edge < margin) continue;
      const near = posts.reduce((min, post) => Math.min(min, distance(post, cell)), terrain.size);
      if (near > bestDistance && near >= 3) {
        best = cell;
        bestDistance = near;
      }
    }
    if (best) posts.push(best);
  }
  return posts;
}

/** Rải đầy bản đồ lúc dựng thế giới. */
export function populate(terrain: Terrain, rng: Rng, occupied: Occupied): { posts: Cell[]; nodes: NodeSpawn[]; bandits: BanditSpawn[] } {
  const taken = new Set(occupied);
  const take = <T extends Cell>(cell: T | null, list: T[]) => {
    if (!cell) return;
    taken.add(cellKey(terrain, cell.x, cell.y));
    list.push(cell);
  };
  const posts: Cell[] = [];
  for (const post of spawnPosts(terrain, rng, taken)) take(post, posts);
  const targets = spawnTargets(terrain);
  const nodes: NodeSpawn[] = [];
  for (let i = 0; i < targets.nodes; i++) take(spawnNode(terrain, rng, taken), nodes);
  const bandits: BanditSpawn[] = [];
  for (let i = 0; i < targets.bandits; i++) take(spawnBandit(terrain, rng, taken), bandits);
  return { posts, nodes, bandits };
}

function distance(a: Cell, b: Cell): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}
