import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial } from "three";
import { shared } from "../common/materials.ts";

/** Cờ đuôi nheo có cán, vải nằm dọc trục x. Kênh alpha của màu đỉnh: 1 là vải (nhuộm màu và phất), 0 là cán. */
function flagGeometry(): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const wood = new Color("#5e3f2a");
  const tri = (a: number[], b: number[], c: number[], color: Color, cloth: number) => {
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b, cloth);
  };
  const r = 0.022;
  const top = 1.25;
  for (const [x0, z0, x1, z1] of [[-r, r, r, r], [r, r, r, -r], [r, -r, -r, -r], [-r, -r, -r, r]] as const) {
    tri([x0, 0, z0], [x1, 0, z1], [x1, top, z1], wood, 0);
    tri([x0, 0, z0], [x1, top, z1], [x0, top, z0], wood, 0);
  }
  const steps = 4;
  const length = 0.62;
  const upper = (k: number) => 1.22 - 0.05 * k;
  const lower = (k: number) => 0.8 + 0.09 * k;
  const light = new Color(1, 1, 1);
  const dark = new Color(0.82, 0.82, 0.82);
  for (let i = 0; i < steps; i++) {
    const a = i / steps;
    const b = (i + 1) / steps;
    const [xa, xb] = [r + a * length, r + b * length];
    const color = i % 2 === 0 ? light : dark;
    if (i === steps - 1) {
      // Đuôi nheo chẻ đôi.
      const mid = (upper(a) + lower(a)) / 2;
      tri([xa, lower(a), 0], [xa, mid, 0], [xb, lower(b), 0], color, 1);
      tri([xa, mid, 0], [xa, upper(a), 0], [xb, upper(b), 0], color, 1);
    } else {
      tri([xa, lower(a), 0], [xb, lower(b), 0], [xb, upper(b), 0], color, 1);
      tri([xa, lower(a), 0], [xb, upper(b), 0], [xa, upper(a), 0], color, 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 4));
  geometry.computeVertexNormals();
  return geometry;
}

function flagMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace("#include <color_vertex>", "vColor = vec4(color.rgb * mix(vec3(1.0), instanceColor, color.a), 1.0);")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float wave = uTime * 5.5 - position.x * 8.0 + instanceMatrix[3].x * 2.0;
        transformed.z += sin(wave) * 0.11 * position.x * 1.6;
        transformed.y += cos(wave * 0.7) * 0.03 * position.x;`,
      );
  };
  return material;
}

/** Cờ của đạo quân và sơn môn, mỗi lá một màu. Một lượt vẽ. */
export class Flags {
  readonly group = new Group();
  #mesh: InstancedMesh;
  #count = 0;

  constructor(capacity: number) {
    this.#mesh = new InstancedMesh(flagGeometry(), flagMaterial(), capacity);
    this.#mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.#mesh.frustumCulled = false;
    this.#mesh.castShadow = true;
    this.group.add(this.#mesh);
  }

  begin(): void {
    this.#count = 0;
  }

  /** Cờ luôn bay về bên phải màn hình để dễ nhận màu. */
  add(x: number, y: number, z: number, scale: number, tint: Color, seed: number): void {
    if (this.#count >= this.#mesh.instanceMatrix.count) return;
    const i = this.#count++;
    const angle = (seed - 0.5) * 0.7;
    const c = Math.cos(angle) * scale;
    const s = Math.sin(angle) * scale;
    this.#mesh.instanceMatrix.array.set([c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    tint.toArray(this.#mesh.instanceColor!.array, i * 3);
  }

  end(): void {
    this.#mesh.count = this.#count;
    this.#mesh.visible = this.#count > 0;
    this.#mesh.instanceMatrix.needsUpdate = true;
    this.#mesh.instanceColor!.needsUpdate = true;
  }
}
