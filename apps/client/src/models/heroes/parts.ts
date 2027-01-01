/**
 * Bộ phận mid-poly dùng chung của bốn mươi hiệp khách.
 *
 * Hệ trục (như `people.ts`): người cao 1 đơn vị, nhìn về +z, tay PHẢI ở -x. Cằm 0,69, đỉnh đầu 1, vai 0,655, eo `k.waist`.
 * `side` là 1 cho bên trái người (+x), -1 cho bên phải. Góc quanh thân và quanh đầu tính bằng độ: 0 là trước mặt, 90 là
 * bên trái người, 180 là sau lưng. Mọi bộ phận tự nhẹ đi khi `!b.fine` và tự bo mượt chỗ cần bo.
 *
 * Thứ tự dựng một người:
 *
 *   const k = physique({ female: false, belly: 0.2 });     // dáng người, cả `k.front`, `k.around` để dán đồ lên thân
 *   const h = makeHead({ skin, brow: { paint }, eyes: {…}, age: 0.5 });  // cùng tham số thì ra cùng khuôn mặt
 *   b.at({ s: 0.76 }, () => {
 *     leg(b, k, 1, { foot: [0.1, 0, 0.05], pants, boot });   // gối tự gập; `knee` chỉ hướng gối khi quỳ, nhảy
 *     skirt(b, k, { paint, hem: 0.1, flare: 0.2 });          // váy, áo tràng; hoặc `panel` cho từng vạt rời
 *     bend(b, k, { lean: 0.2, twist: -0.3 }, () => {         // mọi thứ trên eo, nghiêng cùng nhau
 *       torso(b, k, { paint, skin });
 *       lapels(b, k, { paint, under });  belt(b, k, { paint });
 *       arm(b, k, -1, { hand: [x, y, z], skin, sleeve: { paint, mouth: 0.1 }, hold: { kind: "grip", axis: [0, 1, 0] } });
 *       atHead(b, { turn: 0.2, nod: 0.1 }, () => {           // TRONG ĐÂY đơn vị là một cái đầu: cằm y = 0, đỉnh y = 1
 *         face(b, h);  hair(b, h, { paint });  bun(b, [0, 1.08, -0.08], 0.13, paint, { tie });
 *         chinBeard(b, h, { paint, length: 0.5 });  whiskers(b, h, { paint });
 *       });
 *     });
 *   });
 *
 * `hand` trong `arm` là tâm nắm tay: muốn cầm vật gì thì cho điểm đó nằm trên cán và `axis` chạy dọc cán.
 * `lock` dựng mọi thứ thuôn dài (lọn tóc, đuôi ngựa, bím, râu), `ribbon` dựng dải lụa, `loft` và `sweep` dựng khối tự do.
 * Vũ khí (`sword`, `saber`, `staff`, `scabbard`, `tassel`) giữ cạnh gắt.
 */
import { C } from "../palette.ts";
import { lerp, mix, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";

// ───────────── Véc tơ và đường cong ─────────────

export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: P, b: P): P => add(a, b, -1);
export const scale = (a: P, k: number): P => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: P, b: P): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: P): P => scale(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const between = (a: P, b: P, t: number): P => add(a, sub(b, a), t);
/** Phần của `v` vuông góc với `axis` (đã chuẩn hóa), dài 1. */
const square = (v: P, axis: P): P => unit(add(v, axis, -dot(v, axis)));

const RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (v: number, width: number): number => Math.exp(-((v / width) ** 2));

/** Đường cong mềm qua các điểm, mỗi đoạn chia `n` khúc. */
export function spline(points: readonly P[], n: number): P[] {
  if (n <= 1 || points.length < 3) return [...points];
  const out: P[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const axis = (k: 0 | 1 | 2): number =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3);
      out.push([axis(0), axis(1), axis(2)]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

/** Hàm số mềm đi qua các cột mốc [vị trí, giá trị…], vị trí tăng dần. */
function curve(keys: readonly (readonly number[])[]): (at: number, column: number) => number {
  const slope = (i: number, c: number): number => {
    const [a, b] = [keys[Math.max(0, i - 1)]!, keys[Math.min(keys.length - 1, i + 1)]!];
    return (b[c]! - a[c]!) / (b[0]! - a[0]!);
  };
  return (at, c) => {
    if (at <= keys[0]![0]!) return keys[0]![c]!;
    const i = keys.findIndex((key) => key[0]! >= at);
    if (i < 0) return keys.at(-1)![c]!;
    const [a, b] = [keys[i - 1]!, keys[i]!];
    const gap = b[0]! - a[0]!;
    const t = (at - a[0]!) / gap;
    const [m0, m1] = [slope(i - 1, c) * gap, slope(i, c) * gap];
    return (2 * t ** 3 - 3 * t * t + 1) * a[c]! + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[c]! + (t ** 3 - t * t) * m1;
  };
}

// ───────────── Khối tự do ─────────────

export type Tone = Paint | ((band: number, side: number) => Paint);
type Caps = "both" | "start" | "end" | "none";

/**
 * Nối các vòng điểm thành khối. Vòng đi từ +z sang +x khi khối mọc lên theo +y (tổng quát: từ N sang T × N với T là hướng
 * mọc). Hai đầu bịt theo `caps`.
 */
export function loft(b: Sculpt, rings: readonly (readonly P[])[], paint: Tone, caps: Caps = "none"): void {
  const color = (band: number, side: number): Paint => (typeof paint === "string" ? paint : paint(band, side));
  const count = rings[0]!.length;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < count; j++) {
      const n = (j + 1) % count;
      b.face([rings[i]![j]!, rings[i]![n]!, rings[i + 1]![n]!, rings[i + 1]![j]!], color(i, j));
    }
  }
  if (caps === "both" || caps === "start") lid(b, [...rings[0]!].reverse(), color(0, 0));
  if (caps === "both" || caps === "end") lid(b, rings.at(-1)!, color(rings.length - 2, 0));
}

/** Nắp đậy một vòng điểm, mặt nhìn theo hướng khối mọc. */
function lid(b: Sculpt, ring: readonly P[], paint: Paint): void {
  if (!b.fine) return b.face(ring, paint);
  const middle = scale(ring.reduce((sum, p) => add(sum, p), [0, 0, 0] as P), 1 / ring.length);
  ring.forEach((p, j) => b.face([middle, p, ring[(j + 1) % ring.length]!], paint));
}

/** Bản xa ít cạnh nên thân khối gầy đi; nở ra chừng này thì bóng dày bằng bản gần. */
function roundness(b: Sculpt, sides: number): number {
  return b.fine ? 1 : Math.PI / (sides * Math.sin(Math.PI / sides)) / 1.035;
}

/**
 * Khối dài theo đường `path`, tiết diện bầu dục. `size` từng chặng: [nửa bề rộng theo `wide`, nửa bề dày], nội suy nếu ít
 * chặng hơn đường. `wide` là hướng bề rộng.
 */
export function sweep(b: Sculpt, path: readonly P[], size: readonly P2[], wide: P, sides: number, paint: Tone, caps: Caps = "both"): void {
  const last = path.length - 1;
  const grow = roundness(b, sides);
  const at = (i: number, k: 0 | 1): number => {
    const t = (i / last) * (size.length - 1);
    const low = Math.min(size.length - 1, Math.floor(t));
    return lerp(size[low]![k], size[Math.min(size.length - 1, low + 1)]![k], t - low) * grow;
  };
  let across = wide;
  const rings = path.map((p, i): P[] => {
    const along = unit(sub(path[Math.min(last, i + 1)]!, path[Math.max(0, i - 1)]!));
    if (Math.abs(dot(unit(across), along)) > 0.98) across = Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const x = square(across, along);
    across = x;
    const z = cross(x, along);
    return Array.from({ length: sides }, (_, j): P => {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      return add(add(p, z, Math.cos(a) * at(i, 1)), x, Math.sin(a) * at(i, 0));
    });
  });
  loft(b, rings, paint, caps);
}

/** Đường cong cho `lock`, `ribbon`. Bản xa đi thẳng qua các mốc nên nhích mốc giữa ra phía cong, đỡ gọt mất khúc cua. */
function course(b: Sculpt, path: readonly P[], soft: number): P[] {
  if (b.fine || soft > 1) return spline(path, soft);
  return path.map((p, i) => (i === 0 || i === path.length - 1 ? p : add(p, sub(p, between(path[i - 1]!, path[i + 1]!, 0.5)), 0.12)));
}

/** Vật thuôn dài bo mượt: lọn tóc, đuôi ngựa, râu, ngón tay, dây thừng dày. Mũi nhọn nếu `tip` bằng 0. */
export function lock(
  b: Sculpt,
  path: readonly P[],
  width: number,
  paint: Tone,
  options: { thick?: number; wide?: P; root?: number; tip?: number; sides?: number; soft?: number } = {},
): void {
  const { thick = width * 0.6, wide = [1, 0, 0], root = 0.8, tip = 0, sides = b.lod(6, 4), soft = b.lod(3, 1) } = options;
  const line = course(b, path, soft);
  const size = line.map((_, i): P2 => {
    const t = i / (line.length - 1);
    const k = t < 0.35 ? lerp(root, 1, t / 0.35) : lerp(1, Math.max(tip, 0.03), ((t - 0.35) / 0.65) ** 1.4);
    return [width * k, thick * k];
  });
  b.smooth(() => sweep(b, line, size, wide, sides, paint), 55);
}

/** Dải lụa hai mặt theo đường `path`. `wide` là hướng bề rộng, một số chung hoặc riêng từng điểm. */
export function ribbon(
  b: Sculpt,
  path: readonly P[],
  width: number | readonly number[],
  paint: Paint,
  options: { back?: Paint; wide?: P | readonly P[]; soft?: number } = {},
): void {
  const { back = paint, wide = [0, 1, 0], soft = b.lod(3, 1) } = options;
  const line = course(b, path, soft);
  const each = typeof wide[0] === "number" ? null : (wide as readonly P[]);
  const sample = <T,>(list: readonly T[], i: number, blend: (a: T, b: T, t: number) => T): T => {
    const t = (i / (line.length - 1)) * (list.length - 1);
    const low = Math.min(list.length - 1, Math.floor(t));
    return blend(list[low]!, list[Math.min(list.length - 1, low + 1)]!, t - low);
  };
  const rows = line.map((p, i): P[] => {
    const along = unit(sub(line[Math.min(line.length - 1, i + 1)]!, line[Math.max(0, i - 1)]!));
    const across = square(each ? sample(each, i, between) : (wide as P), along);
    const half = (typeof width === "number" ? width : sample(width, i, lerp)) / 2;
    return [add(p, across, -half), add(p, across, half)];
  });
  b.smooth(() => b.sheet(rows, paint, back), 60);
}

/** Như `b.sheet` nhưng mỗi ô một màu: hàng i, cột j. Dùng cho áo choàng nhiều nếp, quạt nan, khăn có viền. */
export function cloth(b: Sculpt, rows: readonly (readonly P[])[], tone: Tone, back: Paint): void {
  const color = (i: number, j: number): Paint => (typeof tone === "function" ? tone(i, j) : tone);
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i]!.length - 1; j++) b.flap([rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j + 1]!, rows[i + 1]![j]!], color(i, j), back);
}

/** Khoen tròn hoặc bầu dục trong mặt phẳng xy, tâm ở `at`. */
export function hoop(b: Sculpt, [x, y, z]: P, rx: number, ry: number, r: number, paint: Paint, n = b.lod(14, 7), sides = b.lod(4, 3)): void {
  const path = Array.from({ length: n + 1 }, (_, i): P => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z];
  });
  b.smooth(() => b.tube(path, r, sides, paint, false), 60);
}

/** Khối bầu dục bo mượt, tâm ở `at`, ba bán kính `r`. Dùng cho mây, đèn lồng, quả, nấm, hạt. */
export function blob(b: Sculpt, at: P, r: P, paint: Tone, sides = b.lod(9, 5), rings = b.lod(5, 2)): void {
  const profile = Array.from({ length: rings + 1 }, (_, i): P2 => [Math.sin((i / rings) * Math.PI), -Math.cos((i / rings) * Math.PI)]);
  const grow = roundness(b, sides);
  b.smooth(() => b.lathe(profile, sides, paint, { x: at[0], y: at[1], z: at[2], sx: r[0] * grow, sy: r[1], sz: r[2] * grow }), 100);
}

