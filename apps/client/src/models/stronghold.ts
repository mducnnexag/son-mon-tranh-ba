/** Sơn môn trên bản đồ giang hồ: 3 × 3 ô, ba phái ba dáng, ba cỡ. Phải đọc được khi chỉ cao vài chục điểm ảnh. */
import type { SectId } from "@smtb/config";
import { archway, banner, brazier, flame, hall, pagoda, rampart, roof, room, spire } from "./architecture.ts";
import { guardian, sectTree, type Size } from "./buildings.ts";
import { outline, terrace } from "./nature.ts";
import { styles, type Style } from "./palette.ts";
import type { P, P2, Sculpt } from "./sculpt.ts";

const by = <T>(size: Size, one: T, two: T, three: T): T => (size === 1 ? one : size === 2 ? two : three);

/** Tường bao quanh nền, chừa cổng ở mặt trước. */
function enclosure(b: Sculpt, w: number, d: number, h: number, t: number, style: Style, y: number, gap: number): void {
  const [x, z] = [w / 2, d / 2];
  const sides: [P2, P2][] = [
    [[-x, z], [-gap, z]],
    [[gap, z], [x, z]],
    [[x, z], [x, -z]],
    [[x, -z], [-x, -z]],
    [[-x, -z], [-x, z]],
  ];
  for (const [a, c] of sides) rampart(b, a, c, h, t, style, y);
}

/** Chùa: nền vuông vắn cân xứng, tháp vàng nhiều tầng đứng giữa. */
function monastery(b: Sculpt, style: Style, size: Size): void {
  const w = by(size, 2.05, 2.5, 2.86);
  const h0 = by(size, 0.2, 0.28, 0.34);
  b.box(w * 1.06, h0 * 0.8, w * 1.02, style.stoneDark, {}, { top: 0.95, bevel: 0.12, topPaint: style.stone });
  b.box(w, h0, w * 0.96, style.stone, {}, { bevel: 0.1, topPaint: "#b9b27a" });
  b.stairs(w * 0.22, h0, 0.32, by(size, 3, 4, 4), style.stone, { z: w * 0.47 });
  enclosure(b, w * 0.9, w * 0.86, by(size, 0.2, 0.26, 0.3), 0.09, style, h0, w * 0.15);
  archway(b, w * 0.4, by(size, 0.46, 0.58, 0.7), style, { y: h0, z: w * 0.43 }, { bays: 1, detail: "low" });

  if (size === 1) {
    hall(b, 0.98, 0.62, style, { y: h0, z: 0.22 }, { base: 0.08, wall: 0.26, columns: 4, detail: "mid" });
    pagoda(b, 0.42, 3, 6, 0.3, style, { y: h0, z: -0.48 }, { detail: "low", taper: 0.84 });
  } else if (size === 2) {
    hall(b, 1.2, 0.74, style, { y: h0, z: 0.34 }, { base: 0.1, wall: 0.28, tiers: 2, columns: 4, detail: "mid" });
    pagoda(b, 0.5, 5, 6, 0.32, style, { y: h0, z: -0.56 }, { detail: "low", taper: 0.87 });
    for (const k of [-1, 1]) hall(b, 0.56, 0.5, style, { x: k * 0.82, y: h0, z: -0.3, ry: -k * 0.5 }, { base: 0.06, wall: 0.22, columns: 0, detail: "low" });
  } else {
    // Thềm thứ hai nâng tháp chín tầng trời.
    terrace(b, outline(b, 1.9, 1.5, 12, 5, 0.01, [0, -0.5]), h0 - 0.02, h0 + 0.34, { spread: 0.06, cliff: style.wallDark, lip: style.stone, top: style.stone, bands: 1, rough: 0 });
    b.stairs(0.5, 0.34, 0.3, 4, style.stone, { y: h0, z: 0.25 });
    hall(b, 1.45, 0.72, style, { y: h0 + 0.34, z: -0.1 }, { base: 0.08, wall: 0.3, tiers: 2, columns: 4, detail: "mid" });
    pagoda(b, 0.6, 7, 6, 0.34, style, { y: h0 + 0.34, z: -0.8 }, { detail: "mid", taper: 0.885 });
    for (const k of [-1, 1]) {
      hall(b, 0.62, 0.5, style, { x: k * 0.98, y: h0, z: 0.5, ry: -k * 1.2 }, { base: 0.06, wall: 0.24, columns: 0, detail: "low" });
      pagoda(b, 0.24, 3, 4, 0.24, style, { x: k * 1.08, y: h0, z: -0.98 }, { detail: "low", windows: false });
      guardian(b, style, 0.5, { x: k * 0.42, y: h0, z: 0.72 });
    }
  }
  const spots: readonly P2[] = [[-0.74, 0.5], [0.74, 0.46], [-1.0, -0.6]];
  for (const [x, z] of spots.slice(0, by(size, 2, 2, 0))) sectTree(b, style, { x: x * w * 0.42, y: h0, z: z * w * 0.42, s: 0.52 });
}

