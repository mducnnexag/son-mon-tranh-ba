import { Color, Group } from "three";
import { ModelPool } from "../common/batches.ts";
import { cloudMaterial, shared } from "../common/materials.ts";
import { hash2 } from "../common/noise.ts";
import { Faces } from "../common/simple-shapes.ts";
import { inRect, type Rect } from "./view-frame.ts";

const WHITE = new Color("#fbf4e4");
const PINK = new Color("#efe0cf");

/** Cụm mây giấy: vài khối tròn dẹt ghép lại. Nằm dọc trục x, rộng chừng 2 đơn vị. */
export function cloudGeometry(seed: number) {
  const faces = new Faces();
  const lumps = 4;
  for (let i = 0; i < lumps; i++) {
    const t = i / (lumps - 1) - 0.5;
    const r = (0.52 - Math.abs(t) * 0.45) * (0.85 + hash2(i, seed) * 0.35);
    const x = t * 1.7;
    const z = (hash2(i, seed, 2) - 0.5) * 0.4;
    const h = r * 0.62;
    faces.cone(6, r * 0.72, 0, r, h * 0.45, PINK, hash2(i, seed, 3), x, z);
    faces.cone(6, r, h * 0.45, r * 0.55, h, WHITE, hash2(i, seed, 3), x, z);
    faces.cone(6, r * 0.55, h, 0, h * 1.12, WHITE, hash2(i, seed, 3), x, z);
  }
  return faces.build();
}

/** Biển mây bao quanh mép bản đồ, che chỗ mặt đất dừng lại. */
export class CloudSea {
  readonly group: Group;
  #pool: ModelPool;
  #spots: { x: number; z: number; y: number; size: number; kind: number; seed: number }[] = [];

  constructor(size: number) {
    const shapes = [cloudGeometry(1), cloudGeometry(2)];
    this.#pool = new ModelPool(cloudMaterial(), { cast: false, receive: false, lookup: (id) => shapes[Number(id)]! });
    this.group = this.#pool.group;
    const gap = 3.2;
    for (let row = 0; row < 3; row++) {
      const out = 1 + row * 2.9;
      for (let t = -out; t < size + out; t += gap) {
        const i = Math.round(t / gap);
        for (const [side, x, z] of [[0, t, -out], [1, t, size + out], [2, -out, t], [3, size + out, t]] as const) {
          const seed = hash2(i + row * 1000, side, 41);
          this.#spots.push({ x: x + (seed - 0.5) * 2, z: z + (hash2(i, side, 42 + row) - 0.5) * 1.6, y: -1.1 - row * 0.25 + seed * 0.7, size: 2.5 + hash2(i, side, 45 + row) * 1.6, kind: seed > 0.5 ? 1 : 0, seed });
        }
      }
    }
  }

  update(rect: Rect): void {
    const time = shared.uTime.value;
    this.#pool.begin();
    for (const spot of this.#spots) {
      if (!inRect(rect, spot.x, spot.z, 5)) continue;
      const drift = Math.sin(time * 0.12 + spot.seed * 20);
      this.#pool.add(String(spot.kind), spot.x + drift * 0.6, spot.y + Math.sin(time * 0.3 + spot.seed * 30) * 0.12, spot.z, (spot.seed - 0.5) * 0.9, spot.size);
    }
    this.#pool.end();
  }
}
