/** Ma đầu và đầu lĩnh sơn tặc. */
import { flame } from "./architecture.ts";
import { arm, atHead, band, belt, chinBeard, face, hair, headband, lapels, lock as strand, makeHead, patch, physique, skirt, strap, torso } from "./heroes/parts.ts";
import { C } from "./palette.ts";
import * as low from "./people.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "./sculpt.ts";

const TAU = Math.PI * 2;
const plus = (a: P, d: P, k = 1): P => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const between = (a: P, b: P, t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const minus = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (d: P): P => {
  const l = Math.hypot(...d) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};
/** Nội suy từng đoạn theo bảng [vị trí, giá trị], đã xếp tăng dần. */
function table(rows: readonly P2[], t: number): number {
  const i = Math.max(1, rows.findIndex((row) => row[0] >= t));
  const [a, b] = [rows[i - 1]!, rows[i] ?? rows.at(-1)!];
  return lerp(a[1], b[1], Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1))));
}

// ───────────── Da thịt ─────────────

/** Một lát cắt ngang thân: độ cao, nửa bề ngang, nửa bề sâu, độ lệch tới trước. */
type Slice = readonly [y: number, rx: number, rz: number, z?: number];

/** Thân nối qua các lát cắt bầu dục, từ dưới lên. */
function loft(b: Sculpt, slices: readonly Slice[], sides: number, paint: Paint | ((band: number, a: number) => Paint), caps = false): void {
  const at = ([y, rx, rz, z = 0]: Slice, i: number): P => {
    const a = ((i - 0.5) / sides) * TAU;
    return [Math.sin(a) * rx, y, Math.cos(a) * rz + z];
  };
  for (let band = 0; band < slices.length - 1; band++) {
    const [low, high] = [slices[band]!, slices[band + 1]!];
    for (let i = 0; i < sides; i++) {
      b.face([at(low, i), at(low, i + 1), at(high, i + 1), at(high, i)], typeof paint === "string" ? paint : paint(band, (i / sides) * TAU));
    }
  }
  if (caps) b.face(Array.from({ length: sides }, (_, i) => at(slices.at(-1)!, i)), typeof paint === "string" ? paint : paint(slices.length - 2, 0));
}

/** Lọn tóc, chòm râu, móng vuốt: ống thuôn nhọn một đầu. */
function lock(b: Sculpt, path: readonly P[], r: number, sides: number, paint: Paint): void {
  const n = path.length - 1;
  b.tube(path, path.map((_, i) => (i === n ? 0 : r * (0.62 + 0.38 * Math.sin(Math.min(1, (i / n) * 1.6) * Math.PI)) * (1 - (i / n) * 0.35))), sides, paint, false);
}

/** Bàn tay nắm quanh cán. `shaft` là hướng cán, `wrist` là hướng về cổ tay, `r` là bán kính cán. */
function fist(b: Sculpt, center: P, shaft: P, wrist: P, r: number, s: number, skin: Paint, nail: Paint): void {
  b.aim(center, shaft, [-wrist[0], -wrist[1], -wrist[2]], () => {
    const finger = s * 0.25;
    const round = (x: number, deg: number, k = 1): P => {
      const a = (deg * Math.PI) / 180;
      const d = (r + finger * 0.8) * k;
      return [x, -Math.cos(a) * d, Math.sin(a) * d];
    };
    b.smooth(() => {
      b.at({ y: -r - s * 0.34, sx: 1.06, sz: 0.78 }, () => b.lathe([[0, -s * 0.5], [s * 0.34, -s * 0.38], [s * 0.52, 0], [s * 0.46, s * 0.3], [0, s * 0.42]], b.lod(8, 6), skin));
    }, 70);
    if (!b.fine) {
      b.box(s * 1.9, s * 0.95, s * 0.72, skin, { y: -s * 0.55 }, { under: true });
      return;
    }
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * finger * 2.02;
      b.smooth(() => b.tube([round(x, 28), round(x, 82, 1.18), round(x, 140, 1.14), round(x, 200, 1.1), round(x, 246)], [finger, finger * 1.12, finger * 1.02, finger * 0.92, finger * 0.6], 5, skin), 80);
      const tip = round(x, 246);
      b.tube([tip, round(x, 292, 1.05)], [finger * 0.5, 0], 4, nail);
    }
    const x = finger * 4.1;
    b.smooth(() => b.tube([round(x * 0.5, -12), round(x, -60, 1.25), round(x, -120, 1.1), round(x * 0.92, -165)], [finger * 1.05, finger * 1.2, finger * 1.05, finger * 0.6], 6, skin), 60);
  });
}

/** Bàn tay xòe ngửa, năm vuốt quặp lên. Gốc ở cổ tay, lòng bàn tay hướng +y, ngón hướng +z. */
function claw(b: Sculpt, s: number, skin: Paint, nail: Paint): void {
  if (!b.fine) {
    b.lathe([[0, -s * 0.3], [s * 0.6, 0], [s * 0.9, s * 0.5], [0, s * 0.2]], 5, [skin, skin, nail], { z: s * 0.7 });
    return;
  }
  const sides = 6;
  b.smooth(() => b.at({ z: s * 0.55, y: -s * 0.05, sy: 0.55 }, () => b.lathe([[0, -s * 0.42], [s * 0.5, -s * 0.2], [s * 0.56, s * 0.14], [s * 0.3, s * 0.34], [0, s * 0.3]], 9, skin)), 70);
  for (const a of [-0.72, -0.25, 0.22, 0.7, -2.1]) {
    const out: P = [Math.sin(a), 0, Math.cos(a)];
    const at = (r: number, y: number): P => [out[0] * r * s, y * s, s * 0.55 + out[2] * r * s];
    const path = [at(0.36, -0.06), at(0.8, 0.02), at(1.08, 0.34), at(1.02, 0.66)];
    b.smooth(() => b.tube(path, [s * 0.19, s * 0.18, s * 0.16, s * 0.1], sides, skin), 60);
    b.tube([at(1.03, 0.62), at(0.94, 0.86), at(0.76, 1.04)], [s * 0.1, s * 0.07, 0], 4, nail, false);
  }
}

// ───────────── Đầu quỷ ─────────────

/** Một điểm trên mặt theo (góc quanh đầu, độ cao 0 ở cằm tới 1 ở đỉnh). */
type Skin = (a: number, v: number) => P;

const bump = (x: number, width: number): number => Math.exp(-((x / width) ** 2));

/** Mặt nạ tuồng: cằm bạnh, gò má cao, mày gồ xếch, mũi sư tử. Cao `h`. */
function demonSkull(h: number): Skin {
  const outline: P2[] = [[0, 0.2], [0.05, 0.42], [0.14, 0.64], [0.26, 0.8], [0.4, 0.94], [0.54, 1], [0.68, 0.97], [0.8, 0.84], [0.9, 0.62], [0.97, 0.32], [1, 0.02]];
  return (a, v) => {
    const s = Math.abs(a);
    const r = table(outline, v);
    const ridge = 0.6 + s * 0.16;
    const push =
      // Gờ mày xếch, hốc mắt, sống mũi, cánh mũi, gò má, môi, cằm.
      0.085 * bump(v - ridge - 0.045, 0.045) * bump(s - 0.34, 0.5) -
      0.06 * bump(v - 0.55 - s * 0.05, 0.055) * bump(s - 0.38, 0.22) +
      0.19 * bump(s, 0.13) * bump(v - 0.45, 0.075) +
      0.1 * bump(s, 0.1) * bump(v - 0.56, 0.08) +
      0.09 * bump(s - 0.2, 0.1) * bump(v - 0.425, 0.04) +
      0.07 * bump(s - 0.78, 0.24) * bump(v - 0.47, 0.08) +
      0.06 * bump(s, 0.55) * bump(v - 0.345, 0.03) +
      0.05 * bump(s, 0.45) * bump(v - 0.15, 0.04) +
      0.1 * bump(s, 0.4) * bump(v - 0.05, 0.07);
    return [Math.sin(a) * h * 0.43 * r + Math.sin(a) * push * h * 0.5, (v - 0.5) * h, Math.cos(a) * h * 0.42 * r + push * h * (0.55 + 0.45 * Math.cos(a))];
  };
}

