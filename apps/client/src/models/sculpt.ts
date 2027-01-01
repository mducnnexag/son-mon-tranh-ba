/** Bộ dựng hình: gom mặt phẳng có màu, bo mượt chỗ cần bo, rồi gộp thành một `BufferGeometry`. */
import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from "three";

export type P = readonly [number, number, number];
export type P2 = readonly [number, number];
/** Mã màu sRGB. Thêm "!" ở đầu nếu là màu tự sáng (lửa, đèn), "~" nếu mặt khuất nắng vẫn giữ màu ấm (da người). */
export type Paint = string;
export type At = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  s?: number;
  sx?: number;
  sy?: number;
  sz?: number;
};

const linear = new Map<string, readonly [number, number, number]>();
function toLinear(hex: string): readonly [number, number, number] {
  let rgb = linear.get(hex);
  if (!rgb) {
    const c = new Color(hex);
    linear.set(hex, (rgb = [c.r, c.g, c.b]));
  }
  return rgb;
}

const split = (paint: Paint): [string, string] => (paint[0] === "#" ? ["", paint] : [paint[0]!, paint.slice(1)]);

/** Trộn hai màu sRGB, `t` từ 0 tới 1. */
export function mix(a: Paint, b: Paint, t: number): Paint {
  const [mark, from] = split(a);
  return `${mark}#${new Color(from).lerp(new Color(split(b)[1]), t).getHexString()}`;
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nắng sớm chếch từ trước bên trái. Mặt khuất nắng ngả chàm, mặt đón nắng ngả vàng. */
const SUN = new Vector3(-0.5, 0.78, 0.5).normalize();
const LIT = [1.1, 1.05, 0.96] as const;
const SHADE = [0.68, 0.72, 0.84] as const;
const WARM_SHADE = [0.84, 0.73, 0.67] as const;
const MATTE = 0;
const GLOW = 1;
const WARM = 2;

/** `near` là bản đủ chi tiết, `far` là bản nhẹ để vẽ lúc nhìn từ xa. */
export type Lod = "near" | "far";

export class Sculpt {
  readonly rnd: () => number;
  /** Đang dựng bản đủ chi tiết. Chi tiết nhỏ chỉ dựng khi `fine`. */
  readonly fine: boolean;
  #positions: number[] = [];
  /** Mỗi tam giác: r, g, b, kiểu tô (MATTE, GLOW, WARM). */
  #paints: number[] = [];
  #matrix = new Matrix4();
  #flipped = false;
  /** Nhóm bo mượt của từng tam giác, 0 là để phẳng. Phần tử thứ i của `#creases` là cos góc gấp của nhóm i. */
  #groups: number[] = [];
  #creases: number[] = [1];
  #group = 0;
  /** Khối sáng của từng tam giác, 0 là không có. Phần tử thứ i của `#domes` là tâm khối và độ mạnh. */
  #rounds: number[] = [];
  #domes: { center: Vector3; k: number }[] = [{ center: new Vector3(), k: 0 }];
  #round = 0;

  constructor(seed: string, lod: Lod = "near") {
    this.rnd = seeded(seed);
    this.fine = lod === "near";
  }

  /** Số cạnh hoặc số đoạn tùy bản đang dựng. */
  lod(near: number, far: number): number {
    return this.fine ? near : far;
  }

  /**
   * Mọi mặt vẽ trong `draw` được bo mượt với nhau, trừ nếp gấp gắt hơn `crease` độ. Dùng cho mặt, da, vải, thân
   * người, mái cong. Mỗi lần gọi là một nhóm riêng, hai nhóm chạm nhau vẫn giữ nếp gấp.
   */
  smooth(draw: () => void, crease = 50): void {
    const outer = this.#group;
    this.#creases.push(Math.cos((crease * Math.PI) / 180));
    this.#group = this.#creases.length - 1;
    draw();
    this.#group = outer;
  }

  /**
   * Mọi mặt vẽ trong `draw` nhận sáng như đang nằm trên một khối tròn tâm `center`, thay vì theo từng chỗ lồi lõm.
   * Dùng cho mặt người: sáng đều, không bị mũi và hốc mắt chia đôi. `k` là độ mạnh, 0 tới 1.
   */
  dome(center: P, k: number, draw: () => void): void {
    const outer = this.#round;
    this.#domes.push({ center: new Vector3(...center).applyMatrix4(this.#matrix), k });
    this.#round = this.#domes.length - 1;
    draw();
    this.#round = outer;
  }

  get triangles(): number {
    return this.#paints.length / 4;
  }

  /** Số ngẫu nhiên tất định trong [a, b). */
  range(a: number, b: number): number {
    return a + (b - a) * this.rnd();
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rnd() * list.length)]!;
  }

  #within(local: Matrix4, draw: () => void): void {
    const matrix = this.#matrix;
    const flipped = this.#flipped;
    this.#matrix = matrix.clone().multiply(local);
    this.#flipped = this.#matrix.determinant() < 0;
    draw();
    this.#matrix = matrix;
    this.#flipped = flipped;
  }

  at(at: At, draw: () => void): void {
    const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, sz = 1 } = at;
    const turn = new Quaternion().setFromEuler(new Euler(rx, ry, rz, "YXZ"));
    this.#within(new Matrix4().compose(new Vector3(x, y, z), turn, new Vector3(s * sx, s * sy, s * sz)), draw);
  }

  /** Đặt hệ trục mới: gốc ở `origin`, trục x theo `along`, trục y gần với `up` nhất. */
  aim(origin: P, along: P, up: P, draw: () => void): void {
    const x = new Vector3(...along).normalize();
    const z = new Vector3().crossVectors(x, new Vector3(...up)).normalize();
    const y = new Vector3().crossVectors(z, x);
    this.#within(new Matrix4().makeBasis(x, y, z).setPosition(...origin), draw);
  }

  /** Đa giác lồi, các điểm đi ngược chiều kim đồng hồ khi nhìn từ phía mặt. */
  face(points: readonly P[], paint: Paint): void {
    const world = points.map((p) => new Vector3(p[0], p[1], p[2]).applyMatrix4(this.#matrix));
    if (this.#flipped) world.reverse();
    const [mark, hex] = split(paint);
    const kind = mark === "!" ? GLOW : mark === "~" ? WARM : MATTE;
    const rgb = toLinear(hex);
    const jitter = kind === GLOW ? 1 : 1 + (this.rnd() - 0.5) * 0.09;
    const ab = new Vector3();
    const ac = new Vector3();
    for (let i = 1; i < world.length - 1; i++) {
      const [a, b, c] = [world[0]!, world[i]!, world[i + 1]!];
      if (ab.subVectors(b, a).cross(ac.subVectors(c, a)).lengthSq() < 1e-14) continue;
      for (const p of [a, b, c]) this.#positions.push(p.x, p.y, p.z);
      // Trong nhóm bo mượt, màu lệch từng mặt sẽ làm lộ lưới tam giác.
      const tone = this.#group ? 1 : jitter;
      this.#paints.push(rgb[0] * tone, rgb[1] * tone, rgb[2] * tone, kind);
      this.#groups.push(this.#group);
      this.#rounds.push(this.#round);
    }
  }

  /** Hộp đặt đáy ở y = 0. `top` là tỷ lệ mặt trên so với mặt đáy, `bevel` vát bốn cạnh đứng. Mặt đáy chỉ vẽ khi cần. */
  box(
    w: number,
    h: number,
    d: number,
    paint: Paint,
    at: At = {},
    options: { top?: number | P2; bevel?: number; under?: boolean; topPaint?: Paint } = {},
  ): void {
    const { top = 1, bevel = 0, under = false, topPaint = paint } = options;
    const [tx, tz] = typeof top === "number" ? [top, top] : top;
    const ring = (y: number, hx: number, hz: number): P[] => {
      if (!bevel) return [[-hx, y, hz], [hx, y, hz], [hx, y, -hz], [-hx, y, -hz]];
      const b = Math.min(bevel, hx * 0.9, hz * 0.9);
      return [
        [-hx + b, y, hz], [hx - b, y, hz], [hx, y, hz - b], [hx, y, -hz + b],
        [hx - b, y, -hz], [-hx + b, y, -hz], [-hx, y, -hz + b], [-hx, y, hz - b],
      ];
    };
    this.at(at, () => {
      const low = ring(0, w / 2, d / 2);
      const high = ring(h, (w / 2) * tx, (d / 2) * tz);
      low.forEach((p, i) => {
        const j = (i + 1) % low.length;
        this.face([p, low[j]!, high[j]!, high[i]!], paint);
      });
      this.face(high, topPaint);
      if (under) this.face([...low].reverse(), paint);
    });
  }

  /**
   * Khối tròn xoay n cạnh theo dãy [bán kính, độ cao] đi từ dưới lên. Mặt số 0 hướng về +z.
   * Bán kính 0 là chóp; hai đầu hở được bịt nếu `caps` bật.
   */
  lathe(
    profile: readonly P2[],
    sides: number,
    paint: Paint | readonly Paint[] | ((band: number, side: number) => Paint),
    at: At = {},
    caps: "both" | "top" | "none" = "top",
  ): void {
    const color = (band: number, side: number): Paint =>
      typeof paint === "string" ? paint : typeof paint === "function" ? paint(band, side) : paint[Math.min(band, paint.length - 1)]!;
    const point = ([r, y]: P2, i: number): P => {
      const a = ((i - 0.5) * Math.PI * 2) / sides;
      return [r * Math.sin(a), y, r * Math.cos(a)];
    };
    const ring = (p: P2): P[] => Array.from({ length: sides }, (_, i) => point(p, i));
    this.at(at, () => {
      for (let b = 0; b < profile.length - 1; b++) {
        const low = profile[b]!;
        const high = profile[b + 1]!;
        for (let i = 0; i < sides; i++) {
          this.face([point(low, i), point(low, i + 1), point(high, i + 1), point(high, i)], color(b, i));
        }
      }
      const last = profile.at(-1)!;
      if (caps !== "none" && last[0] > 0) this.face(ring(last), color(profile.length - 2, 0));
      if (caps === "both" && profile[0]![0] > 0) this.face(ring(profile[0]!).reverse(), color(0, 0));
    });
  }

  /** Ống n cạnh chạy theo đường gấp khúc, bán kính riêng ở từng điểm. Dùng cho tay chân, cán, cành cây, sừng. */
  tube(path: readonly P[], radius: number | readonly number[], sides: number, paint: Paint | readonly Paint[], caps: boolean | "end" = true): void {
    const points = path.map((p) => new Vector3(...p));
    const radii = typeof radius === "number" ? points.map(() => radius) : radius;
    const tangents = points.map((_, i) => {
      const before = points[Math.max(0, i - 1)]!;
      const after = points[Math.min(points.length - 1, i + 1)]!;
      return new Vector3().subVectors(after, before).normalize();
    });
    const first = tangents[0]!;
    const normal = new Vector3(0, 0, 1);
    if (Math.abs(first.z) > 0.9) normal.set(0, 1, 0);
    const rings = points.map((p, i): P[] => {
      const t = tangents[i]!;
      normal.addScaledVector(t, -normal.dot(t)).normalize();
      const side = new Vector3().crossVectors(t, normal);
      return Array.from({ length: sides }, (_, k): P => {
        const a = ((k - 0.5) * Math.PI * 2) / sides;
        const v = p.clone().addScaledVector(normal, radii[i]! * Math.cos(a)).addScaledVector(side, radii[i]! * Math.sin(a));
        return [v.x, v.y, v.z];
      });
    });
    const color = (i: number): Paint => (typeof paint === "string" ? paint : paint[Math.min(i, paint.length - 1)]!);
    for (let i = 0; i < rings.length - 1; i++) {
      const low = rings[i]!;
      const high = rings[i + 1]!;
      for (let k = 0; k < sides; k++) {
        const n = (k + 1) % sides;
        this.face([low[k]!, low[n]!, high[n]!, high[k]!], color(i));
      }
    }
    if (!caps) return;
    if (caps !== "end" && radii[0]! > 0) this.face([...rings[0]!].reverse(), color(0));
    if (radii.at(-1)! > 0) this.face(rings.at(-1)!, color(rings.length - 2));
  }

  /** Tấm phẳng dày `depth` cắt theo đường viền trên mặt phẳng xy, giữa tấm ở z = 0. */
  plate(outline: readonly P2[], depth: number, paint: Paint, at: At = {}, edge: Paint = paint): void {
    const shape = outline.map((p) => new Vector2(p[0], p[1]));
    if (ShapeUtils.isClockWise(shape)) shape.reverse();
    const z = depth / 2;
    this.at(at, () => {
      for (const tri of ShapeUtils.triangulateShape(shape, [])) {
        const [a, b, c] = tri.map((i) => shape[i!]!) as [Vector2, Vector2, Vector2];
        this.face([[a.x, a.y, z], [b.x, b.y, z], [c.x, c.y, z]], paint);
        this.face([[c.x, c.y, -z], [b.x, b.y, -z], [a.x, a.y, -z]], paint);
      }
      shape.forEach((a, i) => {
        const b = shape[(i + 1) % shape.length]!;
        this.face([[a.x, a.y, z], [a.x, a.y, -z], [b.x, b.y, -z], [b.x, b.y, z]], edge);
      });
    });
  }

  /** Mảnh giấy hai mặt. Hai mặt chia tam giác giống hệt nhau để không hở khi mảnh bị vặn. */
  flap(points: readonly P[], paint: Paint, back: Paint = paint): void {
    this.face(points, paint);
    this.face([points[0]!, ...points.slice(1).reverse()], back);
  }

  /** Tấm vải hoặc giấy hai mặt qua lưới điểm. */
  sheet(rows: readonly (readonly P[])[], paint: Paint, back: Paint = paint): void {
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < rows[i]!.length - 1; j++) {
        this.flap([rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j + 1]!, rows[i + 1]![j]!], paint, back);
      }
    }
  }

  /** Lưỡi kiếm tiết diện thoi từ `a` tới mũi `b`, bề rộng theo hướng `side`. */
  blade(a: P, b: P, side: P, width: number, paint: Paint): void {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const [w, t] = [width / 2, width * 0.16];
    this.aim(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], side, () => {
      const ring = (x: number): P[] => [[x, 0, t], [x, w, 0], [x, 0, -t], [x, -w, 0]];
      const low = ring(0);
      const high = ring(length - width * 1.4);
      const tip: P = [length, 0, 0];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.face([low[j]!, low[i]!, high[i]!, high[j]!], paint);
        this.face([high[j]!, high[i]!, tip], paint);
      }
    });
  }

  /** Tảng đá: khối tròn xoay méo mó. */
  rock(radius: number, height: number, paint: Paint, at: At = {}, options: { sides?: number; top?: Paint } = {}): void {
    const { sides = 6, top = paint } = options;
    const ring = (r: number, y: number): P[] =>
      Array.from({ length: sides }, (_, i) => {
        const a = ((i + this.range(-0.25, 0.25)) * Math.PI * 2) / sides;
        const k = r * this.range(0.82, 1.12);
        return [k * Math.sin(a), y * this.range(0.88, 1.1), k * Math.cos(a)];
      });
    this.at(at, () => {
      const rings = [ring(radius, 0), ring(radius * 0.92, height * 0.5), ring(radius * 0.5, height)];
      for (let b = 0; b < 2; b++) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          this.face([rings[b]![i]!, rings[b]![j]!, rings[b + 1]![j]!, rings[b + 1]![i]!], b === 1 ? top : paint);
        }
      }
      this.face(rings[2]!, top);
    });
  }

  /** Bậc thang đi xuống về phía +z, bậc cao nhất chạm z = 0. */
  stairs(w: number, h: number, run: number, steps: number, paint: Paint, at: At = {}): void {
    this.at(at, () => {
      for (let i = 0; i < steps; i++) {
        const y = (h * (steps - i)) / steps;
        const back = (run * i) / steps;
        const front = (run * (i + 1)) / steps;
        const x = w / 2;
        const base = (h * (steps - i - 1)) / steps;
        this.face([[-x, base, front], [x, base, front], [x, y, front], [-x, y, front]], paint);
        this.face([[-x, y, front], [x, y, front], [x, y, back], [-x, y, back]], paint);
        this.face([[x, 0, front], [x, 0, back], [x, y, back], [x, y, front]], paint);
        this.face([[-x, 0, back], [-x, 0, front], [-x, y, front], [-x, y, back]], paint);
      }
    });
  }

  /** Pháp tuyến từng đỉnh: phẳng theo mặt, hoặc trung bình các mặt chung đỉnh trong cùng nhóm bo mượt. */
  #normals(position: Float32Array): Float32Array {
    const normal = new Float32Array(position.length);
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    /** Mặt nào chạm đỉnh nào, chỉ ghi cho các nhóm bo mượt. */
    const around = new Map<string, number[]>();
    const key = (t: number, i: number): string => {
      const at = (t * 3 + i) * 3;
      const snap = (k: number): number => Math.round(position[at + k]! * 2_000);
      return `${this.#groups[t]}/${snap(0)}/${snap(1)}/${snap(2)}`;
    };
    /** Chưa chuẩn hóa: độ dài là hai lần diện tích, nên mặt lớn có tiếng nói lớn hơn. */
    const areas = new Float32Array(this.triangles * 3);
    for (let t = 0; t < this.triangles; t++) {
      a.fromArray(position, t * 9);
      b.fromArray(position, t * 9 + 3).sub(a);
      c.fromArray(position, t * 9 + 6).sub(a);
      b.cross(c).toArray(areas, t * 3);
      b.normalize();
      for (let i = 0; i < 3; i++) b.toArray(normal, t * 9 + i * 3);
      if (this.#groups[t]) {
        for (let i = 0; i < 3; i++) {
          const k = key(t, i);
          const list = around.get(k);
          if (list) list.push(t);
          else around.set(k, [t]);
        }
      }
    }
    const faceNormals = normal.slice();
    for (let t = 0; t < this.triangles; t++) {
      const group = this.#groups[t]!;
      if (!group) continue;
      a.fromArray(faceNormals, t * 9);
      for (let i = 0; i < 3; i++) {
        b.set(0, 0, 0);
        for (const other of around.get(key(t, i))!) {
          if (a.dot(c.fromArray(faceNormals, other * 9)) >= this.#creases[group]!) b.add(c.fromArray(areas, other * 3));
        }
        if (b.lengthSq() > 0) b.normalize().toArray(normal, (t * 3 + i) * 3);
      }
    }
    for (let t = 0; t < this.triangles; t++) {
      const { center, k } = this.#domes[this.#rounds[t]!]!;
      if (!k) continue;
      for (let i = 0; i < 9; i += 3) {
        a.fromArray(position, t * 9 + i).sub(center).normalize();
        b.fromArray(normal, t * 9 + i).lerp(a, k).normalize();
        // Mặt khuất (gáy, dưới cằm) không được nhận sáng từ phía sau lưng nó.
        const facing = b.dot(c.fromArray(faceNormals, t * 9));
        if (facing < 0.05) b.addScaledVector(c, 0.05 - facing).normalize();
        b.toArray(normal, t * 9 + i);
      }
    }
    return normal;
  }

  /**
   * Gộp thành hình học có `position`, `normal`, `color` tuyến tính. `contact` là tầm cao còn bị tối ở chân vật.
   * Đáy được dời về y = 0, trừ khi `hang`: bộ phận rời giữ gốc ở khớp nối.
   */
  finish(contact = 0.3, hang = false): BufferGeometry {
    const position = new Float32Array(this.#positions);
    const normal = this.#normals(position);
    const color = new Float32Array(position.length);
    const n = new Vector3();
    for (let v = 0; v < position.length; v += 3) {
      const t = Math.floor(v / 9);
      // Mặt phẳng thì cả ba đỉnh cùng một độ tối, mặt bo mượt thì tối dần theo từng đỉnh.
      const height = this.#groups[t] ? position[v + 1]! : (position[t * 9 + 1]! + position[t * 9 + 4]! + position[t * 9 + 7]!) / 3;
      // Mặt người chỉ nhận bóng rất nhẹ, phần sáng tối còn lại để đèn trong cảnh lo.
      const sun = lerp(n.fromArray(normal, v).dot(SUN) * 0.5 + 0.5, 0.94, this.#domes[this.#rounds[t]!]!.k * 0.85);
      const ground = contact > 0 ? 0.84 + 0.16 * Math.min(1, Math.max(0, height / contact)) : 1;
      const kind = this.#paints[t * 4 + 3];
      const shade = kind === WARM ? WARM_SHADE : SHADE;
      for (let k = 0; k < 3; k++) {
        const light = kind === GLOW ? 1 : lerp(shade[k]!, LIT[k]!, sun) * ground;
        color[v + k] = Math.min(1, this.#paints[t * 4 + k]! * light);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("normal", new BufferAttribute(normal, 3));
    geometry.setAttribute("color", new BufferAttribute(color, 3));
    geometry.computeBoundingBox();
    if (!hang) {
      geometry.translate(0, -geometry.boundingBox!.min.y, 0);
      geometry.computeBoundingBox();
    }
    geometry.computeBoundingSphere();
    return geometry;
  }
}
