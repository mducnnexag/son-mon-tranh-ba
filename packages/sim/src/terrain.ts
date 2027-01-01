/**
 * Địa hình sinh từ một hạt giống. Máy chủ chỉ gửi hạt giống, hai bên tự dựng cùng một bản đồ,
 * nên ở đây chỉ dùng phép tính cho kết quả giống hệt nhau trên mọi máy: cộng, trừ, nhân, chia
 * và số nguyên 32 bit. Không dùng `Math.sin`, `Math.pow` hay các hàm tương tự.
 */
export const Ground = {
  water: 0,
  plain: 1,
  forest: 2,
  mountain: 3,
  /** Đèo: lối xuyên núi, mặt đường thấp hơn núi hai bên. */
  pass: 4,
  /** Cầu: lối qua nước, mặt cầu nằm ngang ngay trên mặt nước. */
  bridge: 5,
} as const;
export type Ground = (typeof Ground)[keyof typeof Ground];

export type Terrain = {
  size: number;
  /** Loại đất từng ô, theo hàng: `y * size + x`. */
  ground: Uint8Array;
  /** Độ cao từng đỉnh lưới, `(size + 1)²` giá trị từ 0 tới 1. */
  heights: Float32Array;
};

const WATER_LEVEL = 0.34;
const MOUNTAIN_LEVEL = 0.64;
const FOREST_LEVEL = 0.56;

/** Băm tọa độ nguyên thành số trong [0, 1). */
function hash(seed: number, x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x1_0000_0000;
}

function valueNoise(seed: number, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash(seed, x0, y0) * (1 - sx) + hash(seed, x0 + 1, y0) * sx;
  const bottom = hash(seed, x0, y0 + 1) * (1 - sx) + hash(seed, x0 + 1, y0 + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Nhiều lớp nhiễu chồng lên nhau, kết quả trong [0, 1). */
function layeredNoise(seed: number, x: number, y: number, cellSize: number): number {
  let sum = 0;
  let weight = 0;
  let amplitude = 1;
  let size = cellSize;
  for (let layer = 0; layer < 4; layer++) {
    sum += valueNoise(seed + layer * 101, x / size, y / size) * amplitude;
    weight += amplitude;
    amplitude /= 2;
    size /= 2;
  }
  return sum / weight;
}

/** Mỏm đất bị cắt rời và nhỏ hơn chừng này ô thì bỏ hẳn, lớn hơn thì nối vào bằng đèo hoặc cầu. */
const MIN_REGION = 90;
/** Đèo và cầu dài tối đa chừng này ô. */
const MAX_CROSSING = 24;
/** Đường tắt phải dài ít nhất chừng này ô mới đáng, và cách mọi lối khác ít nhất `SHORTCUT_GAP` ô. */
const MIN_SHORTCUT = 4;
const SHORTCUT_GAP = 22;
/** Chỉ mở đường tắt khi đường vòng dài hơn nó chừng này lần. */
const SHORTCUT_GAIN = 4;
const MAX_DETOUR = 250;
/** Cứ chừng này ô bản đồ thì có tối đa một đường tắt. */
const CELLS_PER_SHORTCUT = 4_500;
const PASS_HEIGHT = 0.62;
const BRIDGE_HEIGHT = 0.36;
/** Không mở lối men theo mép bản đồ. */
const CROSSING_MARGIN = 6;
/** Sơn môn phải cách mép bản đồ chừng này ô. */
const STRONGHOLD_MARGIN = 4;

export function generateTerrain(seed: number, size: number): Terrain {
  const heights = new Float32Array((size + 1) * (size + 1));
  for (let y = 0; y <= size; y++) {
    for (let x = 0; x <= size; x++) {
      heights[y * (size + 1) + x] = layeredNoise(seed, x, y, 40);
    }
  }

  const ground = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * (size + 1) + x;
      const height = (heights[i]! + heights[i + 1]! + heights[i + size + 1]! + heights[i + size + 2]!) / 4;
      let kind: Ground = Ground.plain;
      if (height < WATER_LEVEL) kind = Ground.water;
      else if (height > MOUNTAIN_LEVEL) kind = Ground.mountain;
      else if (layeredNoise(seed + 7919, x, y, 18) > FOREST_LEVEL) kind = Ground.forest;
      ground[y * size + x] = kind;
    }
  }
  const terrain = { size, ground, heights };
  openCrossings(terrain, seed);
  return terrain;
}