/** Lá hoặc cánh hoa hai mặt, gấp nhẹ theo gân. Mọc từ `at` theo `dir`, mặt lá nhìn về `up`. */
export function leaf(b: Sculpt, at: P, dir: P, up: P, length: number, width: number, paint: Paint, back: Paint = mix(paint, C.ink, 0.18)): void {
  const d = unit(dir);
  const n = square(up, d);
  const side = cross(d, n);
  const middle = add(add(at, d, length * 0.45), n, -length * 0.08);
  const tip = add(add(at, d, length), n, -length * 0.05);
  const [l, r] = [add(add(at, d, length * 0.42), side, width / 2), add(add(at, d, length * 0.42), side, -width / 2)];
  b.flap([at, l, tip, middle], paint, back);
  b.flap([at, middle, tip, r], mix(paint, C.paper, 0.06), back);
}

/** Bề mặt để dán đồ lên: nhận hoành độ (hoặc góc), cao độ và độ nổi. */
export type Surface = (x: number, y: number, lift?: number) => P;

/** Dải dán theo mặt TRƯỚC (`k.front`, `h.front`). Mỗi điểm: [x, y, nửa bề rộng]. Dùng cho vạt cổ, lông mày, miệng, sẹo, viền. */
export function band(b: Sculpt, on: Surface, path: readonly P[], lift: number, paint: Paint): void {
  const edges = path.map(([x, y, w], i): [P2, P2] => {
    const [from, to] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const [nx, ny] = [(-(to[1] - from[1]) / l) * w, ((to[0] - from[0]) / l) * w];
    return [[x - nx, y - ny], [x + nx, y + ny]];
  });
  for (let i = 0; i < edges.length - 1; i++) {
    const [[a, d], [n, c]] = [edges[i]!, edges[i + 1]!];
    const quad = [on(a[0], a[1], lift), on(n[0], n[1], lift), on(c[0], c[1], lift), on(d[0], d[1], lift)];
    // Bản xa không có mép, nên vẽ hai mặt: cổ áo nhô khỏi vai vẫn kín khi nhìn từ sau.
    if (b.fine) b.face(quad, paint);
    else b.flap(quad, paint);
    if (!b.fine || lift < 0.006) continue;
    // Hai mép nối xuống mặt dưới để dải có bề dày.
    b.face([on(n[0], n[1], lift), on(a[0], a[1], lift), on(a[0], a[1], -0.01), on(n[0], n[1], -0.01)], paint);
    b.face([on(d[0], d[1], lift), on(c[0], c[1], lift), on(c[0], c[1], -0.01), on(d[0], d[1], -0.01)], paint);
  }
}

/** Mảng màu lồi dán theo mặt trước: má hồng, hoa văn, miếng vá. */
export function patch(b: Sculpt, on: Surface, outline: readonly P2[], lift: number, paint: Paint): void {
  const area = outline.reduce((sum, p, i) => sum + p[0] * outline[(i + 1) % outline.length]![1] - outline[(i + 1) % outline.length]![0] * p[1], 0);
  const points = area < 0 ? [...outline].reverse() : outline;
  if (!b.fine && points.length < 5) return b.face(points.map(([x, y]) => on(x, y, lift)), paint);
  const x = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const y = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  const middle = on(x, y, lift);
  points.forEach((p, i) => {
    const n = points[(i + 1) % points.length]!;
    b.face([middle, on(p[0], p[1], lift), on(n[0], n[1], lift)], paint);
  });
}

// ───────────── Dáng người ─────────────

export type Physique = {
  female: boolean;
  /** Cao độ eo. */
  waist: number;
  /** Khớp vai: hoành độ và cao độ. */
  shoulder: P2;
  /** Bán kính bắp tay, bắp chân. */
  limb: number;
  /** Điểm trên ngực, bụng: hoành độ x, cao độ y. */
  front: Surface;
  /** Điểm quanh thân: góc (độ), cao độ. */
  around: Surface;
};

/** Ba bán kính của một lát cắt ngang: nửa bề ngang, bề sâu trước, bề sâu sau. */
type Slice = (y: number, column: 1 | 2 | 3) => number;

const surfaces = (slice: Slice, square: number, bump: (x: number, y: number) => number = () => 0): { front: Surface; around: Surface } => ({
  front: (x, y, lift = 0) => {
    const t = clamp(Math.abs(x) / Math.max(1e-4, slice(y, 1)), 0, 0.985);
    return [x, y, slice(y, 2) * (1 - t ** square) ** (1 / square) + bump(x, y) + lift];
  },
  around: (angle, y, lift = 0) => {
    const [sin, cos] = [Math.sin(angle * RAD), Math.cos(angle * RAD)];
    const [w, d] = [slice(y, 1), slice(y, cos >= 0 ? 2 : 3)];
    const r = w < 1e-3 || d < 1e-3 ? 0 : ((Math.abs(sin) / w) ** square + (Math.abs(cos) / d) ** square) ** (-1 / square);
    return [sin * (r + lift), y, cos * (r + lift)];
  },
});

/** `shoulder`, `bulk`: 1 là thường. `belly`: 0 tới 1. `waist`: thấp hơn thì chân ngắn hơn (trẻ con, người lùn). */
export function physique(o: { female?: boolean; shoulder?: number; bulk?: number; belly?: number; waist?: number } = {}): Physique {
  const { female = false, shoulder = 1, bulk = 1, belly = 0, waist = female ? 0.44 : 0.425 } = o;
  const up = 0.655 - waist;
  const rows = female
    ? [[-0.07, 0.1, 0.076, 0.078], [0, 0.076, 0.06, 0.058], [0.35, 0.09, 0.072, 0.064], [0.68, 0.102, 0.08, 0.066], [0.95, 0.104, 0.062, 0.06]]
    : [[-0.07, 0.108, 0.08, 0.08], [0, 0.096, 0.071, 0.068], [0.35, 0.112, 0.083, 0.074], [0.68, 0.127, 0.087, 0.08], [0.95, 0.128, 0.072, 0.07]];
  const keys = rows.map(([t, w, f, k], i) => {
    const wide = lerp(bulk, shoulder, clamp(i / 3));
    const round = belly * [0.9, 1, 0.75, 0.15, 0][i]!;
    return [t! < 0 ? waist + t! : waist + t! * up, w! * wide + round * 0.06, f! * bulk + round * 0.1, k! * bulk + round * 0.03];
  });
  const neck = female ? 0.036 : 0.044 * Math.sqrt(bulk);
  keys.push([0.678, (female ? 0.07 : 0.09) * shoulder, 0.055, 0.055], [0.698, neck * 1.15, neck * 1.05, neck * 1.1], [0.74, neck, neck, neck]);
  const table = curve(keys);
  const slice: Slice = (y, c) => table(y, c);
  return {
    female,
    waist,
    shoulder: [(female ? 0.096 : 0.116) * shoulder, 0.638],
    limb: (female ? 0.034 : 0.043) * bulk,
    ...surfaces(slice, 2.4),
  };
}

/** Góc chia quanh thân, dày ở phía trước. */
const turns = (n: number): number[] => Array.from({ length: n }, (_, i) => (i / n) * 360);

/** Thân trên và cổ. Cởi trần thì `paint` là màu da. `half`: màu một nửa thân khi áo trễ vai, `hip`: màu phần dưới đai. */
export function torso(b: Sculpt, k: Physique, o: { paint: Paint; skin: Paint; half?: { side: 1 | -1; paint: Paint }; hip?: Paint; top?: number }): void {
  const { paint, skin, half, hip, top = 0.69 } = o;
  const up = 0.655 - k.waist;
  const heights = b.fine
    ? [k.waist - 0.05, k.waist, k.waist + up * 0.32, k.waist + up * 0.66, 0.638, 0.662, 0.692, 0.745]
    : [k.waist - 0.03, k.waist + up * 0.66, 0.655, 0.692, 0.74];
  const angles = turns(b.lod(12, 8));
  b.smooth(() =>
    loft(
      b,
      heights.map((y) => angles.map((a) => k.around(a + 180 / angles.length, y))),
      (i, j) => {
        if (heights[i + 1]! > top + 0.01) return skin;
        if (hip && i === 0) return hip;
        const a = ((j + 1) / angles.length) * 360;
        return half && (half.side > 0 ? a < 180 : a > 180) && a !== 180 ? half.paint : paint;
      },
      "none",
    ),
  );
}

/** Nghiêng, xoay phần trên eo. `lean` là chúi tới, `twist` là xoay sang trái người, `tip` là nghiêng sang trái người. */
export function bend(b: Sculpt, k: Physique, o: { lean?: number; twist?: number; tip?: number }, draw: () => void): void {
  const { lean = 0, twist = 0, tip = 0 } = o;
  b.at({ y: k.waist, rx: lean, ry: twist, rz: -tip }, () => b.at({ y: -k.waist }, draw));
}

// ───────────── Áo quần ─────────────

/**
 * Váy hoặc áo tràng từ eo xuống, nhiều nếp không đều. `hem`: cao độ gấu, `flare`: nửa bề ngang gấu, `deep`: nửa bề sâu gấu,
 * `ruffle`: độ sâu nếp, `wind`: gấu bị gió đẩy [sang trái, ra trước], `swell`: eo phồng ngay (1) hay thon rồi mới xòe (2).
 */
export function skirt(
  b: Sculpt,
  k: Physique,
  o: {
    paint: Paint;
    hem: number;
    flare: number;
    deep?: number;
    top?: number;
    folds?: number;
    ruffle?: number;
    wind?: P2;
    swell?: number;
    /** Viền gấu. */
    border?: Paint;
    lining?: Paint;
    /** Màu riêng theo góc (độ): vạt trước khác màu, kẻ ô… Trả `undefined` thì dùng `paint`. `down` từ 0 (eo) tới 1 (gấu). */
    tone?: (angle: number, down: number) => Paint | undefined;
  },
): void {
  const { paint, flare, deep = flare * 0.85, top = k.waist + 0.01, folds = 11, ruffle = 0.016, wind = [0, 0], swell = 1.25, border, tone } = o;
  const { lining = mix(paint, C.ink, 0.45) } = o;
  const hem = o.hem;
  const shade = mix(paint, C.chamDark, 0.16);
  const count = b.lod(folds * 2, 9);
  const columns = Array.from({ length: count }, (_, j) => ({
    angle: ((j + (b.fine ? b.range(-0.28, 0.28) : 0)) / count) * 360,
    // Bản xa không có nếp, lấy mép ngoài của nếp cho bóng rộng bằng bản gần.
    fold: b.fine ? (j % 2 ? -1 : 1) * b.range(0.55, 1.1) : 0.9,
  }));
  const downs = b.fine ? [0, 0.2, ...(border ? [0.54, 0.91] : [0.45, 0.72]), 1] : [0, 0.5, ...(border ? [0.88] : []), 1];
  const height = top - hem;
  const [w, f, r] = [k.around(90, top)[0] + 0.006, k.around(0, top)[2] + 0.006, -k.around(180, top)[2] + 0.006];
  const ring = (down: number): P[] =>
    columns.map(({ angle, fold }) => {
      const [sin, cos] = [Math.sin(angle * RAD), Math.cos(angle * RAD)];
      const open = down ** swell;
      const [x, z] = [lerp(w, flare, open), lerp(cos >= 0 ? f : r, deep, open)];
      const reach = 1 / Math.sqrt((sin / x) ** 2 + (cos / z) ** 2) + fold * ruffle * down ** 0.8;
      return [sin * reach + wind[0] * down ** 2, top - height * down, cos * reach + wind[1] * down ** 2];
    });
  const rings = downs.map((down) => ring(down));
  b.smooth(
    () =>
      loft(b, [...rings].reverse(), (i, j) => {
        if (border && i === 0) return border;
        const d = downs.length - 2 - i;
        const own = tone?.(columns[j]!.angle + 180 / count, (downs[d]! + downs[d + 1]!) / 2);
        if (own) return b.fine && j % 2 ? mix(own, C.chamDark, 0.16) : own;
        return b.fine && j % 2 ? shade : paint;
      }),
    42,
  );
  // Lót trong: nhìn từ dưới gấu không thấy rỗng.
  const inside = [...rings.at(-1)!].reverse();
  if (b.fine || hem > 0.06) return lid(b, inside, lining);
  // Áo chấm đất thì bản xa bỏ giày: lót nhọn xuống tới đất để hai bản đứng cùng cao độ.
  inside.forEach((p, j) => b.face([[wind[0], 0, wind[1]], p, inside[(j + 1) % inside.length]!], lining));
}

