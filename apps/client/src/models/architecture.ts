/** Khối kiến trúc dùng chung: mái cong, điện, tháp, tường, cổng, đài lửa. Dáng theo phái nằm ở `Style`. */
import { C, type Style } from "./palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "./sculpt.ts";

type EavesOptions = {
  /** Góc mái và điểm tương ứng trên đỉnh, đi theo chiều trước → phải → sau → trái. */
  corners: readonly P2[];
  tops: readonly P2[];
  h: number;
  lift: number;
  flare: number;
  paint: Paint;
  alt?: Paint;
  edge: Paint;
  thick: number;
  /** Số đoạn trên mỗi cạnh: càng nhiều thì góc hất càng gọn. */
  seg?: 1 | 2 | 3;
  rows?: 1 | 2;
  /** Gờ chạy dọc góc mái, kết thúc bằng đầu đao dài `horn`. */
  hip?: Paint | undefined;
  horn?: number;
};

const SEGMENTS = { 1: [0, 1], 2: [0, 0.5, 1], 3: [0, 0.24, 0.76, 1] } as const;

/** Diện mái cong lõm, góc hất lên. Đáy diềm ở y = -thick. */
function eaves(b: Sculpt, o: EavesOptions): void {
  const { corners, tops, h, lift, flare, paint, edge, thick, rows = 1, seg = 2, horn = 0 } = o;
  const n = corners.length;
  const us = SEGMENTS[seg];
  const point = (side: number, u: number, v: number, drop = 0): P => {
    const [c0, c1] = [corners[side]!, corners[(side + 1) % n]!];
    const [t0, t1] = [tops[side]!, tops[(side + 1) % n]!];
    const k = Math.abs(2 * u - 1) ** 2.4 * (1 - v) ** 2;
    const grow = 1 + flare * k;
    const x = lerp(lerp(c0[0], c1[0], u) * grow, lerp(t0[0], t1[0], u), v);
    const z = lerp(lerp(c0[1], c1[1], u) * grow, lerp(t0[1], t1[1], u), v);
    return [x, h * (v * 0.62 + v * v * 0.38) + lift * k - drop, z];
  };
  for (let side = 0; side < n; side++) {
    for (let i = 0; i < us.length - 1; i++) {
      const [u0, u1] = [us[i]!, us[i + 1]!];
      for (let r = 0; r < rows; r++) {
        const [v0, v1] = [r / rows, (r + 1) / rows];
        const tone = o.alt && (i + side) % 2 ? o.alt : paint;
        b.face([point(side, u0, v0), point(side, u1, v0), point(side, u1, v1), point(side, u0, v1)], tone);
      }
      b.face([point(side, u0, 0, thick), point(side, u1, 0, thick), point(side, u1, 0), point(side, u0, 0)], edge);
      b.face([point(side, u1, 0, thick), point(side, u0, 0, thick), [0, -thick * 0.6, 0]], edge);
    }
    if (o.hip) {
      const c = corners[side]!;
      const tip = point(side, 0, 0);
      const r = thick * 0.75;
      const reach = horn / Math.hypot(c[0], c[1]);
      const path: P[] = [point(side, 0, 1), ...(rows === 2 ? [point(side, 0, 0.5)] : []), tip];
      const radii = path.map((_, i) => r * (0.8 + (0.3 * i) / path.length));
      if (horn) {
        path.push([tip[0] + c[0] * reach, tip[1] + horn * 0.85, tip[2] + c[1] * reach]);
        radii.push(0);
      }
      b.tube(path, radii, 3, o.hip, false);
    }
  }
}

const rect = (w: number, d: number): P2[] => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
const ngon = (r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i - 0.5) * Math.PI * 2) / n;
    return [r * Math.sin(a), r * Math.cos(a)];
  });

/** Bờ nóc: thanh dài theo trục x, hai đầu cong vểnh. */
function ridge(b: Sculpt, length: number, size: number, y: number, curl: number, paint: Paint): void {
  const x = length / 2;
  b.plate(
    [[-x, -size * 0.5], [x, -size * 0.5], [x + curl * 0.7, size * 0.6 + curl], [x - size * 0.6, size * 0.7], [-x + size * 0.6, size * 0.7], [-x - curl * 0.7, size * 0.6 + curl]],
    size * 0.9,
    paint,
    { y },
  );
}