/** Điểm nhấc khỏi mặt da một chút, để vẽ hình lên mặt mà không lún. */
function lifted(skin: Skin, a: number, v: number, lift: number): P {
  const p = skin(a, v);
  const da = minus(skin(a + 0.04, v), skin(a - 0.04, v));
  const dv = minus(skin(a, Math.min(1, v + 0.02)), skin(a, Math.max(0, v - 0.02)));
  return plus(p, unit(cross(da, dv)), lift);
}

/** Dải màu vẽ trên mặt, giữa đường trên và đường dưới, mỗi đường là các điểm (góc, độ cao) đi từ trái sang phải. */
function makeup(b: Sculpt, skin: Skin, top: readonly P2[], bottom: readonly P2[], paint: Paint, lift: number): void {
  const at = ([a, v]: P2): P => lifted(skin, a, v, lift);
  for (let i = 0; i < top.length - 1; i++) b.face([at(bottom[i]!), at(bottom[i + 1]!), at(top[i + 1]!), at(top[i]!)], paint);
}

/** Vẽ đối xứng hai bên mặt. */
function both(b: Sculpt, draw: () => void): void {
  draw();
  b.at({ sx: -1 }, draw);
}

function demonHead(b: Sculpt, h: number): void {
  const skin = demonSkull(h);
  const half = b.lod(0, 1) ? [0, 0.25, 0.6, 1.2, Math.PI] : [0, 0.09, 0.18, 0.28, 0.4, 0.54, 0.72, 0.95, 1.35, 2.1, Math.PI];
  const columns = [...half.slice(1).reverse().map((a) => -a), ...half];
  const rows = b.fine ? [0, 0.07, 0.15, 0.22, 0.29, 0.345, 0.39, 0.43, 0.47, 0.52, 0.57, 0.62, 0.67, 0.73, 0.82, 0.92, 1] : [0, 0.14, 0.45, 0.6, 0.82, 1];
  b.smooth(() => {
    for (let r = 0; r < rows.length - 1; r++) {
      for (let c = 0; c < columns.length - 1; c++) {
        const [a0, a1, v0, v1] = [columns[c]!, columns[c + 1]!, rows[r]!, rows[r + 1]!];
        b.face([skin(a0, v0), skin(a1, v0), skin(a1, v1), skin(a0, v1)], (Math.abs(a0 + a1) > 2.6 && v0 > 0.3) || v0 > 0.8 ? C.hairWhite : v1 < 0.24 ? C.sonDark : C.son);
      }
    }
  }, 62);

  // Miệng cười ngoác tận mang tai.
  const smile = (v: number, curl: number, n: number, wide = 0.66): P2[] => Array.from({ length: n + 1 }, (_, i) => [lerp(-wide, wide, i / n), v + curl * Math.abs(i / n * 2 - 1) ** 2.2]);
  const n = b.lod(10, 4);
  makeup(b, skin, smile(0.325, 0.075, n), smile(0.17, 0.23, n), C.ink, h * 0.012);
  both(b, () => {
    if (b.fine) {
      for (let i = 0; i < 4; i++) {
        const [a0, a1] = [0.012 + i * 0.13, 0.125 + i * 0.13];
        const top = (a: number): number => 0.325 + 0.075 * (a / 0.66) ** 2.2;
        const low = (a: number): number => 0.17 + 0.23 * (a / 0.66) ** 2.2;
        makeup(b, skin, [[a0, top(a0)], [a1, top(a1)]], [[a0 + 0.02, top(a0) - 0.072 + i * 0.008], [a1 - 0.02, top(a1) - 0.072 + i * 0.008]], C.paper, h * 0.022);
        makeup(b, skin, [[a0 + 0.03, low(a0) + 0.055], [a1 - 0.03, low(a1) + 0.055]], [[a0, low(a0)], [a1, low(a1)]], C.paper2, h * 0.02);
      }
    }
    // Nanh dưới mọc ngược.
    const root = lifted(skin, 0.36, 0.2, h * 0.02);
    b.smooth(() => b.tube([root, plus(root, [0.08, 0.1, 0.1], h), plus(root, [0.1, 0.24, 0.09], h)], [h * 0.05, h * 0.042, 0], b.lod(6, 4), C.paper, false), 60);

    // Mắt: viền mực, tròng lửa, con ngươi dựng.
    makeup(b, skin, [[0.09, 0.54], [0.3, 0.612], [0.52, 0.648], [0.76, 0.675]], [[0.12, 0.496], [0.3, 0.49], [0.52, 0.522], [0.76, 0.648]], C.ink, h * 0.014);
    makeup(b, skin, [[0.14, 0.538], [0.32, 0.596], [0.5, 0.62], [0.65, 0.64]], [[0.16, 0.514], [0.32, 0.508], [0.5, 0.542], [0.65, 0.624]], C.fireCore, h * 0.028);
    if (b.fine) {
      makeup(b, skin, [[0.33, 0.594], [0.4, 0.606]], [[0.34, 0.516], [0.39, 0.526]], C.ink, h * 0.036);
      // Nét vẽ mặt tuồng: vệt trắng dưới mắt vắt lên thái dương, vệt mực cạnh mũi.
      makeup(b, skin, [[0.2, 0.475], [0.4, 0.475], [0.62, 0.505], [0.84, 0.6], [1.06, 0.74]], [[0.24, 0.44], [0.42, 0.425], [0.66, 0.44], [0.92, 0.52], [1.1, 0.7]], C.paper, h * 0.012);
      makeup(b, skin, [[0.3, 0.405], [0.5, 0.4], [0.72, 0.415], [0.95, 0.46]], [[0.34, 0.385], [0.52, 0.368], [0.76, 0.375], [0.97, 0.445]], C.ink, h * 0.012);
      // Lỗ mũi.
      makeup(b, skin, [[0.1, 0.418], [0.22, 0.418]], [[0.12, 0.398], [0.2, 0.4]], C.ink, h * 0.012);
    }
    // Mày lửa xếch ra khỏi mặt.
    const [m0, m1, m2] = [lifted(skin, 0.07, 0.6, h * 0.03), lifted(skin, 0.36, 0.69, h * 0.045), lifted(skin, 0.74, 0.76, h * 0.05)];
    b.smooth(() => b.tube([m0, m1, m2, plus(m2, [0.16, 0.13, -0.03], h)], [h * 0.026, h * 0.05, h * 0.045, 0], b.lod(6, 4), C.ink), 60);
    if (b.fine) b.tube([m1, plus(lifted(skin, 0.52, 0.76, h * 0.05), [0.03, 0.05, 0.02], h), plus(m2, [0.05, 0.2, 0.02], h)], [h * 0.03, h * 0.032, 0], 5, C.ink, false);

    // Tai nhọn.
    const ear = skin(1.5, 0.5);
    if (b.fine) b.smooth(() => b.tube([ear, plus(ear, [0.12, 0.06, -0.03], h), plus(ear, [0.27, 0.2, -0.1], h)], [h * 0.07, h * 0.06, 0], b.lod(6, 4), C.son, false), 60);

    // Sừng khía vòng, uốn ra rồi vút lên.
    const horn = (t: number): P => [h * (0.25 + 0.46 * Math.sin(t * 2.1)), h * (0.3 + 0.95 * t ** 1.25), h * (0.1 - 0.06 * t + 0.1 * Math.sin(t * 3))];
    const steps = b.lod(7, 3);
    const radii = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 0 : h * 0.125 * (1 - (i / steps) * 0.72) * (b.fine && i % 2 ? 0.88 : 1)));
    b.smooth(() => b.tube(radii.map((_, i) => horn(i / steps)), radii, b.lod(7, 4), radii.map((_, i) => (i / steps > 0.66 ? C.hoe : i / steps > 0.5 ? C.hoeDark : C.coal)), false), 42);
  });

  // Chòm râu bạc rẽ nhiều nhánh.
  const strands = b.lod(7, 3);
  for (let i = 0; i < strands; i++) {
    const t = strands === 1 ? 0 : (i / (strands - 1)) * 2 - 1;
    const root = skin(t * 0.62, 0.07 + Math.abs(t) * 0.1);
    const drop = h * (0.78 - Math.abs(t) * 0.34);
    b.smooth(() => lock(b, [root, plus(root, [t * 0.04 * h, -drop * 0.3, h * 0.14]), plus(root, [t * 0.1 * h, -drop * 0.66, h * 0.16]), plus(root, [t * 0.16 * h, -drop, h * 0.08])], h * b.lod(0.105, 0.17), b.lod(6, 3), i % 2 ? C.hairWhite : "#d8cfba"), 70);
  }

  // Mão vàng, ngọc lửa giữa trán.
  const n2 = b.lod(11, 6);
  const rim = (v: number, lift: number): P[] => Array.from({ length: n2 }, (_, i) => lifted(skin, lerp(-1.5, 1.5, i / (n2 - 1)), v, lift));
  const rims = b.fine ? [rim(0.72, h * 0.02), rim(0.735, h * 0.06), rim(0.8, h * 0.065), rim(0.83, h * 0.02)] : [rim(0.72, h * 0.04), rim(0.82, h * 0.06)];
  for (let r = 0; r < rims.length - 1; r++) {
    for (let i = 0; i < n2 - 1; i++) b.face([rims[r]![i]!, rims[r]![i + 1]!, rims[r + 1]![i + 1]!, rims[r + 1]![i]!], r === b.lod(1, 0) ? C.hoe : C.hoeDark);
  }
  const gem = lifted(skin, 0, 0.77, h * 0.06);
  b.at({ x: gem[0], y: gem[1], z: gem[2], rx: -0.25 }, () => {
    b.plate([[0, -0.12], [0.1, -0.02], [0.17, 0.1], [0.07, 0.1], [0, 0.3], [-0.07, 0.1], [-0.17, 0.1], [-0.1, -0.02]].map(([x, y]): P2 => [x! * h, y! * h]), h * 0.05, C.hoe, {}, C.hoeDark);
    if (b.fine) b.at({ z: h * 0.02 }, () => b.lathe([[h * 0.055, 0], [h * 0.04, h * 0.03], [0, h * 0.045]], b.lod(8, 5), C.fireDeep, { rx: Math.PI / 2 }));
  });

  mane(b, skin, h);
}

