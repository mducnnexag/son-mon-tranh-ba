import { type BufferGeometry, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, type Material, Mesh } from "three";
import { shared } from "../common/materials.ts";

type Range = { start: number; count: number };

/** Trống quá phần này của dãy thì mới dồn lại, để không phải đẩy lại cả dãy ở mọi khung hình. */
const WASTE = 0.12;
/** Giờ của shader quay vòng thì bản cũ có lúc sinh nằm rất xa trong tương lai: coi như đã hết đời. */
const TOO_FAR = 60;

/**
 * Nhiều bản của một hình trong một lượt vẽ. Chuyển động tính hết trong shader nên mỗi bản chỉ được ghi một lần lúc sinh ra.
 * Bản hết đời bị loại và các bản sau dồn lên, giữ nguyên thứ tự trước sau, nên chỉ vẽ những bản còn sống.
 * Các bản `live` (trạng thái bám theo đạo quân) ghi lại mỗi khung hình và được nối vào ngay sau dãy đó.
 */
export class FxPool {
  readonly mesh: Mesh<InstancedBufferGeometry, Material>;
  readonly data: Float32Array;
  readonly stride: number;
  readonly capacity: number;
  #buffer: InstancedInterleavedBuffer;
  /** Chỗ của `[lúc sinh, đời sống]` trong một bản. */
  #lifeAt: number;
  #liveMax: number;
  #live = 0;
  #still = 0;
  #count = 0;
  /** Bản bị ghi đè tiếp theo khi đã đầy. */
  #victim = 0;
  /** Khoảng bản vừa đổi, cần đẩy lại lên card hình. */
  #from = Infinity;
  #to = 0;
  #sent = { from: Infinity, to: 0 };
  #ranges: readonly [Range, Range] = [{ start: 0, count: 0 }, { start: 0, count: 0 }];

  constructor(base: BufferGeometry, layout: Record<string, number>, material: Material, capacity: number, live: number) {
    this.capacity = capacity;
    this.#liveMax = live;
    this.stride = Object.values(layout).reduce((sum, n) => sum + n, 0);
    // Đuôi bộ đệm là chỗ viết nháp cho các bản `live` trước khi nối vào dãy.
    this.data = new Float32Array((capacity + live) * this.stride);
    this.#buffer = new InstancedInterleavedBuffer(this.data, this.stride);
    this.#buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(base.attributes)) geometry.setAttribute(name, attribute);
    if (base.index) geometry.setIndex(base.index);
    let offset = 0;
    let lifeAt = 0;
    for (const [name, size] of Object.entries(layout)) {
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.#buffer, size, offset));
      if (name === "aLife") lifeAt = offset;
      offset += size;
    }
    this.#lifeAt = lifeAt;
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Số bản đang được vẽ, để đo. */
  get drawn(): number {
    return this.mesh.visible ? this.mesh.geometry.instanceCount : 0;
  }

  /** Chỗ ghi cho một bản mới sống `life` giây kể từ `birth`. Đã đầy thì một bản cũ nhường chỗ. */
  slot(birth: number, life: number): number {
    if (this.#count === this.capacity) this.#settle(shared.uTime.value, 0);
    let i = this.#count;
    if (i < this.capacity) this.#count++;
    else {
      i = this.#victim % this.capacity;
      this.#victim = i + 1;
    }
    if (i < this.#from) this.#from = i;
    if (i + 1 > this.#to) this.#to = i + 1;
    const o = i * this.stride;
    this.data[o + this.#lifeAt] = birth;
    this.data[o + this.#lifeAt + 1] = life;
    return o;
  }

  /** Chỗ ghi cho một bản chỉ sống trong khung hình này, `-1` khi hết chỗ. `still`: vẽ thưa cũng được, không tính là đang chạy. */
  liveSlot(still = false): number {
    if (this.#live >= this.#liveMax) return -1;
    if (still) this.#still++;
    return (this.capacity + this.#live++) * this.stride;
  }

  #dead(i: number, now: number): boolean {
    const o = i * this.stride + this.#lifeAt;
    const birth = this.data[o]!;
    return now >= birth + this.data[o + 1]! || birth - now > TOO_FAR;
  }

  /** Bỏ các bản hết đời. Phần trống không quá `waste` của dãy thì để đó, đợi lần sau. */
  #settle(now: number, waste: number): void {
    while (this.#count > 0 && this.#dead(this.#count - 1, now)) this.#count--;
    let gone = 0;
    for (let i = 0; i < this.#count; i++) if (this.#dead(i, now)) gone++;
    if (gone <= this.#count * waste) return;
    const { stride, data } = this;
    let kept = 0;
    for (let i = 0; i < this.#count; i++) {
      if (this.#dead(i, now)) continue;
      if (kept < i) {
        data.copyWithin(kept * stride, i * stride, (i + 1) * stride);
        if (kept < this.#from) this.#from = kept;
      }
      kept++;
    }
    this.#count = this.#to = kept;
  }

  /** Đẩy phần vừa ghi lên card hình. Trả về `true` khi còn thứ đang chạy. */
  flush(): boolean {
    this.#settle(shared.uTime.value, WASTE);
    const { stride, data } = this;
    const count = this.#count;
    const live = this.#live;
    const { updateRanges } = this.#buffer;
    // Khoảng của lần trước còn đó nghĩa là chưa kịp vẽ, chưa lên card hình: đẩy gộp cùng lần này.
    if (updateRanges.length > 0) {
      this.#from = Math.min(this.#from, this.#sent.from);
      this.#to = Math.max(this.#to, this.#sent.to);
    }
    updateRanges.length = 0;
    const to = Math.min(this.#to, count);
    this.#sent.from = this.#from;
    this.#sent.to = to;
    if (to > this.#from) this.#mark(0, this.#from, to);
    if (live > 0) {
      // Dãy đầy thì phần nháp đã nằm đúng chỗ nối.
      if (count < this.capacity) data.copyWithin(count * stride, this.capacity * stride, (this.capacity + live) * stride);
      this.#mark(1, count, count + live);
    }
    if (updateRanges.length > 0) this.#buffer.needsUpdate = true;
    this.mesh.geometry.instanceCount = count + live;
    this.mesh.visible = count + live > 0;
    const active = count > 0 || live > this.#still;
    this.#live = this.#still = 0;
    this.#from = Infinity;
    this.#to = 0;
    return active;
  }

  #mark(which: 0 | 1, from: number, to: number): void {
    const range = this.#ranges[which];
    range.start = from * this.stride;
    range.count = (to - from) * this.stride;
    this.#buffer.updateRanges.push(range);
  }

  /** Xóa mọi bản đang sống. */
  clear(): void {
    this.#count = this.#live = this.#still = 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