const walkable = (kind: number | undefined) => kind !== undefined && kind !== Ground.water && kind !== Ground.mountain;

/** Một đoạn thẳng theo hàng hoặc cột đi xuyên vật chắn: `length` ô cấm, hai đầu là ô đi được. */
type Crossing = { from: number; to: number; step: number; length: number; order: number };

/** Nối mọi vùng đi được lại với nhau, rồi mở thêm vài đường tắt qua các dãy núi và sông dài. */
function openCrossings(terrain: Terrain, seed: number): void {
  const { size, ground } = terrain;
  const region = new Int32Array(size * size);
  const sizes = labelRegions(terrain, region);
  const dropped = (r: number) => sizes[r]! < MIN_REGION;
  const parent = sizes.map((_, r) => r);
  const root = (r: number): number => (parent[r] === r ? r : (parent[r] = root(parent[r]!)));

  const crossings = findCrossings(terrain, seed).sort((a, b) => a.length - b.length || a.order - b.order || a.from - b.from || a.step - b.step);
  const opened: Crossing[] = [];
  const open = (crossing: Crossing) => {
    carve(terrain, crossing);
    opened.push(crossing);
  };

  for (const crossing of crossings) {
    const a = region[crossing.from]!;
    const b = region[crossing.to]!;
    if (dropped(a) || dropped(b) || root(a) === root(b)) continue;
    parent[root(a)] = root(b);
    open(crossing);
  }

  // Vùng nào vẫn chưa nối được với vùng lớn nhất thì trả lại cho núi hoặc nước.
  let main = 0;
  const merged = sizes.map(() => 0);
  sizes.forEach((count, r) => {
    merged[root(r)]! += count;
  });
  merged.forEach((count, r) => {
    if (count > merged[main]!) main = r;
  });
  fillRegions(terrain, region, (r) => root(r) !== main);
  // Hai vùng nối với nhau rồi cùng bị bỏ thì lối giữa chúng còn trơ lại, phải bỏ nốt.
  const left = labelRegions(terrain, region);
  const largest = left.indexOf(Math.max(...left));
  fillRegions(terrain, region, (r) => r !== largest);

  // Mỗi khúc núi, khúc sông chỉ xét chỗ hẹp nhất, rồi ưu tiên chỗ bớt được đường vòng nhiều nhất.
  const stepsFrom = walker(terrain);
  const narrow: Crossing[] = [];
  for (const crossing of crossings) {
    if (crossing.length < MIN_SHORTCUT || !walkable(ground[crossing.from]) || !walkable(ground[crossing.to])) continue;
    if (narrow.every((other) => middleDistance(size, other, crossing) >= SHORTCUT_GAP / 2)) narrow.push(crossing);
  }
  const ranked = narrow
    .map((crossing) => ({ crossing, gain: stepsFrom(crossing.from, crossing.to) / (crossing.length + 8) }))
    .sort((a, b) => b.gain - a.gain);
  let quota = Math.floor((size * size) / CELLS_PER_SHORTCUT);
  for (const { crossing } of ranked) {
    if (quota <= 0) break;
    if (opened.some((other) => middleDistance(size, other, crossing) < SHORTCUT_GAP)) continue;
    // Đo lại vì các lối vừa mở có thể đã rút ngắn đường vòng.
    if (stepsFrom(crossing.from, crossing.to) < crossing.length * SHORTCUT_GAIN) continue;
    open(crossing);
    quota--;
  }
}

