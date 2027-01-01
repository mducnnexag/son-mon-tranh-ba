/** Cây, đá, núi. */
import { ShapeUtils, Vector2 } from "three";
import { C } from "./palette.ts";
import { lerp, mix, type P, type P2, type Paint, type Sculpt } from "./sculpt.ts";

/** Tán lá: bầu dẹt, mặt dưới tối. */
function crown(b: Sculpt, r: number, h: number, sides: number, paint: Paint, dark: Paint, at: { x: number; y: number; z: number }): void {
  b.at({ ...at, ry: b.range(0, 3), rx: b.range(-0.12, 0.12), rz: b.range(-0.12, 0.12) }, () =>
    b.lathe([[0, h * 0.05], [r, h * 0.3], [r * 0.62, h * 0.8], [0, h]], sides, (band) => (band === 0 ? dark : paint)),
  );
}

/** Tùng tán mâm xôi trên thân cong. Cao khoảng 1. */
export function pine(b: Sculpt, green: Paint = C.leafDark, light: Paint = C.leaf): void {
  const k = b.rnd() < 0.5 ? -1 : 1;
  b.tube([[0, 0, 0], [k * 0.05, 0.42, 0], [-k * 0.02, 0.86, 0]], [0.055, 0.04, 0.02], 4, C.woodDark, false);
  const pad = (x: number, y: number, r: number, h: number, paint: Paint) =>
    b.at({ x, y, z: b.range(-0.04, 0.04), ry: b.range(0, 2) }, () => b.lathe([[0, h * 0.18], [r, 0], [0, h]], 6, [C.leafDark, paint]));
  pad(k * 0.1, 0.34, 0.31, 0.3, green);
  pad(-k * 0.07, 0.56, 0.25, 0.28, mix(green, light, 0.5));
  pad(0, 0.77, 0.18, 0.3, light);
}

/** Bụi trúc: thân mảnh ngả nhiều phía, mỗi thân hai chùm lá rủ. Cao khoảng 1,2. */
export function bamboo(b: Sculpt, stalks = 3): void {
  const spin = b.range(0, 2);
  for (let i = 0; i < stalks; i++) {
    const a = spin + (i / stalks) * Math.PI * 2 + b.range(-0.3, 0.3);
    const h = b.range(0.86, 1.12);
    const [ux, uz] = [Math.sin(a), Math.cos(a)];
    const lean = b.range(0.12, 0.24);
    const at = (t: number): P => [ux * (0.06 + lean * t * t), h * t, uz * (0.06 + lean * t * t)];
    b.tube([at(0), at(0.92)], [0.024, 0.014], 3, i % 2 ? C.bamboo : "#7b9440", false);
    const plume = (t: number, turn: number, r: number, length: number, tilt: number, paint: Paint) => {
      const [x, y, z] = at(t);
      b.at({ x, y, z, ry: a + turn }, () => b.lathe([[0, -length * 0.42], [r, 0], [0, length * 0.58]], 3, ["#527c3a", paint], { rx: tilt }));
    };
    plume(0.97, 0, 0.15, h * 0.62, 0.55, i % 2 ? "#8fb04a" : "#a6c25e");
    plume(0.62, 2.4, 0.13, h * 0.46, 0.85, i % 2 ? "#7da044" : "#8fb04a");
  }
}

/** Phong lá đỏ cam. Cao khoảng 1. */
export function maple(b: Sculpt): void {
  b.tube([[0, 0, 0], [0.03, 0.5, 0.02]], [0.06, 0.035], 4, C.woodDark, false);
  crown(b, 0.34, 0.5, 6, "#c9552c", C.sonDark, { x: 0.02, y: 0.34, z: 0 });
  crown(b, 0.23, 0.36, 6, "#dd8a33", "#c9552c", { x: -0.09, y: 0.66, z: 0.05 });
}

/** Mơ trổ hoa: cành gầy uốn khúc, hoa thành chùm. Cao khoảng 0,9. */
export function plum(b: Sculpt): void {
  b.tube([[0, 0, 0], [0.09, 0.3, 0.02], [-0.03, 0.56, 0], [0.06, 0.74, 0]], [0.055, 0.042, 0.03, 0.014], 3, C.woodDark, false);
  b.tube([[0.07, 0.34, 0.02], [0.28, 0.5, 0.06]], [0.028, 0.014], 3, C.woodDark, false);
  const bloom = (x: number, y: number, z: number, r: number, paint: Paint) =>
    b.at({ x, y, z, ry: b.range(0, 2) }, () => b.lathe([[0, -r * 0.55], [r, 0], [0, r * 0.8]], 5, [mix(paint, C.son, 0.25), paint]));
  bloom(0.3, 0.54, 0.06, 0.17, C.blossom);
  bloom(-0.1, 0.62, 0.03, 0.2, C.blossomLight);
  bloom(0.08, 0.8, -0.03, 0.19, C.blossom);
}

export const trees = { pine: (b: Sculpt) => pine(b), bamboo: (b: Sculpt) => bamboo(b), maple, plum };

/** Đá: 1 hòn nhỏ, 2 tảng vừa, 3 cụm hai tảng. */
export function rock(b: Sculpt, kind: 1 | 2 | 3): void {
  if (kind === 1) b.rock(0.2, 0.2, C.stone, {}, { sides: 5, top: C.stoneLight });
  else if (kind === 2) b.rock(0.34, 0.42, C.stoneDark, {}, { sides: 7, top: C.stone });
  else {
    b.rock(0.3, 0.62, C.stoneDark, { x: -0.08 }, { sides: 5, top: C.stone });
    b.lathe([[0.2, 0], [0.15, 0.2], [0, 0.27]], 4, [C.stone, C.stoneLight], { x: 0.24, z: 0.12, ry: 0.5, rz: -0.08 });
  }
}

