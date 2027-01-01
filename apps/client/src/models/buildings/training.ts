/**
 * Diễn Võ Trường: mỗi phái một kiểu sân tập.
 * Cảnh sơn môn xếp đệ tử vào giữa sân, chân ở y = 0,16, trong vùng |x| < 0,32 bề rộng, z từ -0,2 tới 0,25. Chỗ đó phải phẳng và trống.
 */
import type { SectId } from "@smtb/config";
import {
  balustrade, banner, bell, brazier, cauldron, drum, flame, gear, gourd, greatSword, hangingLamp, heron, hoist, horn, lattice, lotus, plinth, ribbon, roof, spire, steps, taiji,
} from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import { blossom, by, clothesline, guardian, sectTree, SIDES, slab, thicket, type Build, type Size } from "./common.ts";

const FLOOR = 0.16;
const width = (size: Size): number => by(size, 2.5, 3.1, 3.7);

/** Mộc nhân: cọc gỗ có tay và đầu, đai màu phái. */
function dummy(b: Sculpt, style: Style, at: At): void {
  b.at(at, () => {
    const n = b.lod(7, 4);
    b.lathe([[0.15, 0], [0.13, 0.05]], n, style.stoneDark);
    b.lathe([[0.085, 0.05], [0.09, 0.42], [0.1, 0.55], [0.085, 0.7], [0.055, 0.71], [0.085, 0.78], [0.08, 0.86], [0.04, 0.9]], n, [C.woodLight, style.banner, C.woodLight, C.woodLight, C.wood, C.woodLight, C.wood]);
    for (const [k, y, z] of [[-1, 0.58, 0.18], [1, 0.52, 0.2]] as const) b.tube([[0, y - 0.03, 0], [k * 0.2, y, z]], 0.026, b.lod(4, 3), C.woodDark);
    if (b.fine) b.tube([[0, 0.3, 0.04], [0.02, 0.24, 0.24]], 0.03, 4, C.woodDark);
  });
}

/** Giá gỗ cắm binh khí: gươm, giáo xen nhau. */
function rack(b: Sculpt, style: Style, w: number, count: number, at: At): void {
  b.at(at, () => {
    for (const k of SIDES) b.box(0.05, 0.44, 0.18, style.pillar, { x: (k * w) / 2 });
    for (const y of [0.1, 0.34]) b.box(w, 0.045, 0.05, style.pillar, { y }, { under: b.fine });
    for (let i = 0; i < b.lod(count, Math.ceil(count / 2)); i++) {
      const x = -w / 2 + (w * (i + 0.6)) / (b.lod(count, Math.ceil(count / 2)) + 0.2);
      b.tube([[x, 0.02, 0.07], [x, 0.78, -0.03]], 0.016, 3, C.woodLight, false);
      if (i % 2) b.blade([x, 0.76, -0.028], [x, 1.04, -0.062], [1, 0, 0], 0.08, C.steel);
      else b.plate([[-0.02, 0], [0.04, 0], [0.12, 0.16], [0.02, 0.26], [-0.03, 0.14]], 0.02, C.steel, { x, y: 0.76, z: -0.03 });
      if (b.fine) b.lathe([[0.012, -0.05], [0.045, 0]], 4, style.banner, { x, y: 0.76, z: -0.028 }, "none");
    }
  });
}

/** Bia tròn trên giá ba chân, vòng son giữa vòng giấy. */
function target(b: Sculpt, r: number, at: At, rim: Paint = C.son): void {
  b.at(at, () => {
    for (const [x, z] of [[-0.6, 0.1], [0.6, 0.1], [0, -0.7]] as const) b.tube([[x * r, 0, z * r], [x * r * 0.3, r * 1.9, -r * 0.1]], r * 0.07, b.lod(4, 3), C.woodDark, false);
    b.at({ y: r * 1.35, z: r * 0.06, rx: Math.PI / 2 - 0.14 }, () => {
      const n = b.lod(12, 7);
      b.lathe([[r, -r * 0.16], [r, 0]], n, [C.straw], {}, "both");
      for (const [k, paint] of ([[0.84, C.paper], [0.58, rim], [0.3, C.paper]] as const).slice(0, b.lod(3, 2))) b.lathe([[r * k, 0], [0, 0.012 * (1.2 - k) + 0.004]], n, paint, {}, "none");
    });
  });
}

/** Rìa nền sân: chia đều các điểm trên vòng tròn trừ mặt trước. */
const around = (count: number, r: number, mouth = 0.6): P2[] =>
  Array.from({ length: count }, (_, i): P2 => {
    const a = lerp(mouth, Math.PI * 2 - mouth, i / (count - 1));
    return [Math.sin(a) * r, Math.cos(a) * r];
  });