/** Bờm bạc: chải ngược qua đỉnh đầu, xòe hai bên như bờm sư tử, đổ dài sau lưng. Không lọn nào che mặt. */
function mane(b: Sculpt, skin: Skin, h: number): void {
  const tones = [C.hairWhite, "#dcd2bb", C.hairWhite, "#c9bea5"];
  /** Mỗi lọn: góc quanh đầu, độ cao gốc, rồi các bước đi tiếp (ra ngoài, lên, lùi sau) theo `h`. */
  const strand = (i: number, a: number, v: number, steps: readonly P[], r: number): void => {
    const k = b.range(0.92, 1.1);
    const root = skin(a, v);
    const side = Math.sin(a);
    const path = [root, ...steps.map(([out, up, back]): P => [root[0] + side * out * h * k, root[1] + up * h * k, root[2] - back * h * k])];
    b.smooth(() => lock(b, path, h * r, b.lod(6, 3), tones[i % 4]!), 70);
  };
  const spread = (count: number, from: number, to: number, draw: (i: number, a: number) => void) => {
    for (let i = 0; i < count; i++) draw(i, lerp(from, to, count === 1 ? 0.5 : i / (count - 1)) + (b.fine ? b.range(-0.04, 0.04) : 0));
  };
  spread(b.lod(7, 2), -0.85, 0.85, (i, a) => strand(i, a, 0.84, [[0.1, 0.16, 0.06], [0.24, 0.2, 0.42], [0.36, 0.06 + (i % 2) * 0.1, 0.86]], b.lod(0.14, 0.3)));
  for (const k of [-1, 1]) {
    spread(b.lod(4, 2), 1.15, 2, (i, a) => strand(i + 1, k * a, 0.74 - i * b.lod(0.03, 0.1), [[0.24, 0.12, 0.06], [0.46, 0 - i * 0.05, 0.12], [0.62, -0.34 - i * 0.14, 0.12 + i * 0.05]], b.lod(0.145, 0.22)));
  }
  spread(b.lod(7, 3), 1.95, TAU - 1.95, (i, a) => strand(i, a > Math.PI ? a - TAU : a, 0.66, [[0.3, 0.02, 0.5], [0.42, -0.62, 0.66], [0.46, -1.5 + Math.abs(Math.sin(a)) * 0.5, 0.62]], b.lod(0.19, 0.32)));
}

// ───────────── Giáp và vải ─────────────

/** Vòng vảy giáp xếp lớp. `at(a, y)` là điểm trên mặt thân ở góc `a`, độ cao `y`. */
function scales(b: Sculpt, at: (a: number, y: number, lift: number) => P, rows: readonly { y: number; h: number }[], count: number, from: number, to: number, paints: readonly Paint[], lift: number): void {
  for (const [row, { y, h }] of rows.entries()) {
    const step = (to - from) / count;
    for (let i = row % 2 ? 0.5 : 0; i < count; i++) {
      const [a0, a1] = [from + step * i, from + step * (i + 1)];
      const [q0, q1, mid] = [lerp(a0, a1, 0.14), lerp(a0, a1, 0.86), (a0 + a1) / 2];
      b.face([at(mid, y - h * 1.12, lift * 1.5), at(q1, y - h * 0.84, lift * 1.5), at(a1, y, lift * 0.4), at(a0, y, lift * 0.4), at(q0, y - h * 0.84, lift * 1.5)], paints[(row + Math.floor(i)) % paints.length]!);
    }
  }
}

/** Trang sách rách, gập nhẹ, có hàng chữ. Mép trên ở gốc tọa độ, mặt chữ hướng +z. */
function page(b: Sculpt, w: number, h: number, at: At): void {
  b.at(at, () => {
    const x = w / 2;
    b.sheet([[[-x, 0, 0], [x, 0, 0]].map((p) => p as unknown as P), [[-x * 1.04, -h * 0.5, h * 0.1], [x, -h * 0.52, h * 0.1]], [[-x * 0.7, -h * 0.94, h * 0.04], [x * 0.92, -h, h * 0.02]]], C.paper, C.paper2);
    if (!b.fine) return;
    for (const k of [-0.5, 0, 0.5]) b.face([[k * x - w * 0.045, -h * 0.46, h * 0.094], [k * x + w * 0.045, -h * 0.46, h * 0.094], [k * x + w * 0.045, -h * 0.1, h * 0.022], [k * x - w * 0.045, -h * 0.1, h * 0.022]], C.ink);
  });
}