/** Một vạt áo rời hai mặt, treo quanh eo ở góc `angle` (độ). `wind`: đầu dưới bị đẩy [sang trái, ra trước], `out`: xòe ra. */
export function panel(
  b: Sculpt,
  k: Physique,
  o: {
    angle: number;
    width: number;
    length: number;
    paint: Paint;
    lining?: Paint;
    border?: Paint;
    top?: number;
    /** Bề rộng đầu dưới so với đầu trên. */
    spread?: number;
    out?: number;
    wind?: P2;
    /** Đầu dưới bị hất lên. */
    lift?: number;
    /** Đầu dưới nhọn (1) hay vuông (0). */
    point?: number;
    lifted?: number;
  },
): void {
  const { angle, width, length, paint, lining = mix(paint, C.ink, 0.35), border, top = k.waist - 0.014, spread = 1.3, out = 0.03, wind = [0, 0], lift = 0, point = 0, lifted = 0.007 } = o;
  const [columns, rows] = [b.lod(5, 2), b.lod(5, 2)];
  const reach = (width / k.around(90, top)[0]) * 57;
  const facing = [Math.sin(angle * RAD), Math.cos(angle * RAD)] as const;
  const grid = Array.from({ length: rows + 1 }, (_, i): P[] => {
    const t = i / rows;
    return Array.from({ length: columns + 1 }, (_, j): P => {
      const u = (j / columns) * 2 - 1;
      const start = k.around(angle + (u * reach) / 2, top, lifted);
      const fold = b.fine ? (j % 2 ? 1 : -1) * 0.011 * t : 0;
      const slide = (u * width * (spread - 1) * t) / 2;
      const push = out * t + fold;
      const fall = length * t * (1 - point * Math.abs(u) * t * 0.5) - lift * t * t;
      return [
        start[0] + facing[1] * slide + facing[0] * push + wind[0] * t * t,
        start[1] - fall,
        start[2] - facing[0] * slide + facing[1] * push + wind[1] * t * t,
      ];
    });
  });
  b.smooth(() => {
    const last = border ? rows - 1 : rows;
    b.sheet(grid.slice(0, last + 1).reverse(), paint, lining);
    if (border) b.sheet(grid.slice(last).reverse(), border, lining);
  }, 45);
}

/** Đai lưng, nút thắt và hai đầu đai buông. `tails`: chiều dài đầu đai, 0 là không có. */
export function belt(
  b: Sculpt,
  k: Physique,
  o: { paint: Paint; y?: number; tall?: number; knot?: number; tails?: number; /** Đầu đai bung ra trước váy bao nhiêu. */ out?: number; wind?: P2; buckle?: Paint; rope?: boolean; lift?: number },
): void {
  const { paint, y = k.waist + 0.005, tall = 0.045, knot, tails = 0, out: push = 0.07, wind = [0, 0], buckle, lift = 0.014 } = o;
  const angles = turns(b.lod(12, 8));
  // Bản xa chỉ có một vòng: mép trên ép sát thân, cùng góc chia với `torso`, để nhìn từ trên xuống không thấy khe.
  const rows = b.fine ? ([[-1, -0.004], [-1, lift], [1, lift], [1, -0.004]] as const) : ([[-1, lift + 0.006], [1, -0.004]] as const);
  b.smooth(() => loft(b, rows.map(([up, by]) => angles.map((a) => k.around(a + b.lod(0, 22.5), y + (up * tall) / 2, by))), paint), 40);
  // Ở bản xa khóa đai nằm thấp hơn, không nhô khỏi mép trên của đai.
  if (buckle) b.smooth(() => patch(b, k.front, circle(0, y - b.lod(0, tall * 0.25), tall * b.lod(0.62, 0.5), 8), lift + 0.014, buckle));
  if (knot === undefined) return;
  const from = k.around(knot, y, lift + 0.012);
  const out = [Math.sin(knot * RAD), Math.cos(knot * RAD)] as const;
  if (b.fine) b.at({ x: from[0], y: from[1], z: from[2], ry: knot * RAD }, () => b.smooth(() => b.lathe([[0, -0.02], [0.02, -0.008], [0.02, 0.008], [0, 0.02]], b.lod(6, 4), paint, { rx: Math.PI / 2, sx: 1.15 }), 30));
  if (!tails) return;
  for (const s of [-1, 1]) {
    const end: P = [from[0] + out[1] * s * 0.035 + out[0] * push + wind[0], from[1] - tails * (s > 0 ? 1 : 0.82), from[2] - out[0] * s * 0.035 + out[1] * push + wind[1]];
    const middle = add(between(from, end, 0.5), [out[0] * 0.02 - wind[0] * 0.25, 0, out[1] * 0.02 - wind[1] * 0.25]);
    ribbon(b, b.fine ? [from, middle, end] : [from, end], [0.018, 0.03, 0.036], paint, { back: mix(paint, C.ink, 0.25), wide: [out[1], 0, -out[0]], soft: 1 });
  }
}

/** Hai vạt cổ chéo (vạt trái người đè lên vạt phải), áo lót và cổ áo sau gáy. `low`: cao độ chỗ hai vạt gặp nhau. */
export function lapels(b: Sculpt, k: Physique, o: { paint: Paint; under: Paint; low?: number; width?: number; end?: number; straight?: boolean }): void {
  const { paint, under, low = 0.585, width = 0.017, end = k.waist + 0.02, straight = false } = o;
  const side = k.around(90, 0.7)[0] * 0.8;
  const inner = (s: number, lift: number, tone: Paint, w: number, inset: number, to: readonly P[]): void =>
    band(b, k.front, [[s * (side - inset), 0.706, w], [s * (side * 0.86 - inset), 0.672, w], ...to], lift, tone);
  patch(b, k.front, [[-side, 0.7], [side, 0.7], [0.012, low], [-0.012, low]], 0.004, under);
  const deep = mix(under, C.ink, 0.12);
  if (straight) {
    for (const s of [-1, 1]) inner(s, 0.014, paint, width, 0, [[s * 0.02, low, width], [s * 0.018, end, width]]);
    return;
  }
  const cross = lerp(low, end, 0.45);
  if (b.fine) for (const s of [-1, 1]) inner(s, 0.009, deep, width * 0.7, width * 1.1, [[s * 0.004, low + 0.018, width * 0.7]]);
  inner(-1, 0.012, paint, width, 0, [[0.012, low, width]]);
  inner(1, 0.019, paint, width, 0, [[0, low, width], [-0.034, cross, width], [-0.055, end, width]]);
  if (!b.fine) return;
  const angles = Array.from({ length: 9 }, (_, i) => lerp(62, 298, i / 8));
  const rows = [[0.69, 0.016], [0.716, 0.012]].map(([y, lift]) => angles.map((a) => k.around(a, y!, lift!)));
  b.smooth(() => b.sheet(rows, paint, paint));
}

/** Dây đeo, khăn vắt, cà sa quấn quanh thân. `path`: [góc (độ), cao độ], đi vòng theo chiều nào cũng được. */
export function strap(b: Sculpt, k: Physique, path: readonly P2[], width: number, paint: Paint, lift = 0.016): void {
  const line = spline(path.map(([a, y]): P => [a, y, 0]), b.lod(3, 1));
  const points = line.map(([a, y]) => k.around(a, y, lift));
  // Mép dải cũng bám theo thân, rồi gập xuống da để có bề dày.
  const offsets = b.fine ? ([[1, 0], [1, lift], [0, lift], [-1, lift], [-1, 0]] as const) : ([[1, lift], [-1, lift]] as const);
  const rows = points.map((p, i): P[] => {
    const along = unit(sub(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!));
    const across = unit(cross(unit([p[0], 0, p[2]]), along));
    return offsets.map(([side, up]) => {
      const q = add(p, across, (side * width) / 2);
      return k.around(Math.atan2(q[0], q[2]) / RAD, q[1], up);
    });
  });
  b.smooth(() => {
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < offsets.length - 1; j++) {
        const quad = [rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j + 1]!, rows[i + 1]![j]!];
        // Bản xa không có mép gập nên phải hai mặt.
        if (b.fine) b.face(quad, paint);
        else b.flap(quad, paint);
      }
    }
  }, 50);
}

// ───────────── Tay ─────────────

export type Sleeve = {
  paint: Paint;
  lining?: Paint;
  /** Viền cổ tay. */
  cuff?: Paint;
  /** Nửa chiều cao miệng tay áo: bỏ trống là bó sát, 0,09 là rộng, 0,16 trở lên là tay áo thụng. */
  mouth?: number;
  /** Tay áo dài tới đâu: 0,2 áo cộc, 0,5 tới khuỷu (xắn), 1 tới cổ tay. */
  reach?: number;
};

export type Hold =
  /** Nắm quanh cán; `axis` chạy dọc cán về phía ngón cái. */
  | { kind: "grip"; axis: P }
  | { kind: "fist"; axis?: P }
  /** Xòe tay. `palm`: hướng lòng bàn tay. `fingers`: hướng ngón tay, bỏ trống là thẳng theo cẳng tay. `curl` khum, `spread` xòe. */
  | { kind: "open"; palm: P; fingers?: P; curl?: number; spread?: number }
  /** Hai ngón chỉ thẳng (kiếm chỉ). */
  | { kind: "point"; axis?: P; fingers?: P }
  | { kind: "none" };

export type ArmOptions = {
  /** Tâm nắm tay. */
  hand: P;
  skin: Paint;
  /** Hướng khuỷu chĩa ra; mặc định xuống dưới và ra ngoài. */
  elbow?: P;
  /** Dời khớp vai khi rướn. */
  shoulder?: P;
  /** Bỏ trống là tay trần. */
  sleeve?: Sleeve;
  /** Bao cổ tay, băng quấn cẳng tay. */
  bracer?: Paint;
  hold?: Hold;
  /** Bàn tay to nhỏ. */
  size?: number;
};

/** Khớp giữa của một chi hai đốt. Với không tới thì chi dài thêm vừa đủ. */
function joint(from: P, to: P, upper: number, lower: number, hint: P): P {
  const along = sub(to, from);
  const far = Math.hypot(...along);
  const k = Math.max(1, (far * 1.02) / (upper + lower));
  const [a, c] = [upper * k, lower * k];
  const axis = unit(along);
  const d = clamp((far * far + a * a - c * c) / (2 * Math.max(far, 1e-3)), -a, a);
  return add(add(from, axis, d), square(hint, axis), Math.sqrt(Math.max(0, a * a - d * d)));
}

