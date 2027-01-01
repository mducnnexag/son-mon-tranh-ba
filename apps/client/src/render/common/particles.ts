import { BufferAttribute, BufferGeometry, type Color, IcosahedronGeometry } from "three";
import { QuadBatch, quad } from "./batches.ts";
import { inkMaterial, shared } from "./materials.ts";

/** Chuyển động của hạt tính hết trong shader, mã chỉ ghi lúc hạt sinh ra. */
const MOVE = `
  attribute vec3 aFrom; attribute vec3 aSpeed; attribute vec4 aLook; attribute vec4 aTint; attribute vec2 aLife;
  varying vec3 vTint; varying float vAge; varying vec3 vNormal2;
  vec3 drift(out float size) {
    float t = uTime - aLife.x;
    float k = t / aLife.y;
    vAge = k;
    vTint = aTint.rgb;
    size = (k < 0.0 || k >= 1.0) ? 0.0 : aLook.x * mix(1.0, aLook.y, k) * smoothstep(0.0, 0.1, k + 0.02) * (1.0 - smoothstep(0.55, 1.0, k));
    float slow = (1.0 - exp(-aTint.w * t)) / max(aTint.w, 0.001);
    return aFrom + aSpeed * slow + vec3(0.0, 0.5 * aLook.w * t * t, 0.0);
  }`;
const LAYOUT = { aFrom: 3, aSpeed: 3, aLook: 4, aTint: 4, aLife: 2 };

type Spawn = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  /** Cỡ lúc hết đời so với lúc sinh. */
  grow?: number;
  spin?: number;
  gravity?: number;
  /** Sức cản không khí. */
  drag?: number;
  life: number;
  tint: Color;
  delay?: number;
};

class Pool {
  readonly batch: QuadBatch;
  #next = 0;
  #high = 0;
  #endsAt = 0;
  #from = Infinity;
  #to = 0;

  constructor(batch: QuadBatch) {
    this.batch = batch;
  }

  add(p: Spawn): void {
    const i = this.#next;
    this.#next = (i + 1) % this.batch.capacity;
    const birth = shared.uTime.value + (p.delay ?? 0);
    this.batch.data.set(
      [p.x, p.y, p.z, p.vx, p.vy, p.vz, p.size, p.grow ?? 1, p.spin ?? 0, p.gravity ?? 0, p.tint.r, p.tint.g, p.tint.b, p.drag ?? 1, birth, p.life],
      i * this.batch.stride,
    );
    this.#high = Math.max(this.#high, i + 1);
    this.#from = Math.min(this.#from, i);
    this.#to = Math.max(this.#to, i + 1);
    this.#endsAt = Math.max(this.#endsAt, birth + p.life);
  }

  /** Trả về `true` khi còn hạt đang bay. */
  flush(): boolean {
    const alive = shared.uTime.value < this.#endsAt;
    if (!alive) this.#next = this.#high = 0;
    this.batch.show(alive ? this.#high : 0);
    if (this.#to > this.#from) this.batch.upload(this.#from, this.#to);
    this.#from = Infinity;
    this.#to = 0;
    return alive;
  }
}

/** Bụi, khói, tia lửa và mảnh giấy. Hai lượt vẽ cho mọi hạt. */
export class Particles {
  #puffs: Pool;
  #bits: Pool;
  /** Thời gian có hạt đang bay, để vòng vẽ biết cảnh còn động. */
  active = false;

  constructor(parent: { add(...objects: object[]): unknown }, capacity: number) {
    const ball = new IcosahedronGeometry(1, 0);
    const puffs = new QuadBatch(
      ball,
      LAYOUT,
      inkMaterial({
        vertex: `${MOVE}
          void main() {
            float size; vec3 at = drift(size);
            float a = aLook.z * uTime + aLife.x * 7.0; float c = cos(a), s = sin(a);
            vec3 p = position; p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
            vNormal2 = normalize(vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z));
            vec4 mvPosition = viewMatrix * vec4(at + p * size, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragment: `varying vec3 vTint; varying vec3 vNormal2;
          void main() {
            vec4 ink = vec4(vTint * uLight * (0.8 + 0.3 * vNormal2.y), 1.0);
            // @out
          }`,
      }),
      capacity,
    );
    const bits = new QuadBatch(
      quad(),
      LAYOUT,
      inkMaterial({
        doubleSided: true,
        vertex: `${MOVE}
          void main() {
            float size; vec3 at = drift(size);
            vec4 mvPosition;
            if (aLook.z < 0.0) {
              // Tia lửa: sao bốn cánh luôn quay về phía người xem.
              mvPosition = viewMatrix * vec4(at, 1.0);
              float a = aLife.x * 9.0; float c = cos(a), s = sin(a);
              mvPosition.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * size;
              vNormal2 = vec3(position.xy, 2.0);
            } else {
              float a = aLook.z * uTime + aLife.x * 11.0; float b = a * 0.73 + aLife.x * 5.0;
              vec3 p = vec3(position.x, position.y * 0.62, 0.0) * size;
              p.yz = vec2(cos(a) * p.y, sin(a) * p.y);
              p.xz = vec2(cos(b) * p.x - sin(b) * p.z, sin(b) * p.x + cos(b) * p.z);
              vNormal2 = vec3(0.0, abs(cos(a)), 0.0);
              mvPosition = viewMatrix * vec4(at + p, 1.0);
            }
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragment: `varying vec3 vTint; varying vec3 vNormal2;
          void main() {
            vec4 ink = vec4(vTint * uLight * (0.72 + 0.35 * vNormal2.y), 1.0);
            if (vNormal2.z > 1.0) {
              vec2 p = abs(vNormal2.xy);
              if (pow(p.x, 0.6) + pow(p.y, 0.6) > 1.0) discard;
              ink.rgb = mix(vTint, vec3(1.0), smoothstep(0.5, 0.0, p.x + p.y));
            }
            // @out
          }`,
      }),
      capacity,
    );
    this.#puffs = new Pool(puffs);
    this.#bits = new Pool(bits);
    parent.add(puffs.mesh, bits.mesh);
  }

  puff(p: Spawn): void {
    this.#puffs.add(p);
  }
  /** Mảnh giấy xoay trong gió. */
  bit(p: Spawn): void {
    this.#bits.add(p);
  }
  spark(x: number, y: number, z: number, size: number, tint: Color, life = 0.25, delay = 0): void {
    this.#bits.add({ x, y, z, vx: 0, vy: 0.3, vz: 0, size, life, tint, spin: -1, delay, grow: 1.4 });
  }

  flush(): void {
    const a = this.#puffs.flush();
    const b = this.#bits.flush();
    this.active = a || b;
  }

  dispose(): void {
    for (const { batch } of [this.#puffs, this.#bits]) {
      batch.dispose();
      batch.mesh.material.dispose();
    }
  }
}

/** Hình thoi dẹt dùng cho kiếm khí, bùa và dải máu của tuyệt kỹ. Dài theo trục z. */
export function shard(): BufferGeometry {
  const v = [[0, 0, 1], [0.5, 0, -0.25], [0, 0.22, -0.1], [-0.5, 0, -0.25], [0, -0.22, -0.1], [0, 0, -1]];
  const faces = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(faces.flat().flatMap((i) => v[i]!)), 3));
  geometry.computeVertexNormals();
  return geometry;
}
