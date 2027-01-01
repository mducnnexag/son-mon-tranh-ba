/** Tám công trình trong cảnh sơn môn. Đổi vật liệu và mái theo phái, ba cỡ theo cấp. Nền tối đa 4 × 4. */
import type { BuildingId } from "@smtb/config";
import { archway, banner, flame, hall, pagoda, rampart, roof, room, spire } from "./architecture.ts";
import { bamboo, maple, outline, pine, plum, terrace } from "./nature.ts";
import { C, type Style } from "./palette.ts";
import { log, oreCart } from "./props.ts";
import { mix, type At, type P, type P2, type Paint, type Sculpt } from "./sculpt.ts";

export type Size = 1 | 2 | 3;
type Build = (b: Sculpt, style: Style, size: Size) => void;

const by = <T>(size: Size, one: T, two: T, three: T): T => (size === 1 ? one : size === 2 ? two : three);

export function sectTree(b: Sculpt, style: Style, at: At): void {
  b.at(at, () => {
    if (style.sect === "hoa_son") pine(b);
    else if (style.sect === "thieu_lam") maple(b);
    else plum(b);
  });
}

/** Vật canh hai bên lối vào: lư hương, đèn xanh hoặc đài lửa. */
export function guardian(b: Sculpt, style: Style, s: number, at: At): void {
  b.at({ ...at, s }, () => {
    if (style.sect === "minh_giao") {
      b.lathe([[0.19, 0], [0.08, 0.14], [0.21, 0.46], [0, 0.44]], 5, [style.stone, C.coal, C.ink]);
      flame(b, 0.16, 0.5, { y: 0.42 }, 2);
    } else if (style.sect === "thieu_lam") {
      b.lathe([[0.14, 0], [0.1, 0.12], [0.24, 0.3], [0.18, 0.5], [0.23, 0.56], [0, 0.52]], 5, [C.hoeDark, C.hoe, C.hoe, C.hoeDark, C.ink]);
    } else {
      b.lathe(
        [[0.14, 0], [0.055, 0.1], [0.055, 0.4], [0.15, 0.46], [0.09, 0.47], [0.09, 0.64], [0.23, 0.62], [0, 0.86]],
        5,
        [style.stoneDark, style.stone, style.stone, style.stone, C.glow, style.roofAlt, style.roof],
      );
    }
  });
}

/** Sân lát đá mỏng gắn các món rời vào một khối. */
function apron(b: Sculpt, style: Style, w: number, d: number, z: number): void {
  b.box(w, 0.045, d, style.stoneDark, { z }, { bevel: Math.min(w, d) * 0.12, topPaint: style.stone });
}

/** Chính Điện. */
const mainHall: Build = (b, style, size) => {
  const tall = style.sect === "hoa_son";
  const w = by(size, 2.3, 2.8, 3.3) * (tall ? 0.94 : 1);
  const d = w * 0.68;
  const base = by(size, 0.22, 0.32, 0.42);
  const wall = w * (tall ? 0.3 : 0.25);
  hall(b, w, d, style, { z: -0.25 }, { base, wall, tiers: size, columns: by(size, 4, 4, 6), detail: size === 1 ? "mid" : "high", eave: 0.22 });
  const front = d * 0.6 - 0.25 + base;
  apron(b, style, w * (size === 1 ? 1.2 : 1.24), d * 0.62 + front * 0.5 + 0.5, front - (d * 0.62 + front * 0.5 + 0.5) / 2 + 0.3);
  for (const k of [-1, 1]) guardian(b, style, by(size, 0.75, 0.95, 1.15), { x: k * w * 0.38, z: front + 0.1 });
  if (size > 1) for (const k of [-1, 1]) banner(b, by(size, 1, 1.5, 1.9), style, { x: k * w * 0.56, z: front - 0.06 }, k > 0 ? 1 : -1);
  if (size === 3) {
    // Hai lầu chuông trống chầu hai bên.
    for (const k of [-1, 1]) {
      b.at({ x: k * 1.66, z: -0.7 }, () => {
        b.box(0.62, 0.3, 0.62, style.stoneDark, {}, { top: 0.92, topPaint: style.stone });
        b.lathe([[0.27, 0.28], [0.26, 0.9]], 4, style.wall, {}, "none");
        spire(b, 0.52, 4, 0.5, style, { y: 0.88 }, { finial: 0.26 });
      });
    }
  }
};

