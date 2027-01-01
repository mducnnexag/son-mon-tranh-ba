/**
 * Địa hình sinh từ một hạt giống. Máy chủ chỉ gửi hạt giống, hai bên tự dựng cùng một bản đồ,
 * nên ở đây chỉ dùng phép tính cho kết quả giống hệt nhau trên mọi máy: cộng, trừ, nhân, chia
 * và số nguyên 32 bit. Không dùng `Math.sin`, `Math.pow` hay các hàm tương tự.
 */
export const Ground = { water: 0, plain: 1, forest: 2, mountain: 3 } as const;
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
  return { size, ground, heights };
}

/** Độ cao 0–1 tại một đỉnh lưới. Ngoài bản đồ thì lấy đỉnh gần nhất. */
export function heightAt(terrain: Terrain, x: number, y: number): number {
  const clamp = (v: number) => Math.max(0, Math.min(terrain.size, Math.round(v)));
  return terrain.heights[clamp(y) * (terrain.size + 1) + clamp(x)]!;
}
