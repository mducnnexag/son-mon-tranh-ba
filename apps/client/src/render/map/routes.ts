import type { ArmyView } from "@smtb/protocol";
import { BufferAttribute, BufferGeometry, type Color, DynamicDrawUsage, Mesh, type ShaderMaterial } from "three";
import { inkMaterial } from "../common/materials.ts";
import type { Surface } from "./surface.ts";

const STEP = 0.5;
const MAX_POINTS = 2_400;
/** Trước, sau và giữa: xem chú thích ở `vertex` bên dưới. */
const FLOATS = { position: 3, aSide: 2, aAlong: 3, aTint: 3 } as const;

/** Nét đứt trên mặt đất theo đường đi còn lại của các đạo được chọn. Một lượt vẽ. */
export class Routes {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #surface: Surface;
  /** Mốc giờ của shader, để số giây trong shader nhỏ và chính xác. */
  #base = 0;

  constructor(surface: Surface) {
    this.#surface = surface;
    const geometry = new BufferGeometry();
    for (const [name, size] of Object.entries(FLOATS)) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(MAX_POINTS * 2 * size), size).setUsage(DynamicDrawUsage));
    }
    const index: number[] = [];
    for (let i = 0; i < MAX_POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    this.mesh = new Mesh(
      geometry,
      inkMaterial({
        layer: "decal",
        doubleSided: true,
        fog: false,
        uniforms: { uNow: { value: 0 }, uWide: { value: 0.1 } },
        // aAlong: quãng đường tính từ đầu, giờ xuất phát, tốc độ. Phần đã đi qua thì không vẽ.
        vertex: `
          attribute vec2 aSide; attribute vec3 aAlong; attribute vec3 aTint;
          uniform float uNow; uniform float uWide;
          varying float vAlong; varying float vDone; varying float vAcross; varying vec3 vTint;
          void main() {
            vAlong = aAlong.x; vDone = (uNow - aAlong.y) * aAlong.z; vTint = aTint;
            vAcross = mod(float(gl_VertexID), 2.0) * 2.0 - 1.0;
            vec3 at = position + vec3(aSide.x, 0.0, aSide.y) * uWide;
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragment: `
          uniform float uWide;
          varying float vAlong; varying float vDone; varying float vAcross; varying vec3 vTint;
          void main() {
            if (vAlong < vDone + 0.5) discard;
            float unit = uWide * 7.0;
            float dash = abs(fract(vAlong / unit - uTime * 0.55) - 0.5) * 2.0;
            float soft = fwidth(vAlong / unit) * 2.0;
            float mask = smoothstep(0.38 - soft, 0.38 + soft, dash);
            float core = 1.0 - smoothstep(0.55, 0.7, abs(vAcross));
            vec4 ink = vec4(mix(vec3(0.93, 0.85, 0.69), vTint, core), mask * (1.0 - smoothstep(0.86, 1.0, abs(vAcross))));
            if (ink.a < 0.02) discard;
            // @out
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = -2;
  }

  set(list: readonly { army: ArmyView; tint: Color }[], now: number): void {
    this.#base = now;
    const geometry = this.mesh.geometry;
    const arrays = Object.fromEntries(Object.keys(FLOATS).map((name) => [name, geometry.getAttribute(name).array as Float32Array])) as Record<keyof typeof FLOATS, Float32Array>;
    let n = 0;
    const point = (x: number, z: number, sx: number, sz: number, along: number, army: ArmyView, tint: Color, broken: boolean) => {
      if (n >= MAX_POINTS - 1) return;
      for (const side of [-1, 1]) {
        const v = n * 2 + (side + 1) / 2;
        arrays.position.set([x, this.#surface.at(x, z) + 0.05, z], v * 3);
        arrays.aSide.set([sx * side, sz * side], v * 2);
        // Chỗ nối giữa hai đường khác nhau có quãng đường rất âm, nên shader bỏ qua.
        arrays.aAlong.set([broken ? -1e6 : along, (army.start - now) / 1000, army.speed], v * 3);
        arrays.aTint.set([tint.r, tint.g, tint.b], v * 3);
      }
      n++;
    };
    for (const { army, tint } of list) {
      const { path } = army;
      let along = 0;
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1]!;
        const [bx, by] = path[i]!;
        const length = Math.hypot(bx - ax, by - ay);
        if (length === 0) continue;
        const sx = -(by - ay) / length;
        const sz = (bx - ax) / length;
        if (i === 1) point(ax + 0.5, ay + 0.5, sx, sz, 0, army, tint, true);
        const steps = Math.ceil(length / STEP);
        for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
          const t = k / steps;
          point(ax + (bx - ax) * t + 0.5, ay + (by - ay) * t + 0.5, sx, sz, along + length * t, army, tint, false);
        }
        along += length;
        if (i === path.length - 1) point(bx + 0.5, by + 0.5, sx, sz, along, army, tint, true);
      }
    }
    for (const name of Object.keys(FLOATS)) geometry.getAttribute(name).needsUpdate = true;
    geometry.setDrawRange(0, Math.max(0, (n - 1) * 6));
    this.mesh.visible = n > 1;
  }

  update(now: number, width: number): void {
    const { uniforms } = this.mesh.material;
    uniforms.uNow!.value = (now - this.#base) / 1000;
    uniforms.uWide!.value = width;
  }
}
