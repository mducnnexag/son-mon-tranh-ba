import {
  BatchedMesh,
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
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Vector4,
} from "three";
import { getModel, type Lod, type ModelId } from "../../models/index.ts";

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

const SHADE = new MeshBasicMaterial();

/**
 * Bóng đổ của cả đám đông bằng một hình rất ít mặt. Chỉ hiện trong lượt vẽ bóng: lượt vẽ chính có số bản bằng 0,
 * nên bóng thật không làm gấp đôi số tam giác và số lượt vẽ.
 */
class ShadeBatch {
  mesh: InstancedMesh;
  count = 0;
  #parent: Group;

  constructor(geometry: BufferGeometry, parent: Group) {
    this.#parent = parent;
    this.mesh = this.#create(geometry, 64);
  }

  #create(geometry: BufferGeometry, capacity: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, SHADE, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.count = 0;
    mesh.onBeforeShadow = () => (mesh.count = this.count);
    mesh.onAfterShadow = () => (mesh.count = 0);
    this.#parent.add(mesh);
    return mesh;
  }

  /** Chép `count` ma trận nằm liền nhau bắt đầu từ `from`. */
  push(matrices: Float32Array, from: number, count: number): void {
    const wanted = this.count + count;
    if (wanted > this.mesh.instanceMatrix.count) {
      const old = this.mesh;
      this.mesh = this.#create(old.geometry, Math.max(wanted, old.instanceMatrix.count * 2));
      this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      old.removeFromParent();
      old.dispose();
    }
    (this.mesh.instanceMatrix.array as Float32Array).set(matrices.subarray(from * 16, (from + count) * 16), this.count * 16);
    this.count = wanted;
  }

  end(): void {
    const { instanceMatrix } = this.mesh;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    instanceMatrix.clearUpdateRanges();
    instanceMatrix.addUpdateRange(0, this.count * 16);
    instanceMatrix.needsUpdate = true;
  }
}

/** Nhóm các model cùng vật liệu, mỗi loại một lượt vẽ. Hợp với thứ đông bản mà ít loại: đệ tử, cây, đá. */
export class ModelPool {
  readonly group = new Group();
  #batches = new Map<string, ModelBatch>();
  #material: Material;
  #extra: boolean;
  #shadow: { cast: boolean; receive: boolean };
  #order: number;
  #lookup: (id: string) => BufferGeometry;
  #shade: ((id: string) => BufferGeometry) | null;
  #shades = new Map<BufferGeometry, ShadeBatch>();
  #shadeOf = new Map<string, ShadeBatch>();

  /** `shade`: hình đổ bóng thay cho model thật. Không có thì model tự đổ bóng. */
  constructor(
    material: Material,
    options: { extra?: boolean; cast?: boolean; receive?: boolean; order?: number; lookup?: (id: string) => BufferGeometry; shade?: (id: string) => BufferGeometry } = {},
  ) {
    this.#material = material;
    this.#extra = options.extra ?? false;
    this.#shade = options.shade ?? null;
    this.#shadow = { cast: options.cast ?? !this.#shade, receive: options.receive ?? true };
    this.#order = options.order ?? 0;
    this.#lookup = options.lookup ?? ((id) => getModel(id as ModelId));
  }