/** Tay áo giáp: bắp tay trần, bọc cổ tay viền vàng. */
function demonArm(b: Sculpt, shoulder: P, elbow: P, wrist: P, skin: Paint): void {
  const sides = 10;
  const upper = (t: number): P => between(shoulder, elbow, t);
  const fore = (t: number): P => between(elbow, wrist, t);
  if (!b.fine) {
    b.tube([upper(0), upper(0.5), elbow, fore(0.34), fore(0.36), fore(0.98)], [0.17, 0.195, 0.145, 0.165, 0.2, 0.15], 5, [skin, skin, skin, C.hoe, C.coal]);
    return;
  }
  b.smooth(() => b.tube([upper(0), upper(0.3), upper(0.62), upper(0.88), elbow, fore(0.16), fore(0.36)], [0.17, 0.2, 0.185, 0.14, 0.145, 0.165, 0.165], sides, skin, false), 65);
  b.smooth(() => b.tube([fore(0.3), fore(0.32), fore(0.4), fore(0.42), fore(0.84), fore(0.86), fore(0.97), fore(0.98)], [0.16, 0.2, 0.2, 0.178, 0.138, 0.162, 0.158, 0.1], sides, [C.hoeDark, C.hoe, C.hoeDark, C.coal, C.hoeDark, C.hoe, C.hoeDark]), 40);
  // Gân lửa cháy âm ỉ trên bắp tay.
  const axis = unit(minus(elbow, shoulder));
  const face = unit(cross(axis, [0, 0, 1]));
  const front = unit(cross(face, axis));
  const vein = (turn: number, ts: readonly number[]) => {
    const d = plus([face[0] * Math.sin(turn), face[1] * Math.sin(turn), face[2] * Math.sin(turn)], front, Math.cos(turn));
    const side = unit(cross(d, axis));
    for (let i = 0; i < ts.length - 1; i++) {
      const at = (j: number, w: number): P => plus(plus(upper(ts[j]!), d, 0.202 - Math.abs(ts[j]! - 0.35) * 0.05), side, (j % 2 ? 0.035 : -0.03) + w);
      const [w0, w1] = [i ? 0.014 : 0.002, i === ts.length - 2 ? 0.002 : 0.014];
      b.flap([at(i, -w0), at(i + 1, -w1), at(i + 1, w1), at(i, w0)], C.fire);
    }
  };
  vein(0.2, [0.12, 0.28, 0.44, 0.6, 0.72]);
  vein(-0.9, [0.2, 0.36, 0.5, 0.66]);
  vein(1.2, [0.2, 0.36, 0.5, 0.66]);
}

/** Vai giáp ba lớp có ngà. */
function pauldron(b: Sculpt, side: 1 | -1, at: At): void {
  const n = b.lod(10, 7);
  b.at({ ...at, sx: side }, () => {
    if (!b.fine) {
      b.lathe([[0.345, -0.16], [0.27, 0.09], [0, 0.26]], n, [C.coal, C.ink], {}, "none");
      b.tube([[0.1, 0.1, 0], [0.3, 0.34, 0], [0.2, 0.66, 0]], [0.1, 0.095, 0], 4, C.paper2, false);
      b.tube([[0.04, 0.12, 0.17], [0.13, 0.25, 0.21], [0.07, 0.44, 0.23]], [0.075, 0.07, 0], 3, C.paper2, false);
      return;
    }
    const layers: [number, number, number, Paint][] = [[0.335, -0.17, 0.11, C.coal], [0.315, -0.06, 0.12, C.ink], [0.27, 0.05, 0.13, C.coal]];
    for (const [r, y, h, paint] of layers) {
      b.smooth(() => b.lathe([[r * 0.9, y - 0.01], [r, y], [r * 0.985, y + 0.035], [r * 0.95, y + 0.036], [r * 0.72, y + h]], n, [C.hoeDark, C.hoe, C.hoeDark, paint], {}, "none"), 40);
    }
    b.smooth(() => b.lathe([[0.215, 0.13], [0.19, 0.19], [0.1, 0.245], [0, 0.258]], n, C.ink), 60);
    // Ngà lớn và hai ngà nhỏ.
    const tusk = (x: number, z: number, h: number, r: number) =>
      b.smooth(() => b.tube([[x, 0.12, z], [x + h * 0.34, 0.16 + h * 0.3, z * 1.2], [x + h * 0.38, 0.14 + h * 0.72, z * 1.3], [x + h * 0.2, 0.12 + h, z * 1.35]], [r, r * 0.82, r * 0.5, 0], 6, [C.paper3, C.paper2, C.paper], false), 60);
    tusk(0.1, 0, 0.52, 0.085);
    tusk(0.02, 0.17, 0.3, 0.058);
  });
}

/** Đại đao: sống dày, lưỡi mẻ từng mảng, vai đao có khoen. Gốc lưỡi ở gốc tọa độ, mũi hướng +y, lưỡi hướng -x. */
function greatBlade(b: Sculpt, h: number): void {
  // [độ cao, mép lưỡi, sống đao].
  const edge: readonly (readonly [number, number, number])[] = b.fine
    ? [[0, -0.07, 0.07], [0.06, -0.14, 0.1], [0.14, -0.25, 0.11], [0.24, -0.33, 0.12], [0.3, -0.29, 0.12], [0.34, -0.385, 0.13], [0.48, -0.43, 0.14], [0.54, -0.37, 0.145], [0.57, -0.44, 0.15], [0.7, -0.42, 0.14], [0.82, -0.34, 0.09], [0.92, -0.2, 0], [1, -0.04, -0.03]]
    : [[0, -0.07, 0.07], [0.14, -0.25, 0.11], [0.34, -0.38, 0.13], [0.6, -0.44, 0.15], [0.82, -0.34, 0.09], [1, -0.04, -0.03]];
  const t = h * 0.035;
  for (let i = 0; i < edge.length - 1; i++) {
    const [y0, e0, s0] = edge[i]!.map((v) => v * h) as [number, number, number];
    const [y1, e1, s1] = edge[i + 1]!.map((v) => v * h) as [number, number, number];
    // Đường gờ phân lưỡi sáng với thân đao tối.
    const [g0, g1] = [lerp(e0, s0, 0.34), lerp(e1, s1, 0.34)];
    for (const k of [1, -1]) {
      const quad = (points: P[], paint: Paint) => b.face(k > 0 ? points : points.reverse(), paint);
      quad([[e0, y0, 0], [g0, y0, k * t * 0.8], [g1, y1, k * t * 0.8], [e1, y1, 0]], C.steel);
      quad([[g0, y0, k * t * 0.8], [s0, y0, k * t], [s1, y1, k * t], [g1, y1, k * t * 0.8]], i % 2 ? C.ironDark : mix(C.ironDark, C.ink, 0.25));
    }
    b.face([[s0, y0, t], [s0, y0, -t], [s1, y1, -t], [s1, y1, t]], C.hoeDark);
  }
  // Móc ngược trên sống đao.
  b.plate([[0.11, 0.5], [0.3, 0.66], [0.34, 0.86], [0.24, 0.76], [0.13, 0.72]].map(([x, y]): P2 => [x! * h, y! * h]), t * 1.6, C.ironDark, {}, C.steel);
  if (!b.fine) return;
  // Mạch lửa chạy dọc thân đao.
  const vein: P2[] = [[0.0, 0.1], [-0.05, 0.24], [0.03, 0.36], [-0.06, 0.5], [0.02, 0.62], [-0.05, 0.76]];
  for (const k of [1, -1]) {
    for (let i = 0; i < vein.length - 1; i++) {
      const [p, q] = [vein[i]!, vein[i + 1]!];
      const w = h * 0.018 * (1 - i * 0.14);
      const quad: P[] = [[p[0] * h - w, p[1] * h, k * t * 1.12], [p[0] * h + w, p[1] * h, k * t * 1.12], [q[0] * h + w * 0.8, q[1] * h, k * t * 1.12], [q[0] * h - w * 0.8, q[1] * h, k * t * 1.12]];
      b.face(k > 0 ? quad : quad.reverse(), C.fireDeep);
    }
  }
  // Ba khoen vàng trên sống.
  for (const y of [0.22, 0.32, 0.42]) {
    const x = h * 0.155;
    const ring = Array.from({ length: 7 }, (_, i): P => [x + Math.cos((i / 6) * TAU) * h * 0.04, y * h + Math.sin((i / 6) * TAU) * h * 0.04, 0]);
    b.tube(ring, h * 0.011, 3, C.hoe, false);
  }
}

// ───────────── Ma đầu ─────────────

const HIDE = "~#a5604e";
/** Khớp vai phải của ma đầu: `boss:arm` đặt gốc ở đây là khít với `boss:body`. Xoay quanh trục x để vung chém. */
export const bossShoulder: P = [-0.56, 1.86, 0.1];
/** Độ cao bàn chân trên đài đá. */
const STAND = 0.27;

