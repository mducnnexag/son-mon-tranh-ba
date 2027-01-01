import type { BranchId, SectId } from "@smtb/config";
import type { ModelPool } from "../common/batches.ts";
import { packStrike, packStyle, packWalk, type Style } from "../common/act.ts";
import { modelBounds } from "../common/model-size.ts";
import { clamp, hash2, smoothstep, turn } from "../common/noise.ts";
import { type Mix, mixOf } from "./formation.ts";

const STRIDE = 6;
const X = 0;
const Z = 1;
const YAW = 2;
const WALK = 3;
const PHASE = 4;
/** Giây kể từ lúc ngã. Âm là còn đứng. */
const DOWN = 5;
/** Lệch xa hơn chừng này ô thì đặt thẳng vào chỗ mới, không cho chạy theo. */
const SNAP = 3.5;

/** Ngã trong nửa giây, nằm lại một lúc rồi khuất dần. */
const TOPPLE = 0.5;
const LIE = 2.6;
const SINK = 0.9;
const GONE = TOPPLE + LIE + SINK;
/** Hai người ngã cách nhau ít nhất chừng này giây, trừ khi cả đạo vừa trúng đòn nặng. */
const FALL_GAP = 0.16;

/** Hướng quay mặt (quanh trục đứng, 0 là +z) của một hướng đi trên bản đồ. */
export const yawOf = (dx: number, dz: number): number => Math.atan2(dx, dz);

/** Mức ngã để gói cho shader: 0 còn đứng, 1 đã nằm, 2 đã khuất. */
export function fallOf(seconds: number): number {
  if (seconds < 0) return 0;
  if (seconds < TOPPLE) return Math.max(0.001, seconds / TOPPLE);
  return 1 + clamp((seconds - TOPPLE - LIE) / SINK, 0, 1);
}

/** Ám Khí cầm nỏ thì giật lùi theo phát bắn, cầm phi tiêu thì vung tay. Nhìn hình là biết: nỏ chìa hẳn ra trước mặt. */
const styles = new Map<string, Style>();
function styleOf(model: string, branch: BranchId): Style {
  let style = styles.get(model);
  if (!style) {
    const box = modelBounds(model as Parameters<typeof modelBounds>[0]);
    styles.set(model, (style = branch === "ranged" && box.max.z > 0.28 && box.min.x > -0.2 ? "shooter" : branch));
  }
  return style;
}

/** Cách cả nhóm đang đánh: nhát của bốn tốp lệch nhau một chút, và đây là nhát thứ mấy. */
export type Blows = { value: Float32Array; turn: Int32Array; stance: number };
export const CREWS = 4;
export const blows = (): Blows => ({ value: new Float32Array(CREWS), turn: new Int32Array(CREWS), stance: 0 });

/** Một nhóm người. Mỗi người tự bước về chỗ được giao nên đổi đội hình trông như người thật, không nhảy cóc. */
export class Squad {
  readonly count: number;
  readonly mix: Mix;
  /** Số người còn đứng. */
  alive: number;
  /** Cỡ đạo quân và mức chất lượng lúc lập nhóm, để biết khi nào phải lập lại. */
  wanted = 0;
  limit = 0;
  #branches: readonly BranchId[];
  #ids: string[];
  #styles: Style[];
  #data: Float32Array;
  /** Chỗ đứng thứ mấy trong đội hình. Người sau bước lên thế chỗ người vừa ngã. */
  #slot: Int16Array;
  #fresh = true;
  #rest = 0;
  #falls = 0;

  /** `old`: nhóm cũ của cùng đạo quân, để số người đổi mà không ai nhảy chỗ. */
  constructor(faction: SectId | "bandit", branches: readonly BranchId[], seed: number, old?: Squad | null) {
    this.count = this.alive = branches.length;
    this.mix = mixOf(branches);
    this.#branches = branches;
    this.#ids = branches.map((branch) => `troop:${faction}:${branch}`);
    this.#styles = branches.map((branch, i) => styleOf(this.#ids[i]!, branch));
    this.#data = new Float32Array(this.count * STRIDE);
    this.#slot = Int16Array.from(branches, (_, i) => i);
    const standing = old ? [...old.#data.keys()].filter((k) => k % STRIDE === 0 && old.#data[k + DOWN]! < 0) : [];
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE;
      if (standing.length > 0) {
        const from = standing[i % standing.length]!;
        this.#data.set(old!.#data.subarray(from, from + STRIDE), o);
        this.#fresh = false;
      }
      this.#data[o + PHASE] = hash2(i, Math.floor(seed * 1e6), 9);
      this.#data[o + DOWN] = -1;
    }
  }

  slotOf(i: number): number {
    return this.#slot[i]!;
  }

  standing(i: number): boolean {
    return this.#data[i * STRIDE + DOWN]! < 0;
  }