export type Detail = "low" | "mid" | "high";

/**
 * Mái chữ nhật rộng `w` theo x, sâu `d` theo z, mép dưới ở y = 0 của `at`.
 * `gable`: mái hai tầng dốc có đầu hồi (nhà chính). Không thì bốn mái chụm về bờ nóc.
 * Trả về chiều cao mái.
 */
export function roof(
  b: Sculpt,
  w: number,
  d: number,
  style: Style,
  at: At,
  options: { detail?: Detail; gable?: boolean; pitch?: number; horn?: number } = {},
): number {
  const { detail = "mid", gable = false, pitch = style.pitch, horn = style.horn } = options;
  const size = Math.min(w, d);
  const h = d * pitch;
  const low = detail === "low";
  const common = {
    lift: size * style.lift,
    flare: style.flare,
    paint: style.roof,
    alt: style.roofAlt,
    edge: style.edge,
    thick: Math.max(0.018, size * 0.035),
    seg: detail === "high" ? 3 : 2,
    hip: low ? undefined : style.edge,
    horn: size * horn,
  } as const;
  b.at(at, () => {
    if (!gable) {
      const nose = Math.max(0.02, w - d * 0.92);
      eaves(b, { ...common, corners: rect(w, d), tops: rect(nose, 0), h, rows: detail === "high" ? 2 : 1 });
      ridge(b, nose, size * 0.07, h, size * horn * 0.8, style.ridge);
      return;
    }
    const [iw, id] = [w * 0.7, d * 0.5];
    const mid = h * 0.42;
    eaves(b, { ...common, corners: rect(w, d), tops: rect(iw, id), h: mid, rows: 1 });
    const [x, z] = [iw / 2, id / 2];
    b.face([[-x, mid, z], [x, mid, z], [x, h, 0], [-x, h, 0]], style.roof);
    b.face([[x, mid, -z], [-x, mid, -z], [-x, h, 0], [x, h, 0]], style.roof);
    b.face([[x, mid, z], [x, mid, -z], [x, h, 0]], style.wallDark);
    b.face([[-x, mid, -z], [-x, mid, z], [-x, h, 0]], style.wallDark);
    if (!low) {
      // Viền đầu hồi.
      for (const side of [-1, 1]) {
        b.tube([[side * x, mid, z], [side * x, h, 0], [side * x, mid, -z]], size * 0.022, 3, style.edge, false);
      }
    }
    ridge(b, iw, size * 0.075, h, size * horn * 0.9, style.ridge);
  });
  return h;
}

/** Mái chóp n cạnh cho tháp và đình, đỉnh có búp. Trả về chiều cao tới hết búp. */
export function spire(
  b: Sculpt,
  r: number,
  sides: number,
  h: number,
  style: Style,
  at: At,
  options: { detail?: Detail; top?: number; finial?: number; horn?: number } = {},
): number {
  const { detail = "mid", top = 0, finial = 0, horn = style.horn } = options;
  b.at(at, () => {
    eaves(b, {
      corners: ngon(r, sides),
      tops: ngon(top, sides),
      h,
      lift: r * 2 * style.lift * 0.8,
      flare: style.flare * 1.3,
      paint: style.roof,
      alt: style.roofAlt,
      edge: style.edge,
      thick: Math.max(0.016, r * 0.07),
      seg: detail === "low" ? 1 : 2,
      hip: detail === "low" ? undefined : style.edge,
      horn: r * 1.6 * horn,
      rows: detail === "high" ? 2 : 1,
    });
    if (finial) {
      const f = finial;
      b.lathe([[f * 0.2, h - f * 0.1], [f * 0.26, h + f * 0.2], [f * 0.1, h + f * 0.36], [f * 0.2, h + f * 0.52], [0, h + f]], 5, style.ridge);
    }
  });
  return h + finial;
}

