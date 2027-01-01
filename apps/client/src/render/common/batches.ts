import {
  BufferAttribute,
  type BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InstancedMesh,
  InterleavedBufferAttribute,
  type Material,
  Mesh,
} from "three";
import { getModel, type ModelId } from "../../models/index.ts";

/** Một loại model vẽ nhiều bản trong một lượt. Mỗi lần dựng lại: `begin`, nhiều `add`, rồi `end`. */
class ModelBatch {
  mesh: InstancedMesh;
  count = 0;
  #parent: Group;
  #extra: boolean;

  constructor(geometry: BufferGeometry, material: Material, parent: Group, extra: boolean, capacity: number) {
    this.#parent = parent;
    this.#extra = extra;
    this.mesh = this.#create(geometry, material, capacity);
  }

  #create(geometry: BufferGeometry, material: Material, capacity: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    if (this.#extra) {
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
    }
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.#parent.add(mesh);
    return mesh;
  }

  grow(): void {
    const old = this.mesh;
    const mesh = this.#create(old.geometry, old.material as Material, old.instanceMatrix.count * 2);
    mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    mesh.instanceColor?.array.set(old.instanceColor!.array);
    mesh.castShadow = old.castShadow;
    mesh.receiveShadow = old.receiveShadow;
    mesh.renderOrder = old.renderOrder;
    old.removeFromParent();
    old.dispose();
    this.mesh = mesh;
  }

  end(): void {
    const { mesh, count } = this;
    mesh.count = count;
    mesh.visible = count > 0;
    if (count === 0) return;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
      if (!attribute) continue;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}

/** Nhóm các model cùng vật liệu, mỗi loại một lượt vẽ. */
export class ModelPool {
  readonly group = new Group();
  #batches = new Map<string, ModelBatch>();
  #material: Material;
  #extra: boolean;
  #shadow: { cast: boolean; receive: boolean };
  #order: number;
  #lookup: (id: string) => BufferGeometry;

  constructor(
    material: Material,
    options: { extra?: boolean; cast?: boolean; receive?: boolean; order?: number; lookup?: (id: string) => BufferGeometry } = {},
  ) {
    this.#material = material;
    this.#extra = options.extra ?? false;
    this.#shadow = { cast: options.cast ?? true, receive: options.receive ?? true };
    this.#order = options.order ?? 0;
    this.#lookup = options.lookup ?? ((id) => getModel(id as ModelId));
  }

  begin(): void {
    for (const batch of this.#batches.values()) batch.count = 0;
  }

  #batch(id: string): ModelBatch {
    let batch = this.#batches.get(id);
    if (!batch) {
      batch = new ModelBatch(this.#lookup(id), this.#material, this.group, this.#extra, 16);
      batch.mesh.castShadow = this.#shadow.cast;
      batch.mesh.receiveShadow = this.#shadow.receive;
      batch.mesh.renderOrder = this.#order;
      this.#batches.set(id, batch);
    }
    return batch;
  }

  /** `angle`: góc quay quanh trục đứng, 0 là quay mặt về +z. `a, b, c`: màu nhân thêm hoặc tham số chuyển động. */
  add(id: string, x: number, y: number, z: number, angle: number, scale: number, a = 1, b = 1, c = 1, stretch = 1): void {
    const batch = this.#batch(id);
    if (batch.count >= batch.mesh.instanceMatrix.count) batch.grow();
    const i = batch.count++;
    const m = batch.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    m[o] = cos;
    m[o + 1] = 0;
    m[o + 2] = -sin;
    m[o + 3] = 0;
    m[o + 4] = 0;
    m[o + 5] = scale * stretch;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = sin;
    m[o + 9] = 0;
    m[o + 10] = cos;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    if (this.#extra) {
      const e = batch.mesh.instanceColor!.array;
      e[i * 3] = a;
      e[i * 3 + 1] = b;
      e[i * 3 + 2] = c;
    }
  }

  /** Chép sẵn cả loạt ma trận, dùng cho cây và đá đứng yên. */
  copy(id: string, matrices: Float32Array, count: number): void {
    if (count === 0) return;
    const batch = this.#batch(id);
    while (batch.count + count > batch.mesh.instanceMatrix.count) batch.grow();
    (batch.mesh.instanceMatrix.array as Float32Array).set(matrices.subarray(0, count * 16), batch.count * 16);
    batch.count += count;
  }

  end(): void {
    for (const batch of this.#batches.values()) batch.end();
  }

  dispose(): void {
    for (const batch of this.#batches.values()) batch.mesh.dispose();
    this.#batches.clear();
    this.group.clear();
    this.group.removeFromParent();
  }
}

/**
 * Nhiều bản của một hình nhỏ do shader tự đặt chỗ: vòng nền, bóng, hạt bụi, biểu tượng, thanh máu.
 * `layout` liệt kê các thuộc tính theo bản và số thành phần; `push` nhận đúng thứ tự đó.
 */
export class QuadBatch {
  readonly mesh: Mesh<InstancedBufferGeometry, Material>;
  readonly capacity: number;
  readonly stride: number;
  readonly data: Float32Array;
  count = 0;
  #buffer: InstancedInterleavedBuffer;

  constructor(base: BufferGeometry, layout: Record<string, number>, material: Material, capacity: number) {
    this.capacity = capacity;
    this.stride = Object.values(layout).reduce((sum, n) => sum + n, 0);
    this.data = new Float32Array(capacity * this.stride);
    this.#buffer = new InstancedInterleavedBuffer(this.data, this.stride);
    this.#buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute("position", base.getAttribute("position"));
    if (base.hasAttribute("normal")) geometry.setAttribute("normal", base.getAttribute("normal"));
    if (base.index) geometry.setIndex(base.index);
    let offset = 0;
    for (const [name, size] of Object.entries(layout)) {
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.#buffer, size, offset));
      offset += size;
    }
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  begin(): void {
    this.count = 0;
  }

  push(...values: number[]): void {
    if (this.count >= this.capacity) return;
    this.data.set(values, this.count++ * this.stride);
  }

  end(): void {
    this.show(this.count);
    if (this.count > 0) this.upload(0, this.count);
  }

  show(count: number): void {
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
  }

  upload(from: number, to: number): void {
    this.#buffer.clearUpdateRanges();
    this.#buffer.addUpdateRange(from * this.stride, (to - from) * this.stride);
    this.#buffer.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

/** Hình vuông cạnh 2 quanh gốc, nằm trên mặt phẳng xy. */
export function quad(): BufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 1;
  return geometry;
}