/** Thiếu Lâm: sân gạch vuông viền son, hàng mai hoa thung, mộc nhân, gác trống hai tầng mái. */
function squareYard(b: Sculpt, style: Style, size: Size): void {
  const w = width(size);
  const d = w * 0.95;
  b.box(w, FLOOR - 0.02, d, style.stoneDark, {}, { bevel: 0.12, topPaint: style.stone });
  b.box(w * 0.9, FLOOR, d * 0.9, style.stone, {}, { topPaint: style.wall });
  b.box(w * 0.86, FLOOR + 0.004, d * 0.86, style.stone, {});
  if (b.fine) for (const k of [-0.25, 0, 0.25]) {
    b.face([[k * w - 0.01, FLOOR + 0.01, d * 0.42], [k * w + 0.01, FLOOR + 0.01, d * 0.42], [k * w + 0.01, FLOOR + 0.01, -d * 0.42], [k * w - 0.01, FLOOR + 0.01, -d * 0.42]], style.stoneDark);
    b.face([[-w * 0.42, FLOOR + 0.01, k * d + 0.01], [w * 0.42, FLOOR + 0.01, k * d + 0.01], [w * 0.42, FLOOR + 0.01, k * d - 0.01], [-w * 0.42, FLOOR + 0.01, k * d - 0.01]], style.stoneDark);
  }
  // Gác trống: nhà bốn cột mở, trống lớn giữa.
  b.at({ y: FLOOR, z: -d * 0.33 }, () => {
    const pw = by(size, 1.0, 1.24, 1.5);
    plinth(b, pw * 1.14, 0.16, 0.74, style, {}, 0.4, "rich");
    const h = by(size, 0.9, 1.0, 1.08);
    for (const x of SIDES) for (const z of SIDES) b.tube([[x * pw * 0.44, 0.14, z * 0.25], [x * pw * 0.44, h, z * 0.25]], 0.042, b.lod(6, 4), style.pillar, false);
    b.box(pw * 0.96, 0.08, 0.58, style.edge, { y: h - 0.05 }, { under: true });
    b.box(pw * 0.88, h - 0.2, 0.05, style.wall, { y: 0.15, z: -0.26 }, { under: true });
    drum(b, by(size, 0.6, 0.7, 0.76), { y: 0.15, z: 0.06 });
    let top = h + 0.02;
    if (size === 3) {
      top += roof(b, pw * 1.34, 1.04, style, { y: top }, { detail: "rich", pitch: 0.34, tile: 0.2 }) * 0.5;
      b.box(pw * 0.5, 0.24, 0.3, style.wall, { y: top });
      for (const k of SIDES) lattice(b, k * pw * 0.13, top + 0.09, 0.15, 0.12, 0.152, style, b.fine);
      top += 0.22;
      roof(b, pw * 0.84, 0.66, style, { y: top }, { detail: "rich", tile: 0.17, crest: true });
    } else roof(b, pw * 1.36, 1.04, style, { y: top }, { detail: "rich", tile: 0.19, crest: true, gable: size > 1 });
  });
  // Mai hoa thung: cọc gỗ cao thấp bên trái.
  const poles: readonly P2[] = [[-0.43, 0.02], [-0.38, 0.1], [-0.44, 0.18], [-0.37, 0.25], [-0.43, 0.32], [-0.37, 0.39]];
  for (const [i, [x, z]] of poles.slice(0, size * 2).entries()) {
    const h = [0.42, 0.56, 0.36, 0.5, 0.62, 0.4][i]!;
    b.lathe([[0.06, 0], [0.055, h], [0.045, h + 0.02]], b.lod(7, 4), [C.wood, C.woodLight], { x: x * w, y: FLOOR, z: z * d });
    if (b.fine) b.lathe([[0.062, h * 0.8], [0.062, h * 0.9]], 7, style.banner, { x: x * w, y: FLOOR, z: z * d }, "none");
  }
  for (const [x, z] of ([[0.4, 0.36], [0.43, 0.14], [0.14, 0.4]] as const).slice(0, size)) dummy(b, style, { x: x * w, y: FLOOR, z: z * d, ry: -0.5, s: by(size, 0.9, 1, 1.1) });
  if (size > 1) rack(b, style, by(size, 0, 0.7, 0.86), by(size, 0, 4, 5), { x: w * 0.43, y: FLOOR, z: -d * 0.12, ry: -Math.PI / 2 + 0.2 });
  if (size === 3) b.at({ x: -w * 0.4, y: FLOOR, z: -d * 0.2 }, () => {
    for (const k of SIDES) b.tube([[k * 0.26, 0, 0], [k * 0.24, 0.8, 0]], 0.035, 5, style.pillar, false);
    b.box(0.72, 0.07, 0.1, style.edge, { y: 0.78 }, { under: true });
    bell(b, 0.5, { y: 0.78 });
  });
  for (const k of SIDES) banner(b, by(size, 1.05, 1.35, 1.6), style, { x: k * w * 0.46, y: FLOOR - 0.02, z: -d * by(size, 0.2, 0.3, 0.38) }, k > 0 ? -1 : 1);
}