/** Cánh tay: vai, khuỷu, cổ tay, bàn tay. */
export function arm(b: Sculpt, k: Physique, side: 1 | -1, o: ArmOptions): void {
  const { skin, sleeve, bracer, hold = { kind: "fist" }, size = k.female ? 0.86 : 1 } = o;
  const top = add([side * k.shoulder[0], k.shoulder[1], 0], o.shoulder ?? [0, 0, 0]);
  const elbow = joint(top, o.hand, 0.155, 0.17, o.elbow ?? [side * 0.7, -1, -0.35]);
  const forward = unit(sub(o.hand, elbow));
  const wrist = add(o.hand, forward, -0.03 * size);
  /** Điểm dọc cánh tay: 0 ở vai, 0,5 ở khuỷu, 1 ở cổ tay. */
  const along = (t: number): P => {
    const soft = 0.09;
    if (Math.abs(t - 0.5) < soft && b.fine) return between(between(top, elbow, 1 - soft), between(elbow, wrist, soft), (t - 0.5 + soft) / (2 * soft));
    return t <= 0.5 ? between(top, elbow, t * 2) : between(elbow, wrist, t * 2 - 1);
  };
  /** Như `along` nhưng cổ tay chìm hẳn vào bàn tay, không lộ ruột ống. */
  const inside = (t: number): P => (t < 1 ? along(t) : add(wrist, forward, 0.012 * size));
  const reach = sleeve ? (sleeve.reach ?? 1) : 0;
  const mouth = sleeve?.mouth ?? 0;
  const loose = mouth > k.limb * 1.3;
  const bare = (t: number): number => {
    const r = k.limb;
    return t < 0.5 ? lerp(r * 1.02, r * 0.8, t * 2) + r * 0.14 * bell(t - 0.22, 0.12) : lerp(r * 0.82, r * 0.56, t * 2 - 1) + r * 0.13 * bell(t - 0.62, 0.1);
  };
  const shown = loose ? Math.max(0.5, reach - 0.25) : Math.max(0, reach - 0.06);
  if (shown < (b.fine ? 0.97 : 0.8)) {
    const stops = (b.fine ? [0, 0.1, 0.22, 0.36, 0.45, 0.55, 0.66, 0.82, 1] : [0, 0.5, 1]).filter((t) => t > shown + 0.03);
    const list = [shown, ...stops];
    b.smooth(() => sweep(b, [...(shown ? [] : [add(along(0), [-side * 0.03, 0.01, 0])]), ...list.map(inside)], [...(shown ? [] : [[k.limb * 0.7, k.limb * 0.7] as P2]), ...list.map((t): P2 => [bare(t), bare(t)])], [0, 0, 1], b.lod(7, 5), b.fine || !bracer ? skin : (i) => (i >= list.length - 2 ? bracer : skin), "none"), 70);
  }
  if (sleeve) drawSleeve(b, side, sleeve, along, bare, reach, loose ? mouth : 0);
  if (bracer && b.fine) {
    const stops = [[0.62, 0.9], [0.64, 1.3], [0.94, 1.3], [0.96, 0.9]] as const;
    b.smooth(() => sweep(b, stops.map(([t]) => along(t)), stops.map(([t, grow]): P2 => [bare(t) * grow, bare(t) * grow]), [0, 0, 1], 7, bracer, "none"), 40);
  }
  drawHand(b, side, o.hand, wrist, forward, hold, skin, size * (0.7 + 0.3 * (k.limb / (k.female ? 0.034 : 0.043))));
}

function drawSleeve(b: Sculpt, side: 1 | -1, sleeve: Sleeve, along: (t: number) => P, bare: (t: number) => number, reach: number, mouth: number): void {
  const { paint, cuff, lining = mix(paint, C.ink, 0.4) } = sleeve;
  const sides = b.lod(8, 5);
  const stops = (b.fine ? (mouth ? [0, 0.14, 0.36, 0.5, 0.62, 0.8] : [0, 0.14, 0.4, 0.58, 0.8]) : [0, 0.5]).filter((t) => t < reach - 0.05);
  const trim = cuff ? [Math.max(0.1, reach - (mouth ? 0.1 : 0.12))] : [];
  const list = [...stops.filter((t) => t < (trim[0] ?? 2) - 0.03), ...trim, reach];
  const ring = (t: number, shrink = 1): P[] => {
    const at = along(t);
    const axis = unit(sub(along(Math.min(1, t + 0.06)), along(Math.max(0, t - 0.06))));
    // Vải rủ theo trọng lực; khi cẳng tay dựng đứng thì rủ về phía ngoài thân.
    const down = square([side * 0.25, -1, -0.12], axis);
    const across = cross(axis, down);
    const open = mouth ? smoothstep(0.3, 1, t) ** 0.8 : 0;
    const r = bare(t) * (mouth ? 1.3 : 1.24) * (t < 0.05 ? 0.84 : 1) + (b.fine && !mouth && t > 0.4 && t < 0.6 ? 0.004 : 0);
    const [high, drop, wide] = [r, lerp(r, mouth * 2 - r, open), lerp(r, Math.max(r, mouth * 0.5), open)];
    return Array.from({ length: sides }, (_, j): P => {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return add(add(at, down, (c > 0 ? drop * c ** 0.85 : high * c) * shrink), across, s * wide * shrink);
    });
  };
  // Chỏm vai tròn, chìm vào thân.
  const first = list[0]!;
  const root = ring(first).map((p) => between(add(along(first), [-side * 0.04, 0.004, 0]), p, 0.6));
  const outer = [...(b.fine ? [root] : []), ...list.map((t) => ring(t))];
  const shade = mix(paint, C.chamDark, 0.14);
  b.smooth(() => loft(b, outer, (i, j) => (trim.length && i === outer.length - 2 ? cuff! : b.fine && mouth && j % 3 === 1 && i > 3 ? shade : paint), "start"), 48);
  if (!b.fine) return lid(b, outer.at(-1)!, mouth ? lining : (cuff ?? paint));
  // Ống tay hẹp chỉ cần vành vải ôm cổ tay; ống rộng mới thấy lòng tay áo.
  if (!mouth) return loft(b, [outer.at(-1)!, ring(reach, 0.58)], cuff ?? paint, "none");
  loft(b, [outer.at(-1)!, ring(reach, 0.9), ring(Math.max(0.5, reach - 0.2), 0.62)], (i) => (i ? lining : (cuff ?? paint)), "end");
}

/** Một ngón: ba mặt nối thuôn. */
function finger(b: Sculpt, from: P, dir: P, bendTo: P, length: number, r: number, skin: Paint): void {
  const middle = add(from, dir, length * 0.5);
  const end = add(add(from, dir, length * 0.96), bendTo, length * 0.16);
  sweep(b, [from, middle, end], [[r, r], [r * 0.95, r * 0.95], [r * 0.62, r * 0.62]], cross(dir, bendTo), 4, skin, "end");
}

function drawHand(b: Sculpt, side: 1 | -1, at: P, wrist: P, forward: P, hold: Hold, skin: Paint, s: number): void {
  if (hold.kind === "none") return;
  if (hold.kind === "open") {
    const fingers = unit(hold.fingers ?? forward);
    const palm = square(hold.palm, fingers);
    const { curl = 0.25, spread = 0.25 } = hold;
    // Ngang bàn tay, về phía ngón cái.
    const thumb = scale(cross(palm, fingers), side);
    const knuckle = add(at, fingers, 0.012 * s);
    if (!b.fine) {
      sweep(b, [wrist, at, add(add(at, fingers, 0.055 * s), palm, curl * 0.03 * s)], [[0.018 * s, 0.014 * s], [0.03 * s, 0.014 * s], [0.018 * s, 0.006 * s]], thumb, 4, skin, "end");
      return;
    }
    b.smooth(() => {
      sweep(b, [add(wrist, forward, -0.004), between(wrist, at, 0.55), at, knuckle], [[0.0175 * s, 0.0155 * s], [0.0235 * s, 0.0145 * s], [0.0285 * s, 0.0125 * s], [0.027 * s, 0.0095 * s]], thumb, 6, skin, "end");
      [0.041, 0.047, 0.043, 0.034].forEach((length, i) => {
        const offset = (1.5 - i) * 0.0138 * s;
        const root = add(knuckle, thumb, offset);
        finger(b, add(root, fingers, -0.006 * s), unit(add(add(fingers, thumb, (1.5 - i) * 0.2 * spread), palm, curl * 0.4)), palm, length * s, 0.0075 * s, skin);
      });
      finger(b, add(add(at, thumb, 0.018 * s), fingers, -0.02 * s), unit(add(add(fingers, thumb, 0.9), palm, 0.35 + curl * 0.3)), palm, 0.042 * s, 0.009 * s, skin);
    }, 60);
    return;
  }
  const axis = square(hold.axis ?? [side * -0.35, 1, 0.1], forward);
  const out = cross(axis, forward);
  const tall = 0.031 * s;
  // Bốn ngón cuộn lại: mỗi ngón một gờ.
  const levels = b.fine ? [-1, -0.78, -0.5, -0.25, 0, 0.25, 0.5, 0.78, 1] : [-1, 1];
  const ring = (u: number, i: number): P[] => {
    const pinch = b.fine ? (i % 2 ? 1 : i === 0 || i === 8 ? 0.72 : 0.86) : 0.92;
    const count = b.lod(6, 4);
    return Array.from({ length: count }, (_, j): P => {
      const a = (j / count) * Math.PI * 2;
      const c = Math.cos(a);
      // Mu bàn tay phía sau không có gờ ngón.
      const k = c > -0.1 ? pinch : Math.max(pinch, 0.88);
      // Thế kiếm chỉ: hai ngón trên duỗi thẳng nên nửa trên chỉ còn mu bàn tay.
      const reach = hold.kind === "point" && u > 0.05 && c > 0 ? 0.2 : 1;
      return add(add(add(at, axis, u * tall), forward, c * 0.031 * s * k * reach), out, Math.sin(a) * 0.026 * s * k);
    });
  };
  const rows = hold.kind === "point" && b.fine ? [-1, -0.78, -0.5, -0.25, 0, 0.1, 1] : levels;
  b.smooth(() => loft(b, rows.map((u, i) => ring(u, u > 0.9 ? 8 : i)), skin, "both"), 38);
  if (b.fine) {
    b.smooth(() => {
      const start = add(add(at, axis, tall * 0.5), forward, -0.018 * s);
      const over = scale(out, -side);
      if (hold.kind === "point") finger(b, start, unit(add(forward, over, 0.5)), axis, 0.036 * s, 0.0095 * s, skin);
      else finger(b, add(start, over, 0.018 * s), unit(add(add(forward, over, 0.25), axis, 0.35)), scale(over, -1), 0.046 * s, 0.0095 * s, skin);
    }, 60);
  }
  if (hold.kind === "point") {
    const dir = unit(hold.fingers ?? forward);
    b.smooth(() => {
      for (const u of b.fine ? [0.3, 0.78] : [0.55]) finger(b, add(at, axis, u * tall), dir, scale(axis, -1), 0.085 * s, (b.fine ? 0.0085 : 0.014) * s, skin);
    }, 60);
  }
}

// ───────────── Chân ─────────────

export type Boot = {
  kind: "boot" | "shoe" | "sandal" | "bare";
  paint: Paint;
  sole?: Paint;
  /** Viền miệng ủng. */
  cuff?: Paint;
  /** Mũi giày hếch. */
  toe?: number;
};

/**
 * Chân từ hông tới bàn chân. `foot`: cổ chân chiếu xuống đế (gót hơi lùi sau điểm này). `turn`: mũi chân xoay ra,
 * `tiptoe`: góc nhón gót, `knee`: hướng gối chĩa ra (mặc định trước mặt), `wraps`: màu xà cạp quấn ống chân.
 */