/** Đánh số từng vùng đi được liền nhau (theo bốn hướng, vì không được đi chéo cắt góc). Ô cấm mang số −1. */
function labelRegions({ size, ground }: Terrain, region: Int32Array): number[] {
  const sizes: number[] = [];
  const stack: number[] = [];
  region.fill(-1);
  for (let start = 0; start < ground.length; start++) {
    if (region[start] !== -1 || !walkable(ground[start])) continue;
    const label = sizes.length;
    let count = 0;
    region[start] = label;
    stack.push(start);
    while (stack.length > 0) {
      const cell = stack.pop()!;
      count++;
      forNeighbours(size, cell, (next) => {
        if (region[next] === -1 && walkable(ground[next])) {
          region[next] = label;
          stack.push(next);
        }
      });
    }
    sizes.push(count);
  }
  return sizes;
}

function forNeighbours(size: number, cell: number, visit: (next: number) => void): void {
  const x = cell % size;
  if (x > 0) visit(cell - 1);
  if (x < size - 1) visit(cell + 1);
  if (cell >= size) visit(cell - size);
  if (cell < size * (size - 1)) visit(cell + size);
}

/** Mọi đoạn ô cấm cùng loại, đủ ngắn, nằm giữa hai ô đi được trên cùng một hàng hoặc cột. */
function findCrossings({ size, ground }: Terrain, seed: number): Crossing[] {
  const crossings: Crossing[] = [];
  const scan = (start: number, step: number) => {
    let last = -1;
    for (let i = 0; i < size; i++) {
      const cell = start + i * step;
      if (!walkable(ground[cell])) continue;
      const length = i - last - 1;
      if (last >= 0 && length > 0 && length <= MAX_CROSSING) {
        const from = start + last * step;
        const kind = ground[from + step];
        let same = true;
        for (let k = 2; k <= length && same; k++) same = ground[from + k * step] === kind;
        if (same) crossings.push({ from, to: cell, step, length, order: hash(seed, from, step) });
      }
      last = i;
    }
  };
  for (let i = CROSSING_MARGIN; i < size - CROSSING_MARGIN; i++) {
    scan(i * size, 1);
    scan(i, size);
  }
  return crossings;
}

/** Mở lối rộng 3 ô dọc theo đoạn thẳng: núi thành đèo, nước thành cầu. */
function carve(terrain: Terrain, { from, step, length }: Crossing): void {
  const { size, ground, heights } = terrain;
  const side = step === 1 ? size : 1;
  const opened: number[] = [];
  for (const lane of [-side, 0, side]) {
    for (let k = 1; k <= length; k++) {
      const cell = from + k * step + lane;
      if (ground[cell] === Ground.mountain) ground[cell] = Ground.pass;
      else if (ground[cell] === Ground.water) ground[cell] = Ground.bridge;
      else continue;
      opened.push(cell);
    }
  }

  const width = size + 1;
  // Hạ dần sườn núi hai bên đèo để không thành vách dựng đứng.
  for (const cell of opened) {
    if (ground[cell] !== Ground.pass) continue;
    const cx = cell % size;
    const cy = (cell - cx) / size;
    for (let y = Math.max(0, cy - 2); y <= Math.min(size, cy + 3); y++) {
      for (let x = Math.max(0, cx - 2); x <= Math.min(size, cx + 3); x++) {
        const away = Math.max(cx - x, x - cx - 1, cy - y, y - cy - 1, 0);
        const limit = PASS_HEIGHT + away * 0.07;
        const v = y * width + x;
        if (heights[v]! > limit) heights[v] = limit;
      }
    }
  }
  for (const cell of opened) {
    if (ground[cell] !== Ground.bridge) continue;
    const v = cell + (cell - (cell % size)) / size;
    for (const corner of [v, v + 1, v + width, v + width + 1]) heights[corner] = BRIDGE_HEIGHT;
  }
}

