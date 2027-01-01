import { Ground, type Terrain } from "@smtb/sim/shared";
import { clamp, hash2 } from "../common/noise.ts";

/** Đáy nước dưới gầm cầu. */
const UNDER_BRIDGE = -0.55;
/** Mặt cầu cao hơn mặt nước chừng này. */
export const DECK_Y = 0.3;
/** Đỉnh lưới được xô lệch để mặt đất là những mảnh giấy gấp, không phải ô bàn cờ. */
const JITTER = 0.3;

/** Đổi độ cao 0–1 của địa hình sang chiều cao trong cảnh: đồng bằng thoải, núi dựng, nước sâu dần. */
export function elevation(h: number): number {
  if (h < 0.34) return (h - 0.34) * 9;
  if (h < 0.64) return (h - 0.34) * 3;
  return 0.9 + (h - 0.64) * 22;
}

export type Crossing = { x: number; y: number; along: "x" | "y"; length: number; width: number };

/** Mặt đất trong cảnh. Trục x, z ứng với x, y của bản đồ; tâm ô (x, y) nằm ở (x + 0,5; y + 0,5). */
export class Surface {
  readonly size: number;
  readonly terrain: Terrain;
  readonly bridges: Crossing[];
  readonly passes: Crossing[];
  /** Độ cao từng đỉnh lưới để dựng hình, dưới cầu là lòng nước. */
  #mesh: Float32Array;
  /** Độ cao từng đỉnh lưới để đứng lên. */
  #walk: Float32Array;

  constructor(terrain: Terrain) {
    this.terrain = terrain;
    const size = (this.size = terrain.size);
    this.#walk = terrain.heights.map(elevation);
    this.#mesh = this.#walk.slice();
    for (let y = 1; y < size; y++) {
      for (let x = 1; x < size; x++) {
        const around = [this.kind(x - 1, y - 1), this.kind(x, y - 1), this.kind(x - 1, y), this.kind(x, y)];
        const wet = around.filter((k) => k === Ground.bridge || k === Ground.water).length;
        if (wet >= 3 && around.includes(Ground.bridge)) this.#mesh[y * (size + 1) + x] = UNDER_BRIDGE;
      }
    }
    this.bridges = this.#crossings(Ground.bridge);
    this.passes = this.#crossings(Ground.pass);
  }

  kind(x: number, y: number): number {
    const { size, ground } = this.terrain;
    return x < 0 || y < 0 || x >= size || y >= size ? -1 : ground[y * size + x]!;
  }

  #sample(grid: Float32Array, x: number, z: number): number {
    const { size } = this;
    const cx = clamp(x, 0, size - 0.001);
    const cz = clamp(z, 0, size - 0.001);
    const x0 = Math.floor(cx);
    const z0 = Math.floor(cz);
    const fx = cx - x0;
    const fz = cz - z0;
    const i = z0 * (size + 1) + x0;
    const top = grid[i]! * (1 - fx) + grid[i + 1]! * fx;
    const bottom = grid[i + size + 1]! * (1 - fx) + grid[i + size + 2]! * fx;
    return top * (1 - fz) + bottom * fz;
  }

  /** Độ cao mặt đất, hoặc mặt cầu nếu đứng trên cầu. */
  at(x: number, z: number): number {
    if (this.kind(Math.floor(x), Math.floor(z)) === Ground.bridge) return DECK_Y;
    return Math.max(0, this.#sample(this.#walk, x, z));
  }

  /** Đỉnh `(x, y)` của lưới dựng hình sau khi xô lệch. */
  vertex(x: number, y: number, out: Float32Array | number[], offset: number): void {
    const edge = x === 0 || y === 0 || x === this.size || y === this.size;
    const px = edge ? x : x + (hash2(x, y, 1) - 0.5) * 2 * JITTER;
    const pz = edge ? y : y + (hash2(x, y, 2) - 0.5) * 2 * JITTER;
    out[offset] = px;
    out[offset + 1] = this.#sample(this.#mesh, px, pz);
    out[offset + 2] = pz;
  }

  /** Gom các ô cầu (hoặc đèo) liền nhau thành từng lối qua. */
  #crossings(kind: number): Crossing[] {
    const { size } = this;
    const seen = new Uint8Array(size * size);
    const result: Crossing[] = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (seen[y * size + x] || this.kind(x, y) !== kind) continue;
        let [x0, y0, x1, y1] = [x, y, x, y];
        const stack: [number, number][] = [[x, y]];
        seen[y * size + x] = 1;
        while (stack.length > 0) {
          const [cx, cy] = stack.pop()!;
          [x0, y0, x1, y1] = [Math.min(x0, cx), Math.min(y0, cy), Math.max(x1, cx), Math.max(y1, cy)];
          for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]] as const) {
            if (this.kind(nx, ny) !== kind || seen[ny * size + nx]) continue;
            seen[ny * size + nx] = 1;
            stack.push([nx, ny]);
          }
        }
        const mx = Math.floor((x0 + x1) / 2);
        const my = Math.floor((y0 + y1) / 2);
        const open = (k: number) => k !== Ground.water && k !== Ground.mountain && k !== -1;
        const alongX = open(this.kind(x0 - 1, my)) && open(this.kind(x1 + 1, my));
        const alongY = open(this.kind(mx, y0 - 1)) && open(this.kind(mx, y1 + 1));
        const along = alongX !== alongY ? (alongX ? "x" : "y") : x1 - x0 >= y1 - y0 ? "x" : "y";
        const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
        result.push({ x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, along, length: along === "x" ? w : h, width: along === "x" ? h : w });
      }
    }
    return result;
  }
}