/** Tường nhà chữ nhật có cột, cửa và hàng cửa sổ ở mặt trước. */
export function room(
  b: Sculpt,
  w: number,
  h: number,
  d: number,
  style: Style,
  at: At,
  options: { columns?: number; door?: boolean; windows?: boolean; porch?: number; sideWindows?: boolean } = {},
): void {
  const { columns = 0, door = true, windows = true, porch = 0, sideWindows = false } = options;
  b.at(at, () => {
    b.box(w, h, d, style.wall);
    const z = d / 2 + 0.004;
    const bays = Math.max(1, columns - 1);
    const span = columns ? w + (porch ? porch * 0.9 : 0) : w;
    for (let i = 0; i < columns; i++) {
      const x = -span / 2 + (span * i) / bays;
      const r = Math.min(0.06, h * 0.07);
      b.lathe([[r, 0], [r * 0.9, h]], 5, style.pillar, { x, z: d / 2 + porch }, "none");
    }
    const panel = (x: number, y: number, pw: number, ph: number, paint: Paint) =>
      b.face([[x - pw / 2, y, z], [x + pw / 2, y, z], [x + pw / 2, y + ph, z], [x - pw / 2, y + ph, z]], paint);
    const dw = Math.min(w * 0.3, h * 0.75);
    if (door) panel(0, 0, dw, h * 0.74, style.door);
    if (windows) {
      const ww = (w - dw) * 0.3;
      for (const s of [-1, 1]) panel((s * (w + dw)) / 4, h * 0.34, ww, h * 0.38, style.window);
    }
    if (sideWindows) {
      for (const s of [-1, 1]) {
        const x = s * (w / 2 + 0.004);
        const k = s * d * 0.18;
        b.face([[x, h * 0.34, k], [x, h * 0.34, -k], [x, h * 0.72, -k], [x, h * 0.72, k]], style.window);
      }
    }
  });
}

/** Nền đá có bậc thang ở mặt trước. */
export function plinth(b: Sculpt, w: number, h: number, d: number, style: Style, at: At = {}, stairs = 0): void {
  b.at(at, () => {
    b.box(w, h, d, style.stoneDark, {}, { top: [1 - h * 0.12, 1 - h * 0.12], topPaint: style.stone });
    if (stairs) b.stairs(stairs, h, h * 1.1, Math.max(2, Math.round(h / 0.07)), style.stone, { z: d / 2 - h * 0.06 });
  });
}

/** Điện có nền, cột, một hoặc nhiều lớp mái. Trả về độ cao nóc. */
export function hall(
  b: Sculpt,
  w: number,
  d: number,
  style: Style,
  at: At,
  options: { base?: number; wall?: number; tiers?: number; columns?: number; detail?: Detail; eave?: number; shrink?: number } = {},
): number {
  const { base = 0.12, wall = w * 0.28, tiers = 1, columns = 4, detail = "mid", eave = 0.24, shrink = 0.68 } = options;
  let y = base;
  b.at(at, () => {
    if (base) plinth(b, w * 1.14, base, d * 1.2, style, {}, w * 0.34);
    let [tw, td, th] = [w * 0.86, d * 0.78, wall];
    for (let t = 0; t < tiers; t++) {
      const first = t === 0;
      const last = t === tiers - 1;
      room(b, tw, th + 0.02, td, style, { y }, { columns: first ? columns : 0, door: first, porch: first ? d * 0.07 : 0, sideWindows: detail !== "low" && first });
      y += th;
      const e = eave * (first ? 1 : 0.85);
      const [rw, rd] = [tw + w * e, td + w * e];
      if (last) {
        y += roof(b, rw, rd, style, { y }, { detail, gable: tw > td * 1.15, pitch: style.pitch * 0.95 });
      } else {
        // Mái lửng chạy quanh tầng dưới.
        const [nw, nd] = [tw * shrink, td * shrink];
        const h = (rd - nd) * 0.5 * style.pitch;
        b.at({ y }, () =>
          eaves(b, {
            corners: rect(rw, rd),
            tops: rect(nw, nd),
            h,
            lift: Math.min(rw, rd) * style.lift * 0.8,
            flare: style.flare,
            paint: style.roof,
            alt: style.roofAlt,
            edge: style.edge,
            thick: Math.min(rw, rd) * 0.035,
            seg: detail === "high" ? 3 : 2,
            hip: detail === "low" ? undefined : style.edge,
            horn: Math.min(rw, rd) * style.horn * 0.8,
          }),
        );
        y += h - 0.01;
        [tw, td, th] = [nw, nd, th * 0.62];
      }
    }
  });
  return y;
}