/** Võ Đang: đài tròn hai bậc, hình âm dương lớn giữa sân, thủy tạ mái nón, hàng trụ đèn đá. */
function roundYard(b: Sculpt, style: Style, size: Size): void {
  const r = width(size) / 2;
  const n = b.lod(24, 12);
  b.lathe([[r, 0], [r - 0.02, FLOOR * 0.5], [r * 0.92, FLOOR * 0.5], [r * 0.91, FLOOR - 0.02], [0, FLOOR - 0.018]], n, [style.stoneDark, mix(style.stone, style.stoneDark, 0.6), style.stoneDark, style.stone]);
  b.at({ y: FLOOR - 0.016, z: r * 0.1 }, () => {
    b.lathe([[r * 0.64, 0], [0, 0.004]], n, "#4a4f4c", {}, "none");
    taiji(b, r * 0.6, { y: 0.006 });
  });
  const posts = around(by(size, 6, 8, 10), r * 0.85, 0.7);
  if (size > 1) balustrade(b, posts.slice(1, -1), 0.15, style, FLOOR - 0.02, 9);
  // Thủy tạ tám cột sau sân.
  b.at({ y: FLOOR - 0.02, z: -r * 0.56 }, () => {
    const pr = by(size, 0.42, 0.5, 0.58);
    const h = by(size, 0.62, 0.7, 0.78);
    b.lathe([[pr * 1.16, 0], [pr * 1.1, 0.12], [pr * 1.04, 0.12]], b.lod(16, 8), [style.stoneDark, style.stone]);
    const cols = b.lod(8, 5);
    for (let i = 0; i < cols; i++) {
      const a = ((i + 0.5) * Math.PI * 2) / cols;
      b.tube([[Math.sin(a) * pr * 0.88, 0.1, Math.cos(a) * pr * 0.88], [Math.sin(a) * pr * 0.86, h, Math.cos(a) * pr * 0.86]], 0.026, b.lod(5, 3), style.pillar, false);
    }
    b.lathe([[pr * 0.5, 0.11], [pr * 0.5, h]], b.lod(12, 6), style.wall, { z: -0.04 }, "none");
    b.at({ y: h * 0.56, z: pr * 0.5 - 0.03, rx: Math.PI / 2 }, () => taiji(b, pr * 0.26, { y: 0.02 }));
    b.lathe([[pr * 0.94, h - 0.06], [pr * 0.94, h]], b.lod(16, 8), style.pillar, {}, "none");
    let top = h;
    if (size === 3) {
      top += spire(b, pr * 1.5, b.lod(16, 10), 0.2, style, { y: top }, { detail: "rich", top: pr * 0.62 });
      b.lathe([[pr * 0.56, 0], [pr * 0.56, 0.18]], b.lod(12, 8), style.wall, { y: top - 0.01 }, "none");
      top += 0.16;
    }
    spire(b, pr * by(size, 1.5, 1.5, 1.12), b.lod(16, 10), pr * by(size, 0.9, 0.9, 0.8), style, { y: top }, { detail: "rich", finial: 0.22, sag: 0.5 });
  });
  for (const [x, z] of ([[-0.72, -0.44], [0.72, -0.44], [0.86, 0.2], [-0.86, 0.2]] as const).slice(0, by(size, 2, 2, 4))) guardian(b, style, by(size, 0.7, 0.84, 0.94), { x: x * r, y: FLOOR - 0.02, z: z * r });
  rack(b, style, by(size, 0.5, 0.62, 0.74), by(size, 2, 3, 4), { x: -r * 0.66, y: FLOOR - 0.02, z: r * 0.5, ry: 2.3, s: 0.9 });
  if (size > 1) heron(b, 0.5, { x: r * 0.66, y: FLOOR - 0.02, z: r * 0.52, ry: 2.5 });
  for (const k of SIDES) if (size > 1) banner(b, by(size, 0, 1.3, 1.5), style, { x: k * r * 0.5, y: FLOOR - 0.02, z: -r * 0.72 }, k > 0 ? 1 : -1);
}

/** Nga Mi: sàn múa hình hoa tám cánh ngậm trong đài sen, giàn cột mảnh buông lụa phía sau. */
function silkStage(b: Sculpt, style: Style, size: Size): void {
  const r = width(size) / 2;
  const steps3 = b.lod(6, 3);
  slab(b, blossom(r, 8, steps3, 0.12), 0, FLOOR * 0.55, style.stoneDark, style.roof);
  slab(b, blossom(r * 0.86, 8, steps3, 0.12), FLOOR * 0.5, FLOOR, style.pillar, "#f0e3d4");
  // Hoa văn cánh sen lát giữa sàn.
  if (b.fine) for (let i = 0; i < 8; i++) b.at({ ry: (i * Math.PI) / 4, y: FLOOR + 0.006 }, () => b.face([[0, 0, r * 0.1], [-r * 0.12, 0, r * 0.34], [0, 0, r * 0.56], [r * 0.12, 0, r * 0.34]], i % 2 ? "#eec2c0" : "#e5a9ae"));
  b.lathe([[r * 0.11, FLOOR + 0.01], [0, FLOOR + 0.014]], b.lod(12, 6), style.roof, {}, "none");
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (Math.cos(a) > 0.9 || (size === 1 && i % 2)) continue;
    lotus(b, by(size, 0.17, 0.19, 0.2), b.lod(7, 5), b.lod(2, 1), 0.85, { x: Math.sin(a) * r * 0.93, y: FLOOR * 0.55, z: Math.cos(a) * r * 0.93 });
  }
  // Lầu múa: hai cột cao, mái cong, lụa trắng buông hai bên.
  b.at({ y: FLOOR, z: -r * 0.58 }, () => {
    const pw = by(size, 0.9, 1.1, 1.3);
    const h = by(size, 0.94, 1.1, 1.24);
    b.box(pw * 1.3, 0.1, 0.6, style.stone, {}, { bevel: 0.1, topPaint: "#f0e3d4" });
    for (const x of SIDES) for (const z of SIDES) b.tube([[x * pw * 0.46, 0.08, z * 0.18], [x * pw * 0.44, h, z * 0.17]], 0.032, b.lod(6, 4), style.pillar, false);
    b.box(pw, 0.07, 0.44, style.pillar, { y: h - 0.05 }, { under: true });
    b.box(pw * 0.86, h * 0.56, 0.04, style.wall, { y: h * 0.3, z: -0.17 }, { under: true });
    for (const k of b.fine ? [-1, 0, 1] : [0]) lattice(b, k * pw * 0.27, h * 0.38, pw * 0.22, h * 0.36, -0.148, style, b.fine);
    const top = h + roof(b, pw * 1.4, 0.86, style, { y: h }, { detail: "rich", tile: 0.17, pitch: 0.66, crest: size < 3 });
    if (size === 3) {
      b.box(pw * 0.42, 0.2, 0.24, style.wall, { y: top - 0.1 });
      roof(b, pw * 0.74, 0.56, style, { y: top + 0.08 }, { detail: "rich", tile: 0.16, pitch: 0.8, crest: true });
    }
    for (const k of SIDES) {
      const x = k * pw * 0.44;
      ribbon(b, [[x, h * 0.98, 0.26], [x + k * 0.08, h * 0.7, 0.36], [x + k * 0.3, h * 0.62, 0.5], [x + k * 0.5, h * 0.36, 0.56]], by(size, 0.12, 0.14, 0.16), "~#fffaf2", "~#f6e6da");
    }
  });
  // Cọc hoa cho tập khinh công.
  for (const [x, z, h] of ([[0.66, 0.18, 0.34], [-0.66, 0.16, 0.46], [0.6, 0.44, 0.5], [-0.58, 0.46, 0.32]] as const).slice(0, by(size, 2, 4, 4))) b.at({ x: x * r, y: FLOOR, z: z * r }, () => {
    b.lathe([[0.05, 0], [0.04, h]], b.lod(6, 4), style.pillar, {}, "none");
    lotus(b, 0.16, b.lod(7, 5), 1, 0.8, { y: h - 0.02 });
  });
  if (size > 1) sectTree(b, style, { x: -r * 0.7, y: FLOOR, z: -r * 0.3, s: by(size, 0, 0.9, 1.05) });
  if (size === 3) sectTree(b, style, { x: r * 0.72, y: FLOOR, z: -r * 0.28, s: 0.95 });
}