export type PeakTone = { low: Paint; high: Paint; cap: Paint };

/** Một ngọn núi giấy gấp: sườn xếp nếp nhọn, chóp sáng. */
export function crag(b: Sculpt, r: number, h: number, folds: number, tone: PeakTone, at: { x?: number; y?: number; z?: number } = {}): void {
  b.at({ ...at, ry: b.range(0, 3) }, () => {
    const lean: P2 = [b.range(-0.12, 0.12) * r, b.range(-0.12, 0.12) * r];
    const n = folds * 2;
    const ring = (k: number, y: number, fold: number): P[] =>
      Array.from({ length: n }, (_, i) => {
        // Gờ núi nhô ra, khe núi thụt vào.
        const a = ((i + b.range(-0.18, 0.18)) * Math.PI * 2) / n;
        const out = r * k * (i % 2 ? 1 - fold : 1) * b.range(0.92, 1.08);
        const t = y / h;
        return [Math.sin(a) * out + lean[0] * t, y * (i % 2 ? 0.92 : 1.05), Math.cos(a) * out + lean[1] * t];
      });
    const rings = [ring(1, 0, 0.16), ring(0.62, h * 0.38, 0.3), ring(0.26, h * 0.76, 0.34)];
    for (let band = 0; band < 2; band++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        b.face([rings[band]![i]!, rings[band]![j]!, rings[band + 1]![j]!, rings[band + 1]![i]!], band ? tone.high : tone.low);
      }
    }
    rings[2]!.forEach((p, i) => b.face([p, rings[2]![(i + 1) % n]!, [lean[0] * 1.1, h, lean[1] * 1.1]], tone.cap));
  });
}

/** Núi trên bản đồ. 1: đồi đá rộng 2 cao 1,5. 2: rộng 3 cao 2,8. 3: núi chính rộng 4 cao 4,4. */
export function peak(b: Sculpt, kind: 1 | 2 | 3): void {
  const tone: PeakTone = { low: C.grassDark, high: "#9a9382", cap: C.paper2 };
  if (kind === 1) {
    crag(b, 1, 1.5, 6, { low: C.grassDark, high: "#948a74", cap: C.stoneLight });
  } else if (kind === 2) {
    crag(b, 1.15, 2.8, 6, tone, { x: -0.25, z: -0.15 });
    crag(b, 0.75, 1.5, 4, tone, { x: 0.8, z: 0.35 });
    crag(b, 0.5, 0.85, 3, tone, { x: -0.55, z: 0.75 });
  } else {
    crag(b, 0.7, 1.5, 3, tone, { x: 0.95, z: 0.85 });
    crag(b, 1.5, 4.4, 7, { low: "#6f7f58", high: "#8b8b86", cap: C.paper }, { x: 0.1, z: -0.2 });
    crag(b, 0.95, 2.4, 4, tone, { x: -1.1, z: 0.5 });
  }
}

/** Đường viền thềm đất: hình vuông bo tròn, `square` càng lớn càng vuông. Đi từ trước sang phải. */
export function outline(b: Sculpt, w: number, d: number, points: number, square = 3, wobble = 0.05, at: P2 = [0, 0]): P2[] {
  return Array.from({ length: points }, (_, i) => {
    const a = ((i - 0.5) / points) * Math.PI * 2;
    const k = (Math.abs(Math.sin(a)) ** square + Math.abs(Math.cos(a)) ** square) ** (-1 / square) * b.range(1 - wobble, 1 + wobble);
    return [at[0] + (Math.sin(a) * k * w) / 2, at[1] + (Math.cos(a) * k * d) / 2];
  });
}

/** Thềm phẳng có vách dốc: mặt trên đúng y = `y1`, chân xòe ra `spread` ở y = `y0`. */
export function terrace(
  b: Sculpt,
  edge: readonly P2[],
  y0: number,
  y1: number,
  options: { spread: number; cliff: Paint; lip: Paint; top: Paint; bands?: number; rough?: number },
): void {
  const { spread, cliff, lip, top, bands = 2, rough = 0.25 } = options;
  const n = edge.length;
  // Hướng ra ngoài tại mỗi đỉnh, lấy từ hai cạnh kề.
  const outward = edge.map((_, i): P2 => {
    const [p, q] = [edge[(i + n - 1) % n]!, edge[(i + 1) % n]!];
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  });
  const ring = (t: number, y: number, jitter: number): P[] =>
    edge.map((p, i) => {
      const out = spread * t * (1 + b.range(-rough, rough) * 2 * (jitter ? 1 : 0)) + (jitter ? b.range(-rough, rough) * 0.3 * spread : 0);
      return [p[0] + outward[i]![0] * out, y + (jitter ? b.range(-0.5, 0.5) * rough * (y1 - y0) * 0.5 : 0), p[1] + outward[i]![1] * out];
    });
  const rings: P[][] = [ring(1, y0, 0)];
  for (let i = 1; i < bands; i++) rings.push(ring(1 - i / bands, lerp(y0, y1, i / bands), 1));
  const lipY = y1 - Math.min(0.14, (y1 - y0) * 0.3);
  rings.push(ring(0.05, lipY, 0), ring(0, y1, 0));
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      b.face([rings[r]![i]!, rings[r]![j]!, rings[r + 1]![j]!, rings[r + 1]![i]!], r === rings.length - 2 ? lip : cliff);
    }
  }
  for (const tri of ShapeUtils.triangulateShape(edge.map((p) => new Vector2(p[0], -p[1])), [])) {
    b.face(tri.map((i): P => [edge[i!]![0], y1, edge[i!]![1]]), top);
  }
}