/** Luống lúa: sống lúa răng cưa chạy theo cung tròn trước mặt ruộng. */
function riceRow(b: Sculpt, center: P2, rx: number, rz: number, y: number, count: number, crop: readonly [Paint, Paint]): void {
  const at = (i: number, out: number, h: number): P => {
    const a = -1.5 + (3 * i) / count;
    return [center[0] + Math.sin(a) * (rx + out), y + h, center[1] + Math.cos(a) * (rz + out)];
  };
  const tops = Array.from({ length: count + 1 }, (_, i) => at(i, b.range(-0.015, 0.015), i % 2 ? b.range(0.2, 0.25) : b.range(0.11, 0.14)));
  for (let i = 0; i < count; i++) {
    const tone = crop[i % 2]!;
    b.face([at(i, 0.055, -0.005), at(i + 1, 0.055, -0.005), tops[i + 1]!, tops[i]!], tone);
    b.face([at(i + 1, -0.055, -0.005), at(i, -0.055, -0.005), tops[i]!, tops[i + 1]!], tone);
  }
}

/** Linh Điền: ruộng bậc thang ôm sườn đồi, mỗi phái một vụ mùa. */
const farm: Build = (b, style, size) => {
  const crop = { thieu_lam: ["#e6b53c", "#d19a2c"], hoa_son: ["#8fb56a", "#6b9a5a"], minh_giao: ["#b5482f", "#8f3526"] }[style.sect] as [Paint, Paint];
  const water = { thieu_lam: "#9db7a0", hoa_son: "#86aebf", minh_giao: "#6f6a78" }[style.sect];
  const field = { thieu_lam: "#cf9f3c", hoa_son: "#86a75c", minh_giao: "#6e4b3e" }[style.sect];
  const soil = { thieu_lam: "#a5794a", hoa_son: "#9aa08c", minh_giao: "#5d4a44" }[style.sect];
  const steps = size + 1;
  const full = by(size, 2.5, 3.1, 3.7);
  const rise = by(size, 0.22, 0.24, 0.26);
  for (let i = 0; i < steps; i++) {
    const k = 1 - (i * 0.62) / steps;
    const [w, d] = [full * k, full * 0.92 * k];
    const at: P2 = [-full * 0.12 * i * 0.6, -full * 0.16 * i * 0.9];
    const y = i * rise;
    const edge = outline(b, w, d, 12, 2.6, 0.04, at);
    terrace(b, edge, i ? y - 0.02 : 0, y + rise, { spread: 0.07, cliff: soil, lip: crop[1], top: i % 2 ? field : water, bands: 1, rough: 0 });
    // Hai luống lúa chạy theo bờ trước của thửa.
    for (const row of [0.44, 0.35]) riceRow(b, at, w * row, d * row, y + rise, by(size, 9, 11, 12), crop);
  }
  // Chòi canh ruộng trên thửa cao nhất.
  const top: P2 = [-full * 0.072 * (steps - 1), -full * 0.144 * (steps - 1)];
  b.at({ x: top[0], y: steps * rise, z: top[1], s: by(size, 0.72, 0.9, 1.1) }, () => {
    for (const [x, z] of [[-0.26, 0.2], [0.26, 0.2], [-0.26, -0.2], [0.26, -0.2]] as const) b.tube([[x, 0, z], [x, 0.5, z]], 0.035, 4, style.pillar, false);
    b.box(0.6, 0.08, 0.48, C.wood, { y: 0.14 }, { under: true });
    roof(b, 0.98, 0.8, style, { y: 0.48 }, { detail: size === 1 ? "low" : "mid" });
  });
  if (size > 1) {
    // Bù nhìn giang tay.
    b.at({ x: full * 0.2, y: rise, z: full * 0.2 }, () => {
      b.tube([[0, 0, 0], [0, 0.62, 0]], 0.025, 4, C.woodDark);
      b.tube([[-0.24, 0.44, 0], [0.24, 0.44, 0]], 0.02, 4, C.woodDark);
      b.lathe([[0.15, 0.2], [0.07, 0.48]], 5, style.banner);
      b.lathe([[0, 0.6], [0.2, 0.58], [0, 0.74]], 6, C.straw);
    });
  }
};