/** Hoa Sơn: đài đá trên mỏm núi, rừng kiếm cắm quanh, miếu nhỏ mái dựng đứng, thông bám vách. */
function cliffYard(b: Sculpt, style: Style, size: Size): void {
  const w = width(size);
  const tone = { cliff: "#b2bfc7", lip: "#a3b6ab", top: "#b0c3b4", rough: 0.2 } as const;
  terrace(b, outline(b, w, w * 0.94, b.lod(16, 9), 2.7, 0.045), 0, FLOOR - 0.03, { ...tone, spread: 0.05, bands: 1 });
  slab(b, outline(b, w * 0.82, w * 0.78, b.lod(10, 8), 3.2, 0.02), FLOOR - 0.06, FLOOR, style.stoneDark, style.stone);
  // Vòng kiếm khắc trên mặt đá.
  if (b.fine) for (const k of SIDES) b.at({ y: FLOOR + 0.006, z: w * 0.04, ry: (k * Math.PI) / 4 }, () => b.face([[-w * 0.018, 0, w * 0.2], [0, 0, w * 0.26], [w * 0.018, 0, w * 0.2], [w * 0.018, 0, -w * 0.2], [-w * 0.018, 0, -w * 0.2]], style.pillar));
  // Vách đá sau lưng.
  for (const [x, z, r, h] of ([[-0.34, -0.36, 0.17, 0.3], [0.33, -0.36, 0.16, 0.36], [-0.14, -0.42, 0.13, 0.2], [0.16, -0.42, 0.12, 0.24]] as const).slice(0, by(size, 2, 3, 4))) b.rock(r * w, h * w, tone.cliff, { x: x * w, y: 0.06, z: z * w }, { sides: b.lod(8, 6), top: tone.top });
  b.at({ y: FLOOR, z: -w * 0.33 }, () => {
    const pw = by(size, 0.8, 0.96, 1.1);
    const h = by(size, 0.62, 0.7, 0.78);
    plinth(b, pw * 1.1, 0.14, 0.66, style, {}, 0.36, "rich");
    b.box(pw * 0.8, h, 0.36, style.wall, { y: 0.12, z: -0.08 });
    for (const x of SIDES) b.tube([[x * pw * 0.44, 0.12, 0.2], [x * pw * 0.44, h + 0.12, 0.2]], 0.034, b.lod(6, 4), style.pillar, false);
    for (const k of SIDES) lattice(b, k * pw * 0.26, 0.28, pw * 0.2, h * 0.44, 0.104, style, b.fine);
    b.box(pw * 0.22, h * 0.74, 0.03, style.door, { y: 0.13, z: 0.1 });
    roof(b, pw * 1.3, 0.86, style, { y: h + 0.1 }, { detail: "rich", pitch: by(size, 1.1, 1.25, 1.4), tile: 0.17, horn: 0.2, crest: true });
  });
  // Kiếm cắm quanh sân, cao dần về phía sau.
  const swords: readonly (readonly [number, number, number])[] = [[-0.44, 0.1, 1.2], [0.44, 0.06, 1.35], [0.42, 0.28, 0.9], [-0.41, 0.3, 0.95], [-0.45, -0.1, 1.5], [0.45, -0.14, 1.6]];
  for (const [i, [x, z, h]] of swords.slice(0, size * 2).entries()) greatSword(b, h * by(size, 0.85, 1, 1.1), style, { x: x * w, y: FLOOR - 0.06, z: z * w, rz: (i % 2 ? -1 : 1) * 0.07, ry: x > 0 ? -0.4 : 0.4 });
  sectTree(b, style, { x: -w * 0.3, y: 0.12, z: w * 0.42, s: by(size, 0.5, 0.6, 0.7) });
  if (size > 1) sectTree(b, style, { x: w * 0.4, y: w * 0.16, z: -w * 0.36, s: by(size, 0, 0.66, 0.8) });
  if (size === 3) rack(b, style, 0.8, 5, { x: w * 0.22, y: FLOOR, z: w * 0.41, ry: Math.PI - 0.2 });
}

