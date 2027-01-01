import { type Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial } from "three";
import { getModel } from "../../models/index.ts";
import { shared } from "../common/materials.ts";

function flagMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace("#include <color_vertex>", `// Model cờ có cán ở x = 0, vải màu giấy trải về +x: chỉ nhuộm phần vải.
        float cloth = step(0.012, position.x) * step(0.62, position.y);
        vColor = vec4(color * mix(vec3(1.0), instanceColor * 1.15, cloth), 1.0);`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float wave = uTime * 5.5 - position.x * 8.0 + instanceMatrix[3].x * 2.0;
        transformed.z += sin(wave) * 0.16 * cloth * position.x;
        transformed.y += cos(wave * 0.7) * 0.04 * cloth * position.x;`,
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
    this.#mesh = new InstancedMesh(getModel("flag"), flagMaterial(), capacity);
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