/** Trúc Lâm: lán gỗ giữa bụi trúc cao, gỗ xếp thành đống. */
const lumber: Build = (b, style, size) => {
  const s = by(size, 1, 1.2, 1.4);
  const edge = outline(b, by(size, 2.5, 3.1, 3.7), by(size, 2.3, 2.9, 3.5), 12, 2.6, 0.05);
  const turf = { thieu_lam: "#a9a45c", hoa_son: "#8fa886", minh_giao: "#6e6650" }[style.sect];
  terrace(b, edge, 0, 0.09, { spread: 0.05, cliff: style.stoneDark, lip: turf, top: turf, bands: 1, rough: 0 });
  b.at({ x: -0.32 * s, y: 0.08, z: -0.05 * s, ry: 0.12 }, () => {
    const [w, d, h] = [1.25 * s, 0.9 * s, 0.62 * s];
    for (const [i, x] of [-0.5, 0, 0.5].entries()) {
      for (const z of [-0.5, 0.5]) if (i !== 1 || z < 0) b.tube([[x * w, 0, z * d], [x * w, h, z * d]], 0.045 * s, 5, style.pillar, false);
    }
    b.box(w, h * 0.55, 0.05, C.wood, { z: -d / 2 });
    roof(b, w * 1.35, d * 1.5, style, { y: h - 0.02 }, { gable: size > 1, detail: size === 1 ? "mid" : "high" });
    for (const [x, y] of by<readonly P2[]>(size, [[-0.2, 0.1], [0.02, 0.1], [-0.09, 0.28]], [[-0.3, 0.1], [-0.08, 0.1], [0.14, 0.1], [-0.19, 0.28], [0.03, 0.28]], [[-0.3, 0.1], [-0.08, 0.1], [0.14, 0.1], [-0.19, 0.28], [0.03, 0.28], [-0.08, 0.46]])) {
      log(b, 0.95 * s, 0.1, { x, y, z: 0.05, ry: Math.PI / 2 }, by(size, 5, 6, 6));
    }
  });
  // Khung xẻ gỗ với thân cây đang cưa.
  b.at({ x: 0.52 * s, y: 0.08, z: 0.72 * s, ry: -0.3 }, () => {
    for (const k of [-1, 1]) for (const j of [-1, 1]) b.tube([[k * 0.3, 0, j * 0.16], [k * 0.3, 0.36, -j * 0.05]], 0.028, 3, C.woodDark, false);
    log(b, 1, 0.09, { y: 0.35 });
    b.plate([[-0.03, 0], [0.03, 0], [0.05, 0.3], [-0.05, 0.3]], 0.02, C.steel, { x: 0.08, y: 0.32, ry: Math.PI / 2 }, C.iron);
  });
  const grove: readonly (readonly [number, number, number])[] = [
    [0.72, -0.62, 1.5], [0.98, -0.12, 1.25], [-0.95, -0.72, 1.45], [0.1, -0.9, 1.6], [-1.2, 0.3, 1.1], [0.45, -0.86, 1.35], [1.1, -0.55, 1.5], [-0.5, -0.95, 1.55], [-1.15, -0.25, 1.35],
  ];
  for (const [x, z, h] of grove.slice(0, by(size, 4, 7, 9))) b.at({ x: x * s, y: 0.08, z: z * s, s: h * by(size, 0.95, 1.05, 1.2) }, () => bamboo(b, size === 1 ? 2 : 3));
};