/** Kiếm phái: điện nhỏ cheo leo trên các trụ đá dựng đứng, lầu xanh cao vút, tùng bám vách. */
function swordPeak(b: Sculpt, style: Style, size: Size): void {
  const cliff = "#a9b0ae";
  const grass = "#8ea58a";
  const rockTone = { cliff, lip: grass, top: grass, rough: 0.3 } as const;
  const w = by(size, 2.0, 2.45, 2.8);
  terrace(b, outline(b, w, w * 0.94, 11, 2.4, 0.06), 0, by(size, 0.22, 0.26, 0.3), { ...rockTone, spread: 0.14, bands: 1 });
  const y0 = by(size, 0.22, 0.26, 0.3);
  const h = by(size, 0.5, 0.72, 0.95);
  const top = y0 + h;
  const cz = -w * 0.14;
  const cw = by(size, 1.12, 1.36, 1.6);
  terrace(b, outline(b, cw, cw * 0.86, 10, 2.6, 0.06, [0, cz]), y0 - 0.02, top, { ...rockTone, spread: 0.24, bands: 2 });
  b.stairs(w * 0.16, h, h * 0.95, by(size, 6, 7, 8), style.stone, { y: y0, z: cz + cw * 0.38 });
  archway(b, w * 0.38, by(size, 0.5, 0.6, 0.72), style, { y: y0, z: w * 0.38 }, { detail: size === 1 ? "low" : "mid" });
  const gap = w * 0.14;
  for (const k of [-1, 1]) rampart(b, k < 0 ? [-w * 0.42, w * 0.3] : [gap, w * 0.38], k < 0 ? [-gap, w * 0.38] : [w * 0.42, w * 0.3], by(size, 0.18, 0.22, 0.26), 0.08, style, y0);

  if (size === 1) {
    hall(b, 0.84, 0.58, style, { y: top, z: cz + 0.04 }, { base: 0.06, wall: 0.32, tiers: 2, columns: 4, detail: "low" });
    pagoda(b, 0.22, 2, 4, 0.3, style, { x: 0.68, y: y0, z: -0.3 }, { detail: "low", windows: false });
  } else {
    pagoda(b, by(size, 0, 0.46, 0.54), by(size, 0, 3, 5), 4, by(size, 0, 0.44, 0.46), style, { y: top, z: cz - 0.06 }, { detail: "mid", taper: 0.82 });
    // Trụ đá phụ, mỗi trụ một lầu kiếm.
    const pillars: readonly (readonly [number, number, number, number])[] = by(
      size,
      [],
      [[-0.84, -0.1, 0.5, 2], [0.86, -0.34, 0.3, 2]],
      [[-0.98, -0.2, 0.8, 3], [1.0, -0.42, 0.56, 3]],
    );
    for (const [x, z, ph, tiers] of pillars) {
      terrace(b, outline(b, 0.56, 0.54, 7, 2.4, 0.05, [x, z]), y0 - 0.02, y0 + ph, { ...rockTone, spread: 0.13, bands: 2 });
      pagoda(b, 0.25, tiers, 4, 0.3, style, { x, y: y0 + ph, z }, { detail: "low", windows: false, taper: 0.84 });
    }
    hall(b, 0.66, 0.44, style, { x: -0.62, y: y0, z: 0.48, ry: 0.45 }, { base: 0.05, wall: 0.24, columns: 0, detail: "low" });
  }
  if (size === 3) {
    // Thanh kiếm đá khổng lồ cắm trên vách, nhìn từ xa là biết kiếm phái.
    const [x, z] = [0.78, 0.5];
    b.rock(0.32, 0.34, cliff, { x, y: y0 - 0.02, z }, { sides: 6, top: grass });
    b.blade([x, y0 + 1.4, z], [x, y0 + 0.02, z], [1, 0, 0], 0.26, "#e3e6e2");
    b.box(0.54, 0.1, 0.16, style.ridge, { x, y: y0 + 1.37, z }, { under: true });
    b.tube([[x, y0 + 1.44, z], [x, y0 + 1.78, z]], 0.055, 5, style.pillar);
    b.lathe([[0, 0], [0.095, 0.07], [0, 0.16]], 5, style.edge, { x, y: y0 + 1.75, z });
    // Thác đổ từ đỉnh xuống bên trái điện.
    const fall = (t: number): P => [-0.5 - t * 0.1, top + 0.02 - t * h, cz + cw * (0.34 + t * 0.2)];
    b.sheet([0, 0.35, 0.7, 1].map((t) => [[fall(t)[0] - 0.09 - t * 0.03, fall(t)[1], fall(t)[2]], [fall(t)[0] + 0.09 + t * 0.03, fall(t)[1], fall(t)[2] + 0.03]]), "#dcebf0", "#9dc0d0");
    rampart(b, [-0.66, cz + cw * 0.34], [-0.2, cz + cw * 0.4], 0.12, 0.05, style, top);
    rampart(b, [0.2, cz + cw * 0.4], [0.66, cz + cw * 0.34], 0.12, 0.05, style, top);
  }
  const pines: readonly (readonly [number, number, number])[] = [[-0.36, 0.06, 0.62], [0.34, 0.18, 0.5], [0.4, -0.36, 0.6], [-0.4, -0.3, 0.7]];
  for (const [x, z, s] of pines.slice(0, by(size, 3, 3, 4))) sectTree(b, style, { x: x * w, y: y0 - 0.02, z: z * w, s: s * by(size, 1, 1, 1.15) });
}