/** Tháp nhiều tầng n cạnh, thon dần. Trả về độ cao đỉnh. */
export function pagoda(
  b: Sculpt,
  r: number,
  tiers: number,
  sides: number,
  storey: number,
  style: Style,
  at: At,
  options: { detail?: Detail; taper?: number; finial?: number; windows?: boolean } = {},
): number {
  const { detail = "mid", taper = 0.84, finial = r * 1.1, windows = true } = options;
  let y = 0;
  b.at(at, () => {
    let [rr, hh] = [r, storey];
    for (let t = 0; t < tiers; t++) {
      const last = t === tiers - 1;
      const wall = rr * 0.72;
      b.lathe(
        [[wall, y - 0.01], [wall * 0.96, y + hh]],
        sides,
        style.wall,
        {},
        "none",
      );
      if (windows) {
        // Cửa sổ ở mặt trước và hai mặt bên gần nhất.
        const apothem = wall * Math.cos(Math.PI / sides) + 0.004;
        const half = wall * Math.sin(Math.PI / sides) * 0.5;
        for (const i of sides > 4 ? [-1, 0, 1] : [0]) {
          b.at({ ry: (i * Math.PI * 2) / sides }, () =>
            b.face(
              [[-half, y + hh * 0.25, apothem], [half, y + hh * 0.25, apothem], [half, y + hh * 0.72, apothem], [-half, y + hh * 0.72, apothem]],
              t === 0 && i === 0 ? style.door : style.window,
            ),
          );
        }
      }
      y += hh;
      const next = rr * taper;
      const h = last ? rr * (0.55 + style.pitch * 0.7) : rr * 0.3;
      y += spire(b, rr * 1.12, sides, h, style, { y }, { detail, top: last ? 0 : next * 0.7, finial: last ? finial : 0 });
      [rr, hh] = [next, hh * 0.9];
    }
  });
  return y;
}

/** Đoạn tường từ `a` tới `c` trên mặt đất, đầu tường có mái nhỏ. */
export function rampart(b: Sculpt, a: P2, c: P2, h: number, t: number, style: Style, y = 0): void {
  const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const at = { x: (a[0] + c[0]) / 2, y, z: (a[1] + c[1]) / 2, ry: -Math.atan2(c[1] - a[1], c[0] - a[0]) };
  b.at(at, () => {
    const x = length / 2;
    const z = t / 2;
    for (const s of [-1, 1]) {
      b.at({ ry: s > 0 ? 0 : Math.PI }, () => {
        b.face([[-x, 0, z * 1.2], [x, 0, z * 1.2], [x, h * 0.3, z * 1.1], [-x, h * 0.3, z * 1.1]], style.stoneDark);
        b.face([[-x, h * 0.3, z], [x, h * 0.3, z], [x, h, z], [-x, h, z]], style.wall);
        b.face([[-x, h * 0.94, z * 1.9], [x, h * 0.94, z * 1.9], [x, h + t * 0.7, 0], [-x, h + t * 0.7, 0]], style.roof);
        b.face([[x, 0, z * 1.1], [x, 0, -z * 1.1], [x, h, -z], [x, h, z]], style.wall);
        b.face([[x, h * 0.94, z * 1.9], [x, h * 0.94, -z * 1.9], [x, h + t * 0.7, 0]], style.edge);
      });
    }
  });
}

