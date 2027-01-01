import { BufferAttribute, BufferGeometry, Color } from "three";

/** Gom các tam giác có màu thành một hình, không index, pháp tuyến phẳng. Dùng cho các hình rất ít mặt. */
export class Faces {
  #positions: number[] = [];
  #colors: number[] = [];

  tri(a: readonly number[], b: readonly number[], c: readonly number[], color: Color): this {
    this.#positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
    for (let i = 0; i < 3; i++) this.#colors.push(color.r, color.g, color.b);
    return this;
  }

  /** Chóp `sides` mặt từ vòng bán kính `r0` ở `y0` tới vòng `r1` ở `y1`. `r1` bằng 0 là chóp nhọn. */
  cone(sides: number, r0: number, y0: number, r1: number, y1: number, color: Color, turn = 0, x = 0, z = 0): this {
    for (let i = 0; i < sides; i++) {
      const a = ((i + turn) / sides) * Math.PI * 2;
      const b = ((i + 1 + turn) / sides) * Math.PI * 2;
      const p = (r: number, y: number, t: number) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
      if (r0 > 0) this.tri(p(r0, y0, a), p(r1, y1, b), p(r0, y0, b), color);
      if (r1 > 0) this.tri(p(r0, y0, a), p(r1, y1, a), p(r1, y1, b), color);
    }
    return this;
  }

  /** Hộp có sáu mặt. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: Color): this {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const [a, b, c, d] of [[1, 0, 3, 2], [4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]] as const) {
      this.tri(v[a]!, v[b]!, v[c]!, color).tri(v[a]!, v[c]!, v[d]!, color);
    }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.#positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(this.#colors), 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Cây nhìn từ xa: 8–12 tam giác mỗi cây thay cho model đầy đủ. */
const FAR_TREES: Record<string, () => BufferGeometry> = {
  pine: () => new Faces().cone(4, 0.42, 0.2, 0, 1, new Color("#416c4c")).cone(4, 0.32, 0.68, 0, 1.5, new Color("#4d7b54"), 0.5).build(),
  bamboo: () => new Faces().cone(4, 0.14, 0, 0.34, 0.75, new Color("#8a9d45")).cone(4, 0.34, 0.75, 0, 1.55, new Color("#9fb054")).build(),
  maple: () => new Faces().cone(5, 0.12, 0.2, 0.5, 0.75, new Color("#b9602d")).cone(5, 0.5, 0.75, 0, 1.3, new Color("#cf7a35")).build(),
  plum: () => new Faces().cone(5, 0.1, 0.2, 0.46, 0.7, new Color("#d79a8c")).cone(5, 0.46, 0.7, 0, 1.15, new Color("#edc0b0")).build(),
};
const built = new Map<string, BufferGeometry>();
export function farTree(kind: string): BufferGeometry {
  let geometry = built.get(kind);
  if (!geometry) built.set(kind, (geometry = FAR_TREES[kind]!()));
  return geometry;
}
