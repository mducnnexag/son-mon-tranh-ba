import type { Color } from "three";
import { QuadBatch, quad } from "../common/batches.ts";
import { inkMaterial } from "../common/materials.ts";

/** Hình báo phạm vi và tiến độ, vẽ trên mặt đất. Số này là nhánh trong shader. */
export const Ring = {
  /** Vòng phạm vi: viền đứt khúc xoay chậm, trong lòng tô nhạt. */
  range: 0,
  /** Cung tròn chạy từ hướng bắc theo chiều kim đồng hồ tới `value`. */
  progress: 1,
  /** Một ô đang nhắm: bốn góc đậm. */
  cell: 2,
  /** Vòng nháy báo sắp hỏng. */
  alarm: 3,
} as const;
export type Ring = (typeof Ring)[keyof typeof Ring];

/** Vòng phạm vi của bẫy, tháp, quân nấp và ô đang chọn để đặt. Một lượt vẽ. */
export class Rings {
  #batch: QuadBatch;

  constructor(parent: { add(...objects: object[]): unknown }, capacity: number) {
    this.#batch = new QuadBatch(
      quad(),
      { aAt: 3, aShape: 3, aTint: 4 },
      inkMaterial({
        layer: "decal",
        doubleSided: true,
        vertex: `
          attribute vec3 aAt; attribute vec3 aShape; attribute vec4 aTint;
          varying vec2 vP; varying vec4 vTint; varying vec3 vShape;
          void main() {
            vP = position.xy * 1.06; vTint = aTint; vShape = aShape;
            vec4 mvPosition = viewMatrix * vec4(aAt + vec3(vP.x * aShape.x, 0.0, -vP.y * aShape.x), 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragment: `
          varying vec2 vP; varying vec4 vTint; varying vec3 vShape;
          float band(float r, float at, float half_, float soft) { return 1.0 - smoothstep(half_ - soft, half_ + soft, abs(r - at)); }
          void main() {
            float r = length(vP);
            float soft = fwidth(r) * 0.8 + 0.001;
            float radius = vShape.x;
            int kind = int(vShape.z + 0.5);
            float mask = 0.0;
            vec3 tint = vTint.rgb;
            if (kind == 0) {
              float a = atan(vP.y, vP.x) + uTime * 0.25 / max(radius, 1.0);
              // Số đoạn theo chu vi, để vòng to nhỏ gì các đoạn cũng dài như nhau.
              float dashes = max(6.0, floor(radius * 9.0));
              float gap = smoothstep(-0.35, -0.1, cos(a * dashes));
              mask = max(band(r, 0.965, 0.05 / max(radius, 0.8), soft) * gap, step(r, 0.965) * (0.1 + 0.12 * smoothstep(0.55, 0.965, r)));
            } else if (kind == 1) {
              float around = fract(atan(vP.x, vP.y) / 6.28318);
              float lit = step(around, vShape.y);
              mask = band(r, 0.88, 0.085, soft);
              tint = mix(vec3(0.05, 0.04, 0.03), tint, lit);
              mask *= mix(0.55, 1.0, lit);
            } else if (kind == 2) {
              vec2 p = abs(vP);
              float edge = max(p.x, p.y);
              float line = fwidth(edge) * 1.2 + 0.03;
              float corner = step(0.5, min(p.x, p.y));
              mask = edge > 1.0 ? 0.0 : max(0.3 + 0.1 * sin(uTime * 4.0), smoothstep(1.0 - line * 3.0, 1.0 - line * 2.0, edge) * max(corner, 0.55));
            } else {
              float beat = fract(uTime * 0.8);
              mask = band(r, 0.3 + beat * 0.66, 0.06, soft) * (1.0 - beat);
            }
            vec4 ink = vec4(tint, mask * vTint.a);
            if (ink.a < 0.004) discard;
            // @out
          }`,
      }),
      capacity,
    );
    this.#batch.mesh.renderOrder = -2;
    parent.add(this.#batch.mesh);
  }

  begin(): void {
    this.#batch.begin();
  }

  add(kind: Ring, x: number, y: number, z: number, radius: number, tint: Color, alpha = 1, value = 1): void {
    this.#batch.push(x, y, z, radius, value, kind, tint.r, tint.g, tint.b, alpha);
  }

  end(): void {
    this.#batch.end();
  }
}