/** Khoáng Động: vách đá có miệng hang chống gỗ, đường ray và xe quặng. */
const mine: Build = (b, style, size) => {
  const s = by(size, 1, 1.22, 1.45);
  const tint = { thieu_lam: ["#a5937a", "#c7b593"], hoa_son: ["#7f8b93", "#b4bfc3"], minh_giao: ["#4b4340", "#6b5c56"] }[style.sect] as [Paint, Paint];
  b.at({ s }, () => {
    terrace(b, outline(b, by(size, 2.5, 2.55, 2.6), 2.5, by(size, 8, 10, 10), 2.8, 0.05), 0, 0.05, { spread: 0.04, cliff: tint[0], lip: tint[1], top: mix(tint[1], style.stone, 0.5), bands: 1, rough: 0 });
    b.rock(0.72, 1.35, tint[0], { x: -0.62, z: -0.5 }, { sides: by(size, 6, 7, 7), top: tint[1] });
    b.rock(0.66, 1.1, tint[0], { x: 0.66, z: -0.48 }, { sides: by(size, 6, 7, 7), top: tint[1] });
    b.rock(0.72, 1.72, tint[0], { x: 0.05, z: -0.82 }, { sides: by(size, 6, 7, 7), top: tint[1] });
    if (size > 1) b.rock(0.5, 2, tint[1], { x: -0.28, z: -0.95 }, { sides: 6, top: tint[1] });
    if (size > 1) b.rock(0.24, 0.3, tint[1], { x: 1.0, z: 0.3 }, { sides: 5 });
    b.rock(0.28, 0.36, tint[0], { x: -1.02, z: 0.26 }, { sides: 5, top: tint[1] });
    // Miệng hang: khối tối nhô khỏi vách, khung gỗ và mái che.
    b.box(0.86, 0.86, 0.5, tint[0], { z: -0.14 }, { top: 0.92 });
    b.plate([[-0.3, 0], [0.3, 0], [0.3, 0.44], [0.16, 0.66], [-0.16, 0.66], [-0.3, 0.44]], 0.03, "#1d1817", { z: 0.115 });
    for (const k of [-1, 1]) b.box(0.1, 0.72, 0.12, style.pillar, { x: k * 0.36, z: 0.14, rz: k * 0.05 });
    b.box(0.94, 0.11, 0.15, style.pillar, { y: 0.7, z: 0.14 }, { under: true });
    roof(b, 1.24, 0.62, style, { y: 0.8, z: 0.06 }, { detail: size === 1 ? "mid" : "high", pitch: style.pitch * 1.1 });
    if (size > 1) {
      for (const k of [-1, 1]) {
        b.lathe([[0.03, 0], [0.065, 0.05], [0.065, 0.13], [0.03, 0.18]], 5, C.glow, { x: k * 0.52, y: 0.5, z: 0.3 }, "both");
        b.tube([[k * 0.52, 0.67, 0.3], [k * 0.52, 0.8, 0.3]], 0.014, 3, C.woodDark, false);
      }
    }
    // Đường ray chạy ra ngoài.
    const ties = by(size, 3, 5, 5);
    for (let i = 0; i < ties; i++) b.box(0.44, 0.035, 0.07, C.woodDark, { y: 0.045, z: 0.26 + (i * 0.8) / (ties - 1) });
    for (const k of [-1, 1]) b.box(0.035, 0.06, 1.02, C.ironLight, { x: k * 0.14, y: 0.045, z: 0.64 });
    oreCart(b, { z: 0.72, y: 0.085, s: 0.85 }, C.ironLight, size > 1);
    // Đống quặng và quặng lộ trên vách.
    b.rock(0.24, 0.24, C.iron, { x: 0.56, z: 0.66 }, { sides: 6, top: C.ironLight });
    const veins: readonly P[] = [[-0.66, 0.98, 0.06], [0.72, 0.72, 0.1], [0.1, 1.5, -0.22], [-0.98, 0.5, 0.02]];
    for (const [x, y, z] of veins.slice(0, by(size, 1, 3, 4))) b.lathe([[0, -0.1], [0.1, 0], [0, 0.16]], 4, "#a9c4d4", { x, y, z, rx: 0.5, rz: x * 0.4 });
    if (size === 3) {
      // Tháp trục kéo quặng.
      b.at({ x: -0.78, z: 0.66 }, () => {
        for (const [x, z] of [[-0.18, 0.18], [0.18, 0.18], [0.18, -0.18], [-0.18, -0.18]] as const) b.tube([[x * 1.3, 0, z * 1.3], [x * 0.5, 0.92, z * 0.5]], 0.03, 3, C.woodDark, false);
        b.lathe([[0.3, 0.9], [0, 1.16]], 4, style.roof, {}, "both");
        log(b, 0.3, 0.06, { y: 0.66 });
        b.tube([[0, 0.62, 0], [0, 0.14, 0]], 0.012, 3, C.straw, false);
        b.lathe([[0.07, 0], [0.09, 0.14]], 6, C.wood, {}, "both");
      });
    }
  });
};

