import type { BranchId, SectId } from "@smtb/config";
import type { ModelPool } from "../common/batches.ts";
import { clamp, hash2, smoothstep, turn } from "../common/noise.ts";

const STRIDE = 5;
const X = 0;
const Z = 1;
const YAW = 2;
const WALK = 3;
const PHASE = 4;
/** Lệch xa hơn chừng này ô thì đặt thẳng vào chỗ mới, không cho chạy theo. */
const SNAP = 3.5;

/** Hướng quay mặt (quanh trục đứng, 0 là +z) của một hướng đi trên bản đồ. */
export const yawOf = (dx: number, dz: number): number => Math.atan2(dx, dz);

/** Một nhóm người. Mỗi người tự bước về chỗ được giao nên đổi đội hình trông như người thật, không nhảy cóc. */
export class Squad {
  readonly count: number;
  #ids: string[];
  #data: Float32Array;
  #fresh = true;

  constructor(faction: SectId | "bandit", branches: readonly BranchId[], seed: number) {
    this.count = branches.length;
    this.#ids = branches.map((branch) => `troop:${faction}:${branch}`);
    this.#data = new Float32Array(this.count * STRIDE);
    for (let i = 0; i < this.count; i++) this.#data[i * STRIDE + PHASE] = hash2(i, Math.floor(seed * 1e6), 9);
  }

  /** Giao chỗ đứng cho người thứ `i` rồi cho bước một đoạn ứng với `dt` giây. */
  place(i: number, x: number, z: number, yaw: number, dt: number): void {
    const d = this.#data;
    const o = i * STRIDE;
    const dx = x - d[o + X]!;
    const dz = z - d[o + Z]!;
    const gap = Math.hypot(dx, dz);
    if (this.#fresh || gap > SNAP) {
      d[o + X] = x;
      d[o + Z] = z;
      d[o + YAW] = yaw;
      d[o + WALK] = 0;
    } else if (dt > 0) {
      const ease = 1 - Math.exp(-dt * 5);
      d[o + X]! += dx * ease;
      d[o + Z]! += dz * ease;
      const speed = (gap * ease) / dt;
      const walk = smoothstep(0.04, 0.2, speed);
      d[o + WALK]! += (walk - d[o + WALK]!) * (1 - Math.exp(-dt * 8));
      const facing = gap > 0.3 ? yawOf(dx, dz) : yaw;
      d[o + YAW]! += turn(d[o + YAW]!, facing) * (1 - Math.exp(-dt * 7));
    }
    if (i === this.count - 1) this.#fresh = false;
  }

  /** `strike` từ 0 tới 1: mức vung vũ khí. `size(x, z)` cho phép thu nhỏ người vừa ra khỏi cổng. */
  draw(pool: ModelPool, height: (x: number, z: number) => number, shown: number, scale: number, strike: number, size?: (x: number, z: number) => number): void {
    const d = this.#data;
    const count = Math.min(this.count, shown);
    for (let i = 0; i < count; i++) {
      const o = i * STRIDE;
      const x = d[o + X]!;
      const z = d[o + Z]!;
      const s = size ? scale * clamp(size(x, z), 0, 1) : scale;
      if (s < 0.05) continue;
      pool.add(this.#ids[i]!, x, height(x, z), z, d[o + YAW]!, s * (0.94 + d[o + PHASE]! * 0.12), d[o + PHASE]!, d[o + WALK]!, strike * (1 - d[o + WALK]! * 0.8));
    }
  }

  /** Gọi cho từng người để đặt bóng. */
  each(shown: number, visit: (x: number, z: number) => void): void {
    const count = Math.min(this.count, shown);
    for (let i = 0; i < count; i++) visit(this.#data[i * STRIDE + X]!, this.#data[i * STRIDE + Z]!);
  }
}
