import type { Color } from "three";
import { QuadBatch, quad } from "./batches.ts";
import { inkMaterial } from "./materials.ts";
import type { Relation } from "./palette.ts";

/** Các hình vẽ trên mặt đất. Số này là nhánh trong shader. */
export const Decal = {
  shadow: 0,
  /** Của mình: vòng đôi có bốn mấu. Đồng minh: vòng đứt khúc. Địch: vòng răng cưa. */
  mine: 1,
  ally: 2,
  foe: 3,
  selected: 4,
  /** Vệt quét nửa vòng của tuyệt kỹ. */
  sweep: 5,
  /** Vòng sóng lan ra. */
  wave: 6,
  /** Khung 3 × 3 ô. */
  frame: 7,
  glow: 8,
  /** Nền đất nện dưới công trình. */
  yard: 9,
} as const;
export type Decal = (typeof Decal)[keyof typeof Decal];

export const RELATION_DECAL: Record<Relation, Decal> = { mine: Decal.mine, ally: Decal.ally, foe: Decal.foe };

const VERTEX = `
  attribute vec3 aAt; attribute vec3 aShape; attribute vec4 aTint; attribute float aKind;
  varying vec2 vP; varying vec4 vTint; varying float vKind; varying float vRadius;
  void main() {
    vP = position.xy * (aKind == 0.0 ? 1.0 : 1.08);
    vTint = aTint; vKind = aKind; vRadius = aShape.x;
    float c = cos(aShape.z), s = sin(aShape.z);
    vec2 flat2 = vP * aShape.xy;
    vec3 world = aAt + vec3(c * flat2.x + s * flat2.y, 0.0, -s * flat2.x + c * flat2.y);
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAGMENT = `
  varying vec2 vP; varying vec4 vTint; varying float vKind; varying float vRadius;
  float band(float r, float at, float half_, float soft) { return 1.0 - smoothstep(half_ - soft, half_ + soft, abs(r - at)); }
  void main() {
    float r = length(vP);
    float soft = fwidth(r) * 0.8 + 0.001;
    float a = atan(vP.y, vP.x);
    float mask = 0.0;
    vec3 tint = vTint.rgb;
    int kind = int(vKind + 0.5);
    float thin = 0.055 / max(vRadius, 0.35) + 0.015;
    if (kind == 0) {
      mask = 1.0 - smoothstep(0.62, 1.0, r);
    } else if (kind == 1) {
      float notch = step(0.9, abs(cos(a * 2.0)));
      mask = max(band(r, 0.94, thin * 1.1, soft), band(r, 0.82, thin * 0.6, soft));
      mask = max(mask, notch * band(r, 0.88, 0.09, soft));
      mask = max(mask, (1.0 - step(0.94, r)) * 0.2);
    } else if (kind == 2) {
      float gap = smoothstep(-0.55, -0.4, cos(a * 8.0));
      mask = band(r, 0.91, thin * 1.5, soft) * gap;
      mask = max(mask, (1.0 - step(0.94, r)) * 0.14);
    } else if (kind == 3) {
      float tooth = abs(fract(a / 6.28318 * 20.0) - 0.5) * 2.0;
      float outer = 0.84 + 0.12 * tooth;
      mask = smoothstep(outer + soft, outer - soft, r) * smoothstep(0.8 - soft, 0.8 + soft, r);
      mask = max(mask, (1.0 - step(0.82, r)) * 0.12);
    } else if (kind == 4) {
      float spin = a + uTime * 0.7;
      float gap = smoothstep(-0.1, 0.05, cos(spin * 4.0));
      float pulse = 0.93 + 0.025 * sin(uTime * 4.0);
      mask = band(r, pulse, thin * 1.7, soft) * gap;
      tint = mix(tint, vec3(1.0), 0.15);
    } else if (kind == 5) {
      float tail = fract(a / 6.28318);
      mask = pow(tail, 2.2) * smoothstep(1.0, 0.9, r) * smoothstep(0.12, 0.75, r);
      tint = mix(tint, vec3(1.0, 0.95, 0.8), smoothstep(0.86, 1.0, tail) * 0.8);
    } else if (kind == 6) {
      mask = smoothstep(0.55, 0.96, r) * smoothstep(1.0 + soft, 1.0 - soft, r);
    } else if (kind == 7) {
      vec2 p = vP;
      float edge = max(abs(p.x), abs(p.y));
      vec2 cell = abs(fract((p + 1.0) * 1.5 + 0.5) - 0.5);
      float line = 1.0 - smoothstep(0.03, 0.06, min(cell.x, cell.y));
      float border = smoothstep(0.9, 0.93, edge);
      mask = edge > 1.0 ? 0.0 : max(max(0.3 + 0.08 * sin(uTime * 4.0), line * 0.6), border);
    } else if (kind == 8) {
      mask = pow(max(0.0, 1.0 - r), 1.7);
    } else {
      float rough = 0.95 + 0.03 * sin(a * 9.0 + vRadius * 7.0) + 0.02 * sin(a * 17.0);
      mask = 1.0 - smoothstep(rough - 0.05, rough, r);
    }
    vec4 ink = vec4(tint, mask * vTint.a);
    if (kind == 9) ink.rgb *= uLight;
    if (ink.a < 0.004) discard;
    // @out
  }`;

/** Mọi hình trên mặt đất trong một (hoặc hai, nếu có quầng sáng) lượt vẽ. */
export class GroundDecals {
  #ink: QuadBatch;
  #light: QuadBatch;

  constructor(parent: { add(...objects: object[]): unknown }, capacity: number, lights: number) {
    const layout = { aAt: 3, aShape: 3, aTint: 4, aKind: 1 };
    this.#ink = new QuadBatch(quad(), layout, inkMaterial({ vertex: VERTEX, fragment: FRAGMENT, layer: "decal", doubleSided: true }), capacity);
    this.#light = new QuadBatch(
      quad(),
      layout,
      inkMaterial({ vertex: VERTEX, fragment: FRAGMENT, layer: "decal", doubleSided: true, additive: true, fog: false }),
      lights,
    );
    this.#ink.mesh.renderOrder = -2;
    this.#light.mesh.renderOrder = -1;
    parent.add(this.#ink.mesh, this.#light.mesh);
  }

  begin(): void {
    this.#ink.begin();
    this.#light.begin();
  }

  add(kind: Decal, x: number, y: number, z: number, radius: number, tint: Color, alpha = 1, angle = 0, radiusZ = radius): void {
    const batch = kind === Decal.glow ? this.#light : this.#ink;
    if (batch.count >= batch.capacity) return;
    // Gọi vài trăm lần mỗi khung hình, nên ghi thẳng thay vì qua `push` vốn phải gom tham số thành mảng.
    const { data } = batch;
    const o = batch.count++ * batch.stride;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = radius;
    data[o + 4] = radiusZ;
    data[o + 5] = angle;
    data[o + 6] = tint.r;
    data[o + 7] = tint.g;
    data[o + 8] = tint.b;
    data[o + 9] = alpha;
    data[o + 10] = kind;
  }

  end(): void {
    this.#ink.end();
    this.#light.end();
  }

  dispose(): void {
    for (const batch of [this.#ink, this.#light]) {
      batch.dispose();
      batch.mesh.material.dispose();
    }
  }
}