/** Giá gỗ cắm binh khí. */
function weaponRack(b: Sculpt, style: Style, w: number, count: number, at: At): void {
  b.at(at, () => {
    for (const k of [-1, 1]) b.box(0.05, 0.42, 0.16, style.pillar, { x: (k * w) / 2 });
    for (const y of [0.12, 0.34]) b.box(w, 0.045, 0.05, style.pillar, { y }, { under: true });
    for (let i = 0; i < count; i++) {
      const x = -w / 2 + (w * (i + 0.6)) / (count + 0.2);
      b.tube([[x, 0.02, 0.07], [x, 0.78, -0.03]], 0.016, 3, C.woodLight);
      if (i % 2) b.blade([x, 0.76, -0.028], [x, 1.02, -0.06], [1, 0, 0], 0.08, C.steel);
      else b.plate([[-0.02, 0], [0.04, 0], [0.12, 0.16], [0.02, 0.26], [-0.03, 0.14]], 0.02, C.steel, { x, y: 0.76, z: -0.03 });
    }
  });
}

/** Mộc nhân: cọc gỗ có tay và đầu. */
function dummy(b: Sculpt, at: At, band: Paint): void {
  b.at(at, () => {
    b.lathe([[0.09, 0], [0.09, 0.42], [0.1, 0.55], [0.085, 0.7], [0.06, 0.71], [0.09, 0.79], [0.05, 0.89]], 5, [C.woodLight, band, C.woodLight, C.woodLight, C.wood, C.wood]);
    for (const k of [-1, 1]) b.tube([[k * 0.22, 0.56, 0.16], [0, 0.52, 0]], 0.03, 3, C.woodDark);
  });
}

/** Diễn Võ Trường: sân đá rộng, mộc nhân, giá binh khí và trống trận. */
const training: Build = (b, style, size) => {
  const w = by(size, 2.5, 3.1, 3.7);
  const h = 0.16;
  b.box(w, h, w * 0.94, style.stoneDark, {}, { bevel: 0.24, top: 0.97, topPaint: style.stone });
  // Vòng đấu vẽ giữa sân.
  const ring = (r: number, y: number, paint: Paint) => b.lathe([[r, h], [0, h + y]], by(size, 8, 10, 12), paint, { z: w * 0.06 });
  ring(w * 0.27, 0.012, style.banner);
  ring(w * 0.225, 0.022, style.stone);
  if (size > 1) ring(w * 0.08, 0.03, style.bannerMark);
  const spots: readonly P2[] = by<readonly P2[]>(size, [[-0.3, 0.3], [0.3, 0.3]], [[-0.34, 0.33], [0, 0.38], [0.34, 0.33]], [[-0.36, 0.34], [-0.13, 0.39], [0.13, 0.39], [0.36, 0.34]]);
  for (const [x, z] of spots) dummy(b, { x: x * w, y: h, z: z * w, s: by(size, 1, 1.1, 1.2), ry: -x }, style.banner);
  weaponRack(b, style, by(size, 0.66, 0.8, 0.95), by(size, 2, 4, 5), { x: -w * 0.38, y: h, z: -w * 0.06, ry: Math.PI / 2 - 0.25, s: 1.1 });
  // Khán đài phía sau.
  b.at({ z: -w * 0.33, y: h }, () => {
    const pw = by(size, 1.15, 1.5, 1.9);
    b.box(pw * 1.15, 0.14, 0.72, style.stoneDark, {}, { topPaint: style.stone });
    for (const x of [-0.46, 0.46]) for (const z of [-0.24, 0.24]) b.tube([[x * pw, 0.1, z], [x * pw, 0.78, z]], 0.045, 4, style.pillar, false);
    b.box(pw * 0.9, 0.46, 0.05, style.wall, { y: 0.24, z: -0.24 }, { under: true });
    const top = roof(b, pw * 1.4, 1.05, style, { y: 0.74 }, { gable: size > 1, detail: size === 3 ? "high" : "mid" });
    if (size === 3) {
      b.box(0.62, 0.2, 0.3, style.wall, { y: 0.74 + top * 0.66 });
      roof(b, 1.05, 0.66, style, { y: 0.74 + top * 0.66 + 0.19 }, { detail: "mid" });
    }
  });
  // Trống trận trên giá.
  if (size > 1) b.at({ x: w * 0.37, y: h, z: -w * 0.08, ry: -0.6, s: by(size, 0, 1.05, 1.2) }, () => {
    for (const k of [-1, 1]) b.tube([[k * 0.2, 0, 0.1], [k * 0.14, 0.34, 0], [k * 0.2, 0, -0.1]], 0.028, 3, C.woodDark);
    b.at({ y: 0.42, rx: Math.PI / 2 }, () => b.lathe([[0, -0.15], [0.17, -0.15], [0.22, 0], [0.17, 0.15], [0, 0.15]], 8, [C.paper, C.son, C.son, C.paper]));
  });
  for (const k of [-1, 1]) banner(b, by(size, 1.15, 1.45, 1.75), style, { x: k * w * 0.43, y: h * 0.9, z: w * 0.18 }, k > 0 ? -1 : 1);
};