/** Đài đá nứt, dung nham rịn ra theo khe, lửa liếm quanh mép. */
function moltenRock(b: Sculpt): void {
  const sides = b.lod(13, 8);
  const ring = (r: number, y: number, wild: number): P[] =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + b.range(-0.2, 0.2)) / sides) * TAU;
      const k = r * b.range(1 - wild, 1 + wild * 0.4);
      return [Math.sin(a) * k, y * b.range(0.92, 1.04), Math.cos(a) * k];
    });
  const rings = [ring(1, 0, 0.08), ring(0.97, 0.15, 0.08), ring(0.8, 0.27, 0.06).map((p): P => [p[0], STAND, p[2]])];
  for (let r = 0; r < 2; r++) rings[r]!.forEach((p, i) => b.face([p, rings[r]![(i + 1) % sides]!, rings[r + 1]![(i + 1) % sides]!, rings[r + 1]![i]!], r ? C.stoneDark : C.coal));
  b.face(rings[2]!, "#93866f");
  // Khe nứt phát sáng tỏa từ dưới chân.
  const cracks = b.lod(7, 5);
  for (let i = 0; i < cracks; i++) {
    const a = ((i + 0.5) / cracks) * TAU + b.range(-0.1, 0.1);
    const at = (r: number, turn: number): P => [Math.sin(a + turn) * r, STAND + 0.006, Math.cos(a + turn) * r];
    const kink = b.range(0.1, 0.2) * (i % 2 ? 1 : -1);
    b.face([at(0.28, 0), at(0.5, kink - 0.07), at(0.77, 0), at(0.5, kink + 0.07)], i % 2 ? C.fire : C.fireDeep);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    b.at({ x: Math.sin(a) * 0.84, z: Math.cos(a) * 0.84, ry: a }, () => {
      if (i % 2 && b.fine) b.rock(0.19, b.range(0.3, 0.42), C.coal, {}, { sides: 5, top: C.stoneDark });
      else if (i % 2 === 0) flame(b, 0.16, b.range(0.5, 0.68), { y: 0.06 }, b.lod(3, 1));
    });
  }
}

/** Điểm trên mặt áo giáp quanh thân. */
const TRUNK: readonly Slice[] = [[0.9, 0.34, 0.28, 0], [1.02, 0.31, 0.26, 0.01], [1.14, 0.34, 0.28, 0.02], [1.3, 0.43, 0.33, 0.05], [1.46, 0.5, 0.37, 0.07], [1.6, 0.49, 0.35, 0.07], [1.72, 0.36, 0.28, 0.08], [1.8, 0.2, 0.19, 0.1]];
function onTrunk(a: number, y: number, lift: number): P {
  const pick = (k: 1 | 2 | 3): number => table(TRUNK.map((s): P2 => [s[0], s[k] ?? 0]), y);
  return [Math.sin(a) * (pick(1) + lift), y, Math.cos(a) * (pick(2) + lift) + pick(3)];
}