/** Thánh đàn: thành đá đen bậc thang, sừng nhọn bốn góc, đài lửa cháy trên đỉnh. */
function flameFortress(b: Sculpt, style: Style, size: Size): void {
  const w = by(size, 2.0, 2.45, 2.84);
  const dark = "#4d4340";
  const layer = (lw: number, y0: number, y1: number, z: number) => {
    b.box(lw, y1 - y0, lw * 0.9, dark, { y: y0, z }, { top: 0.88, bevel: lw * 0.16, topPaint: style.stone });
    b.box(lw * 0.9, 0.05, lw * 0.81, style.edge, { y: y1 - 0.05, z }, { bevel: lw * 0.145, topPaint: style.stone });
  };
  const h0 = by(size, 0.28, 0.32, 0.36);
  layer(w, 0, h0, 0);
  b.stairs(w * 0.2, h0, 0.34, 4, style.stone, { z: w * 0.4 });
  const h1 = h0 + by(size, 0.3, 0.42, 0.5);
  layer(w * 0.62, h0 - 0.01, h1, -w * 0.1);
  b.stairs(w * 0.17, h1 - h0, (h1 - h0) * 0.85, by(size, 4, 5, 6), style.stone, { y: h0, z: w * 0.155 });

  // Sừng nhọn bốn góc, cong vào trong.
  const horn = by(size, 0.72, 1.0, 1.35);
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) {
    const [px, pz] = [x * w * 0.4, z * w * 0.33];
    b.tube([[px, h0 - 0.02, pz], [px * 1.1, h0 + horn * 0.45, pz * 1.1], [px * 0.98, h0 + horn, pz * 0.98]], [0.13, 0.085, 0], 4, [dark, style.edge], false);
  }
  archway(b, w * 0.4, by(size, 0.5, 0.62, 0.76), style, { y: h0, z: w * 0.37 }, { detail: size === 1 ? "low" : "mid", double: size === 3 });
  if (size === 3) {
    // Vòng sừng thứ hai và hàng chông dọc hai cạnh.
    for (const [x, z] of [[-1, 0.16], [1, 0.16], [1, -0.36], [-1, -0.36]] as const) {
      const px = x * w * 0.29;
      b.tube([[px, h1 - 0.02, z * w], [px * 1.14, h1 + 0.5, z * w * 1.04], [px, h1 + 1.05, z * w]], [0.11, 0.07, 0], 4, [dark, style.edge], false);
    }
    for (const x of [-1, 1]) {
      for (const z of [-0.2, 0.04, 0.22]) b.tube([[x * w * 0.44, h0 - 0.06, z * w], [x * w * 0.53, h0 + 0.42, z * w]], [0.075, 0], 4, style.edge, false);
    }
  }

  if (size === 1) {
    hall(b, 0.84, 0.6, style, { y: h1, z: -w * 0.12 }, { base: 0, wall: 0.28, columns: 4, detail: "mid" });
    for (const k of [-1, 1]) brazier(b, 0.13, 0.36, style, { x: k * 0.5, y: h0, z: 0.42 }, 3);
    flame(b, 0.16, 0.5, { y: h1 + 0.62, z: -w * 0.12 }, 3);
  } else {
    const h2 = h1 + by(size, 0, 0.3, 0.42);
    layer(w * 0.4, h1 - 0.01, h2, -w * 0.16);
    const tiers = by(size, 0, 1, 2);
    const ow = by(size, 0, 0.84, 1.12);
    room(b, ow * 0.72, 0.34, ow * 0.5, style, { y: h2, z: -w * 0.16 }, { columns: 4, porch: 0.06 });
    let y = h2 + 0.32 + roof(b, ow * 1.18, ow * 0.94, style, { y: h2 + 0.32, z: -w * 0.16 }, { detail: "mid", pitch: tiers === 2 ? 0.36 : style.pitch });
    if (tiers === 2) {
      b.box(ow * 0.44, 0.36, ow * 0.36, style.wall, { y: y - 0.16, z: -w * 0.16 });
      b.box(ow * 0.3, 0.16, 0.02, style.window, { y: y - 0.02, z: -w * 0.16 + ow * 0.18 });
      y += 0.18 + roof(b, ow * 0.82, ow * 0.68, style, { y: y + 0.18, z: -w * 0.16 }, { detail: "mid", pitch: 0.5 });
    }
    // Ngọn thánh hỏa trên chậu đồng ở nóc.
    b.lathe([[0.05, y - 0.06], [0.16, y + 0.1], [0.13, y + 0.1]], 6, style.edge, { z: -w * 0.16 });
    flame(b, by(size, 0, 0.19, 0.25), by(size, 0, 0.62, 0.86), { y: y + 0.08, z: -w * 0.16 });
    for (const k of [-1, 1]) {
      brazier(b, by(size, 0, 0.14, 0.17), by(size, 0, 0.44, 0.54), style, { x: k * w * 0.22, y: h0, z: w * 0.3 }, 3);
      spire(b, 0.36, 4, 0.42, style, { x: k * w * 0.33, y: h0 + by(size, 0, 0.5, 0.72), z: -w * 0.04 }, { detail: size === 3 ? "mid" : "low", finial: size === 3 ? 0 : 0.3 });
      if (size === 3) flame(b, 0.13, 0.46, { x: k * w * 0.33, y: h0 + 1.08, z: -w * 0.04 }, 2);
      b.box(0.34, by(size, 0, 0.52, 0.74), 0.34, style.wall, { x: k * w * 0.33, y: h0 - 0.01, z: -w * 0.04 }, { top: 0.84 });
      b.box(0.1, 0.14, 0.02, style.window, { x: k * w * 0.33, y: h0 + by(size, 0, 0.26, 0.42), z: -w * 0.04 + 0.16 });
      banner(b, by(size, 0, 0.9, 1.1), style, { x: k * w * 0.13, y: h1 - 0.02, z: w * 0.13 }, k > 0 ? 1 : -1);
    }
  }
}

const shapes: Record<SectId, (b: Sculpt, style: Style, size: Size) => void> = {
  thieu_lam: monastery,
  hoa_son: swordPeak,
  minh_giao: flameFortress,
};

export function stronghold(b: Sculpt, sect: SectId, size: Size): void {
  shapes[sect](b, styles[sect], size);
}