/** Dược Lư: nhà thuốc treo hồ lô, lò luyện đan bốc lửa, giàn phơi lá và luống thảo dược. */
const clinic: Build = (b, style, size) => {
  const s = by(size, 1, 1.2, 1.42);
  const edge = outline(b, by(size, 2.24, 2.76, 3.7), by(size, 2.1, 2.5, 3.2), by(size, 8, 12, 12), 3, 0.03);
  const yard = { thieu_lam: "#cdb98a", hoa_son: "#b9c6ae", minh_giao: "#77685c" }[style.sect];
  terrace(b, edge, 0, 0.1, { spread: 0.05, cliff: style.stoneDark, lip: style.stone, top: yard, bands: 1, rough: 0 });
  b.at({ x: -0.34 * s, y: 0.09, z: -0.36 * s, s }, () => {
    room(b, 1.0, 0.5, 0.66, style, {}, { columns: 3, door: false, windows: true, porch: 0.09, sideWindows: true });
    b.face([[-0.13, 0, 0.336], [0.13, 0, 0.336], [0.13, 0.38, 0.336], [-0.13, 0.38, 0.336]], style.door);
    const top = roof(b, 1.42, 1.02, style, { y: 0.48 }, { gable: size > 1, detail: size === 1 ? "mid" : "high" });
    // Hồ lô thuốc trên nóc.
    b.lathe([[0.05, 0], [0.13, 0.07], [0.12, 0.16], [0.05, 0.22], [0.085, 0.29], [0.05, 0.36], [0, 0.44]], by(size, 5, 7, 7), [C.dong, C.dong, C.dong, C.hoe, C.dong, C.woodDark], { y: 0.46 + top, s: 1.45 });
  });
  // Lò luyện đan ba chân.
  b.at({ x: 0.66 * s, y: 0.09, z: 0.34 * s, s: by(size, 0.95, 1.2, 1.5) }, () => {
    for (const a of [0, 2.1, 4.2]) b.tube([[Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24], [Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17]], [0.045, 0.055], 3, C.dongDark, false);
    const sides = by(size, 6, 8, 8);
    b.lathe([[0.06, 0.13], [0.22, 0.2], [0.27, 0.36], [0.2, 0.5], [0.16, 0.56], [0.21, 0.6], [0.16, 0.6]], sides, (band, side) => (band === 1 && side === 0 ? C.fire : band >= 4 ? C.dongDark : band === 2 ? C.dong : "#4f8a6b"), {}, "both");
    b.lathe([[0.17, 0.59], [0.1, 0.72], [0.045, 0.75], [0, 0.84]], sides, [C.dong, C.dong, C.hoe]);
    for (const k of [-1, 1]) b.tube([[k * 0.24, 0.42, 0], [k * 0.35, 0.52, 0], [k * 0.3, 0.64, 0], [k * 0.19, 0.58, 0]], 0.026, 3, C.dongDark, false);
    flame(b, 0.11, 0.2, { z: 0.06 }, by(size, 1, 2, 2));
  });
  // Giàn phơi lá: hai tầng nia.
  const racks = by(size, 1, 2, 2);
  for (let r = 0; r < racks; r++) {
    b.at({ x: (r ? 0.72 : -0.55) * s, y: 0.09, z: (r ? -0.52 : 0.62) * s, ry: r ? -0.35 : 0.15 }, () => {
      const w = by(size, 0.72, 0.8, 0.95);
      for (const k of [-1, 1]) for (const j of [-1, 1]) b.tube([[(k * w) / 2, 0, j * 0.15], [(k * w) / 2, 0.52, j * 0.1]], 0.022, 3, C.woodDark, false);
      for (const [i, y] of [0.22, 0.48].entries()) {
        b.box(w * 1.08, 0.035, 0.34, C.bamboo, { y }, { under: true });
        for (let j = 0; j < 4; j++) b.lathe([[0.09, 0], [0, 0.07]], 4, (i + j) % 2 ? C.leaf : C.dongLight, { x: -w * 0.37 + j * w * 0.25, y: y + 0.03, sz: 1.3, ry: b.range(0, 1) });
      }
    });
  }
  if (size > 1) {
    for (let i = 0; i < by(size, 0, 6, 10); i++) {
      const [x, z] = [(0.02 + (i % 5) * 0.19) * s, (0.76 + Math.floor(i / 5) * 0.18) * s];
      b.lathe([[0.05, 0], [0.1, 0.1], [0, 0.22]], 4, i % 2 ? C.leaf : C.blossom, { x: x - 0.3, y: 0.09, z });
    }
    sectTree(b, style, { x: -1.02 * s, y: 0.09, z: 0.2 * s, s: 0.85 });
  }
};