  begin(): void {
    for (const batch of this.#batches.values()) batch.count = 0;
    for (const shade of this.#shades.values()) shade.count = 0;
  }

  #castShade(id: string, matrices: Float32Array, from: number, count: number): void {
    if (!this.#shade) return;
    let shade = this.#shadeOf.get(id);
    if (!shade) {
      const geometry = this.#shade(id);
      shade = this.#shades.get(geometry);
      if (!shade) this.#shades.set(geometry, (shade = new ShadeBatch(geometry, this.group)));
      this.#shadeOf.set(id, shade);
    }
    shade.push(matrices, from, count);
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
  add(id: string, x: number, y: number, z: number, angle: number, scale: number, a = 1, b = 1, c = 1, stretch = 1, shadow = true): void {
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
    if (shadow) this.#castShade(id, m, i, 1);
  }

  /** Chép sẵn cả loạt ma trận, dùng cho cây và đá đứng yên. */
  copy(id: string, matrices: Float32Array, count: number): void {
    if (count === 0) return;
    const batch = this.#batch(id);
    while (batch.count + count > batch.mesh.instanceMatrix.count) batch.grow();
    (batch.mesh.instanceMatrix.array as Float32Array).set(matrices.subarray(0, count * 16), batch.count * 16);
    batch.count += count;
    this.#castShade(id, matrices, 0, count);
  }

  end(): void {
    for (const batch of this.#batches.values()) batch.end();
    for (const shade of this.#shades.values()) shade.end();
  }

  dispose(): void {
    for (const batch of this.#batches.values()) batch.mesh.dispose();
    for (const shade of this.#shades.values()) shade.mesh.dispose();
    this.#batches.clear();
    this.group.clear();
    this.group.removeFromParent();
  }
}

const matrix = new Matrix4();
const params = new Vector4();
const START_VERTICES = 60_000;

/** Lưới gộp đổi sang bản nhẹ ngay trước lượt vẽ bóng rồi đổi lại. */
class TwoFaced extends BatchedMesh {
  /** Mã hình của từng bản trong lượt vẽ chính và trong lượt vẽ bóng. */
  readonly seen: number[] = [];
  readonly shade: number[] = [];
  used = 0;

  #wear(ids: readonly number[]): void {
    for (let i = 0; i < this.used; i++) if (this.getGeometryIdAt(i) !== ids[i]) this.setGeometryIdAt(i, ids[i]!);
  }

  override onBeforeRender(...args: Parameters<BatchedMesh["onBeforeRender"]>): void {
    this.#wear(this.seen);
    super.onBeforeRender(...args);
  }

  override onBeforeShadow(...args: Parameters<BatchedMesh["onBeforeShadow"]>): void {
    this.#wear(this.shade);
    super.onBeforeShadow(...args);
  }
}

/**
 * Nhiều loại model, mỗi loại ít bản, gộp hết vào MỘT lượt vẽ. Hợp với hiệp khách, sơn môn, mỏ, trại.
 * Bóng đổ luôn dùng bản `far`. Mỗi lần dựng lại: `begin`, nhiều `add`, rồi `end`.
 */
export class MixedPool {
  mesh: TwoFaced;
  #ids = new Map<string, number>();
  #vertices = 0;
  #capacity: number;
  #room: number;
  #count = 0;
  #lookup: (id: string, lod: Lod) => BufferGeometry;
  #shade: (id: string) => BufferGeometry | null;

  /** `shade`: hình đổ bóng rẻ hơn cho bản `far` của vài loại, trả về `null` thì chính bản `far` đổ bóng. */
  constructor(
    material: Material,
    options: { cast?: boolean; receive?: boolean; order?: number; room?: number; vertices?: number; lookup?: (id: string, lod: Lod) => BufferGeometry; shade?: (id: string) => BufferGeometry | null } = {},
  ) {
    this.#lookup = options.lookup ?? ((id, lod) => getModel(id as ModelId, lod));
    this.#shade = options.shade ?? (() => null);
    this.#room = options.room ?? 64;
    this.#capacity = options.vertices ?? START_VERTICES;
    this.mesh = new TwoFaced(this.#room, this.#capacity, 0, material);
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = options.cast ?? true;
    this.mesh.receiveShadow = options.receive ?? true;
    this.mesh.renderOrder = options.order ?? 0;
    this.mesh.visible = false;
  }

  #geometry(id: string, lod: Lod): number {
    const key = lod === "far" ? `~${id}` : id;
    return this.#ids.get(key) ?? this.#learn(key, this.#lookup(id, lod));
  }

  /** Hình đổ bóng của một bản. */
  #shadeOf(id: string, lod: Lod, seen: number): number {
    if (!this.mesh.castShadow) return seen;
    if (lod === "near") return this.#geometry(id, "far");
    const ready = this.#ids.get(`#${id}`);
    if (ready !== undefined) return ready;
    const model = this.#shade(id);
    if (model) return this.#learn(`#${id}`, model);
    this.#ids.set(`#${id}`, seen);
    return seen;
  }

  #learn(key: string, model: BufferGeometry): number {
    const size = model.getAttribute("position").count;
    if (this.#vertices + size > this.#capacity) {
      while (this.#vertices + size > this.#capacity) this.#capacity *= 2;
      this.mesh.setGeometrySize(this.#capacity, 0);
    }
    this.#vertices += size;
    const made = this.mesh.addGeometry(model);
    this.#ids.set(key, made);
    return made;
  }

  begin(): void {
    this.#count = 0;
  }

  /** `a, b, c, d`: màu nhân thêm với vật đứng yên, tham số chuyển động với các kiểu khác. */
  add(id: string, lod: Lod, x: number, y: number, z: number, angle: number, scale: number, a = 1, b = 1, c = 1, d = 1, stretch = 1): void {
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    this.place(id, lod, matrix.set(cos, 0, sin, x, 0, scale * stretch, 0, y, -sin, 0, cos, z, 0, 0, 0, 1), a, b, c, d);
  }

  place(id: string, lod: Lod, at: Matrix4, a = 1, b = 1, c = 1, d = 1): void {
    const { mesh } = this;
    const i = this.#count++;
    if (i >= this.#room) mesh.setInstanceCount((this.#room *= 2));
    const geometry = this.#geometry(id, lod);
    if (i >= mesh.seen.length) mesh.addInstance(geometry);
    mesh.seen[i] = geometry;
    mesh.shade[i] = this.#shadeOf(id, lod, geometry);
    mesh.setMatrixAt(i, at);
    mesh.setColorAt(i, params.set(a, b, c, d));
  }

  end(): void {
    const { mesh } = this;
    for (let i = this.#count; i < mesh.seen.length; i++) mesh.setVisibleAt(i, false);
    for (let i = 0; i < this.#count; i++) mesh.setVisibleAt(i, true);
    mesh.used = this.#count;
    mesh.visible = this.#count > 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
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