  /** Cho người ngã xuống hoặc đứng lại cho đúng số `wanted`. `rush`: vừa trúng đòn nặng, ngã cùng lúc nhiều người. */
  reckon(wanted: number, dt: number, rush = false): void {
    const d = this.#data;
    for (let i = 0; i < this.count; i++) if (d[i * STRIDE + DOWN]! >= 0) d[i * STRIDE + DOWN]! += dt;
    this.#rest -= dt;
    let burst = rush ? 4 : 1;
    while (this.alive > wanted && this.#rest <= 0 && burst-- > 0) this.#drop();
    while (this.alive < wanted && this.#raise());
  }

  /** Bỏ qua cảnh ngã: dùng khi vừa nhìn thấy một đạo đã đánh dở. */
  settle(wanted: number): void {
    while (this.alive > wanted) this.#drop();
    for (let i = 0; i < this.count; i++) if (!this.standing(i)) this.#data[i * STRIDE + DOWN] = GONE;
    this.#rest = 0;
  }

  #drop(): void {
    // Hàng đầu dễ ngã hơn hàng sau: bốc ba người, lấy người đứng gần hàng đầu nhất. Máy móc trụ lâu hơn người.
    let chosen = -1;
    let best = Infinity;
    for (let n = 0; n < 3; n++) {
      let i = Math.floor(hash2(this.#falls, n, 41) * this.count);
      while (!this.standing(i)) i = (i + 1) % this.count;
      const rank = this.#slot[i]! + (this.#branches[i] === "siege" ? 50 : 0);
      if (rank < best) {
        best = rank;
        chosen = i;
      }
    }
    if (chosen < 0) return;
    this.#data[chosen * STRIDE + DOWN] = 0;
    this.alive--;
    this.#falls++;
    this.#rest = FALL_GAP;
    // Người cùng nhánh đứng sau cùng bước lên lấp chỗ trống.
    let filler = -1;
    for (let i = 0; i < this.count; i++) {
      if (this.standing(i) && this.#branches[i] === this.#branches[chosen] && this.#slot[i]! > this.#slot[chosen]! && (filler < 0 || this.#slot[i]! > this.#slot[filler]!)) filler = i;
    }
    if (filler < 0) return;
    const empty = this.#slot[chosen]!;
    this.#slot[chosen] = this.#slot[filler]!;
    this.#slot[filler] = empty;
  }

  /** Quân vừa hồi trở lại hàng ngũ. Chỉ gọi lại người đã khuất, hoặc người đang nằm nếu không còn ai. */
  #raise(): boolean {
    let chosen = -1;
    for (let i = 0; i < this.count; i++) if (!this.standing(i) && (chosen < 0 || this.#data[i * STRIDE + DOWN]! > this.#data[chosen * STRIDE + DOWN]!)) chosen = i;
    if (chosen < 0) return false;
    this.#data[chosen * STRIDE + DOWN] = -1;
    this.alive++;
    return true;
  }

  /** Giao chỗ đứng cho người thứ `i` rồi cho bước một đoạn ứng với `dt` giây. Người đã ngã thì nằm yên. */
  place(i: number, x: number, z: number, yaw: number, dt: number): void {
    const d = this.#data;
    const o = i * STRIDE;
    if (d[o + DOWN]! >= 0 && !this.#fresh) return;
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

  /**
   * Đang lao qua tuyến địch bao nhiêu ô. Mỗi nhịp chỉ một hai người ở hàng đầu xông lên chém rồi chạy về, nên tuyến giáp mặt
   * luôn động mà không tan.
   */
  dashOf(i: number, turn: number): number {
    if (this.#slot[i]! > 9 || (this.#branches[i] !== "guard" && this.#branches[i] !== "swift")) return 0;
    return (i * 0.618034 + turn * 0.2763) % 1 < (this.#branches[i] === "swift" ? 0.17 : 0.07) ? 0.62 : 0;
  }

  /**
   * `share`: phần người được vẽ khi máy yếu, bớt đều ở mọi nhánh. `size(x, z)`: thu nhỏ người vừa ra khỏi cổng.
   * `crouch`: thấp người xuống khi nấp. `visit`: gọi cho từng người còn đứng, để đặt bóng.
   */
  draw(
    pool: ModelPool,
    height: (x: number, z: number) => number,
    share: number,
    fight: Blows | null,
    options: { size?: ((x: number, z: number) => number) | undefined; crouch?: number; visit?: (x: number, y: number, z: number) => void } = {},
  ): void {
    const d = this.#data;
    const { size, crouch = 1, visit } = options;
    for (let i = 0; i < this.count; i++) {
      // Bước nhảy tỷ lệ vàng rải đều các chỗ bị bỏ qua.
      if (share < 1 && (i * 0.618034 + 0.3) % 1 >= share) continue;
      const o = i * STRIDE;
      const down = d[o + DOWN]!;
      if (down >= GONE) continue;
      const x = d[o + X]!;
      const z = d[o + Z]!;
      const phase = d[o + PHASE]!;
      const s = (size ? clamp(size(x, z), 0, 1) : 1) * (0.94 + phase * 0.12);
      if (s < 0.05) continue;
      const y = height(x, z);
      const walk = d[o + WALK]!;
      let strike = 0;
      if (fight && down < 0) {
        const crew = i % CREWS;
        // Không phải nhịp nào ai cũng đánh: người đánh, người đỡ, thay phiên nhau. Hàng sau chỉ với tới nửa tầm.
        const keen = (i * 0.618034 + fight.turn[crew]! * 0.377) % 1 < 0.6 ? 1 : 0.28;
        const reach = this.#slot[i]! < 8 || this.#branches[i] === "ranged" || this.#branches[i] === "siege" ? 1 : 0.6;
        strike = fight.value[crew]! * keen * reach * (1 - walk * 0.8);
      }
      pool.add(this.#ids[i]!, x, y, z, d[o + YAW]!, s, packStyle(this.#styles[i]!, phase), packWalk(walk, fallOf(down)), packStrike(fight && down < 0 ? fight.stance : 0, strike), crouch, down < 0);
      if (down < 0) visit?.(x, y, z);
    }
  }
}