/** Tàng Kinh Các: tháp cao nhiều tầng, cao nhất sơn môn. */
const library: Build = (b, style, size) => {
  const sides = { thieu_lam: 6, hoa_son: 4, minh_giao: by(size, 5, 7, 8) }[style.sect];
  const r = by(size, 0.78, 0.92, 1.06) * (sides === 4 ? 1.16 : 1);
  const base = by(size, 0.18, 0.26, 0.34);
  b.lathe([[r * 1.32, 0], [r * 1.26, base], [0, base + 0.005]], sides, [style.stoneDark, style.stone]);
  const apothem = r * 1.28 * Math.cos(Math.PI / sides);
  b.stairs(r * 0.66, base, base * 1.3, Math.max(2, Math.round(base / 0.08)), style.stone, { z: apothem - 0.03 });
  const tiers = by(size, 3, 4, 5);
  const storey = by(size, 0.42, 0.46, 0.5) * (style.sect === "hoa_son" ? 1.18 : 1);
  pagoda(b, r, tiers, sides, storey, style, { y: base - 0.01 }, { taper: 0.86, finial: r * 0.75, detail: "mid" });
  if (size === 1) return;
  for (const k of [-1, 1]) guardian(b, style, by(size, 0, 0.75, 0.9), { x: k * r * 0.95, z: apothem + 0.12 });
  apron(b, style, r * 2.5, 0.62, apothem + 0.05);
  // Chồng sách và cuộn kinh phơi nắng bên thềm.
  b.at({ x: r * 1.02, z: -0.1 }, () => {
    b.box(0.34, 0.2, 0.5, C.wood, { x: 0.25 }, { topPaint: C.woodLight });
    b.box(0.22, 0.07, 0.16, style.banner, { x: 0.25, y: 0.2, z: 0.1, ry: 0.2 });
    b.box(0.2, 0.06, 0.15, C.paper, { x: 0.25, y: 0.27, z: 0.1, ry: -0.1 });
    for (const [x, y] of [[0.18, 0.24], [0.29, 0.24], [0.235, 0.32]] as const) b.at({ x, y, z: -0.13, rx: Math.PI / 2 }, () => b.lathe([[0, -0.13], [0.045, -0.13], [0.045, 0.13], [0, 0.13]], 5, [C.son, C.paper, C.son]));
  });
};