export function bossBody(b: Sculpt): void {
  moltenRock(b);
  b.at({ y: STAND }, () => {
    // Chân đứng dạng, quần phồng nhét trong hia mũi cong.
    const sides = 9;
    for (const k of [-1, 1]) {
      const [hip, knee, ankle]: P[] = [[k * 0.18, 0.92, 0], [k * 0.34, 0.52, 0.12 - k * 0.02], [k * 0.42, 0.18, 0.02 - k * 0.06]];
      if (!b.fine) {
        b.tube([hip!, knee!, ankle!, plus(ankle!, [0, -0.12, 0])], [0.2, 0.22, 0.14, 0.14], 5, [C.sonDark, C.ink, C.ink], false);
        b.box(0.24, 0.16, 0.5, C.ink, { x: ankle![0], z: ankle![2] + 0.12, ry: k * 0.28 }, { top: [0.8, 0.5] });
        continue;
      }
      b.smooth(() => b.tube([hip!, between(hip!, knee!, 0.5), knee!, between(knee!, ankle!, 0.4), between(knee!, ankle!, 0.62)], [0.2, 0.235, 0.22, 0.2, 0.13], sides, C.sonDark, false), 65);
      b.smooth(() => b.tube([between(knee!, ankle!, 0.52), between(knee!, ankle!, 0.56), between(knee!, ankle!, 0.66), ankle!, plus(ankle!, [0, -0.12, 0.01])], [0.13, 0.165, 0.155, 0.125, 0.135], sides, [C.hoeDark, C.hoe, C.ink, C.ink], false), 45);
      // Hia: đế dày, mũi hếch.
      b.at({ x: ankle![0], z: ankle![2], ry: k * 0.28 }, () => {
        b.smooth(() => loft(b, [[0.045, 0.13, 0.25, 0.1], [0.11, 0.13, 0.24, 0.1], [0.17, 0.105, 0.15, 0.03]], 10, C.ink, true), 50);
        b.plate([[-0.16, 0], [0.34, 0], [0.43, 0.13], [0.3, 0.055], [-0.16, 0.05]], 0.24, C.paper2, { ry: -Math.PI / 2 }, C.paper3);
      });
    }

    // Áo bào xòe có nếp, hai tà.
    const pleats = b.lod(20, 8);
    const pleat = (i: number, [r, y, deep]: P): P => {
      const a = (i / pleats) * TAU;
      const k = r * (1 + (i % 2 ? -deep : deep));
      return [Math.sin(a) * k * 1.05, y + (i % 2 ? 0.03 : -0.02) * (deep > 0.02 ? 1 : 0), Math.cos(a) * k * 0.9];
    };
    const hem: readonly P[] = [[0.3, 0.98, 0], [0.42, 0.72, 0.03], [0.54, 0.4, 0.06]];
    b.smooth(() => {
      for (let band = 0; band < 2; band++) {
        const [hi, lo] = [hem[band]!, hem[band + 1]!];
        for (let i = 0; i < pleats; i++) b.face([pleat(i, lo), pleat(i + 1, lo), pleat(i + 1, hi), pleat(i, hi)], C.chamDark);
      }
    }, 30);
    // Lót trong của áo, thấy khi nhìn thấp.
    b.face(Array.from({ length: pleats }, (_, i) => pleat(pleats - i, [0.53, 0.42, 0.06])), C.ink);
    // Viền gấu áo.
    if (b.fine) for (let i = 0; i < pleats; i++) b.face([pleat(i, [0.548, 0.37, 0.06]), pleat(i + 1, [0.548, 0.37, 0.06]), pleat(i + 1, [0.545, 0.44, 0.06]), pleat(i, [0.545, 0.44, 0.06])], C.hoeDark);

    // Giáp vảy quanh hông.
    const skirt = (a: number, y: number, lift: number): P => {
      const r = table([[0.5, 0.52], [0.75, 0.43], [1, 0.33]], y) + lift;
      return [Math.sin(a) * r * 1.05, y, Math.cos(a) * r * 0.9];
    };
    const rows = [{ y: 0.72, h: 0.13 }, { y: 0.83, h: 0.13 }, { y: 0.94, h: 0.13 }];
    if (b.fine) scales(b, skirt, rows, 16, 0.42, TAU - 0.42, [C.coal, C.hoeDark, "#5b504a"], 0.02);
    // Tấm vải trước viền vàng.
    const strip = (x: number, t: number): P => [x * (1 + t * 0.18), 0.97 - t * 0.82, 0.3 + Math.sin(t * 2) * 0.24 - Math.abs(x) * 0.25];
    const ts = b.lod(4, 2);
    b.smooth(() => b.sheet(Array.from({ length: ts + 1 }, (_, i) => [strip(-0.17, i / ts), strip(0, i / ts), strip(0.17, i / ts)]), C.hoeDark, C.hoeDark), 60);
    b.smooth(() => {
      for (let i = 0; i < ts; i++) for (const [x0, x1] of [[-0.135, 0], [0, 0.135]] as const) {
        const q = (x: number, t: number): P => plus(strip(x, Math.min(t, 0.95)), [0, 0, 0.012]);
        b.face([q(x0, (i + 1) / ts), q(x1, (i + 1) / ts), q(x1, i / ts), q(x0, i / ts)], C.son);
      }
    }, 60);
    if (b.fine) {
      // Lưỡi lửa thêu trên tấm vải.
      for (const [y, s] of [[0.3, 1], [0.62, 0.8]] as const) {
        const e = (x: number, up: number): P => plus(strip(x * s, y - up * s), [0, 0, 0.024]);
        b.face([e(0, -0.1), e(0.08, 0.02), e(0.045, 0.1), e(0, 0.03)], C.hoe);
        b.face([e(0, -0.1), e(0, 0.03), e(-0.045, 0.1), e(-0.08, 0.02)], C.hoe);
      }
    }

    // Thân giáp.
    const around = b.lod(16, 7);
    b.smooth(() => loft(b, b.fine ? TRUNK : TRUNK.filter((_, i) => i !== 1 && i !== 3 && i !== 6), around, (band) => (band === b.lod(6, 9) ? C.sonDark : C.coal)), 60);
    if (b.fine) scales(b, onTrunk, [{ y: 1.16, h: 0.1 }, { y: 1.25, h: 0.1 }], 14, -1.5, 1.5, ["#5b504a", C.coal, C.hoeDark], 0.02);
    // Đai và mặt thú.
    const belt: readonly Slice[] = [[0.93, 0.35, 0.29, 0], [0.94, 0.38, 0.31, 0], [1.04, 0.37, 0.305, 0.01], [1.05, 0.33, 0.27, 0.01]];
    b.smooth(() => loft(b, b.fine ? belt : belt.slice(1, 3), around, (band) => (band === b.lod(1, 0) ? C.sonDark : C.hoe)), 40);
    b.at({ y: 0.99, z: 0.31 }, () => {
      b.smooth(() => b.lathe([[0.13, -0.01], [0.13, 0.03], [0.1, 0.06], [0, 0.085]], b.lod(12, 7), [C.hoeDark, C.hoe, C.hoe], { rx: Math.PI / 2, sz: 0.92 }), 45);
      if (!b.fine) return;
      both(b, () => {
        b.face([[0.02, 0.01, 0.088], [0.075, 0.03, 0.066], [0.07, 0.055, 0.064], [0.02, 0.035, 0.084]], C.ink);
        b.tube([[0.08, 0.08, 0.03], [0.15, 0.13, 0.04], [0.14, 0.2, 0.04]], [0.03, 0.022, 0], 5, C.hoe, false);
        b.tube([[0.04, -0.055, 0.06], [0.045, -0.11, 0.08]], [0.018, 0], 4, C.paper, false);
      });
      b.face([[-0.06, -0.06, 0.066], [0.06, -0.06, 0.066], [0.045, -0.025, 0.08], [-0.045, -0.025, 0.08]], C.ink);
    });
    // Hộ tâm kính.
    const mirror = onTrunk(0, 1.42, 0);
    b.at({ x: 0, y: mirror[1], z: mirror[2] - 0.02, rx: Math.PI / 2 - 0.12 }, () =>
      b.smooth(() => b.lathe(b.fine ? [[0.17, 0], [0.17, 0.04], [0.135, 0.055], [0.13, 0.04], [0.09, 0.062], [0, 0.072]] : [[0.17, 0], [0.13, 0.06]], b.lod(16, 8), b.fine ? [C.hoeDark, C.hoe, C.hoeDark, "#e9dcae", "#f4ecce"] : C.hoe), 40),
    );

    // Dây đỏ treo những trang bí kíp rách, vắt chéo từ vai trái xuống hông phải.
    const cord = (t: number): P => onTrunk(lerp(0.95, -1.15, t), lerp(1.66, 1.06, t), 0.045 + Math.sin(t * Math.PI) * 0.05);
    const knots = b.lod(9, 4);
    b.tube(Array.from({ length: knots }, (_, i) => cord(i / (knots - 1))), 0.022, b.lod(5, 3), C.son);
    for (const [t, turn, s] of b.fine ? ([[0.1, 0.3, 1], [0.34, -0.15, 0.95], [0.72, 0.2, 1.05], [0.93, -0.3, 1]] as const) : ([[0.1, 0.3, 1.1], [0.8, 0, 1.2]] as const)) {
      const p = cord(t);
      page(b, 0.2 * s, 0.27 * s, { x: p[0], y: p[1] + 0.01, z: p[2] + 0.02, ry: lerp(0.95, -1.15, t) * 0.8, rz: turn });
    }

    // Áo choàng rách, trong son ngoài chàm.
    const [cols, folds] = [b.lod(16, 6), b.lod(5, 1)];
    const cloak: P[][] = Array.from({ length: folds + 1 }, (_, r) => {
      const t = r / folds;
      return Array.from({ length: cols + 1 }, (_, c) => {
        const u = c / cols;
        const a = lerp(0.48, 1.52, u) * Math.PI;
        const wave = (b.fine ? (c % 4 === 0 ? 1 : c % 4 === 2 ? -1 : 0) : 0) * 0.075 * t;
        const radius = lerp(0.44, 0.84, t ** 0.85) + wave;
        const torn = r === folds ? (c % 2 ? b.range(0.1, 0.24) : b.range(-0.03, 0.05)) : 0;
        return [Math.sin(a) * radius * 1.12, lerp(1.74, 0.2, t) + torn, Math.cos(a) * radius * 0.92 + 0.02];
      });
    });
    b.smooth(() => b.sheet(cloak, C.son, C.sonDark), 40);

    // Bốn cờ lệnh sau lưng.
    for (const [i, a] of [-0.82, -0.3, 0.3, 0.82].entries()) {
      const d: P = [Math.sin(a), Math.cos(a), -0.1];
      const at = (t: number): P => [d[0] * t, 1.42 + d[1] * t, -0.34 + d[2] * t];
      const k = Math.sign(a);
      b.tube([at(0), at(1.34)], 0.022, b.lod(5, 3), C.hoeDark);
      if (b.fine) b.tube([at(1.3), at(1.46)], [0.045, 0], 4, C.hoe);
      const [n, tall] = [b.lod(4, 1), 0.44];
      const cloth: P[][] = Array.from({ length: n + 1 }, (_, c) => {
        const u = c / n;
        const [top, low] = [at(1.28 - u * 0.1), at(1.28 - tall + u * (tall - 0.12))];
        const out: P = [k * u * 0.5, -u * 0.03, Math.sin(u * 5) * 0.045];
        return [plus(low, out), plus(top, out)];
      });
      b.smooth(() => b.sheet(cloth, i % 2 ? C.son : C.hoe, i % 2 ? C.sonDark : C.hoeDark), 60);
    }

    // Vai trái và tay trái nâng cầu lửa.
    const shoulder: P = [-bossShoulder[0], bossShoulder[1] - STAND, bossShoulder[2]];
    const [elbow, wrist]: P[] = [[1.0, 1.28, 0.16], [0.98, 1.5, 0.56]];
    demonArm(b, shoulder, elbow!, wrist!, HIDE);
    b.at({ x: wrist![0], y: wrist![1], z: wrist![2], ry: 0, rx: 0.1 }, () => {
      claw(b, 0.2, HIDE, C.ink);
      flame(b, 0.18, 0.72, { y: 0.1, z: 0.12 }, b.lod(3, 1));
    });
    pauldron(b, 1, { x: 0.6, y: 1.68, z: 0.08, rz: -0.42 });

    // Cổ và đầu, cúi về trước.
    if (b.fine) b.smooth(() => b.tube([[0, 1.66, 0.06], [0, 1.86, 0.2]], [0.19, 0.17], 9, C.sonDark, false), 60);
    b.at({ y: 2.03, z: 0.3, rx: -0.2 }, () => demonHead(b, 0.72));
  });
}

