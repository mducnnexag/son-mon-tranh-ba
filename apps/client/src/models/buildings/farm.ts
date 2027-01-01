/** Linh Điền: ruộng bậc thang ôm sườn đồi. Mỗi phái một vụ mùa và một kiểu bờ ruộng. */
import type { SectId } from "@smtb/config";
import { brazier, flame, gear, gourd, greatSword, hangingLamp, heron, lotus, waterWheel } from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { lerp, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import { blossom, by, guardian, hut, sectTree, SIDES, thicket, type Build, type Size } from "./common.ts";

/** Một luống chạy theo bờ trước của thửa; `square` là độ vuông của bờ. */
type Row = { center: P2; rx: number; rz: number; y: number; count: number; square: number };
type Land = {
  soil: Paint;
  lip: Paint;
  /** Mặt thửa chẵn và thửa lẻ. */
  top: readonly [Paint, Paint];
  /** Bờ ruộng: số mũ vuông vức, hoặc viền hoa của Nga Mi. */
  square: number;
  points: number;
  rise: number;
  plant: (b: Sculpt, row: Row, level: number) => void;
};

/** Điểm trên cung trước của thửa, `t` từ 0 (trái) tới 1 (phải). */
const arc = (row: Row, t: number, out = 0, h = 0): P => {
  const a = lerp(-1.5, 1.5, t);
  const r = (Math.abs(Math.sin(a)) ** row.square + Math.abs(Math.cos(a)) ** row.square) ** (-1 / row.square);
  return [row.center[0] + Math.sin(a) * r * (row.rx + out), row.y + h, row.center[1] + Math.cos(a) * r * (row.rz + out)];
};

/** Luống lúa răng cưa. */
const grain = (light: Paint, dark: Paint, tall = 1) => (b: Sculpt, row: Row): void => {
  const n = b.lod(row.count, Math.ceil(row.count * 0.6));
  const tops = Array.from({ length: n + 1 }, (_, i) => arc(row, i / n, b.range(-0.015, 0.015), tall * (i % 2 ? b.range(0.2, 0.25) : b.range(0.11, 0.14))));
  for (let i = 0; i < n; i++) {
    const tone = i % 2 ? dark : light;
    b.face([arc(row, i / n, 0.055, -0.005), arc(row, (i + 1) / n, 0.055, -0.005), tops[i + 1]!, tops[i]!], tone);
    b.face([arc(row, (i + 1) / n, -0.055, -0.005), arc(row, i / n, -0.055, -0.005), tops[i]!, tops[i + 1]!], tone);
  }
};

/** Hàng chè cắt tròn chạy theo bờ. */
const hedge = (light: Paint, dark: Paint) => (b: Sculpt, row: Row, level: number): void => {
  const n = b.lod(8, 5);
  const parts = 3;
  for (let k = 0; k < parts; k++) {
    const [t0, t1] = [(k + 0.06) / parts, (k + 0.94) / parts];
    const line = Array.from({ length: Math.ceil(n / parts) + 1 }, (_, i) => arc(row, lerp(t0, t1, i / Math.ceil(n / parts)), 0, 0.05));
    b.smooth(() => b.tube(line, 0.078, b.lod(6, 4), (k + level) % 2 ? light : dark), 70);
  }
};

/** Cụm hoa hoặc rau mọc thưa theo bờ. */
const tufts = (draw: (b: Sculpt, i: number) => void, thin = 1) => (b: Sculpt, row: Row): void => {
  const n = Math.max(3, Math.round(row.count * b.lod(0.6, 0.45) * thin));
  for (let i = 0; i < n; i++) {
    const [x, y, z] = arc(row, (i + 0.5) / n, b.range(-0.03, 0.03));
    b.at({ x, y: y - 0.005, z, ry: b.range(0, 2), s: b.range(0.88, 1.12) }, () => draw(b, i));
  }
};

const poison = tufts((b, i) => {
  b.tube([[0, 0, 0], [0.02, 0.2, 0]], 0.014, 3, "#4f7a45", false);
  b.lathe([[0.02, 0.15], [0.085, 0.24], [0, 0.34]], b.lod(5, 4), [i % 3 ? "#a77fc0" : "#7fc7a6", i % 3 ? "#8a5fa8" : "!#b6e0a0"]);
  b.lathe([[0.08, 0], [0, 0.1]], 4, "#4d7049");
});

const greens = tufts((b, i) => {
  if (i % 3 === 2) return b.lathe([[0.05, 0], [0.11, 0.06], [0.09, 0.12], [0, 0.13]], b.lod(7, 4), "#d07a2c");
  b.lathe(b.fine ? [[0.05, 0], [0.12, 0.09], [0.07, 0.13], [0, 0.11]] : [[0.05, 0], [0.12, 0.09], [0, 0.13]], b.lod(6, 4), ["#5f8a3f", "#8fb356", "#a9c86c"]);
});

/** Lá sen nổi và hoa sen nở so le. */
const pads = tufts((b, i) => {
  b.lathe([[0.13, 0.012], [0, 0.02]], 6, i % 2 ? "#6f9a5c" : "#5c8a55", {}, "none");
  if (i % 2) lotus(b, 0.11, b.lod(6, 5), 1, 0.6, { x: 0.05, y: 0.02 });
}, 0.9);

const lands: Record<SectId, Land> = {
  thieu_lam: { soil: "#a5794a", lip: "#d19a2c", top: ["#9db7a0", "#cf9f3c"], square: 4.2, points: 16, rise: 1, plant: grain("#e6b53c", "#d19a2c") },
  vo_dang: { soil: "#a59f8a", lip: "#7f9f6a", top: ["#a9b98a", "#98ad7c"], square: 2, points: 16, rise: 1.1, plant: hedge("#8aab5e", "#719859") },
  nga_mi: { soil: "#d3a8a0", lip: "#f2dcd2", top: ["#86b4b4", "#93bdb8"], square: 2, points: 30, rise: 0.9, plant: pads },
  hoa_son: { soil: "#b0bcc2", lip: "#d5dcd8", top: ["#abc0a8", "#9fb69f"], square: 2.3, points: 9, rise: 1.5, plant: hedge("#4f806a", "#3f6b5f") },
  cai_bang: { soil: "#7c6b40", lip: "#8c8f45", top: ["#96934e", "#858344"], square: 2.5, points: 12, rise: 0.84, plant: greens },
  duong_mon: { soil: "#504a60", lip: "#57705a", top: ["#5f5466", "#515e52"], square: 5, points: 16, rise: 0.84, plant: poison },
  minh_giao: { soil: "#4f4440", lip: "#8c3a24", top: [C.fireDeep, "#5d4a44"], square: 2.2, points: 8, rise: 1.15, plant: grain("#c94a2c", "#9a3322", 1.1) },
  mac_gia: { soil: "#77736d", lip: "#a8a294", top: ["#7fa9a8", "#a9a257"], square: 7, points: 16, rise: 1, plant: grain("#bdb552", "#9c9842", 1.1) },
};

/** Bù nhìn giang tay đội nón. */
function scarecrow(b: Sculpt, shirt: Paint, at: At): void {
  b.at(at, () => {
    b.tube([[0, 0, 0], [0, 0.62, 0]], 0.025, 4, C.woodDark, false);
    b.tube([[-0.24, 0.44, 0], [0.24, 0.46, 0]], 0.02, 4, C.woodDark);
    b.lathe([[0.15, 0.2], [0.07, 0.48]], b.lod(7, 5), shirt, {}, "both");
    for (const k of SIDES) b.flap([[k * 0.06, 0.47, 0.02], [k * 0.24, 0.47, 0.02], [k * 0.22, 0.32, 0.03]], shirt);
    b.lathe([[0.05, 0.48], [0.07, 0.56], [0.05, 0.62]], b.lod(6, 4), C.straw);
    b.lathe([[0.2, 0.59], [0, 0.75]], b.lod(8, 6), C.straw, {}, "both");
  });
}

/** Giàn bầu hồ lô. */
function trellis(b: Sculpt, w: number, at: At): void {
  b.at(at, () => {
    for (const x of SIDES) for (const z of SIDES) b.tube([[x * w * 0.5, 0, z * 0.2], [x * w * 0.48, 0.62, z * 0.18]], 0.024, 4, C.bamboo, false);
    for (const z of [-0.18, 0, 0.18]) b.tube([[-w * 0.56, 0.62, z], [w * 0.56, 0.62, z]], 0.016, 3, C.bambooDark);
    for (let i = 0; i < b.lod(5, 3); i++) b.at({ x: lerp(-w * 0.42, w * 0.42, i / (b.lod(5, 3) - 1)), y: 0.64, z: b.range(-0.08, 0.08), ry: i }, () => b.lathe([[0.2, 0], [0, 0.09]], 5, i % 2 ? "#6f9a4a" : "#5c8540", {}, "both"));
    for (const [i, x] of [-0.34, 0.02, 0.36].entries()) gourd(b, 0.24, { x: x * w, y: 0.36, z: 0.1 }, i % 2 ? "#b9c069" : "#c98a3c");
  });
}

/** Vật riêng của từng phái đặt quanh ruộng. `front` là mép trước của thửa thấp nhất, `first` là mặt thửa đó. */
function extras(b: Sculpt, style: Style, size: Size, full: number, rise: number): void {
  const edge = full * 0.5;
  const low = rise;
  switch (style.sect) {
    case "thieu_lam":
      if (size > 1) scarecrow(b, style.pillar, { x: edge * 0.84, y: low, z: edge * 0.56 });
      if (size === 3) for (const [x, z] of [[0.86, 0.06], [0.84, 0.3]] as const) b.at({ x: x * edge, y: low, z: z * edge }, () => b.lathe([[0.15, 0], [0.19, 0.1], [0.1, 0.3], [0, 0.36]], b.lod(8, 5), C.straw));
      return;
    case "vo_dang":
      if (size > 1) heron(b, 0.52, { x: edge * 0.7, y: low, z: edge * 0.26, ry: 2.6 });
      if (size === 3) heron(b, 0.46, { x: edge * 0.5, y: low, z: edge * 0.52, ry: 0.4 });
      return sectTree(b, style, { x: edge * 0.66, y: low, z: -edge * 0.42, s: by(size, 0.7, 0.9, 1.1) });
    case "nga_mi":
      sectTree(b, style, { x: edge * 0.66, y: low, z: -edge * 0.36, s: by(size, 0.75, 0.95, 1.15) });
      if (size > 1) lotus(b, by(size, 0, 0.26, 0.34), b.lod(9, 6), 2, 0.75, { x: edge * 0.5, y: low + 0.01, z: edge * 0.62 });
      return;
    case "hoa_son":
      b.rock(0.3, by(size, 0.6, 0.9, 1.2), "#b2bfc7", { x: edge * 0.66, y: low - 0.05, z: -edge * 0.34 }, { sides: b.lod(7, 5), top: "#b0c3b4" });
      sectTree(b, style, { x: edge * 0.66, y: low + by(size, 0.5, 0.8, 1.05), z: -edge * 0.34, s: by(size, 0.5, 0.6, 0.7) });
      if (size === 3) greatSword(b, 1.0, style, { x: edge * 0.72, y: low - 0.04, z: edge * 0.16, rz: -0.1, ry: -0.3 });
      return;
    case "cai_bang":
      trellis(b, by(size, 0.66, 0.84, 1.0), { x: edge * 0.5, y: low, z: -edge * 0.2, ry: -0.5 });
      if (size > 1) scarecrow(b, style.banner, { x: edge * 0.56, y: low, z: edge * 0.62, rz: 0.1 });
      if (size === 3) b.at({ x: -edge * 0.68, y: low, z: edge * 0.3 }, () => b.lathe([[0.2, 0], [0.25, 0.14], [0.13, 0.42], [0, 0.5]], b.lod(8, 5), [C.straw, style.roof, style.roofAlt]));
      return;
    case "duong_mon":
      thicket(b, 4, { x: edge * 0.66, y: low - 0.02, z: -edge * 0.4, s: by(size, 0.9, 1.1, 1.3) });
      if (size > 1) guardian(b, style, by(size, 0, 0.8, 0.95), { x: edge * 0.84, y: low, z: edge * 0.6, ry: Math.PI });
      if (size === 3) guardian(b, style, 0.85, { x: -edge * 0.84, y: low, z: edge * 0.66 });
      return;
    case "minh_giao":
      // Mạch lửa rỉ qua khe đá.
      for (const [x, z, h] of ([[0.68, -0.16, 0.5], [0.72, -0.42, 0.8], [-0.7, 0.24, 0.4]] as const).slice(0, size)) {
        b.rock(0.22, h * 0.8, "#4d4340", { x: x * edge, y: low - 0.04, z: z * edge }, { sides: b.lod(6, 5), top: "#8c3a24" });
        flame(b, 0.1, h * 0.5, { x: x * edge, y: low + h * 0.66, z: z * edge }, b.lod(2, 1));
      }
      if (size > 1) brazier(b, 0.15, 0.34, style, { x: edge * 0.62, y: low, z: edge * 0.6 }, b.lod(3, 2));
      return;
    default: {
      // Guồng nước múc lên máng gỗ dẫn vào thửa trên.
      const r = by(size, 0.36, 0.46, 0.56);
      b.at({ x: edge * 0.72, y: low, z: -edge * 0.1 }, () => {
        for (const k of SIDES) b.tube([[k * 0.2, -0.02, 0.16], [k * 0.2, r, 0], [k * 0.2, -0.02, -0.16]], 0.03, b.lod(4, 3), style.pillar, false);
        waterWheel(b, r, 0.24, { y: r * 1.02 });
        gear(b, r * 0.42, 0.06, 8, { x: 0.27, y: r * 1.02, ry: Math.PI / 2 }, style.edge, style.ridge);
      });
      b.at({ x: edge * 0.3, y: low + r * 1.7, z: -edge * 0.1 }, () => {
        b.box(edge * 0.74, 0.06, 0.16, C.wood, { rz: 0.06 }, { under: true, topPaint: "#7fa9a8" });
        for (const x of [-0.28, 0.2]) b.box(0.06, r * 1.7, 0.06, style.pillar, { x: x * edge, y: -r * 1.7 });
      });
      return;
    }
  }
}

/** Ruộng rộng ngang hơn sâu, để bóng không lẫn với sân tập và miệng hang. */
const DEPTH = 0.77;

export const farm: Build = (b, style, size) => {
  const land = lands[style.sect];
  const full = by(size, 2.3, 2.9, 3.46);
  const rise = by(size, 0.2, 0.22, 0.24) * land.rise;
  const levels = size + 1;
  /** Mỗi thửa lùi về sau vừa đủ để lưng các thửa gần thẳng hàng. */
  const back = ((DEPTH / 2) * 0.62 * 0.9) / levels;
  const petals = style.sect === "nga_mi";
  let top: P2 = [0, 0];
  for (let i = 0; i < levels; i++) {
    const k = 1 - (i * 0.62) / levels;
    const [w, d] = [full * k, full * DEPTH * k];
    top = [-full * back * 0.55 * i, -full * back * i];
    const y = i * rise;
    const edge = petals ? blossom(w * 0.5, 6, b.lod(5, 3), 0.14, top) : outline(b, w, d, b.lod(land.points, Math.min(land.points, 10)), land.square, land.square > 3 ? 0.012 : 0.04, top);
    terrace(b, edge, i ? y - 0.02 : 0, y + rise, { spread: 0.05, cliff: land.soil, lip: land.lip, top: land.top[i % 2]!, bands: 1, rough: 0 });
    if (i === levels - 1) break;
    const next = 1 - ((i + 1) * 0.62) / levels;
    // Các luống chạy giữa bờ trước của thửa này và chân thửa trên.
    for (const t of petals || style.sect === "duong_mon" ? [0.5] : land.square > 3 ? [0.4, 0.8] : [0.24, 0.74]) {
      const front = lerp(d * 0.5, full * ((DEPTH / 2) * next - back), t);
      land.plant(b, { center: top, rx: lerp(w * 0.5, w * 0.5 * (next / k) + full * 0.02, t), rz: front, y: y + rise, count: by(size, 9, 11, 12), square: petals ? 2 : land.square }, i);
    }
  }
  // Nhà canh ruộng trên thửa cao nhất.
  const s = by(size, 0.66, 0.84, 1.0);
  const high = levels * rise;
  hut(b, style, 0.72 * s, 0.56 * s, 0.5 * s, { x: top[0], y: high - 0.01, z: top[1] }, { open: size === 1, tiers: size === 3 && style.sect !== "cai_bang" ? 2 : 1 });
  if (style.sect === "duong_mon") for (const k of SIDES) hangingLamp(b, 0.055, { x: top[0] + k * 0.34 * s, y: high + 0.5 * s, z: top[1] + 0.44 * s }, style.window, style.edge);
  extras(b, style, size, full, rise);
};