/** Sơn Môn: cổng và tường núi chắn lối lên. */
const gate: Build = (b, style, size) => {
  const h = by(size, 0.55, 0.72, 0.9);
  const t = by(size, 0.22, 0.28, 0.34);
  const reach = by(size, 1.45, 1.75, 1.98);
  const mouth = by(size, 0.62, 0.72, 0.8);
  for (const k of [-1, 1]) rampart(b, k < 0 ? [-reach, 0] : [mouth, 0], k < 0 ? [-mouth, 0] : [reach, 0], h, t, style);
  if (size === 1) {
    archway(b, 1.9, 1.2, style, {}, { detail: "mid" });
  } else {
    // Cổng xây có vòm, vọng lâu bên trên.
    const [w, bh, d] = [mouth * 2 + 0.34, by(size, 0, 1.02, 1.25), by(size, 0, 0.66, 0.8)];
    const leg = (w - mouth * 1.16) / 2;
    for (const k of [-1, 1]) b.box(leg, bh, d, style.stoneDark, { x: (k * (w - leg)) / 2 }, { top: [1, 0.9], topPaint: style.stone });
    const m = mouth * 0.58 + 0.01;
    b.plate([[-m, bh * 0.52], [-m * 0.6, bh * 0.74], [0, bh * 0.82], [m * 0.6, bh * 0.74], [m, bh * 0.52], [m, bh], [-m, bh]], d * 0.9, style.wall, {}, style.stone);
    for (const k of [-1, 1]) b.box(m * 0.92, bh * 0.66, 0.05, style.door, { x: k * m * 0.99, z: 0.04, ry: k * 1.15 });
    b.box(w * 1.06, 0.1, d * 1.02, style.stone, { y: bh - 0.02 }, { under: true });
    b.at({ y: bh + 0.07 }, () => {
      const [rw, rd] = [w * 0.82, d * 0.72];
      const wall = by(size, 0, 0.42, 0.5);
      room(b, rw, wall, rd, style, {}, { columns: 4, porch: 0.07, sideWindows: true });
      if (size === 2) roof(b, rw * 1.42, rd * 1.85, style, { y: wall - 0.02 }, { gable: true, detail: "high" });
      else {
        const skirt = roof(b, rw * 1.4, rd * 1.85, style, { y: wall - 0.02 }, { pitch: style.pitch * 0.7, detail: "high" });
        room(b, rw * 0.7, 0.42, rd * 0.62, style, { y: wall + skirt * 0.4 }, { door: false });
        roof(b, rw * 1.08, rd * 1.35, style, { y: wall + skirt * 0.4 + 0.4 }, { gable: true, detail: "high" });
      }
    });
  }
  // Tháp canh hai đầu tường.
  for (const k of [-1, 1]) {
    b.at({ x: k * (reach - 0.18) }, () => {
      const th = h * by(size, 1.15, 1.3, 1.5);
      const tw = by(size, 0.36, 0.48, 0.58);
      b.box(tw, th, tw, style.stoneDark, {}, { top: 0.86, topPaint: style.stone });
      if (size > 1) {
        b.box(tw * 0.66, tw * 0.62, tw * 0.66, style.wall, { y: th });
        b.face([[-tw * 0.14, th + tw * 0.14, tw * 0.34], [tw * 0.14, th + tw * 0.14, tw * 0.34], [tw * 0.14, th + tw * 0.46, tw * 0.34], [-tw * 0.14, th + tw * 0.46, tw * 0.34]], style.window);
        spire(b, tw * 0.92, 4, tw * (0.55 + style.pitch * 0.5), style, { y: th + tw * 0.6 }, { finial: tw * 0.4 });
      } else {
        b.lathe([[0, th], [tw * 0.94, th - 0.02], [0, th + tw * 0.75]], 4, [style.edge, style.roof]);
      }
    });
  }
  apron(b, style, reach * 2 + 0.1, by(size, 1.2, 1.6, 1.9), by(size, 0.22, 0.24, 0.26));
  for (const k of [-1, 1]) {
    if (size > 1) banner(b, by(size, 0, 1.4, 1.75), style, { x: k * (mouth + 0.42), z: t * 0.5 + 0.34 }, k > 0 ? 1 : -1);
    guardian(b, style, by(size, 0.75, 0.9, 1.1), { x: k * (mouth * 0.9), z: by(size, 0.5, 0.72, 0.84) });
  }
};

/** Thu cả ba cỡ cùng một tỷ lệ (và dời theo z) để cỡ 3 vừa đúng khuôn 4 × 4. */
const framed =
  (build: Build, sx: number, z = 0, s = sx): Build =>
  (b, style, size) =>
    b.at({ sx, sy: s, sz: s, z: z * size }, () => build(b, style, size));

export const buildingBuilders: Record<BuildingId, Build> = {
  main_hall: framed(mainHall, 0.845, 0, 0.98),
  farm: framed(farm, 0.91, 0.12),
  lumber: framed(lumber, 0.855, 0.02),
  mine: framed(mine, 0.95, 0.045),
  training,
  clinic,
  library,
  wall: framed(gate, 0.84),
};