export function leg(
  b: Sculpt,
  k: Physique,
  side: 1 | -1,
  o: { foot: P; pants: Paint; boot: Boot; skin?: Paint; turn?: number; tiptoe?: number; knee?: P; hip?: P; wraps?: Paint; /** Ống quần dài tới đâu: 1 tới cổ chân, 0,55 quá gối (quần cộc, xắn). */ cut?: number; baggy?: number; /** Phần đùi khuất dưới áo dài, bỏ không vẽ: 0,5 là từ gối. */ from?: number },
): void {
  const { foot, pants, boot, skin = C.skin, turn = side * 0.25, tiptoe = 0, wraps, cut = 1, baggy = 1, from = 0 } = o;
  const hip = o.hip ?? [side * k.around(90, k.waist - 0.06)[0] * 0.5, k.waist - 0.05, 0];
  // Cổ chân đi theo bàn chân khi nhón gót (xoay quanh mũi chân) và khi xoay mũi chân ra ngoài.
  const heel = 0.06 + Math.sin(tiptoe) * 0.05 - Math.cos(tiptoe) * 0.06;
  const ankle = add(foot, [Math.sin(turn) * heel, Math.cos(tiptoe) * 0.05 + Math.sin(tiptoe) * 0.06, Math.cos(turn) * heel]);
  const knee = joint(hip, ankle, 0.185, 0.185, o.knee ?? [side * 0.25, 0.1, 1]);
  const along = (t: number): P => (t <= 0.5 ? between(hip, knee, t * 2) : between(knee, ankle, t * 2 - 1));
  const limb = k.limb * 1.05;
  const cloth = (t: number): number => (t < 0.5 ? lerp(limb * 1.45, limb * 1.18, t * 2) : lerp(limb * 1.18, limb * 0.98, t * 2 - 1)) * baggy;
  const calf = (t: number): number => (t < 0.5 ? limb * 1.05 : lerp(limb * 0.95, limb * 0.6, t * 2 - 1) + limb * 0.14 * bell(t - 0.65, 0.1));
  const tall = boot.kind === "boot" ? 0.7 : wraps ? 0.62 : 1;
  const end = Math.min(cut, tall + 0.03);
  const sides = b.lod(7, 4);
  const tube = (stops: readonly number[], radius: (t: number, i: number) => number, paint: Tone, caps: Caps = "none"): void =>
    b.smooth(() => sweep(b, stops.map(along), stops.map((t, i): P2 => [radius(t, i), radius(t, i)]), [1, 0, 0], sides, paint, caps), 60);
  const cloths = [from, ...(b.fine ? [0.22, 0.42, 0.5, 0.58, 0.8] : [0.5]).filter((t) => t > from + 0.03 && t < end - 0.06)];
  tube([...cloths, ...(b.fine ? [end - 0.03] : []), end], (t, i) => (b.fine && i > cloths.length ? cloth(t) * 0.8 : cloth(t) * (end < 0.8 || cut < 1 ? 1.06 : 1)), pants, (from > 0 || baggy > 1.1 || foot[1] > 0.15) ? (cut < 0.9 ? "both" : "start") : cut < 0.9 ? "end" : "none");
  if (cut < 0.9) tube([cut - 0.04, ...(b.fine ? [0.65, 0.8] : []).filter((t) => t > cut), 1], calf, skin);
  if (wraps) tube(b.fine ? [0.6, 0.63, 0.79, 0.95, 1] : [0.6, 1], (t, i) => calf(t) * (i ? 1.25 : 1), (i) => (i % 2 ? mix(wraps, C.ink, 0.14) : wraps));
  b.at({ x: foot[0], y: foot[1], z: foot[2], ry: turn }, () => {
    // Nhón gót thì xoay quanh mũi chân.
    b.at({ z: 0.06, rx: tiptoe }, () => b.at({ z: -0.06 }, () => shoe(b, boot, skin, limb / 0.045)));
  });
  if (boot.kind === "boot") {
    tube(b.fine ? [0.68, 0.72, 0.86, 1] : [0.68, 1], (t) => lerp(limb * 1.12, limb * 0.82, (t - 0.68) / 0.32), (i) => (i === 0 && b.fine ? (boot.cuff ?? boot.paint) : boot.paint), tiptoe > 0.5 && foot[1] > 0.15 ? "end" : "none");
  }
}

function shoe(b: Sculpt, boot: Boot, skin: Paint, s: number): void {
  const { paint, sole = boot.kind === "bare" ? skin : C.paper3, toe = 0.35 } = boot;
  const open = boot.kind === "sandal" || boot.kind === "bare";
  const upper = open ? skin : paint;
  // [z, nửa bề rộng, chiều cao, đế nhấc lên]
  const cuts = b.fine
    ? [[-0.04, 0.016, 0.034, 0.004], [-0.03, 0.026, 0.056, 0], [0.005, 0.028, 0.062, 0], [0.04, 0.032, 0.044, 0], [0.072, 0.03, 0.032, 0.002], [0.1, 0.013, 0.024, 0.008 + toe * 0.02]]
    : boot.kind === "bare" ? [[-0.035, 0.026, 0.055, 0], [0.1, 0.02, 0.026, 0.006]] : [[-0.04, 0.026, 0.057, -0.002], [0.106, 0.02, 0.03, -0.002]];
  const rings = cuts.map(([z, w, h, up]): P[] => {
    const [x, y] = [w! * s, up!];
    if (!b.fine) return [[x * 0.7, y + h!, z!], [-x * 0.7, y + h!, z!], [-x, y, z!], [x, y, z!]];
    return [[x * 0.6, y + h!, z!], [-x * 0.6, y + h!, z!], [-x, y + h! * 0.45, z!], [-x, y, z!], [x, y, z!], [x, y + h! * 0.45, z!]];
  });
  b.smooth(() => loft(b, rings, (_, j) => (b.fine && j === 3 ? sole : upper), "both"), 50);
  if (!b.fine) return;
  if (boot.kind !== "bare") {
    b.plate([[0.029, -0.04], [0.035, 0.05], [0.013, 0.106], [-0.013, 0.106], [-0.035, 0.05], [-0.029, -0.04]].map(([x, z]): P2 => [x! * s, -z!]), 0.012, sole, { y: 0.004, rx: -Math.PI / 2 });
  }
  if (boot.kind === "sandal") {
    for (const [z, y] of [[0.035, 0.049], [0.008, 0.066]] as const) ribbon(b, [[-0.033 * s, 0.006, z], [-0.021 * s, y, z], [0.021 * s, y, z], [0.033 * s, 0.006, z]], 0.014, paint, { wide: [0, 0, 1], soft: 1 });
  }
}

// ───────────── Đầu và mặt ─────────────

export type Face = {
  skin: Paint;
  /** Hàm: 0,8 thon, 1 thường, 1,2 vuông. */
  jaw?: number;
  /** Má: 0 hóp, 1 thường, 2 phính. */
  cheek?: number;
  /** Bề rộng cả đầu, 1 là thường. */
  wide?: number;
  nose?: { size?: number; wide?: number; hook?: number };
  eyes?: {
    /** 1 mở thường, 1,3 mở to, 0,45 híp. */
    open?: number;
    size?: number;
    /** Đuôi mắt xếch lên (+) hay rủ xuống (-), độ. */
    tilt?: number;
    iris?: Paint;
    /** Nhắm: `calm` mi cong xuống, `smile` cong lên vì cười. Một mắt thì ghi tên bên: `wink`. */
    shut?: "calm" | "smile" | "wink";
    /** Liếc: -1 sang phải người, 1 sang trái người. */
    look?: number;
  };
  brow?: {
    paint: Paint;
    thick?: number;
    /** Nhíu (+) hay hiền (-), độ. */
    tilt?: number;
    /** Nhướn lên. */
    raise?: number;
    long?: number;
    /** Lông mày dài rủ của người già. */
    droop?: number;
  } | null;
  mouth?: {
    paint?: Paint;
    /** -1 mếu, 0 ngang, 1 cười. */
    smile?: number;
    wide?: number;
    /** Há miệng: 0 tới 1; `teeth` là nhe răng. */
    open?: number;
    teeth?: boolean;
    /** Nhếch một bên: 1 là mép trái người. */
    smirk?: number;
    /** Môi có màu, dành cho nữ. */
    lips?: Paint;
  };
  blush?: Paint;
  /** 0 trẻ, 0,5 trung niên, 1 già: nếp nhăn rất nhẹ. */
  age?: number;
  /** Mi cong của nữ. */
  lashes?: boolean;
  /** Phấn mắt. */
  shadow?: Paint;
  /** Dái tai dài của nhà sư. */
  lobe?: number;
};

export type Head = {
  face: Face;
  /** Cao độ mắt. */
  eye: number;
  front: Surface;
  around: Surface;
  /** Nửa bề ngang ở cao độ y. */
  half: (y: number) => number;
};

/**
 * Khuôn đầu, đơn vị là chiều cao đầu: cằm y = 0, đỉnh y = 1. Tỉ lệ nhân vật hoạt hình: mặt tròn, mắt to nằm dưới giữa
 * mặt, mũi chỉ là một nút nhỏ. Chỗ lồi lõm giữ rất nông, vì hốc mắt sâu và sống mũi cao làm mặt trông như mặt nạ.
 */
export function makeHead(face: Face): Head {
  const { cheek = 1, wide = 1 } = face;
  const jaw = lerp(1, face.jaw ?? 1, 0.75);
  const { size: nose = 1, wide: nostril = 1, hook = 0 } = face.nose ?? {};
  const table = curve([
    [0, 0.13, 0.3, 0.02], [0.035, 0.2, 0.345, 0.05], [0.09, 0.268, 0.37, 0.1], [0.17, 0.333, 0.383, 0.19], [0.26, 0.376, 0.39, 0.28],
    [0.37, 0.4, 0.394, 0.37], [0.5, 0.407, 0.394, 0.43], [0.62, 0.404, 0.398, 0.45], [0.75, 0.386, 0.386, 0.44], [0.85, 0.335, 0.335, 0.385],
    [0.93, 0.243, 0.245, 0.285], [0.98, 0.13, 0.13, 0.16], [1, 0, 0, 0],
  ]);
  const slice: Slice = (y, c) => table(y, c) * (c === 1 ? wide * lerp(jaw, 1, smoothstep(0.12, 0.5, y)) : 1);
  const bump = (x: number, y: number): number => {
    const a = Math.abs(x);
    return (
      0.066 * nose * bell(x, 0.039 * nostril) * bell(y - 0.285, y > 0.285 ? 0.055 : 0.032) +
      (0.01 * nose + hook * 0.018) * bell(x, 0.032) * bell(y - 0.37, 0.06) -
      0.006 * bell(a - 0.17, 0.09) * bell(y - 0.42, 0.09) +
      (cheek - 0.7) * 0.026 * bell(a - 0.23, 0.11) * bell(y - 0.22, 0.1) +
      0.014 * bell(x, 0.09) * bell(y - 0.05, 0.05)
    );
  };
  return { face, eye: 0.405, half: (y) => slice(y, 1), ...surfaces(slice, 2.35, bump) };
}

/** Đặt hệ trục đầu. `turn` xoay sang trái người, `nod` cúi, `tip` nghiêng sang trái người; `s` phóng to đầu (trẻ con 1,15). */
export function atHead(b: Sculpt, o: { turn?: number; nod?: number; tip?: number; s?: number; move?: P }, draw: () => void): void {
  const { turn = 0, nod = 0, tip = 0, s = 1, move = [0, 0, 0] } = o;
  b.at({ x: move[0], y: 0.69 + move[1], z: 0.006 + move[2], rx: nod, ry: turn, rz: -tip, s: 0.31 * s }, draw);
}

const circle = (x: number, y: number, r: number, n: number, squash = 1): P2[] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r * squash]);

/** Nét vẽ trên mặt: như `band` nhưng không có thành, vì nét nằm sát da. */
function stroke(b: Sculpt, h: Head, path: readonly P[], lift: number, paint: Paint): void {
  const edge = path.map(([x, y, w], i): [P, P] => {
    const [from, to] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const [nx, ny] = [(-(to[1] - from[1]) / l) * w, ((to[0] - from[0]) / l) * w];
    return [h.front(x - nx, y - ny, lift), h.front(x + nx, y + ny, lift)];
  });
  for (let i = 0; i < edge.length - 1; i++) {
    const quad: P[] = [edge[i]![0], edge[i + 1]![0], edge[i + 1]![1], edge[i]![1]];


    b.face(quad, paint);
  }
}

/** Cả cái đầu không tóc: sọ, tai, mũi, mắt, lông mày, miệng. `scalp`: vẽ cả đỉnh và gáy (đầu trọc, hoặc tóc thưa). */
export function face(b: Sculpt, h: Head, o: { scalp?: boolean; ears?: boolean } = {}): void {
  b.dome([0, 0.34, -0.72], 0.92, () => drawFace(b, h, o));
  if (o.ears ?? true) b.dome([0, 0.34, -0.72], 0.35, () => [-1, 1].forEach((s) => ear(b, h, s)));
}