/** Tay phải cầm đại đao. Gốc tọa độ ở khớp vai. */
export function bossArm(b: Sculpt): void {
  const [elbow, wrist]: P[] = [[-0.44, -0.34, 0.08], [-0.44, -0.2, 0.42]];
  demonArm(b, [0, 0, 0], elbow!, wrist!, HIDE);
  const grip: P = [-0.44, -0.16, 0.6];
  const shaft = unit([-0.2, 1, -0.14]);
  fist(b, grip, shaft, unit(minus(wrist!, grip)), 0.042, 0.2, HIDE, C.ink);
  const [butt, collar] = [plus(grip, shaft, -1.2), plus(grip, shaft, 0.46)];
  b.smooth(() => b.tube([butt, collar], b.lod(0.042, 0.05), b.lod(8, 4), C.woodDark), 50);
  b.tube([plus(butt, shaft, 0.06), plus(butt, shaft, -0.14)], [0.062, 0], b.lod(6, 4), C.hoeDark, b.fine);
  if (b.fine) for (const t of [-0.9, -0.3, 0.3]) b.tube([plus(grip, shaft, t), plus(grip, shaft, t + 0.07)], 0.052, 8, C.hoeDark);
  // Lưỡi quay chếch ra trước: nhìn từ trước vẫn thấy bản đao, xoay tay thì lưỡi đi đầu.
  const outward = unit([-0.8, 0, 0.6]);
  const lean = outward[0] * shaft[0] + outward[2] * shaft[2];
  b.aim(collar, minus([0, 0, 0], plus(outward, shaft, -lean)), shaft, () => {
    b.smooth(() => b.lathe(b.fine ? [[0.055, -0.12], [0.09, -0.08], [0.075, 0], [0.12, 0.05], [0.07, 0.1]] : [[0.1, -0.3], [0.13, 0.08]], b.lod(8, 5), b.fine ? [C.hoeDark, C.hoe, C.hoe, C.hoeDark] : C.hoe), 45);
    b.at({ y: 0.05 }, () => greatBlade(b, 0.94));
    // Tua đỏ ở cổ đao.
    if (!b.fine) b.flap([[-0.1, -0.06, 0.02], [-0.1, -0.5, 0.04], [0.1, -0.5, 0.13], [0.1, -0.06, 0.1]], C.son);
    else for (const k of [-1, 1]) b.smooth(() => lock(b, [[k * 0.05, -0.06, 0.05], [k * 0.09, -0.2, 0.09], [k * 0.07, -0.4, 0.07], [k * 0.1, -0.52, 0.06]], 0.06, 6, C.son), 70);
  });
  pauldron(b, -1, { x: -0.04, y: 0.09, z: -0.02, rz: 0.42 });
}

/** Ma đầu: luyện nhầm sách thiếu trang, mặt tuồng, bờm bạc, sừng vàng, cờ lệnh sau lưng, đứng trên đài đá nứt lửa. */
export function boss(b: Sculpt): void {
  bossBody(b);
  b.at({ x: bossShoulder[0], y: bossShoulder[1], z: bossShoulder[2] }, () => bossArm(b));
}

// ───────────── Đầu lĩnh sơn tặc ─────────────

/** Một chiếc lông quạ: phiến thoi gập đôi theo sống. `dir` là hướng lông, `up` là mặt ngửa. */
function feather(b: Sculpt, root: P, dir: P, up: P, length: number, paint: Paint): void {
  const d = unit(dir);
  const side = unit(cross(d, up));
  const [mid, tip] = [plus(plus(root, d, length * 0.55), up, length * 0.07), plus(root, d, length)];
  for (const k of [-1, 1]) b.flap(k > 0 ? [root, plus(mid, side, length * 0.2), tip, mid] : [root, mid, tip, plus(mid, side, -length * 0.2)], paint);
}

/** Con quạ đậu trên vai, mỏ quay về +z. Cao chừng 0,16. */
function crow(b: Sculpt, at: At): void {
  b.at(at, () => {
    b.smooth(() => b.tube([[0, 0.05, -0.07], [0, 0.07, 0], [0, 0.12, 0.05], [0, 0.155, 0.065]], [0.012, 0.05, 0.036, 0.03], b.lod(6, 4), C.ink), 70);
    b.tube([[0, 0.15, 0.085], [0, 0.14, 0.14]], [0.016, 0], 4, C.hoeDark, false);
    b.flap([[-0.016, 0.055, -0.05], [-0.032, 0.02, -0.17], [0.032, 0.02, -0.17], [0.016, 0.055, -0.05]], C.ink);
    if (!b.fine) return;
    for (const k of [-1, 1]) {
      b.flap([[k * 0.046, 0.1, 0.02], [k * 0.056, 0.045, -0.02], [k * 0.02, 0.05, -0.14], [k * 0.03, 0.1, -0.05]], "#3b3433");
      b.lathe([[0.007, 0], [0, 0.006]], 5, C.hoe, { x: k * 0.027, y: 0.162, z: 0.078, rz: -k * 1.4 });
      b.tube([[k * 0.018, 0.03, 0.01], [k * 0.02, -0.005, 0.015]], 0.006, 3, C.hoeDark, false);
    }
  });
}

/** Áo lông quạ: hai lớp lông tua tủa quanh vai, hở trước ngực cho chòm râu. */
function mantle(b: Sculpt): void {
  const layers = b.fine
    ? [{ n: 13, y: 0.645, rx: 0.19, rz: 0.1, long: 0.24, drop: 0.95 }, { n: 11, y: 0.7, rx: 0.12, rz: 0.07, long: 0.22, drop: 0.5 }]
    : [{ n: 13, y: 0.645, rx: 0.19, rz: 0.1, long: 0.24, drop: 0.95 }, { n: 5, y: 0.7, rx: 0.12, rz: 0.08, long: 0.23, drop: 0.5 }];
  for (const [row, { n, y, rx, rz, long, drop }] of layers.entries()) {
    for (let i = 0; i < n; i++) {
      const a = lerp(0.72, TAU - 0.72, i / (n - 1));
      const out: P = [Math.sin(a), 0, Math.cos(a)];
      feather(b, [out[0] * rx, y, out[2] * rz], [out[0], -drop, out[2] * 0.8], unit([out[0] * drop, 1, out[2] * drop]), long * b.range(0.9, 1.15), (i + row) % 3 ? C.ink : "#4d4341");
    }
  }
}

/** Đầu lĩnh Quạ Lĩnh: bụng phệ, chột mắt, áo lông quạ, vác chùy gai, có con quạ đậu vai. */
export function banditChief(b: Sculpt): void {
  const grip: P = [-0.43, 0.575, 0.2];
  const up = unit([-0.2, 1, -0.3]);
  const perch: At = { x: 0.215, y: 0.672, z: 0.02, ry: 0.35, s: 1.15 };
  b.at({ s: 0.8 }, () => {
    if (b.fine) brute(b, grip, up);
    else bruteFar(b, grip);
    mantle(b);
    club(b, grip, up);
    crow(b, perch);
    atHead(b, { nod: -0.06, turn: -0.1 }, () => {
      // Lông quạ giắt búi tóc.
      feather(b, [0.1, 1.02, -0.16], [0.5, 1, -0.35], [0, 0.4, 1], 0.62, C.ink);
      if (b.fine) feather(b, [0.06, 1.02, -0.2], [0.15, 1, -0.5], [0, 0.4, 1], 0.5, "#4d4341");
    });
  });
}