/** Cái Bang: võ đài đất nện rào cọc tre, người rơm, chum rượu, lều xem tranh. */
function dirtRing(b: Sculpt, style: Style, size: Size): void {
  const w = width(size);
  terrace(b, outline(b, w, w * 0.94, b.lod(16, 10), 2.5, 0.04), 0, FLOOR - 0.02, { spread: 0.05, cliff: "#7c6b40", lip: "#9c7f51", top: "#a98a58", bands: 1, rough: 0 });
  b.lathe([[w * 0.37, FLOOR - 0.03], [w * 0.36, FLOOR], [0, FLOOR + 0.002]], b.lod(16, 10), ["#7c6b40", "#c9ab72"], { z: w * 0.05 });
  // Cọc tre xiêu quanh võ đài, chăng dây thừng.
  const posts = around(by(size, 7, 9, 11), w * 0.415, 0.55);
  const heads = posts.map(([x, z]): P => [x * 1.02 + b.range(-0.03, 0.03), FLOOR + b.range(0.34, 0.46), z * 1.02 + w * 0.05]);
  posts.forEach(([x, z], i) => b.tube([[x, 0.08, z + w * 0.05], heads[i]!], 0.032, b.lod(5, 4), i % 2 ? C.bamboo : C.bambooDark));
  for (const drop of b.fine ? [0.06, 0.2] : [0.1]) for (let i = 0; i < heads.length - 1; i++) {
    const [p, q] = [heads[i]!, heads[i + 1]!];
    b.tube([[p[0], p[1] - drop, p[2]], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - drop - 0.05, (p[2] + q[2]) / 2], [q[0], q[1] - drop, q[2]]], 0.011, 3, C.straw, false);
  }
  // Lều xem võ mái tranh.
  b.at({ y: FLOOR - 0.02, z: -w * 0.34, ry: 0.08 }, () => {
    const pw = by(size, 1.1, 1.36, 1.6);
    const h = by(size, 0.66, 0.76, 0.86);
    for (const x of size === 1 ? [-0.46, 0.46] : [-0.48, 0, 0.48]) for (const z of SIDES) b.tube([[x * pw, 0, z * 0.26], [x * pw + b.range(-0.02, 0.02), h + (z < 0 ? 0.06 : 0), z * 0.25]], 0.036, b.lod(5, 4), C.bamboo, false);
    b.box(pw * 0.96, h * 0.6, 0.04, style.wall, { y: 0.06, z: -0.25 });
    if (b.fine) for (let i = 0; i < 7; i++) b.box(0.022, h * 0.6, 0.02, style.wallDark, { x: lerp(-pw * 0.45, pw * 0.45, i / 6), y: 0.06, z: -0.222 });
    b.box(pw * 0.8, 0.05, 0.2, C.woodLight, { y: 0.2, z: -0.1 }, { under: true });
    for (const k of SIDES) b.box(0.06, 0.2, 0.16, C.wood, { x: k * pw * 0.32, z: -0.1 });
    roof(b, pw * 1.24, 0.94, style, { y: h }, { detail: "rich", pitch: 0.62, crest: true });
    if (size === 3) gourd(b, 0.42, { y: h + 0.58 });
  });
  // Người rơm đội nón.
  for (const [x, z] of ([[-0.42, 0.34], [0.43, 0.3], [0.46, 0.02]] as const).slice(0, size)) b.at({ x: x * w, y: FLOOR - 0.02, z: z * w, ry: -x, rz: 0.06, s: by(size, 0.9, 1, 1.1) }, () => {
    b.tube([[0, 0, 0], [0, 0.66, 0]], 0.03, 4, C.woodDark, false);
    b.tube([[-0.25, 0.5, 0], [0.25, 0.46, 0]], 0.03, b.lod(5, 3), C.straw);
    b.lathe([[0.16, 0.2], [0.11, 0.36], [0.1, 0.52], [0.05, 0.58]], b.lod(7, 5), [C.straw, style.banner, C.straw], {}, "both");
    b.lathe([[0.06, 0.56], [0.09, 0.66], [0.05, 0.74]], b.lod(6, 4), C.straw);
    b.lathe([[0.17, 0.7], [0, 0.84]], b.lod(8, 5), C.woodLight, {}, "both");
  });
  // Chum rượu và hồ lô.
  for (const [x, z, s] of ([[-0.4, -0.16, 1], [-0.45, -0.06, 0.8], [-0.36, -0.07, 0.7]] as const).slice(0, by(size, 1, 2, 3))) b.at({ x: x * w, y: FLOOR - 0.02, z: z * w, s }, () => b.lathe([[0.1, 0], [0.17, 0.14], [0.15, 0.28], [0.08, 0.34], [0.1, 0.38]], b.lod(8, 5), ["#8c5a3a", "#7a4c31", "#8c5a3a", C.son]));
  if (size > 1) cauldron(b, by(size, 0, 0.18, 0.22), { x: w * 0.42, y: FLOOR - 0.02, z: -w * 0.18 });
  banner(b, by(size, 1.1, 1.4, 1.6), style, { x: -w * 0.34, y: FLOOR - 0.02, z: -w * 0.27 }, -1);
  if (size === 3) {
    clothesline(b, [0.62, 0.92, -1.1], [1.5, 0.8, -0.9], ["#a5673f", "#c9a66a", "#7f8a63"]);
    b.tube([[1.5, 0.1, -0.9], [1.5, 0.84, -0.9]], 0.022, 4, C.bambooDark);
  }
}