/** Cổng tam quan: cột, xà và mái. Lối đi dọc theo z. Trả về chiều cao. */
export function archway(
  b: Sculpt,
  w: number,
  h: number,
  style: Style,
  at: At,
  options: { bays?: 1 | 3; detail?: Detail; double?: boolean } = {},
): number {
  const { bays = 1, detail = "mid", double = false } = options;
  let top = h;
  b.at(at, () => {
    const r = h * 0.055;
    const post = (x: number, ph: number) => {
      b.box(r * 3.2, h * 0.1, r * 3.2, style.stone, { x }, { top: 0.8 });
      b.lathe([[r, h * 0.08], [r * 0.9, ph]], 6, style.pillar, { x }, "none");
    };
    const inner = bays === 3 ? w * 0.27 : w * 0.42;
    for (const s of [-1, 1]) post(s * inner, h);
    b.box(inner * 2 + r * 4, h * 0.1, r * 1.5, style.pillar, { y: h * 0.72 }, { under: true });
    b.box(inner * 2 + r * 6, h * 0.08, r * 2.2, style.edge, { y: h * 0.93 }, { under: true });
    // Hoành phi.
    b.box(inner * 0.9, h * 0.17, r, style.door, { y: h * 0.76, z: r * 1.1 }, { under: true });
    b.box(inner * 0.66, h * 0.09, r * 0.4, style.bannerMark === C.ink ? C.hoe : style.window.replace("!", ""), { y: h * 0.8, z: r * 1.7 });
    if (bays === 3) {
      for (const s of [-1, 1]) {
        post(s * w * 0.48, h * 0.74);
        b.box(w * 0.24, h * 0.08, r * 1.3, style.pillar, { x: s * w * 0.375, y: h * 0.66 }, { under: true });
        roof(b, w * 0.3, w * 0.24, style, { x: s * w * 0.4, y: h * 0.74 }, { detail });
      }
    }
    const rw = inner * 2 + w * 0.2;
    top = h + roof(b, rw, w * 0.3, style, { y: h }, { detail });
    if (double) {
      b.box(rw * 0.5, h * 0.16, w * 0.1, style.wall, { y: top - h * 0.08 });
      top += h * 0.06;
      top += roof(b, rw * 0.72, w * 0.25, style, { y: top }, { detail });
    }
  });
  return top;
}

/** Ngọn lửa giấy: ba lưỡi, chóp hơi lệch. */
export function flame(b: Sculpt, r: number, h: number, at: At = {}, tongues = 3): void {
  b.at(at, () => {
    const tongue = (x: number, z: number, k: number, paint: Paint) =>
      b.tube([[x, 0, z], [x * 1.1, h * 0.3 * k, z * 1.1], [x + r * 0.15, h * k, z]], [r * 0.5 * k, r * 0.85 * k, 0], 5, paint, false);
    tongue(0, 0, 1, C.fire);
    if (tongues > 1) tongue(r * 0.42, r * 0.4, 0.66, C.fireCore);
    if (tongues > 2) tongue(-r * 0.5, r * 0.3, 0.74, C.fireDeep);
  });
}

/** Đài lửa: trụ đá, chậu sắt và lửa. */
export function brazier(b: Sculpt, r: number, h: number, style: Style, at: At = {}, tongues = 3): void {
  b.at(at, () => {
    b.lathe([[r * 0.95, 0], [r * 0.5, h * 0.22], [r * 0.42, h * 0.62], [r, h], [r * 0.9, h]], 6, [style.stoneDark, style.stone, C.coal, C.coal]);
    flame(b, r * 0.85, r * 2.6, { y: h * 0.98 }, tongues);
  });
}

/** Cờ phướn dọc treo trên cột, lá cờ quay về +z. */
export function banner(b: Sculpt, h: number, style: Style, at: At = {}, side: 1 | -1 = 1): void {
  b.at(at, () => {
    b.tube([[0, 0, 0], [0, h, 0]], h * 0.016, 4, C.woodDark);
    const [w, x] = [h * 0.2 * side, h * 0.02 * side];
    b.tube([[-x, h * 0.95, 0], [w + x * 2, h * 0.95, 0]], h * 0.012, 3, C.woodDark, false);
    b.sheet(
      [
        [[x, h * 0.94, 0], [w + x, h * 0.94, 0]],
        [[x, h * 0.6, h * 0.03], [w + x, h * 0.6, h * 0.03]],
        [[x, h * 0.36, 0], [w + x, h * 0.36, 0]],
        [[w * 0.5 + x, h * 0.26, 0], [w * 0.5 + x, h * 0.26, 0]],
      ],
      style.banner,
    );
    const m = h * 0.05;
    const c = w * 0.5 + x;
    b.sheet([[[c, h * 0.74 + m, h * 0.034], [c + m, h * 0.74, h * 0.034]], [[c - m, h * 0.74, h * 0.034], [c, h * 0.74 - m, h * 0.034]]], style.bannerMark);
  });
}

/** Sân đá phẳng lát ô, mặt ở y = h. */
export function court(b: Sculpt, w: number, d: number, h: number, style: Style, at: At = {}): void {
  b.at(at, () => {
    b.box(w, h, d, style.stoneDark, {}, { bevel: Math.min(w, d) * 0.06, topPaint: style.stone });
  });
}

export const stoneMix = (style: Style, t: number): Paint => mix(style.stone, style.stoneDark, t);
