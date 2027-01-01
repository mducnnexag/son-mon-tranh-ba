/** Thứ dùng chung của tám công trình: cỡ, sân, cây và vật canh cửa theo phái. */
import { C, type Style } from "../palette.ts";
import { balustrade, censer, doorway, flame, floor, gear, gourd, hangingLamp, lattice, lotus, panel, roof, room, skirt, spire } from "../architecture.ts";
import { bamboo, maple, outline, pine, plum, terrace } from "../nature.ts";
import { lerp, mix, seeded, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";

export type Size = 1 | 2 | 3;
export type Build = (b: Sculpt, style: Style, size: Size) => void;

export const SIDES = [-1, 1] as const;
export const by = <T>(size: Size, one: T, two: T, three: T): T => (size === 1 ? one : size === 2 ? two : three);

export function sectTree(b: Sculpt, style: Style, at: At): void {
  b.at(at, () => {
    switch (style.sect) {
      case "hoa_son":
        return pine(b);
      case "vo_dang":
        return pine(b, "#47685f", "#7c9c8a");
      case "mac_gia":
        return pine(b, "#6a6f3c", "#94904e");
      case "thieu_lam":
        return maple(b);
      case "duong_mon":
        return thicket(b, 4, {});
      case "cai_bang":
        return bamboo(b, 3);
      default:
        return plum(b);
    }
  });
}

/** Cây cháy trụi, đầu cành còn than hồng. */
export function charred(b: Sculpt): void {
  const dark = "#3d3431";
  const k = b.rnd() < 0.5 ? -1 : 1;
  b.tube([[0, 0, 0], [k * 0.05, 0.5, 0], [-k * 0.04, 1.05, 0.02]], [0.075, 0.05, 0], b.lod(5, 4), dark, false);
  for (const [y, x, z, tip] of [[0.4, 0.34, 0.08, 0.74], [0.6, -0.3, -0.06, 0.92], [0.78, 0.18, 0.1, 1.02]] as const) {
    b.tube([[k * 0.03, y, 0], [k * x * 0.7, lerp(y, tip, 0.55), z], [k * x, tip, z * 1.4]], [0.034, 0.024, 0], 3, dark, false);
    if (b.fine) b.lathe([[0, -0.05], [0.035, 0], [0, 0.07]], 4, C.fire, { x: k * x, y: tip - 0.02, z: z * 1.4 });
  }
}

/** Khóm trúc rậm thân cao lá nhỏ, xanh sẫm: rừng trúc của Đường Môn. Cao khoảng 1,2. `shown` là số thân thật sự vẽ. */
export function thicket(b: Sculpt, stalks: number, at: At, tint: readonly Paint[] = ["#4f7a45", "#3f6a45", "#6b8f4a"], leaves = b.lod(4, 2), shown = b.lod(stalks, Math.ceil(stalks * 0.6))): void {
  b.at(at, () => {
    // Dãy số riêng theo chỗ đứng: mỗi mặt vẽ ra đều rút số của `b`, dùng chung thì bản xa sẽ lệch dáng bản gần.
    const rnd = seeded(`trúc ${at.x ?? 0} ${at.z ?? 0} ${at.ry ?? 0}`);
    const spin = rnd() * 6;
    for (let i = 0; i < stalks; i++) {
      const a = spin + (i / stalks) * Math.PI * 2;
      const [r, h, lean] = [0.05 + 0.14 * ((i * 0.618) % 1), lerp(0.9, 1.25, rnd()), lerp(0.04, 0.16, rnd())];
      if (i >= shown) continue;
      const spot = (t: number): P => [Math.sin(a) * (r + lean * t * t), h * t, Math.cos(a) * (r + lean * t * t)];
      b.tube([spot(0), spot(1)], [0.018, 0.01], 3, "#6f8f4c", false);
      for (let j = 0; j < leaves; j++) {
        const [x, y, z] = spot(1 - j * (leaves > 3 ? 0.16 : leaves > 2 ? 0.2 : 0.32));
        const size = (leaves > 3 ? 0.13 : leaves > 2 ? 0.148 : 0.18) * (1 + j * 0.14);
        const tall = leaves > 2 ? 1 : 1.5;
        b.at({ x, y, z, ry: a + j * 2.4, rx: leaves > 2 ? 0.5 : 0.25 }, () => b.lathe([[0, -size * 0.9 * tall], [size * 0.62, 0], [0, size * 1.1 * (j ? tall : 1)]], 3, [mix(tint[j % 3]!, C.ink, 0.2), tint[(i + j) % 3]!]));
      }
    }
  });
}

/** Vật canh hai bên lối vào: lư hương, đèn đá, đèn sen, hồ lô, đài lửa, trụ bánh răng. Cao khoảng 0,9. */
export function guardian(b: Sculpt, style: Style, s: number, at: At): void {
  b.at({ ...at, s }, () => {
    const n = b.lod(6, 4);
    switch (style.sect) {
      case "minh_giao":
        b.lathe([[0.2, 0], [0.09, 0.14], [0.08, 0.26], [0.22, 0.46], [0.2, 0.46], [0, 0.42]], n, [style.stone, style.stoneDark, style.edge, C.coal, C.ink]);
        if (b.fine) for (let i = 0; i < 4; i++) b.at({ ry: (i * Math.PI) / 2 + 0.78, y: 0.42 }, () => b.tube([[0, 0, 0.18], [0, 0.1, 0.27], [0, 0.26, 0.24]], [0.03, 0.022, 0], 3, style.edge, false));
        return flame(b, 0.17, 0.52, { y: 0.42 }, b.lod(3, 2));
      case "thieu_lam":
        return censer(b, 0.9, {}, C.hoe, 6);
      case "nga_mi":
        b.lathe([[0.16, 0], [0.05, 0.1], [0.045, 0.42]], n, [style.stone, style.pillar]);
        lotus(b, 0.25, b.lod(7, 5), 1, 0.62, { y: 0.38 });
        return b.lathe([[0.05, 0.46], [0.1, 0.55], [0, 0.72]], n, C.glow);
      case "cai_bang":
        b.lathe([[0.2, 0], [0.15, 0.12]], n, style.stoneDark);
        return gourd(b, 0.66, { y: 0.1 });
      case "duong_mon":
        b.box(0.24, 0.08, 0.24, style.stoneDark, {}, { top: 0.8 });
        b.tube([[0, 0.05, 0], [0, 0.9, 0]], 0.032, 4, style.pillar);
        b.tube([[-0.05, 0.84, 0], [0.24, 0.86, 0]], 0.022, 3, style.pillar);
        return hangingLamp(b, 0.095, { x: 0.2, y: 0.85 }, style.window, style.ridge);
      case "mac_gia":
        b.box(0.26, 0.1, 0.26, style.stoneDark, {}, { top: 0.84, topPaint: style.stone });
        b.lathe([[0.06, 0.08], [0.05, 0.5]], n, style.pillar, {}, "none");
        gear(b, 0.17, 0.05, 7, { y: 0.34, z: 0.07 }, style.edge);
        b.lathe([[0.07, 0.5], [0.12, 0.55], [0.12, 0.76], [0.05, 0.84]], n, [style.ridge, style.window, style.ridge]);
        return;
      default:
        b.lathe([[0.15, 0], [0.055, 0.1], [0.055, 0.4], [0.15, 0.46], [0.09, 0.47], [0.09, 0.64]], n, [style.stoneDark, style.stone, style.stone, style.stone, C.glow]);
        spire(b, 0.24, n, style.sect === "hoa_son" ? 0.34 : 0.2, style, { y: 0.63 }, { detail: "low" });
    }
  });
}

/** Sân lát đá chữ nhật có gờ và mạch gạch. */
export function court(b: Sculpt, style: Style, w: number, d: number, z: number, h = 0.06, paint: Paint = style.stone): void {
  const bevel = Math.min(w, d) * 0.06;
  b.box(w, h, d, style.stoneDark, { z }, { bevel, topPaint: style.stoneDark });
  b.box(w - 0.1, h + 0.012, d - 0.1, style.stoneDark, { z }, { bevel, topPaint: paint });
  if (!b.fine) return;
  const line = mix(paint, style.stoneDark, 0.4);
  const y = h + 0.018;
  const [x1, z0, z1] = [w / 2 - 0.1, z - d / 2 + 0.1, z + d / 2 - 0.1];
  for (const k of [-0.34, 0, 0.34]) b.face([[k * w - 0.008, y, z1], [k * w + 0.008, y, z1], [k * w + 0.008, y, z0], [k * w - 0.008, y, z0]], line);
  const rows = Math.max(2, Math.round(d / 0.7));
  for (let i = 1; i < rows; i++) {
    const at = lerp(z0, z1, i / rows);
    b.face([[-x1, y, at + 0.008], [x1, y, at + 0.008], [x1, y, at - 0.008], [-x1, y, at - 0.008]], line);
  }
}

/** Khoảnh đất nện méo tự nhiên, dùng cho phái không lát đá. */
export function yard(b: Sculpt, w: number, d: number, at: P2, cliff: Paint, top: Paint, h = 0.08): void {
  terrace(b, outline(b, w, d, b.lod(16, 10), 2.8, 0.035, at), 0, h, { spread: 0.05, cliff, lip: mix(top, cliff, 0.35), top, bands: 1, rough: 0 });
}

/** Đường viền hình hoa: `petals` cánh tròn, lõm giữa hai cánh. */
export function blossom(r: number, petals: number, steps: number, dip = 0.16, at: P2 = [0, 0]): P2[] {
  return Array.from({ length: petals * steps }, (_, i) => {
    const t = i / steps;
    const a = ((t - 0.5) / petals) * Math.PI * 2;
    const k = r * (1 - dip * Math.abs(Math.cos(Math.PI * t)) ** 2.2);
    return [at[0] + Math.sin(a) * k, at[1] + Math.cos(a) * k];
  });
}

/** Khối thẳng đứng dựng trên một đường viền bất kỳ. */
export function slab(b: Sculpt, edge: readonly P2[], y0: number, y1: number, side: Paint, top: Paint): void {
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length]!;
    b.face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], side);
  });
  floor(b, edge, y1, top);
}