/** Đường Môn: sân kín ba mặt tường thấp, dãy bia phi tiêu dưới mái, đèn xanh và trúc sau tường. */
function targetCourt(b: Sculpt, style: Style, size: Size): void {
  const w = width(size);
  const d = w * 0.94;
  b.box(w, FLOOR - 0.02, d, style.stoneDark, {}, { bevel: 0.1, topPaint: style.stone });
  b.box(w * 0.76, FLOOR, d * 0.78, style.stone, { z: d * 0.05 }, { topPaint: "#a79eaa" });
  if (b.fine) for (let i = 1; i < 5; i++) b.face([[-w * 0.38, FLOOR + 0.005, d * (-0.34 + i * 0.156) + 0.012], [w * 0.38, FLOOR + 0.005, d * (-0.34 + i * 0.156) + 0.012], [w * 0.38, FLOOR + 0.005, d * (-0.34 + i * 0.156) - 0.012], [-w * 0.38, FLOOR + 0.005, d * (-0.34 + i * 0.156) - 0.012]], style.stoneDark);
  const h = by(size, 0.5, 0.58, 0.64);
  b.at({ y: FLOOR - 0.02 }, () => {
    // Dãy bắn sau sân: tường kín, mái dài thấp, bia treo thành hàng.
    b.box(w * 0.94, h, 0.14, style.wallDark, { z: -d * 0.45 });
    for (let i = 0; i < 4; i++) b.tube([[lerp(-0.42, 0.42, i / 3) * w, 0, -d * 0.3], [lerp(-0.42, 0.42, i / 3) * w, h, -d * 0.3]], 0.032, b.lod(5, 4), style.pillar, false);
    roof(b, w * 1.02, d * 0.27, style, { y: h - 0.01, z: -d * 0.37 }, { detail: "rich", pitch: 0.5, tile: by(size, 0.2, 0.22, 0.24), crest: size > 1, gable: true });
    const marks = by(size, 2, 3, 4);
    for (let i = 0; i < marks; i++) target(b, by(size, 0.17, 0.18, 0.19), { x: lerp(-0.3, 0.3, i / (marks - 1)) * w, z: -d * 0.3 }, style.roof);
    // Hai cánh tường bên có khe sáng.
    for (const k of SIDES) {
      b.at({ x: k * w * 0.44, z: -d * 0.02, ry: (-k * Math.PI) / 2 }, () => {
        const length = d * by(size, 0.5, 0.62, 0.72);
        b.box(length, h * 0.84, 0.16, style.wall);
        b.box(length * 1.01, h * 0.24, 0.2, style.stoneDark);
        for (const u of by(size, [0], [-0.25, 0.25], [-0.32, 0, 0.32])) lattice(b, u * length, h * 0.4, 0.22, h * 0.26, 0.084, style, b.fine);
        roof(b, length * 1.08, 0.46, style, { y: h * 0.82 }, { detail: size === 1 ? "mid" : "rich", pitch: 0.5, tile: 0.26, horn: 0 });
      });
      hangingLamp(b, by(size, 0.075, 0.085, 0.095), { x: k * w * 0.2, y: h * 0.98, z: -d * 0.24 }, style.window, style.edge);
    }
    if (size > 1) for (const k of SIDES) b.at({ x: k * w * 0.44, z: d * by(size, 0, 0.36, 0.42) }, () => {
      const th = by(size, 0, 0.86, 1.04);
      b.box(0.36, th, 0.36, style.stoneDark, {}, { top: 0.86 });
      lattice(b, 0, th * 0.66, 0.18, 0.13, 0.162, style, b.fine);
      spire(b, 0.34, 4, 0.28, style, { y: th }, { detail: "rich", finial: 0.14, tile: 0.2, horn: 0.16 });
    });
    for (const [x, s] of ([[-0.32, 1], [0.3, 1.15], [-0.05, 1.05]] as const).slice(0, size)) thicket(b, 3, { x: x * w, z: -d * 0.47, s: s * by(size, 0.85, 1, 1.15) });
    if (size === 3) for (const k of SIDES) guardian(b, style, 0.86, { x: k * w * 0.3, z: d * 0.43, ry: k > 0 ? 0 : Math.PI });
  });
}