/** Người ở bản gần. Tay phải dựng chùy, tay trái chống nạnh. */
function brute(b: Sculpt, grip: P, up: P): void {
  const skin = C.skinDark;
  const k = physique({ shoulder: 1.42, bulk: 1.32, belly: 0.75 });
  const h = makeHead({
    skin,
    jaw: 1.16,
    wide: 1.06,
    cheek: 1.5,
    age: 0.55,
    nose: { size: 1.25, wide: 1.5, hook: 0.6 },
    eyes: { open: 0.95, size: 1.05, shut: "wink" },
    brow: { paint: C.ink, thick: 1.7, tilt: 14 },
    mouth: { smirk: 1, open: 0.5, teeth: true, wide: 1.2 },
  });
  for (const side of [-1, 1] as const) {
    // Quần túm trong ủng da cổ lông.
    const [hip, knee, foot]: P[] = [[side * 0.09, 0.36, 0], [side * 0.17, 0.2, side < 0 ? 0.09 : 0.02], [side * 0.19, 0.05, side < 0 ? 0.07 : -0.04]];
    b.smooth(() => b.tube([hip!, between(hip!, knee!, 0.6), knee!, between(knee!, foot!, 0.3)], [0.1, 0.108, 0.1, 0.06], 7, C.stoneDark, false), 65);
    const shin = (t: number): P => between(knee!, foot!, t);
    b.smooth(() => b.tube([shin(0.16), shin(0.2), shin(0.42), shin(0.46), foot!], [0.06, 0.078, 0.074, 0.056, 0.05], 7, [C.woodLight, C.woodLight, C.woodLight, C.woodDark], false), 45);
    b.at({ x: foot![0], z: foot![2], ry: side * 0.3 }, () => {
      b.smooth(() => loft(b, [[0, 0.05, 0.1, 0.032], [0.045, 0.048, 0.095, 0.032], [0.085, 0.036, 0.045, 0]], 9, C.woodDark, true), 55);
    });
  }
  skirt(b, k, { paint: C.earth, hem: 0.19, flare: 0.245, deep: 0.2, folds: 7, ruffle: 0.014, border: C.woodDark });
  torso(b, k, { paint: C.earth, skin });
  // Ngực áo phanh, dây da chéo, móng vuốt xâu quanh đai.
  lapels(b, k, { paint: C.woodLight, under: skin, low: k.waist + 0.03, width: 0.05 });
  strap(b, k, [[-62, 0.64], [-20, 0.55], [25, 0.47], [70, 0.41]], 0.04, C.woodDark);
  belt(b, k, { paint: C.woodDark, tall: 0.062, buckle: C.hoe });
  for (const a of [-40, 40]) {
    const p = k.around(a, k.waist - 0.02, 0.03);
    b.tube([p, plus(p, [Math.sin((a * Math.PI) / 180) * 0.02, -0.06, 0.015])], [0.013, 0], 4, C.paper2);
  }
  arm(b, k, -1, { hand: grip, skin, bracer: C.woodDark, hold: { kind: "grip", axis: up }, elbow: [-1, -0.9, -0.2], size: 1.15 });
  arm(b, k, 1, { hand: [0.235, 0.41, 0.13], skin, bracer: C.woodDark, elbow: [1, -0.1, -0.35], hold: { kind: "fist" }, size: 1.15 });

  atHead(b, { nod: -0.06, turn: -0.1 }, () => {
    face(b, h);
    hair(b, h, { paint: C.hair, front: 0.76, burn: 0.3, puff: 0.06, streak: "#39302d" });
    headband(b, h, { paint: C.sonDark, y: 0.735, tall: 0.1, lift: 0.075 });
    b.smooth(() => b.lathe([[0.1, 1.02], [0.15, 1.1], [0.14, 1.2], [0, 1.28]], 7, [C.sonDark, C.hair, C.hair], { z: -0.1 }), 60);
    chinBeard(b, h, { paint: C.hair, length: 0.55, full: true });
    b.tube([[0, -0.36, 0.34], [0, -0.45, 0.335]], [0.085, 0.07], 6, C.hoe);
    // Ria vểnh.
    for (const s of [-1, 1]) {
      const at = (x: number, y: number, lift: number): P => h.front(s * x, y, lift);
      strand(b, [at(0.006, 0.236, 0.02), at(0.07, 0.226, 0.034), at(0.14, 0.24, 0.04), at(0.2, 0.31, 0.05)], 0.03, C.hair, { thick: 0.024, wide: [0, 1, 0], soft: 2 });
    }
    // Miếng da che mắt trái, dây vắt qua trán. Vết sẹo chạy từ dưới miếng che.
    patch(b, h.front, Array.from({ length: 8 }, (_, i): P2 => [0.178 + Math.cos(((i + 0.5) / 8) * TAU) * 0.13, 0.425 + Math.sin(((i + 0.5) / 8) * TAU) * 0.12]), 0.035, C.ink);
    band(b, h.front, [[-0.3, 0.7, 0.016], [-0.1, 0.63, 0.016], [0.1, 0.515, 0.016]], 0.034, C.ink);
    band(b, h.front, [[0.2, 0.34, 0.004], [0.225, 0.28, 0.014], [0.235, 0.2, 0.004]], 0.016, "#a8553f");
  });
}

/** Người ở bản xa: khối đơn giản của `people.ts`, đúng thế đứng. */
function bruteFar(b: Sculpt, grip: P): void {
  const o: low.Outfit = { robe: C.earth, trim: C.woodLight, belt: C.woodDark, pants: C.stoneDark, shoe: C.woodDark, skin: C.skinDark, hair: C.hair };
  for (const side of [-1, 1]) {
    const z = side < 0 ? 0.08 : -0.03;
    b.tube([[side * 0.1, 0.34, 0.01], [side * 0.17, 0.2, z * 0.8], [side * 0.19, 0, z]], [0.1, 0.1, 0.055], 5, [o.pants, o.shoe], false);
    b.box(0.095, 0.065, 0.18, o.shoe, { x: side * 0.19, z: z + 0.03, ry: side * 0.3 }, { top: [0.7, 0.55] });
  }
  low.torso(b, o, { sides: 8, wide: 1.4, deep: 1.1, hem: [0.182, 0.178], belly: 0.152 });
  low.head(b, o, { sides: 8, brow: C.ink, band: C.sonDark });
  b.at({ y: 0.765, z: 0.07, sz: 0.8 }, () => b.lathe([[0, -0.15], [0.09, -0.09], [0.125, 0.0], [0.11, 0.05]], 6, C.hair));
  b.lathe([[0.045, 0.98], [0.046, 1.06], [0, 1.09]], 5, C.hair, { z: -0.03 });
  low.arm(b, [-0.17, 0.63, 0], [-0.3, 0.59, 0.1], grip, C.skinDark, C.skinDark, { sides: 5, r: 0.055, cuff: 0.055, trim: C.woodDark });
  low.arm(b, [0.17, 0.63, 0], [0.285, 0.53, 0.02], [0.235, 0.41, 0.13], C.skinDark, C.skinDark, { sides: 5, r: 0.055, cuff: 0.055, trim: C.woodDark });
}

/** Chùy gỗ đai sắt, đinh nhọn tua tủa. `grip` là chỗ nắm, `up` hướng về đầu chùy. */
function club(b: Sculpt, grip: P, up: P): void {
  const at = (t: number): P => plus(grip, up, t);
  const sides = b.lod(8, 5);
  b.smooth(() => b.tube([at(-0.17), at(-0.14), at(0.12), at(0.42), at(0.62), at(0.68), at(0.7)], [0.026, 0.033, 0.023, 0.07, 0.108, 0.1, 0.07], sides, C.wood), 50);
  if (b.fine) {
    for (const [t, r] of [[0.28, 0.056], [0.6, 0.112]] as const) b.tube([at(t), at(t + 0.035)], r, 8, C.ironDark, false);
    b.tube([at(-0.11), at(-0.08)], 0.041, 6, C.sonDark);
  }
  const side = unit(cross(up, [0, 0, 1]));
  const front = cross(side, up);
  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const t = lerp(0.36, 0.64, i / (count - 1));
    const r = lerp(0.058, 0.106, (t - 0.36) / 0.28);
    const d = plus([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], front, Math.sin(a));
    b.tube([plus(at(t), d, r * 0.8), plus(at(t + 0.015), d, r + 0.085)], [0.028, 0], b.lod(4, 3), C.ironLight, false);
  }
}