/** Biến các vùng được chọn thành núi hoặc nước, theo loại đất cấm bao quanh nhiều hơn. */
function fillRegions(terrain: Terrain, region: Int32Array, chosen: (region: number) => boolean): void {
  const { size, ground, heights } = terrain;
  const mountains = new Map<number, number>();
  for (let cell = 0; cell < region.length; cell++) {
    const r = region[cell]!;
    if (r < 0 || !chosen(r)) continue;
    forNeighbours(size, cell, (next) => {
      if (region[next] !== -1) return;
      mountains.set(r, (mountains.get(r) ?? 0) + (ground[next] === Ground.mountain ? 1 : -1));
    });
  }
  const width = size + 1;
  for (let cell = 0; cell < region.length; cell++) {
    const r = region[cell]!;
    if (r < 0 || !chosen(r)) continue;
    const high = (mountains.get(r) ?? 0) > 0;
    ground[cell] = high ? Ground.mountain : Ground.water;
    const v = cell + (cell - (cell % size)) / size;
    for (const corner of [v, v + 1, v + width, v + width + 1]) {
      heights[corner] = high ? Math.max(heights[corner]!, MOUNTAIN_LEVEL + 0.01) : Math.min(heights[corner]!, WATER_LEVEL - 0.01);
    }
  }
}

function middleDistance(size: number, a: Crossing, b: Crossing): number {
  const middle = ({ from, step, length }: Crossing) => from + Math.floor((length + 1) / 2) * step;
  const [ma, mb] = [middle(a), middle(b)];
  return Math.max(Math.abs((ma % size) - (mb % size)), Math.abs(Math.floor(ma / size) - Math.floor(mb / size)));
}

/** Hàm đếm số bước đi bộ ngắn nhất giữa hai ô, dừng ở `MAX_DETOUR`. */
function walker({ size, ground }: Terrain): (from: number, to: number) => number {
  // `walk` lưu `stamp + số bước` để khỏi xóa mảng giữa các lần gọi.
  const walk = new Int32Array(size * size);
  const queue = new Int32Array(size * size);
  let stamp = 1;
  return (from, to) => {
    let head = 0;
    let tail = 0;
    let steps = 0;
    walk[from] = stamp;
    queue[tail++] = from;
    while (head < tail && steps < MAX_DETOUR) {
      const cell = queue[head++]!;
      steps = walk[cell]! - stamp;
      if (cell === to) break;
      forNeighbours(size, cell, (next) => {
        if (walk[next]! < stamp && walkable(ground[next])) {
          walk[next] = stamp + steps + 1;
          queue[tail++] = next;
        }
      });
    }
    stamp += MAX_DETOUR + 2;
    return steps;
  };
}

/** Ô `(x, y)` có đi được không. Ngoài bản đồ thì không. */
export function isWalkable({ size, ground }: Terrain, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < size && y < size && walkable(ground[y * size + x]);
}

/** Đặt được sơn môn có tâm ở ô `(x, y)`: cả 3 × 3 ô là đồng bằng hoặc rừng và cách mép bản đồ. */
export function canPlaceStronghold({ size, ground }: Terrain, x: number, y: number): boolean {
  if (x < STRONGHOLD_MARGIN || y < STRONGHOLD_MARGIN || x >= size - STRONGHOLD_MARGIN || y >= size - STRONGHOLD_MARGIN) return false;
  for (let cy = y - 1; cy <= y + 1; cy++) {
    for (let cx = x - 1; cx <= x + 1; cx++) {
      const kind = ground[cy * size + cx];
      if (kind !== Ground.plain && kind !== Ground.forest) return false;
    }
  }
  return true;
}
/** Độ cao 0–1 tại một đỉnh lưới. Ngoài bản đồ thì lấy đỉnh gần nhất. */
export function heightAt(terrain: Terrain, x: number, y: number): number {
  const clamp = (v: number) => Math.max(0, Math.min(terrain.size, Math.round(v)));
  return terrain.heights[clamp(y) * (terrain.size + 1) + clamp(x)]!;
}