/** Minh Giáo: đài bát giác đá đen, rãnh lửa quanh sân, đàn tế sừng và thánh hỏa, cọc gai. */
function firePit(b: Sculpt, style: Style, size: Size): void {
  const r = (width(size) / 2) * 1.03;
  const dark = "#4d4340";
  b.lathe([[r, 0], [r * 0.97, FLOOR * 0.8], [r * 0.86, FLOOR * 0.8]], 8, [dark, style.edge], {}, "none");
  b.lathe([[r * 0.86, FLOOR * 0.8], [r * 0.86, FLOOR * 0.55], [r * 0.79, FLOOR * 0.55]].map((p): P2 => [p[0]!, p[1]!]), 8, [dark, C.fireDeep], {}, "none");
  b.lathe([[r * 0.79, FLOOR * 0.5], [r * 0.79, FLOOR], [r * 0.74, FLOOR], [0, FLOOR + 0.002]], 8, [dark, style.edge, style.stone]);
  if (b.fine) for (let i = 0; i < 8; i++) b.at({ ry: ((i + 0.5) * Math.PI) / 4, y: FLOOR + 0.006 }, () => b.face([[-0.025, 0, r * 0.66], [0.025, 0, r * 0.66], [0.05, 0, r * 0.28], [-0.05, 0, r * 0.28]], i % 2 ? style.edge : style.stoneDark));
  // Lửa bập bùng trong rãnh.
  for (let i = 0; i < by(size, 4, 6, 8); i++) {
    const a = lerp(0.62, Math.PI * 2 - 0.62, i / (by(size, 4, 6, 8) - 1));
    flame(b, 0.07, by(size, 0.26, 0.3, 0.34), { x: Math.sin(a) * r * 0.79, y: FLOOR * 0.5, z: Math.cos(a) * r * 0.79 }, b.lod(2, 1));
  }
  // Cọc gai đá ở tám góc.
  for (let i = 1; i < 8; i++) {
    const a = ((i - 0.5) * Math.PI) / 4;
    if (i === 4 || i === 5) continue;
    const [x, z] = [Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9];
    b.tube([[x, FLOOR * 0.7, z], [x * 1.0, by(size, 0.5, 0.62, 0.74), z * 1.0]], [0.085, 0], b.lod(5, 4), dark, false);
  }
  for (const k of SIDES) horn(b, k * r * 0.62, -r * 0.62, FLOOR * 0.6, by(size, 1.2, 1.6, 2.0), by(size, 0.12, 0.14, 0.16), dark, style.edge);
  // Đàn tế.
  b.at({ y: FLOOR, z: -r * 0.5 }, () => {
    const pw = by(size, 0.9, 1.1, 1.3);
    b.box(pw * 1.2, 0.16, 0.66, dark, {}, { top: 0.94, topPaint: style.edge });
    b.box(pw, 0.18, 0.52, dark, { y: 0.16 }, { top: 0.92, topPaint: style.stone });
    steps(b, 0.36, 0.34, 0.26, style, { z: 0.24 }, "mid");
    // Tựa đàn hình ngọn lửa.
    b.plate([[-0.5, 0], [0.5, 0], [0.6, 0.5], [0.4, 0.4], [0.34, 0.82], [0.16, 0.56], [0, 1.1], [-0.16, 0.56], [-0.34, 0.82], [-0.4, 0.4], [-0.6, 0.5]], 0.1, dark, { y: 0.32, z: -0.2, s: pw * 0.82 }, style.edge);
    brazier(b, by(size, 0.15, 0.18, 0.21), 0.24, style, { y: 0.32, z: 0.02 });
  });
  for (const k of SIDES) banner(b, by(size, 1.1, 1.45, 1.75), style, { x: k * r * 0.44, y: FLOOR, z: -r * 0.66 }, k);
  if (size > 1) rack(b, style, by(size, 0, 0.62, 0.76), by(size, 0, 4, 5), { x: -r * 0.66, y: FLOOR, z: 0.05, ry: Math.PI / 2 - 0.1, s: 0.95 });
  if (size === 3) for (const z of [-0.1, 0.26]) dummy(b, style, { x: r * 0.66, y: FLOOR, z: z * r, ry: -1.3, s: 1.05 });
}

/** Mộc nhân của Mặc Gia: thân hộp gỗ nẹp đồng, bánh răng trước ngực, hai tay khớp. */
function automaton(b: Sculpt, style: Style, at: At): void {
  b.at(at, () => {
    b.box(0.3, 0.06, 0.3, style.stoneDark, {}, { top: 0.86 });
    for (const k of SIDES) b.box(0.07, 0.26, 0.09, style.pillar, { x: k * 0.07, y: 0.05 });
    b.box(0.28, 0.3, 0.18, C.woodLight, { y: 0.3 }, { top: 1.14, under: true });
    b.box(0.34, 0.05, 0.22, style.edge, { y: 0.57 }, { under: true });
    b.box(0.15, 0.15, 0.15, style.edge, { y: 0.64 });
    b.box(0.1, 0.035, 0.02, style.window, { y: 0.71, z: 0.076 });
    gear(b, 0.1, 0.05, 7, { y: 0.45, z: 0.11 }, style.edge, style.ridge);
    for (const k of SIDES) b.tube([[k * 0.18, 0.56, 0], [k * 0.27, 0.42, 0.06], [k * 0.22, 0.44, 0.26]], 0.034, b.lod(4, 3), style.pillar);
  });
}