function drawFace(b: Sculpt, h: Head, { scalp = false }: { scalp?: boolean }): void {
  const { skin } = h.face;
  const front = b.fine ? [0, 0.1, 0.22, 0.37, 0.56, 0.79] : [0, 0.5];
  const back = b.fine ? [90, 124, 160, 200, 236, 270] : scalp ? [90, 135, 180, 225, 270] : [90, 150, 210, 270];
  const columns: { t?: number; a?: number }[] = [...front.map((t) => ({ t })), ...back.map((a) => ({ a })), ...front.slice(1).reverse().map((t) => ({ t: -t }))];
  const rows = b.fine ? [0, 0.035, 0.09, 0.16, 0.22, 0.255, 0.285, 0.32, 0.38, 0.47, 0.57, 0.67, 0.76, 0.86, 0.95, 0.99] : scalp ? [0, 0.14, 0.35, 0.6, 0.82, 0.96] : [0, 0.14, 0.35, 0.6, 0.9];
  const ring = (y: number): P[] => columns.map(({ t, a }) => (t === undefined ? h.around(a!, y) : h.front(t * h.half(y), y)));
  const rings = rows.map(ring);
  const sides = columns.length;
  const half = front.length + back.length / 2 - 0.5;
  b.smooth(() => {
    for (let i = 0; i < rings.length - 1; i++) {
      if (!scalp && rows[i]! > 0.87) break;
      for (let j = 0; j < sides; j++) {
        // Phần khuất dưới tóc.
        if (!scalp && rows[i]! > 0.13 && Math.abs(j + 0.5 - half) < back.length / 2 - 1) continue;
        // Trên chân tóc chỉ cần phần trán, phòng khi tóc hói cao.
        if (!scalp && b.fine && rows[i]! > 0.84 && Math.min(j, sides - 1 - j) > 3) continue;
        const n = (j + 1) % sides;
        b.face([rings[i]![j]!, rings[i]![n]!, rings[i + 1]![n]!, rings[i + 1]![j]!], skin);
      }
    }
    if (scalp) rings.at(-1)!.forEach((p, j, list) => b.face([p, list[(j + 1) % sides]!, [0, 1, -0.01]], skin));
    const under: P = [0, 0.02, 0.05];
    rings[0]!.forEach((p, j, list) => b.face([list[(j + 1) % sides]!, p, under], skin));
  }, 75);
  for (const s of [-1, 1] as const) eye(b, h, s);
  mouth(b, h);
  if (!b.fine) return;
  const { age = 0, blush } = h.face;
  const line = mix(skin, "#b5563a", 0.34);
  // Một nét nhỏ dưới chóp mũi, đủ để nhận ra mũi.
  const wing = 0.026 * (h.face.nose?.wide ?? 1);
  stroke(b, h, [[-wing, 0.263, 0.0025], [0, 0.251, 0.007], [wing, 0.263, 0.0025]], 0.007, mix(skin, "#b0482e", 0.55));
  for (const s of [-1, 1]) {
    if (blush) for (const [r, k, lift] of [[0.07, 0.34, 0.004], [0.045, 0.62, 0.0065]] as const) patch(b, h.front, circle(s * 0.255, 0.26, r, 8, 0.66), lift, mix(skin, blush, k));
    if (age > 0.6) {
      stroke(b, h, [[s * 0.1, 0.235, 0.002], [s * 0.128, 0.205, 0.0045], [s * 0.132, 0.17, 0.002]].map(([x, y, w]): P => [x!, y!, w!]), 0.005, line);
      stroke(b, h, [[s * 0.11, 0.3, 0.0015], [s * 0.17, 0.288, 0.004], [s * 0.225, 0.302, 0.0015]], 0.006, line);
    }
  }
  if (age > 0.6) stroke(b, h, [[-0.13, 0.708, 0.002], [0, 0.698, 0.0045], [0.13, 0.708, 0.002]], 0.005, line);
}

function ear(b: Sculpt, h: Head, s: number): void {
  const { skin, lobe = 0 } = h.face;
  const x = h.half(0.41);
  const outline: P2[] = b.fine
    ? [[0.02, 0.5], [-0.04, 0.515], [-0.084, 0.475], [-0.08, 0.4], [-0.05, 0.33], [-0.015, 0.29 - lobe * 0.08], [0.02, 0.32 - lobe * 0.06]]
    : [[0.02, 0.5], [-0.07, 0.49], [-0.03, 0.3 - lobe * 0.08]];
  const rim = outline.map(([z, y]): P => [s * (x + 0.02 - z * 0.34), y, z]);
  const root = outline.map(([z, y]): P => [s * (x - 0.05), lerp(y, 0.41, 0.25), z * 0.7 + 0.01]);
  const dent: P = [s * (x + 0.016), 0.42, -0.02];
  b.smooth(() => {
    outline.forEach((_, i) => {
      const n = (i + 1) % outline.length;
      const quad: P[] = [root[i]!, root[n]!, rim[n]!, rim[i]!];
      b.face(s < 0 ? quad : quad.reverse(), skin);
      const inner: P[] = [rim[i]!, rim[n]!, dent];
      b.face(s < 0 ? inner : inner.reverse(), b.fine ? mix(skin, "#c8664a", 0.22) : skin);
    });
  }, 40);
}

const IRIS = "#7d4c34";

function eye(b: Sculpt, h: Head, s: 1 | -1): void {
  const { eyes = {}, brow, lashes = false, shadow, skin } = h.face;
  const { open = 1, size = 1, tilt = lashes ? 6 : 2, iris = IRIS, look = 0 } = eyes;
  const shut = eyes.shut === "wink" ? (s > 0 ? "smile" : undefined) : eyes.shut;
  // Mắt híp vẫn phải thấy con ngươi, nên độ mở chỉ ăn một phần vào chiều cao.
  const scale = lerp(1, size, 0.6);
  const wide = 0.093 * scale;
  const tall = Math.min(0.118, 0.096 * scale * (0.34 + 0.66 * open) * (lashes ? 1 : 0.92));
  const lean = tilt * 0.75 * RAD;
  const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
  /** Tọa độ trong mắt: u từ -1 (khóe trong) tới 1 (đuôi mắt), v là cao độ. */
  const at = (u: number, v: number): P2 => [s * (0.174 + u * wide * cos - v * sin), h.eye + u * wide * sin + v * cos];
  const top = (u: number): number => tall * (1 - Math.abs(u) ** 2.5) ** 0.55 * (1 + u * 0.06);
  const bottom = (u: number): number => -tall * 0.88 * (1 - Math.abs(u) ** 2.3) ** 0.62;
  const ink = C.ink;
  if (brow) {
    const { paint, tilt: frown = 4, raise = 0, long = 1, droop = 0 } = brow;
    const thick = lerp(1, brow.thick ?? 1, 0.75);
    const slope = Math.tan(frown * 0.85 * RAD);
    const base = Math.max(0.575, h.eye + tall + 0.07) + raise * 0.03;
    const path = ([[0.078, -0.004, 0.011], [0.135, 0.01, 0.0165], [0.2, 0.013, 0.014], [0.2 + 0.07 * long, -0.006, 0.004]] as const).map(
      ([x, y, w]): P => [s * x, base + y + slope * (x - 0.16), w * thick],
    );
    // Lông mày bạc trên da sáng thì chìm mất, nên pha sẫm lại.
    const tone = (h.face.age ?? 0) > 0.6 ? mix(paint, "#8c7862", 0.38) : mix(paint, skin, 0.1);
    if (!b.fine) b.face(s > 0 ? quad(h, path) : quad(h, path).reverse(), paint);
    else if (thick > 1.15) band(b, h.front, path, 0.018 * thick, tone);
    else stroke(b, h, path, 0.012, tone);
    if (droop) {
      const from = h.front(s * 0.25, base + slope * 0.07, 0.015);
      lock(b, [from, add(from, [s * 0.07, 0.015, 0.01]), add(from, [s * 0.11, -0.1 * droop, -0.01]), add(from, [s * 0.12, -0.3 * droop, 0])], 0.03, paint, { thick: 0.016, wide: [0, 1, 0], soft: b.lod(2, 1), sides: 4 });
    }
  }
  if (shut) {
    const bow = shut === "calm" ? -1 : 1;
    const rise = (u: number): number => bow * (0.05 * (1 - u * u) - 0.022) * scale;
    const arc = (b.fine ? [-1, -0.55, 0, 0.55, 1] : [-1, 0, 1]).map((u): P => [...at(u, rise(u)), Math.abs(u) === 1 ? 0.005 : 0.0125]);
    stroke(b, h, arc, b.fine ? 0.012 : 0.02, ink);
    if (lashes && b.fine) for (const u of [0.55, 0.95]) stroke(b, h, [[...at(u, rise(u)), 0.006], [...at(u + 0.3, rise(u) - 0.03), 0.001]], 0.012, ink);
    return;
  }
  if (!b.fine) {
    const points = [at(-0.6, -tall * 0.85), at(0.6, -tall * 0.85), at(0.74, tall * 1.05), at(-0.66, tall * 1.05)].map(([x, y]) => h.front(x, y, 0.03));
    b.face(s > 0 ? points : points.reverse(), ink);
    return;
  }
  if (shadow) patch(b, h.front, [-1.05, -0.55, 0, 0.55, 1.3].map((u) => at(u, Math.max(0, top(clamp(u, -1, 1))) + 0.026)).concat([0.9, 0, -0.9].map((u) => at(u, 0))), 0.005, mix(skin, shadow, 0.7));
  const stops = [-0.78, -0.35, 0.1, 0.5, 0.84];
  patch(b, h.front, [at(-1, 0), ...stops.map((u) => at(u, top(u))), at(1, 0), ...[0.7, 0, -0.7].map((u) => at(u, bottom(u)))], 0.009, "~#fdf7ec");
  // Tròng đen to, cao gần kín mắt, bị hai mi che một phần.
  const gaze = s * look * 0.3 - 0.04;
  const ball = (k: number, n: number, up = 0): P2[] =>
    circle(0, 0, 1, n).map(([x, y]) => {
      const u = clamp(gaze + (x * k * 0.067 * scale) / wide, -0.95, 0.95);
      return at(u, clamp(y * k * 0.088 * scale + up - 0.002, bottom(u), top(u)));
    });
  patch(b, h.front, ball(1, 10), 0.0125, mix(iris, ink, 0.62));
  patch(b, h.front, ball(0.76, 9, -0.014 * scale), 0.0155, iris);
  patch(b, h.front, ball(0.5, 7, 0.006 * scale), 0.0185, ink);
  const [gx, gy] = at(gaze, 0);
  patch(b, h.front, circle(gx - 0.024 * scale, gy + Math.min(0.036 * scale, tall * 0.42), 0.023 * scale, 7, Math.min(1.15, tall / 0.07)), 0.022, "!#fffdf6");
  patch(b, h.front, circle(gx + 0.022 * scale, gy - Math.min(0.036 * scale, tall * 0.45), 0.011 * scale, 5), 0.022, "!#fff3dc");
  // Mi trên là nét đậm nhất của mặt, mi dưới chỉ là một vệt da sẫm.
  const upper = ([[-1.03, 0.005], [-0.82, 0.01], [-0.4, 0.0135], [0.15, 0.015], [0.62, 0.0165], [1.03, lashes ? 0.014 : 0.008]] as const).map(([u, w]): P => [...at(u, Math.abs(u) > 1 ? 0 : top(u)), w]);
  if (lashes) upper.push([...at(1.36, 0.034), 0.0015]);
  stroke(b, h, upper, 0.024, mix(ink, "#5a2c1e", 0.2));
  stroke(b, h, [-0.6, 0.15, 0.85].map((u, i): P => [...at(u, bottom(u)), [0.0015, 0.004, 0.003][i]!]), 0.0135, mix(skin, "#7a3422", 0.5));
}

/** Bốn góc của dải lông mày, cho bản nhẹ. */
function quad(h: Head, path: readonly P[]): P[] {
  const [a, c] = [path[0]!, path.at(-1)!];
  return [[a[0], a[1] - 0.02], [c[0], c[1] - 0.02], [c[0], c[1] + 0.025], [a[0], a[1] + 0.03]].map(([x, y]) => h.front(x!, y!, 0.03));
}