/** Cột trụ vây quanh một vòng tròn và lan can giữa các trụ, chừa cửa ở mặt trước. */
export function ringRail(b: Sculpt, r: number, y: number, h: number, style: Style, posts: number, mouth: number): void {
  const spots = Array.from({ length: posts }, (_, i): P2 => {
    const a = lerp(mouth, Math.PI * 2 - mouth, i / (posts - 1));
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
  balustrade(b, spots, h, style, y, 9);
}

/** Cờ vá, khăn phơi: mảnh vải nhỏ treo trên dây giữa hai cột. */
export function clothesline(b: Sculpt, from: P, to: P, cloths: readonly Paint[]): void {
  b.tube([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.05, (from[2] + to[2]) / 2], to], 0.008, 3, C.woodDark, false);
  cloths.forEach((paint, i) => {
    const [t0, t1] = [(i + 0.2) / cloths.length, (i + 0.82) / cloths.length];
    const drop = b.range(0.2, 0.3);
    const at = (t: number, y: number, out: number): P => [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - 0.05 * Math.sin(Math.PI * t) - y, lerp(from[2], to[2], t) + out];
    b.sheet([[at(t0, drop, 0.02), at(t1, drop * 0.92, 0.03)], [at(t0, drop * 0.5, 0.04), at(t1, drop * 0.5, 0.05)], [at(t0, 0, 0), at(t1, 0, 0)]], paint);
  });
}

/** Chái tranh dựa vào hông nhà, chống bằng cọc tre xiêu. */
export function leanTo(b: Sculpt, style: Style, w: number, d: number, h: number, at: At): void {
  b.at(at, () => {
    for (const z of SIDES) b.tube([[w * 0.5, 0, z * d * 0.38], [w * 0.44, h * 0.72, z * d * 0.4]], 0.035, b.lod(5, 4), style.pillar, false);
    const tones = [style.roof, style.roofAlt, mix(style.roof, C.straw, 0.5)];
    const cols = b.lod(6, 3);
    // Hai lá cạnh nhau chung một mép để không hở khe.
    const dips = Array.from({ length: cols + 1 }, () => b.range(0, 0.07));
    for (let i = 0; i < cols; i++) {
      const [z0, z1] = [lerp(d / 2, -d / 2, i / cols), lerp(d / 2, -d / 2, (i + 1) / cols)];
      const [low0, low1] = [h * 0.66 - dips[i]!, h * 0.66 - dips[i + 1]!];
      const lip = h * 0.06;
      b.face([[w * 0.62, low0, z0], [w * 0.62, low1, z1], [-w * 0.4, h + 0.06, z1], [-w * 0.4, h + 0.06, z0]], tones[i % 3]!);
      b.face([[w * 0.62, low1, z1], [w * 0.62, low0, z0], [w * 0.55, low0 - lip, z0], [w * 0.55, low1 - lip, z1]], style.edge);
      b.face([[w * 0.55, low1 - lip, z1], [w * 0.55, low0 - lip, z0], [-w * 0.4, h - 0.02, z0], [-w * 0.4, h - 0.02, z1]], style.edge);
    }
    for (const s of SIDES) {
      const low = h * 0.66 - dips[s > 0 ? 0 : cols]!;
      const end: P[] = [[w * 0.55, low - h * 0.06, (s * d) / 2], [w * 0.62, low, (s * d) / 2], [-w * 0.4, h + 0.06, (s * d) / 2], [-w * 0.4, h - 0.02, (s * d) / 2]];
      b.face(s > 0 ? end : end.reverse(), style.roof);
    }
  });
}

/** Nửa trái của lỗ cổng, từ chân lên đỉnh: x tính theo nửa bề rộng, y theo chiều cao. */
const openings = {
  arch: [[-1, 0], [-1, 0.58], [-0.84, 0.8], [-0.46, 0.95], [0, 1]],
  moon: [[-0.56, 0], [-0.86, 0.18], [-1, 0.46], [-0.9, 0.74], [-0.56, 0.93], [0, 1]],
  lotus: [[-0.9, 0], [-1, 0.4], [-0.9, 0.62], [-0.52, 0.78], [-0.2, 0.87], [0, 1]],
  fang: [[-1, 0], [-0.94, 0.45], [-0.6, 0.76], [0, 1]],
  square: [[-1, 0], [-1, 1]],
} as const satisfies Record<string, readonly P2[]>;

const mirrored = (half: readonly P2[], m: number, h: number, grow = 0): P2[] => {
  const left = half.map(([x, y]): P2 => [x * (m + grow), y * h + (y > 0 ? grow * Math.max(0, y * 2 - 1) : 0)]);
  const right = left.filter((p) => p[0] !== 0).map(([x, y]): P2 => [-x, y]);
  return [...left, ...right.reverse()];
};

/** Khối tường rộng `w` cao `h` dày `d` khoét lỗ cổng giữa, viền quanh lỗ nhô ra một chút. */
export function portal(b: Sculpt, w: number, h: number, d: number, kind: keyof typeof openings, m: number, mh: number, paint: Paint, trim: Paint, at: At = {}): void {
  const hole = mirrored(openings[kind], m, mh);
  b.at(at, () => {
    b.plate([[-w / 2, h], [-w / 2, 0], ...hole, [w / 2, 0], [w / 2, h]], d, paint);
    if (!b.fine) return;
    const rim = mirrored(openings[kind], m, mh, 0.07);
    const [z0, z1] = [d / 2, d / 2 + 0.03];
    for (let i = 0; i < hole.length - 1; i++) {
      const [p, q, r, t] = [hole[i]!, rim[i]!, rim[i + 1]!, hole[i + 1]!];
      b.face([[p[0], p[1], z1], [t[0], t[1], z1], [r[0], r[1], z1], [q[0], q[1], z1]], trim);
      b.face([[q[0], q[1], z1], [r[0], r[1], z1], [r[0], r[1], z0], [q[0], q[1], z0]], trim);
      b.face([[t[0], t[1], z1], [p[0], p[1], z1], [p[0], p[1], -z0], [t[0], t[1], -z0]], trim);
    }
  });
}

/**
 * Nhà nhỏ theo dáng của phái: Võ Đang tròn, Nga Mi sáu cạnh, Hoa Sơn và Minh Giáo mái dựng, Cái Bang tranh tre, Mặc Gia mái phẳng.
 * `open` là nhà trống, chỉ có cột và vách sau. Trả về độ cao nóc tính từ chân nhà.
 */
export function hut(b: Sculpt, style: Style, w: number, d: number, h: number, at: At, options: { open?: boolean; tiers?: 1 | 2 } = {}): number {
  const { open = false, tiers = 1 } = options;
  let top = h;
  b.at(at, () => {
    if (style.sect === "vo_dang" || style.sect === "nga_mi") {
      const round = style.sect === "vo_dang";
      const sides = round ? b.lod(14, 8) : 6;
      const r = (w + d) / 4;
      b.lathe([[r * 1.2, 0], [r * 1.16, 0.06], [r * 1.1, 0.06]], sides, [style.stoneDark, style.stone], {}, "top");
      const posts = round ? b.lod(8, 4) : 6;
      for (let i = 0; i < posts; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / posts;
        b.tube([[Math.sin(a) * r, 0.04, Math.cos(a) * r], [Math.sin(a) * r, h, Math.cos(a) * r]], r * 0.06, b.lod(5, 3), style.pillar, false);
      }
      const flat = r * 0.84 * Math.cos(Math.PI / sides);
      if (!open) {
        b.smooth(() => b.lathe([[r * 0.84, 0.05], [r * 0.84, h]], sides, style.wall, {}, "none"), round ? 40 : 1);
        doorway(b, 0, r * 0.56, h * 0.76, flat, 2, style);
        for (const k of SIDES) b.at({ ry: (k * Math.PI) / 3 }, () => lattice(b, 0, h * 0.34, r * 0.5, h * 0.38, round ? r * 0.84 * 0.985 : flat, style, b.fine));
      }
      b.lathe([[r * 1.03, h - 0.06], [r * 1.03, h]], sides, style.pillar, {}, "none");
      if (tiers === 2) {
        top += spire(b, r * 1.55, sides, r * 0.34, style, { y: top }, { detail: "rich", top: r * 0.66, tile: 0.18 });
        b.lathe([[r * 0.6, 0], [r * 0.58, h * 0.4]], sides, style.wall, { y: top - 0.01 }, "none");
        for (const k of b.fine ? [-1, 0, 1] : [0]) b.at({ ry: (k * Math.PI) / 3, y: top }, () => lattice(b, 0, h * 0.1, r * 0.28, h * 0.22, r * 0.6 * Math.cos(Math.PI / sides), style, b.fine));
        top += h * 0.38;
        top += spire(b, r * 1.12, sides, r * (round ? 0.8 : 0.9), style, { y: top }, { detail: "rich", finial: r * 0.4, tile: 0.17, sag: 0.5 });
      } else top += spire(b, r * 1.6, sides, r * (round ? 0.95 : 1.05), style, { y: top }, { detail: "rich", finial: r * 0.42, tile: 0.18, sag: 0.5 });
      return;
    }
    const steep = { hoa_son: 1.2, minh_giao: 0.92, cai_bang: 0.7 }[style.sect as string];
    const pitch = steep === undefined ? {} : { pitch: steep };
    if (open) {
      for (const x of w > 1 ? [-0.5, 0, 0.5] : [-0.5, 0.5]) for (const z of SIDES) if (x || z < 0) b.tube([[x * w, 0, (z * d) / 2], [x * w, h + 0.02, (z * d) / 2]], 0.042, b.lod(6, 4), style.sect === "cai_bang" ? C.bamboo : style.pillar, false);
      b.box(w * 0.98, h * 0.5, 0.05, style.wall, { y: 0.02, z: -d / 2 });
      b.box(w * 1.08, 0.06, 0.06, style.pillar, { y: h - 0.06, z: d / 2 }, { under: true });
    } else if (style.sect === "cai_bang") {
      b.box(w, h, d * 0.86, style.wall);
      for (let i = 0; i < b.lod(8, 0); i++) panel(b, lerp(-w * 0.47, w * 0.47, i / 7), 0, 0.022, h, d * 0.43 + 0.006, style.wallDark);
      panel(b, 0, 0, w * 0.26, h * 0.8, d * 0.43 + 0.014, style.door);
      for (const k of SIDES) panel(b, k * w * 0.32, h * 0.34, w * 0.18, h * 0.36, d * 0.43 + 0.014, style.window);
      for (const k of SIDES) b.tube([[k * w * 0.54, 0, d * 0.54], [k * w * 0.52, h + 0.04, d * 0.54]], 0.036, b.lod(6, 4), C.bamboo, false);
    } else {
      b.box(w * 1.16, 0.07, d * 1.24, style.stoneDark, {}, { topPaint: style.stone });
      room(b, w, h - 0.06, d * 0.9, style, { y: 0.06 }, { columns: 4, porch: 0.07, detail: "rich", sideWindows: true });
    }
    const gable = steep === undefined && style.sect !== "mac_gia" && w > d * 1.15;
    if (tiers === 2) {
      top += skirt(b, w * 1.34, d * 1.5, w * 0.68, d * 0.6, style, { y: h - 0.01 }, { detail: "rich", tile: 0.19, pitch: (steep ?? style.pitch) * 0.6 });
      b.box(w * 0.66, h * 0.46, d * 0.58, style.wall, { y: top - 0.03 });
      for (const k of SIDES) lattice(b, k * w * 0.17, top + h * 0.1, w * 0.17, h * 0.24, d * 0.29 + 0.002, style, b.fine);
      top += h * 0.43 - 0.02;
      top += roof(b, w * 0.96, d * 1.04, style, { y: top }, { detail: "rich", tile: 0.18, gable, ...pitch });
    } else top += roof(b, w * 1.36, d * 1.54, style, { y: h - 0.01 }, { detail: "rich", tile: 0.19, gable, crest: style.sect === "cai_bang", ...pitch });
  });
  return top;
}