/** Mặc Gia: sàn gỗ ghép nẹp đồng, bánh răng lớn lát giữa, người gỗ máy, búa treo và chòi điều khiển. */
function machineYard(b: Sculpt, style: Style, size: Size): void {
  const w = width(size);
  const d = w * 0.94;
  b.box(w, FLOOR * 0.7, d, style.stoneDark, {}, { bevel: 0.14, topPaint: style.stone });
  b.box(w * 0.88, FLOOR, d * 0.88, style.edge, {}, { topPaint: style.edge });
  const planks = b.lod(9, 3);
  for (let i = 0; i < planks; i++) {
    const x = w * 0.84 * ((i + 0.5) / planks - 0.5);
    const k = (w * 0.84) / planks / 2 - (b.fine ? 0.006 : 0);
    b.face([[x - k, FLOOR + 0.004, d * 0.42], [x + k, FLOOR + 0.004, d * 0.42], [x + k, FLOOR + 0.004, -d * 0.42], [x - k, FLOOR + 0.004, -d * 0.42]], i % 2 ? style.roof : style.roofAlt);
  }
  // Bánh răng lát chìm giữa sàn.
  b.at({ y: FLOOR + 0.006, z: w * 0.04 }, () => {
    const [n, r] = [b.lod(12, 8), w * 0.24];
    b.lathe([[r, 0], [0, 0.004]], n * 2, style.edge, {}, "none");
    if (b.fine) for (let i = 0; i < n; i++) b.at({ ry: (i * Math.PI * 2) / n }, () => b.face([[-r * 0.1, 0.002, r * 1.12], [r * 0.1, 0.002, r * 1.12], [r * 0.13, 0.002, r * 0.95], [-r * 0.13, 0.002, r * 0.95]], style.edge));
    b.lathe([[r * 0.72, 0.006], [0, 0.009]], n, style.roofAlt, {}, "none");
    b.lathe([[r * 0.26, 0.012], [0, 0.014]], b.lod(8, 5), style.ridge, {}, "none");
  });
  // Chòi điều khiển sau sân.
  b.at({ y: FLOOR, z: -d * 0.33 }, () => {
    const pw = by(size, 1.06, 1.3, 1.5);
    const h = by(size, 0.62, 0.68, 0.72);
    b.box(pw, h, 0.5, style.wall);
    for (const x of [-0.5, -0.17, 0.17, 0.5]) for (const z of SIDES) b.box(0.08, h, 0.08, style.pillar, { x: x * pw, z: z * 0.25 });
    gear(b, h * 0.38, 0.08, 9, { y: h * 0.5, z: 0.3 }, style.edge, style.ridge);
    for (const k of SIDES) lattice(b, k * pw * 0.335, h * 0.34, pw * 0.2, h * 0.4, 0.254, style, b.fine);
    roof(b, pw * 1.2, 0.82, style, { y: h - 0.01 }, { detail: "rich" });
    if (size > 1) b.at({ x: -pw * 0.16, y: h + 0.08 }, () => {
      const [cw, ch] = [pw * 0.5, 0.44];
      b.box(cw, ch, 0.38, style.wall);
      for (const k of SIDES) lattice(b, k * cw * 0.22, 0.12, cw * 0.28, 0.22, 0.193, style, b.fine);
      roof(b, cw * 1.28, 0.6, style, { y: ch - 0.01 }, { detail: "rich" });
      if (size === 3) gear(b, 0.28, 0.08, 9, { x: cw * 0.9, y: 0.2, z: 0 }, style.edge, style.ridge);
    });
    b.lathe([[0.07, 0], [0.07, 0.34], [0.1, 0.36], [0.1, 0.42]], b.lod(7, 4), style.ridge, { x: pw * 0.4, y: h + 0.04, z: -0.1 });
  });
  for (const [x, z] of ([[-0.4, 0.3], [0.4, 0.3], [-0.4, 0.02], [0.4, 0.02]] as const).slice(0, by(size, 2, 3, 4))) automaton(b, style, { x: x * w, y: FLOOR, z: z * d, ry: -x * 1.6, s: by(size, 0.95, 1.05, 1.15) });
  if (size > 1) hoist(b, by(size, 0, 1.1, 1.3), style, { x: w * 0.38, y: FLOOR, z: -d * 0.2, ry: Math.PI - 0.5 });
  // Khung treo khúc gỗ đập.
  if (size === 3) b.at({ x: -w * 0.4, y: FLOOR, z: -d * 0.2, ry: 1.2 }, () => {
    for (const k of SIDES) for (const z of SIDES) b.tube([[k * 0.34, 0, z * 0.2], [k * 0.34, 0.9, 0]], 0.032, 4, style.pillar, false);
    b.tube([[-0.42, 0.88, 0], [0.42, 0.88, 0]], 0.04, 5, style.pillar);
    for (const k of SIDES) b.tube([[k * 0.2, 0.86, 0], [k * 0.2, 0.46, 0]], 0.012, 3, C.straw, false);
    b.tube([[-0.36, 0.42, 0], [0.36, 0.42, 0]], 0.075, 7, [C.woodLight]);
    for (const k of SIDES) b.at({ x: k * 0.3, y: 0.42, rz: Math.PI / 2 }, () => b.lathe([[0.082, -0.03], [0.082, 0.03]], 7, style.edge, {}, "none"));
  });
  for (const k of SIDES) banner(b, by(size, 1.05, 1.3, 1.5), style, { x: k * w * 0.45, y: FLOOR * 0.7, z: -d * by(size, 0.3, 0.4, 0.42) }, k > 0 ? -1 : 1);
}

const shapes: Record<SectId, Build> = {
  thieu_lam: squareYard,
  vo_dang: roundYard,
  nga_mi: silkStage,
  hoa_son: cliffYard,
  cai_bang: dirtRing,
  duong_mon: targetCourt,
  minh_giao: firePit,
  mac_gia: machineYard,
};

/** Chỉ thu bề ngang cho vừa khuôn 4 × 4, giữ nguyên độ cao mặt sân. */
export const training: Build = (b, style, size) => b.at({ sx: 0.9, sz: 0.9 }, () => shapes[style.sect](b, style, size));