function mouth(b: Sculpt, h: Head): void {
  const { mouth: m = {}, skin } = h.face;
  const { smile = 0.25, wide = 1, open = 0, teeth = false, smirk = 0, lips, paint = mix(skin, "#8a3020", 0.78) } = m;
  const [x, y] = [0.08 * lerp(1, wide, 0.8), 0.17];
  const edge = (s: number): number => y + smile * 0.032 + (s * smirk > 0 ? Math.abs(smirk) * 0.02 : 0);
  if (!b.fine) {
    if (open || teeth || lips) patch(b, h.front, [[-x, edge(-1)], [0, y - 0.035], [x, edge(1)], [0, y + 0.02]], 0.02, lips ?? (teeth ? C.paper : paint));
    return;
  }
  const dip = y - smile * 0.012;
  if (open || teeth) {
    const drop = teeth && !open ? 0.042 : 0.034 + open * 0.062;
    const top = (u: number): number => dip + 0.01 + (edge(u) - dip - 0.004) * u * u;
    const low = (u: number, k = 1): number => top(u) - drop * k * (1 - Math.abs(u) ** 2.2) ** 0.62;
    const shape = (k: number, grow = 0): P2[] => [
      [-x - grow, top(-1)], ...[-0.72, 0, 0.72].map((u): P2 => [u * (x + grow), low(u, k) - grow]), [x + grow, top(1)], ...[0.5, -0.5].map((u): P2 => [u * x, top(u) + grow]),
    ];
    patch(b, h.front, shape(1, 0.008), 0.009, paint);
    patch(b, h.front, shape(1), 0.0125, teeth ? "~#fdf7ec" : "~#8e2f2a");
    if (!teeth) {
      if (open > 0.3) patch(b, h.front, circle(0, low(0, 0.76), x * 0.5, 7, 0.42), 0.0155, "~#e0806a");
      patch(b, h.front, shape(0.28).map(([u, v]): P2 => [u * 0.84, v]), 0.0165, "~#fdf7ec");
    }
    return;
  }
  const line = [[-x, edge(-1), 0.0035], [-x * 0.55, dip + 0.002, 0.008], [0, dip - 0.001, 0.0085], [x * 0.55, dip + 0.002, 0.008], [x, edge(1), 0.0035]] as const;
  if (!lips) return stroke(b, h, line, 0.011, paint);
  const soft = mix(lips, skin, 0.22);
  const k = 0.78;
  patch(b, h.front, [[-x * k, edge(-1) - 0.002], [-x * 0.4, dip - 0.022], [x * 0.4, dip - 0.022], [x * k, edge(1) - 0.002], [x * 0.3, dip + 0.021], [0, dip + 0.014], [-x * 0.3, dip + 0.021]], 0.008, soft);
  stroke(b, h, line.map(([u, v, w]): P => [u * k, v, w * 0.5]), 0.0115, mix(lips, C.ink, 0.35));
}

// ───────────── Tóc và râu (hệ trục đầu) ─────────────

/**
 * Mái tóc ôm đầu, chải từ chân tóc lên đỉnh. `front`: cao độ chân tóc trên trán (0,8; lớn hơn là hói dần), `peak`: chân tóc
 * nhọn giữa trán, `burn`: tóc mai xuống tới đâu, `nape`: tóc gáy xuống tới đâu, `puff`: độ dày.
 */
export function hair(
  b: Sculpt,
  h: Head,
  o: { paint: Paint; front?: number; temple?: number; peak?: number; burn?: number; nape?: number; puff?: number; streak?: Paint },
): void {
  const { paint, front = 0.8, temple = front - 0.17, peak = 0, burn = 0.42, nape = 0.06, puff = b.lod(0.05, 0.075), streak = mix(paint, C.paper, 0.035) } = o;
  const line = curve([[0, front - peak], [14, front + 0.005], [34, front - 0.01], [52, temple + 0.06], [64, temple - 0.04], [74, burn], [84, burn + 0.01], [96, 0.56], [112, 0.34], [140, nape + 0.05], [180, nape]]);
  const half = b.fine ? [7, 20, 34, 48, 60, 71, 82, 94, 110, 130, 155] : [22, 62, 104, 146];
  const angles = [...half, ...(b.fine ? [180] : []), ...half.map((a) => 360 - a).reverse()];
  const rows = b.fine ? [-1, 0, 0.18, 0.48, 0.78] : [0, 0.4, 0.74];
  const ring = (s: number): P[] =>
    angles.map((a) => {
      const from = line(a > 180 ? 360 - a : a, 1);
      const y = lerp(from, 1, Math.sin((Math.max(0, s) * Math.PI) / 2));
      return h.around(a, y, s < 0 ? -0.02 : s === 0 ? puff * b.lod(0.42, 0.9) : puff);
    });
  const top: P = [0, 1 + puff, -0.03];
  const color = (_: number, j: number): Paint => (b.fine && j % 2 ? streak : paint);
  b.smooth(() => {
    const rings = rows.map(ring);
    loft(b, rings, color);
    rings.at(-1)!.forEach((p, j, list) => b.face([p, list[(j + 1) % list.length]!, top], color(0, j)));
  }, 55);
}

/** Búi tóc tròn, dây buộc và trâm cài. */
export function bun(b: Sculpt, at: P, r: number, paint: Paint, o: { tie?: Paint; pin?: Paint; tall?: number; tilt?: number; turn?: number } = {}): void {
  const { tie, pin, tall = 1, tilt = 0, turn = 0 } = o;
  const streak = mix(paint, C.paper, 0.035);
  b.at({ x: at[0], y: at[1], z: at[2], rx: tilt, ry: turn }, () => {
    b.smooth(() =>
      b.lathe(
        b.fine ? [[r * 0.62, -r * 0.75 * tall], [r * 0.96, -r * 0.3 * tall], [r, r * 0.15 * tall], [r * 0.72, r * 0.68 * tall], [r * 0.3, r * 0.92 * tall], [0, r * 0.95 * tall]] : [[r * 0.7, -r * 0.7 * tall], [r, 0], [0, r * 0.95 * tall]],
        b.lod(9, 5),
        (_, j) => (b.fine && j % 2 ? streak : paint),
      ), 50);
    if (tie && b.fine) b.smooth(() => b.lathe([[r * 0.68, -r * 1.02 * tall], [r * 0.84, -r * 0.92 * tall], [r * 0.84, -r * 0.66 * tall], [r * 0.6, -r * 0.55 * tall]], b.lod(9, 5), tie, {}, "none"), 40);
    if (pin) b.tube([[-r * 1.9, -r * 0.12, r * 0.1], [r * 1.7, r * 0.22, r * 0.1]], r * 0.11, b.lod(4, 3), pin, b.fine);
  });
}

/**
 * Râu cằm. `length` tính từ cằm xuống, `width` 1 là thường, `full`: râu quai nón ôm cả hàm, `sway`: đuôi râu lệch [sang trái, ra
 * trước].
 */
export function chinBeard(b: Sculpt, h: Head, o: { paint: Paint; length: number; width?: number; full?: boolean; sway?: P2; streak?: Paint }): void {
  const { paint, length, width = 1, full = false, sway = [0, 0], streak = mix(paint, C.ink, 0.12) } = o;
  const spread = full ? 84 : 36 * width;
  const count = b.lod(full ? 10 : 8, full ? 5 : 3);
  const angles = Array.from({ length: count + 1 }, (_, i) => lerp(-spread, spread, i / count));
  const rise = (a: number): number => (full ? lerp(0.082, 0.38, smoothstep(25, 84, Math.abs(a))) : lerp(0.1, 0.075, Math.abs(a) / spread));
  const close = (row: P[]): P[] => [...row, ...[0.62, 0, -0.62].map((u): P => [row.at(-1)![0] * u, row.at(-1)![1], Math.min(row[0]![2], 0.16) - 0.07])];
  // Da má từ góc 50 tới tai là mặt phẳng, lõm hơn mặt cong của `around` chừng này; không trừ đi thì râu hở khỏi má.
  const sag = (a: number): number => {
    const u = (Math.abs(a) - 50) / 40;
    return full && b.fine && u > 0 ? 0.12 * u * (1 - u) : 0;
  };
  const skinRow = (drop: number, lift: number): P[] => close(angles.map((a) => h.around(a, Math.max(0.005, rise(a) - drop), lift * (full ? 1 - 0.85 * smoothstep(40, 84, Math.abs(a)) : 1) - sag(a) + (b.fine && Math.round(a) % 2 ? 0.006 : 0))));
  // Mép trên lẩn vào da, hai đầu gần tai ép sát má; bản xa ít cạnh nên lẩn sâu hơn mới kín.
  const half = h.half(full ? 0.12 : 0.05) * (full ? 1.05 : 0.95 * width);
  const hanging = b.fine ? [0.12, 0.38, 0.68, 0.9] : [0.35];
  const rows = [skinRow(0, b.lod(0.004, -0.04)), skinRow(0.02, 0.045), ...(full ? [skinRow(0.13, 0.055)] : []), ...hanging.map((t): P[] => {
    const w = half * (1 - t ** 1.7) ** 0.8;
    const z = 0.31 - 0.02 * t + sway[1] * t * t;
    return close(angles.map((a, i): P => [Math.sin((a / spread) * 1.45) * w + sway[0] * t * t, -length * t, z + Math.cos((a / spread) * 1.45) * 0.1 * (1 - t * 0.6) + (b.fine && i % 2 ? 0.012 : 0)]));
  })];
  const tip: P = [sway[0], -length, 0.3 + sway[1]];
  b.smooth(() => {
    const color = (_: number, j: number): Paint => (b.fine && j % 2 ? streak : paint);
    loft(b, [...rows].reverse(), color);
    const low = rows.at(-1)!;
    low.forEach((p, j) => b.face([low[(j + 1) % low.length]!, p, tip], color(0, j)));
  }, 48);
}

/** Ria mép: hai lọn từ dưới mũi. `droop`: rủ xuống (1), ngang (0) hay vểnh lên (-1). */
export function whiskers(b: Sculpt, h: Head, o: { paint: Paint; long?: number; droop?: number; thick?: number }): void {
  const { paint, long = 1, droop = 0.5, thick = 1 } = o;
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, lift: number): P => h.front(s * x, y, lift);
    const end = p(0.115, 0.212 - Math.max(0, droop) * 0.03, 0.03);
    const tip = add(end, [s * 0.07 * long * (1.2 - Math.abs(droop) * 0.5), -droop * 0.2 * long, 0.01]);
    const line = b.fine ? [p(0.008, 0.228, 0.01), p(0.06, 0.225, 0.028), end, tip] : [p(0.02, 0.228, 0.02), tip];
    lock(b, line, 0.026 * thick, paint, { thick: 0.02 * thick, wide: [0, 1, 0], soft: b.lod(2, 1), sides: b.lod(5, 3) });
  }
}

/** Băng trán, khăn buộc đầu. */
export function headband(b: Sculpt, h: Head, o: { paint: Paint; y?: number; tall?: number; lift?: number; tilt?: number }): void {
  const { paint, y = 0.73, tall = 0.085, lift = 0.03, tilt = 0.05 } = o;
  const angles = turns(b.lod(12, 8));
  const row = (up: number, by: number): P[] => angles.map((a) => h.around(a, y + up - tilt * (1 - Math.cos(a * RAD)), by));
  // Giữa hai góc, cạnh băng lõm vào chừng này; nâng lên để tóc không cắt vụn băng.
  const out = lift + b.lod(0.011, 0.032);
  const rows = b.fine ? [row(-tall / 2, -0.01), row(-tall / 2, out), row(tall / 2, out), row(tall / 2, -0.02)] : [row(-tall / 2, out), row(tall / 2, lift * 0.5)];
  b.smooth(() => loft(b, rows, paint), 40);
}

/** Nón tròn xoay trên đầu. `r` nửa bề rộng, `tall` chiều cao, `y` cao độ vành, `tilt` ngửa ra sau. */
export function strawHat(b: Sculpt, o: { paint: Paint; under?: Paint; r?: number; tall?: number; y?: number; tilt?: number; band?: Paint }): void {
  const { paint, under = mix(paint, C.ink, 0.3), r = 0.85, tall = 0.42, y = 0.8, tilt = 0, band: ring } = o;
  const sides = b.lod(18, 8);
  const dark = mix(paint, C.woodDark, 0.16);
  b.at({ y, rx: -tilt }, () =>
    b.lathe(
      b.fine
        ? [[0, tall * 0.5], [r * 0.97, 0], [r, 0.02], [r * 0.66, tall * 0.34], [r * 0.34, tall * 0.68], [r * 0.3, tall * 0.74], [0, tall]]
        : [[0, tall * 0.5], [r, 0], [0, tall]],
      sides,
      (i, j) => (i === 0 ? under : ring && b.fine && i === 4 ? ring : j % 2 ? dark : paint),
    ));
}

// ───────────── Binh khí và vật dụng ─────────────

/** Tua lụa buông từ `at`. */
export function tassel(b: Sculpt, at: P, length: number, paint: Paint, sway: P = [0, 0, 0]): void {
  const end: P = [at[0] + sway[0], at[1] - length + sway[1], at[2] + sway[2]];
  if (!b.fine) return sweep(b, [at, end], [[0.006, 0.006], [0.017, 0.017]], [1, 0, 0], 3, paint, "none");
  const neck = between(at, end, 0.35);
  b.tube([at, neck], 0.004, 3, paint, false);
  b.smooth(() => sweep(b, [neck, between(at, end, 0.45), end], [[0.006, 0.006], [0.013, 0.013], [0.017, 0.017]], [1, 0, 0], 6, (i, j) => (i && j % 2 ? mix(paint, C.ink, 0.2) : paint)), 40);
}

type Steel = { steel?: Paint; guard?: Paint; grip?: Paint };

/** Kiếm thẳng. `hand`: tâm nắm tay, `dir`: hướng mũi kiếm, `flat`: hướng bề rộng lưỡi. */
export function sword(b: Sculpt, hand: P, dir: P, flat: P, o: Steel & { length?: number; width?: number; tassel?: Paint } = {}): void {
  const { length = 0.62, width = 0.042, steel = C.steel, guard = C.hoe, grip = C.woodDark, tassel: silk } = o;
  const d = unit(dir);
  const wide = square(flat, d);
  const at = (t: number): P => add(hand, d, t);
  sweep(b, [at(b.lod(-0.055, -0.08)), at(0.045)], [[0.0105, 0.0085], [0.012, 0.0095]], wide, b.lod(6, 3), grip, "start");
  if (b.fine) for (const t of [-0.03, -0.005, 0.02]) sweep(b, [at(t), at(t + 0.006)], [[0.0135, 0.0115], [0.0135, 0.0115]], wide, 6, mix(grip, C.paper, 0.25), "none");
  // Chuôi và chắn tay.
  if (b.fine) sweep(b, [at(-0.082), at(-0.07), at(-0.05)], [[0.008, 0.006], [0.0185, 0.0125], [0.011, 0.009]], wide, 6, guard);
  sweep(b, b.fine ? [at(0.042), at(0.052), at(0.064), at(0.072)] : [at(0.045), at(0.07)], b.fine ? [[width * 0.5, 0.01], [width * 1.05, 0.0135], [width * 0.95, 0.0125], [width * 0.45, 0.009]] : [[width, 0.012], [width * 0.8, 0.01]], wide, b.lod(8, 4), guard);
  const [w, t] = [(width / 2) * b.lod(1, 1.05), width * b.lod(0.15, 0.17)];
  const thin = cross(d, wide);
  const [back, shine] = [mix(steel, C.iron, 0.3), mix(steel, "#ffffff", 0.35)];
  const ring = (x: number, k: number): P[] => [add(at(x), thin, t * k), add(at(x), wide, w * k), add(at(x), thin, -t * k), add(at(x), wide, -w * k)];
  const rows = [ring(0.066, 1), ...(b.fine ? [ring(0.066 + (length - 0.066) * 0.55, 0.9)] : []), ring(length - width * 1.5, 0.78)];
  const tip = at(length);
  const color = (j: number): Paint => (j % 2 ? back : shine);
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 4; j++) b.face([rows[i]![(j + 1) % 4]!, rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![(j + 1) % 4]!], color(j));
  for (let j = 0; j < 4; j++) b.face([rows.at(-1)![(j + 1) % 4]!, rows.at(-1)![j]!, tip], color(j));
  if (silk) tassel(b, at(-0.08), 0.12, silk, add(scale(d, -0.05), [0, 0, -0.01]));
}

/** Vỏ kiếm từ miệng vỏ `mouth` theo hướng `dir`. */
export function scabbard(b: Sculpt, mouth: P, dir: P, flat: P, o: { length?: number; width?: number; paint?: Paint; metal?: Paint } = {}): void {
  const { length = 0.56, width = 0.05, paint = C.woodDark, metal = C.hoe } = o;
  const d = unit(dir);
  const at = (t: number): P => add(mouth, d, t);
  const size = (k: number): P2 => [width * 0.5 * k, width * 0.3 * k];
  sweep(b, [at(0), at(length)], [size(1), size(0.82)], flat, b.lod(8, 4), paint);
  for (const [from, to] of b.fine ? ([[0, 0.05], [0.2, 0.225], [length - 0.07, length + 0.006]] as const) : ([[length - 0.07, length]] as const)) {
    const k = 1.16 - 0.16 * (from / length);
    sweep(b, [at(from), at(to)], [size(k), size(k)], flat, b.lod(8, 4), metal);
  }
}

/** Đao lưỡi cong. `edge`: phía lưỡi sắc. */
export function saber(b: Sculpt, hand: P, dir: P, edge: P, o: Steel & { length?: number; width?: number; ring?: boolean; tassel?: Paint; long?: number } = {}): void {
  const { length = 0.6, width = 0.1, steel = C.steel, guard = C.hoe, grip = C.woodDark, ring = false, tassel: silk, long = 0.1 } = o;
  const d = unit(dir);
  const cut = square(edge, d);
  const at = (t: number): P => add(hand, d, t);
  sweep(b, [at(-long * 0.6), at(0.05)], [[0.012, 0.01], [0.013, 0.011]], cut, b.lod(6, 3), grip, "start");
  if (b.fine) for (let t = -long * 0.5; t < 0.03; t += 0.026) sweep(b, [at(t), at(t + 0.007)], [[0.015, 0.013], [0.015, 0.013]], cut, 6, mix(grip, C.paper, 0.25), "none");
  sweep(b, [at(0.046), at(0.06)], [[width * 0.42, 0.024], [width * 0.42, 0.024]], cut, b.lod(8, 5), guard);
  if (ring && b.fine) {
    const center = at(-long * 0.6 - 0.024);
    b.tube(Array.from({ length: 9 }, (_, i): P => {
      const a = (i / 8) * Math.PI * 2;
      return add(add(center, d, Math.cos(a) * 0.024), cut, Math.sin(a) * 0.024);
    }), 0.006, 5, guard, false);
  } else if (b.fine) sweep(b, [at(-long * 0.6 - 0.02), at(-long * 0.6)], [[0.014, 0.012], [0.017, 0.014]], cut, 6, guard);
  // Sống đao thẳng hơi võng, lưỡi phình về phía mũi, má đao có rãnh vát.
  const span = length - 0.058;
  const profile: readonly (readonly [number, number, number])[] = b.fine
    ? [[0, -0.24, 0.26], [0.25, -0.22, 0.34], [0.5, -0.2, 0.43], [0.72, -0.22, 0.5], [0.86, -0.34, 0.42], [1, -0.62, -0.5]]
    : [[0, -0.24, 0.26], [0.7, -0.22, 0.5], [1, -0.62, -0.5]];
  const thin = cross(d, cut);
  const [bright, body, dark] = [mix(steel, "#ffffff", 0.4), steel, mix(steel, C.iron, 0.28)];
  const half = Math.max(0.007, width * 0.075);
  const row = profile.map(([t, spine, sharp]) => {
    const base = at(0.058 + span * t);
    const ridge = lerp(sharp, spine, 0.42);
    // Mũi đao chụm lại thành một cạnh kín.
    return { s: add(base, cut, spine * width), e: add(base, cut, sharp * width), r: add(base, cut, ridge * width), h: t === 1 ? 0 : half * (1 - t * 0.6) };
  });
  for (let i = 0; i < row.length - 1; i++) {
    const [p, q] = [row[i]!, row[i + 1]!];
    for (const z of [1, -1]) {
      const quads: [P[], Paint][] = [
        [[add(p.s, thin, z * p.h), add(q.s, thin, z * q.h), add(q.r, thin, z * q.h), add(p.r, thin, z * p.h)], z > 0 ? body : dark],
        [[add(p.r, thin, z * p.h), add(q.r, thin, z * q.h), q.e, p.e], bright],
      ];
      for (const [points, tone] of quads) b.face(z > 0 ? points : points.reverse(), tone);
    }
    b.face([add(p.s, thin, -p.h), add(q.s, thin, -q.h), add(q.s, thin, q.h), add(p.s, thin, p.h)], dark);
  }
  if (silk) tassel(b, at(-long * 0.6 - 0.03), 0.13, silk, add(scale(d, -0.05), [0, 0, -0.01]));
}

/** Gậy, côn, cán dài. `bands`: các đai kim loại, vị trí 0 tới 1. */
export function staff(b: Sculpt, from: P, to: P, r: number | readonly number[], paint: Paint, o: { bands?: readonly number[]; metal?: Paint; knots?: number } = {}): void {
  const { bands = [], metal = C.ironDark, knots = 0 } = o;
  const radius = (t: number): number => (typeof r === "number" ? r : lerp(r[0]!, r.at(-1)!, t));
  const stops = b.fine && typeof r !== "number" ? [0, 0.25, 0.5, 0.75, 1] : [0, 1];
  b.smooth(() => sweep(b, stops.map((t) => between(from, to, t)), stops.map((t): P2 => [radius(t), radius(t)]), [0, 0, 1], b.lod(8, 4), paint), 40);
  const length = Math.hypot(...sub(to, from));
  const ring = (t: number, tall: number, k: number, tone: Paint): void => {
    const [a, c] = [clamp(t - tall / length / 2), clamp(t + tall / length / 2)];
    const at = (u: number, grow: number): P2 => [radius(u) * grow, radius(u) * grow];
    sweep(b, [between(from, to, a), between(from, to, c)], [at(a, k), at(c, k)], [0, 0, 1], b.lod(6, 4), tone, b.fine ? "both" : "none");
  };
  for (const t of bands) ring(t, r instanceof Array ? 0.05 : Math.max(0.03, (r as number) * 1.6), 1.22, metal);
  // Đốt tre.
  if (b.fine) for (let i = 1; i <= knots; i++) ring(i / (knots + 1), 0.01, 1.22, mix(paint, C.ink, 0.2));
}

/** Tràng hạt đeo cổ, rủ trước ngực tới cao độ `low`. */
export function necklace(b: Sculpt, k: Physique, o: { paint: Paint; low: number; bead?: number; count?: number; big?: Paint }): void {
  const { paint, low, bead = 0.019, big } = o;
  const count = b.lod(o.count ?? 20, 8);
  const half = k.around(90, 0.676)[0] * 0.94;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * 360;
    const ahead = Math.cos(a * RAD);
    const p = ahead > 0 ? k.front(Math.sin(a * RAD) * half, lerp(0.682, low, ahead ** 0.85), bead * 0.85) : k.around(a, 0.685, bead);
    const r = bead * (b.fine ? 1 : 1.5);
    b.at({ x: p[0], y: p[1], z: p[2], s: r }, () => b.smooth(() => b.lathe([[0, -1], [1, 0], [0, 1]], b.lod(6, 3), big && i === Math.floor(count / 2) ? big : paint), 130));
  }
}

/** Hồ lô đứng, đáy ở `at`. */
export function gourd(b: Sculpt, at: P, tall: number, paint: Paint = C.hoeDark, o: { cord?: Paint; tilt?: number; tip?: number } = {}): void {
  const { cord = C.son, tilt = 0, tip = 0 } = o;
  b.at({ x: at[0], y: at[1], z: at[2], s: tall, rx: tilt, rz: -tip }, () => {
    b.smooth(() => b.lathe(b.fine ? [[0.12, 0], [0.28, 0.08], [0.34, 0.26], [0.27, 0.44], [0.12, 0.55], [0.17, 0.66], [0.2, 0.75], [0.15, 0.86], [0.05, 0.92]] : [[0.2, 0], [0.34, 0.26], [0.12, 0.55], [0.2, 0.75], [0.05, 0.96]], b.lod(10, 5), paint), 60);
    if (!b.fine) return;
    b.lathe([[0.05, 0.9], [0.06, 1]], 6, cord);
    b.lathe([[0.14, 0.52], [0.16, 0.55], [0.14, 0.58]], 8, cord, {}, "none");
  });
}

/** Dáng tạm cho người chưa có model riêng. */
export function placeholder(b: Sculpt): void {
  b.lathe([[0.22, 0], [0.16, 0.4], [0.1, 0.55], [0.12, 0.66], [0, 0.78]], 8, "#8a7a66");
}
