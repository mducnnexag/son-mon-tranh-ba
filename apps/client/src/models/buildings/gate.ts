/** Sơn Môn: cổng chắn lối lên núi, mỗi phái một kiểu. Hai đầu cổng ôm lấy tường núi bắt đầu từ |x| = 1,2. */
import type { SectId } from "@smtb/config";
import {
  banner, brazier, cauldron, cloudScroll, flame, gear, gourd, greatSword, hangingLamp, hoist, lattice, lotus, rampart, ribbon, roof, room, skirt, spire, taiji,
} from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { lerp, type P, type P2, type Sculpt } from "../sculpt.ts";
import { by, clothesline, court, guardian, portal, sectTree, SIDES, thicket, yard, type Build, type Size } from "./common.ts";

/** Hai cánh cửa mở hé vào trong. */
function leaves(b: Sculpt, m: number, h: number, z: number, style: Style): void {
  for (const k of SIDES) {
    b.at({ x: k * m, z, ry: k * 1.05 }, () => {
      b.box(m * 0.84, h, 0.05, style.door, { x: -k * m * 0.42 });
      if (b.fine) for (const v of [0.3, 0.55, 0.8]) b.lathe([[0.026, 0], [0, 0.03]], 4, style.edge, { x: -k * m * 0.42, y: h * v, z: 0.025, rx: Math.PI / 2 });
    });
  }
}

/** Thiếu Lâm: tam quan gạch son ba lối, giữa cao hai tầng mái. */
function threeGates(b: Sculpt, style: Style, size: Size): void {
  const [w, h, d] = [by(size, 1.34, 1.5, 1.62), by(size, 1.0, 1.2, 1.36), by(size, 0.46, 0.54, 0.6)];
  const [sw, sh] = [by(size, 0.66, 0.82, 0.92), by(size, 0.66, 0.84, 0.98)];
  court(b, style, by(size, 3.0, 3.5, 3.84), by(size, 1.5, 1.9, 2.2), by(size, 0.24, 0.3, 0.36));
  const y = 0.07;
  const m = by(size, 0.36, 0.4, 0.44);
  b.at({ y }, () => {
    for (const k of SIDES) b.box((w - m * 2) / 2 + 0.05, 0.14, d * 1.16, style.stone, { x: k * (m + (w - m * 2) / 4 + 0.02) }, { top: 0.97 });
    portal(b, w, h, d, "arch", m, h * 0.76, style.wall, style.stone);
    leaves(b, m, h * 0.56, 0, style);
    b.box(w * 1.04, 0.08, d * 1.14, style.edge, { y: h - 0.03 }, { under: true });
    b.box(w * 0.36, 0.15, 0.05, style.door, { y: h * 0.82, z: d / 2 + 0.03 }, { topPaint: style.edge });
    b.box(w * 0.3, 0.09, 0.02, style.roof, { y: h * 0.82 + 0.03, z: d / 2 + 0.06 });
    let top = h + 0.04;
    if (size === 3) {
      top += skirt(b, w * 1.3, d * 1.95, w * 0.74, d * 0.72, style, { y: top }, { detail: "rich", pitch: 0.4, tile: 0.19 });
      room(b, w * 0.72, 0.34, d * 0.66, style, { y: top - 0.02 }, { columns: 0, door: false, detail: "rich" });
      top += 0.3;
      roof(b, w * 1.06, d * 1.5, style, { y: top }, { detail: "rich", crest: true, tile: 0.18, gable: true });
    } else roof(b, w * 1.3, d * 1.95, style, { y: top }, { detail: "rich", crest: true, tile: 0.19, gable: true });
    for (const k of SIDES) b.at({ x: k * (w / 2 + sw / 2 - 0.01) }, () => {
      portal(b, sw, sh, d * 0.74, size === 1 ? "square" : "arch", size === 1 ? 0.001 : sw * 0.27, size === 1 ? 0.001 : sh * 0.68, style.wall, style.stone);
      if (size > 1) b.box(sw * 0.54, sh * 0.66, 0.04, style.door, { z: -d * 0.2 });
      b.box(sw * 1.04, 0.06, d * 0.84, style.edge, { y: sh - 0.02 }, { under: true });
      roof(b, sw * 1.24, d * 1.44, style, { y: sh + 0.03 }, { detail: "rich", tile: by(size, 0.3, 0.2, 0.2), pitch: 0.48 });
    });
    for (const k of SIDES) guardian(b, style, by(size, 0.62, 0.78, 0.94), { x: k * (m + 0.3), z: by(size, 0.56, 0.72, 0.86) });
    if (size > 1) for (const k of SIDES) banner(b, by(size, 0, 1.15, 1.4), style, { x: k * (w / 2 + sw * 0.5), z: by(size, 0, 0.52, 0.62) }, k);
  });
}

/** Võ Đang: tường giấy khoét cổng trăng tròn, lưng tường uốn như mây, hai lầu tròn mái nón. */
function moonGate(b: Sculpt, style: Style, size: Size): void {
  const reach = by(size, 1.46, 1.68, 1.84);
  const deep = by(size, 0.62, 0.8, 0.96);
  b.lathe([[reach * 1.02, 0], [reach, 0.07], [reach * 0.94, 0.07], [reach * 0.94, 0.08]], b.lod(18, 10), [style.stoneDark, style.pillar, style.stone], { sz: deep / reach, z: 0.22 });
  const [w, h, d] = [by(size, 1.5, 1.7, 1.84), by(size, 1.14, 1.34, 1.5), by(size, 0.26, 0.3, 0.34)];
  const m = by(size, 0.46, 0.53, 0.6);
  b.at({ y: 0.06 }, () => {
    portal(b, w, h, d, "moon", m, m * 1.96, style.wall, style.pillar);
    b.box((w - m) / 2 - 0.02, 0.12, d * 1.3, style.stoneDark, { x: -(w + m) / 4 - 0.02 }, { topPaint: style.stone });
    b.box((w - m) / 2 - 0.02, 0.12, d * 1.3, style.stoneDark, { x: (w + m) / 4 + 0.02 }, { topPaint: style.stone });
    b.box(w * 1.03, 0.07, d * 1.3, style.pillar, { y: h - 0.04 }, { under: true });
    let top = h + 0.02;
    top += roof(b, w * 1.24, d * 3, style, { y: top }, { detail: "rich", tile: 0.17, pitch: 0.5, gable: true });
    // Mặt âm dương treo giữa bờ nóc.
    b.at({ y: top + by(size, 0.14, 0.17, 0.2), z: 0.03, rx: Math.PI / 2, s: by(size, 0.17, 0.2, 0.24) }, () => {
      b.lathe([[1.14, -0.5], [1.14, 0]], b.lod(16, 8), style.ridge, {}, "both");
      taiji(b, 1, { y: 0.02 });
    });
    for (const k of SIDES) {
      // Lưng tường lượn sóng, nẹp mực đen.
      const x0 = w / 2 - 0.02;
      const x1 = reach - 0.1;
      const crest = b.lod(9, 4);
      const wave = (t: number) => h * 0.5 + 0.1 * Math.cos(t * Math.PI * 3) + (1 - t) * 0.12;
      const line = Array.from({ length: crest }, (_, i): P2 => [k * lerp(x0, x1, i / (crest - 1)), wave(i / (crest - 1))]);
      b.plate([[k * x0, 0], ...line, [k * x1, 0]], d * 0.7, style.wall);
      b.tube(line.map(([x, y]): P => [x, y + 0.02, 0]), d * 0.48, 4, style.ridge);
      // Lầu tròn đầu tường.
      const tr = by(size, 0.22, 0.27, 0.31);
      const th = by(size, 0.78, 1.0, 1.2);
      b.at({ x: k * (reach - tr * 1.1) }, () => {
        const n = b.lod(by(size, 10, 12, 12), 8);
        b.lathe([[tr * 1.16, 0], [tr * 1.1, 0.14]], n, [style.stone]);
        b.smooth(() => b.lathe([[tr, 0.1], [tr * 0.94, th]], n, style.wall, {}, "none"));
        b.lathe([[tr * 1.02, th * 0.86], [tr * 1.02, th]], n, style.pillar, {}, "none");
        lattice(b, 0, th * 0.48, tr * 0.8, th * 0.26, tr * 0.95, style, b.fine);
        spire(b, tr * 1.72, n, tr * 1.3, style, { y: th }, { detail: size === 1 ? "mid" : "rich", finial: tr * 0.7, sag: 0.5 });
      });
    }
  });
  const front = 0.22 + deep * 0.66;
  for (const k of SIDES) {
    if (size > 1) cloudScroll(b, by(size, 0, 0.5, 0.58), { x: k * by(size, 0, 1.02, 1.12), y: 0.065, z: front - 0.1, ry: k * 0.3 });
    if (size !== 2) guardian(b, style, by(size, 0.62, 0, 0.86), { x: k * (m + 0.2), y: 0.065, z: front - 0.04 });
  }
}

/** Nga Mi: bốn cột hồng thanh mảnh mọc từ đài sen, ba mái cong bồng bềnh, lụa trắng giăng giữa các cột. */
function silkGate(b: Sculpt, style: Style, size: Size): void {
  const reach = by(size, 1.5, 1.74, 1.9);
  court(b, style, reach * 2, by(size, 1.3, 1.6, 1.86), by(size, 0.2, 0.26, 0.32), 0.05, "#f0e3d4");
  const y = 0.06;
  const [x1, x2] = [by(size, 0.56, 0.62, 0.68), by(size, 1.06, 1.24, 1.36)];
  const [h1, h2] = [by(size, 1.26, 1.5, 1.72), by(size, 0.86, 1.06, 1.22)];
  const r = by(size, 0.05, 0.056, 0.062);
  const n = b.lod(8, 5);
  b.at({ y }, () => {
    for (const k of SIDES) {
      for (const [x, h] of [[x1, h1], [x2, h2]] as const) {
        lotus(b, 0.2, b.lod(8, 5), 1, 0.66, { x: k * x }, "~#dd7f94", "~#fbe3dc");
        b.lathe([[r * 2, 0], [r * 1.6, 0.09], [r, 0.12], [r * 0.9, h]], n, [style.stone, style.edge, style.pillar], { x: k * x }, "none");
      }
      // Vách trắng nối hai cột, khung hoa.
      b.box(x2 - x1 - r, h2 * 0.5, 0.07, style.wall, { x: (k * (x1 + x2)) / 2 });
      lattice(b, (k * (x1 + x2)) / 2, h2 * 0.18, (x2 - x1) * 0.56, h2 * 0.24, 0.036, style, b.fine);
      b.box(x2 - x1, 0.05, 0.12, style.pillar, { x: (k * (x1 + x2)) / 2, y: h2 * 0.5 }, { under: true });
      b.box(x2 - x1 + 0.16, 0.07, 0.14, style.pillar, { x: (k * (x1 + x2)) / 2, y: h2 - 0.07 }, { under: true });
      roof(b, x2 - x1 + by(size, 0.42, 0.46, 0.5), by(size, 0.56, 0.64, 0.72), style, { x: (k * (x1 + x2)) / 2, y: h2 }, { detail: "rich", tile: by(size, 0.28, 0.17, 0.17), pitch: 0.6 });
      rampart(b, k < 0 ? [-reach + 0.06, 0] : [x2 + 0.04, 0], k < 0 ? [-x2 - 0.04, 0] : [reach - 0.06, 0], h2 * 0.66, 0.2, style, 0, "rich");
    }
    // Nhịp giữa: vách trắng khoét cổng cánh sen.
    portal(b, x1 * 2, h1 * 0.98, 0.1, "lotus", x1 - 0.1, h1 * 0.78, style.wall, style.pillar);
    b.box(x1 * 2 + 0.3, 0.08, 0.17, style.pillar, { y: h1 - 0.08 }, { under: true });
    let top = h1;
    const rw = x1 * 2 + by(size, 0.5, 0.56, 0.62);
    if (size === 1) top += roof(b, rw, 0.72, style, { y: top }, { detail: "rich", tile: 0.21, pitch: 0.7, crest: true });
    else {
      top += skirt(b, rw, by(size, 0, 0.84, 0.94), rw * 0.56, 0.28, style, { y: top }, { detail: "rich", tile: 0.17, pitch: 0.5 });
      b.box(rw * 0.56, 0.24, 0.28, style.wall, { y: top - 0.02 });
      for (const k of [-1, 0, 1]) lattice(b, k * rw * 0.17, top + 0.04, 0.14, 0.14, 0.142, style, b.fine);
      top += 0.2;
      top += roof(b, rw * 0.86, 0.74, style, { y: top }, { detail: "rich", tile: 0.16, pitch: 0.74, crest: true });
    }
    // Lụa trắng ngà vắt từ cột giữa sang cột bên.
    for (const k of SIDES) {
      const z = 0.36;
      ribbon(b, [[k * (x1 - 0.06), h1 * 0.9, z * 0.5], [k * (x1 + 0.14), h1 * 0.66, z], [k * (x1 + x2) * 0.5, h1 * 0.58, z + 0.08], [k * (x2 + 0.06), h1 * 0.7, z], [k * (x2 + 0.26), h1 * 0.5, z + 0.1]], by(size, 0.11, 0.12, 0.14), "~#fffaf2", "~#f6e6da");
    }
    if (size === 3) for (const k of SIDES) b.at({ x: k * 1.66, z: 0.02 }, () => {
      b.lathe([[0.2, 0], [0.18, h2 * 0.9]], 6, style.wall, {}, "none");
      for (const s of [-1, 0, 1]) b.at({ ry: (s * Math.PI) / 3 }, () => lattice(b, 0, h2 * 0.5, 0.1, 0.24, 0.166, style, b.fine));
      spire(b, 0.3, 6, 0.5, style, { y: h2 * 0.9 }, { detail: "rich", finial: 0.22, tile: 0.18, lift: 0.26 });
    });
    for (const k of SIDES) guardian(b, style, by(size, 0.66, 0.8, 0.94), { x: k * (x1 - 0.04), z: by(size, 0.56, 0.74, 0.88) });
  });
}

/** Hoa Sơn: cổng đá mái nhọn kẹp giữa hai thanh kiếm khổng lồ cắm sâu vào mỏm đá. */
function swordGate(b: Sculpt, style: Style, size: Size): void {
  const tone = { cliff: "#b2bfc7", lip: "#a3b6ab", top: "#b0c3b4", rough: 0.22 } as const;
  const reach = by(size, 1.5, 1.74, 1.9);
  terrace(b, outline(b, reach * 2, by(size, 1.3, 1.64, 1.9), b.lod(16, 9), 3.4, 0.03, [0, by(size, 0.18, 0.24, 0.3)]), 0, 0.07, { ...tone, spread: 0.05, bands: 1, top: style.stone });
  const y = 0.06;
  const m = by(size, 0.37, 0.42, 0.46);
  const [w, h, d] = [m * 2 + by(size, 0.46, 0.54, 0.6), by(size, 1.0, 1.2, 1.36), by(size, 0.42, 0.5, 0.56)];
  b.at({ y }, () => {
    portal(b, w, h, d, "square", m, h * 0.7, style.wall, style.pillar);
    leaves(b, m, h * 0.64, 0, style);
    b.box(w * 1.04, 0.07, d * 1.1, style.pillar, { y: h - 0.05 }, { under: true });
    for (const k of SIDES) b.box((w - m * 2) / 2 + 0.05, 0.16, d * 1.16, style.stoneDark, { x: k * (m + (w - m * 2) / 4 + 0.02) }, { topPaint: style.stone });
    b.box(m * 1.1, 0.14, 0.04, style.ridge, { y: h * 0.76, z: d / 2 + 0.02 });
    b.box(m * 0.9, 0.08, 0.02, style.edge, { y: h * 0.76 + 0.03, z: d / 2 + 0.045 });
    let top = h + 0.01;
    if (size > 1) {
      top += skirt(b, w * 1.36, d * 2.0, w * 0.68, d * 0.72, style, { y: top }, { detail: "rich", pitch: 0.8, tile: 0.17, horn: 0.22 });
      room(b, w * 0.66, 0.32, d * 0.66, style, { y: top - 0.02 }, { columns: 0, door: false, detail: "rich" });
      top += 0.28;
    }
    roof(b, w * by(size, 1.36, 1.04, 1.06), d * by(size, 2, 1.5, 1.5), style, { y: top }, { detail: "rich", pitch: by(size, 1.05, 1.2, 1.35), tile: 0.17, horn: 0.22, crest: true });
    const sh = by(size, 1.9, 2.5, 3.05);
    for (const k of SIDES) {
      const x = k * by(size, 0.92, 1.06, 1.18);
      b.rock(by(size, 0.34, 0.4, 0.46), by(size, 0.36, 0.46, 0.56), tone.cliff, { x, z: 0.06 }, { sides: b.lod(8, 6), top: tone.top });
      greatSword(b, sh, style, { x, y: by(size, 0.2, 0.28, 0.34), z: 0.06, rz: -k * 0.05 });
      rampart(b, k < 0 ? [-reach + 0.06, 0] : [x, 0], k < 0 ? [x, 0] : [reach - 0.06, 0], by(size, 0.66, 0.74, 0.84), 0.24, style, 0, "rich");
      b.rock(0.26, by(size, 0.5, 0.66, 0.8), tone.cliff, { x: k * (reach - 0.3), z: 0.16 }, { sides: 6, top: tone.top });
      if (size > 1) guardian(b, style, by(size, 0, 0.84, 0.98), { x: k * (m + 0.16), z: by(size, 0, 0.74, 0.9) });
    }
    sectTree(b, style, { x: reach - 0.42, z: by(size, 0.42, 0.62, 0.78), s: by(size, 0.5, 0.64, 0.74) });
    if (size === 3) sectTree(b, style, { x: -reach + 0.4, z: 0.72, s: 0.62 });
  });
}

/** Cái Bang: rào tre xiêu vẹo, cổng gỗ mộc đội mái tranh lệch, chòi canh một bên, hồ lô lớn treo giữa. */
function bambooGate(b: Sculpt, style: Style, size: Size): void {
  const reach = by(size, 1.5, 1.74, 1.9);
  yard(b, reach * 2, by(size, 1.3, 1.66, 1.92), [0, by(size, 0.18, 0.24, 0.3)], "#7c6b40", "#a09547", 0.07);
  const y = 0.06;
  const m = by(size, 0.5, 0.56, 0.62);
  const h = by(size, 1.24, 1.46, 1.66);
  b.at({ y }, () => {
    for (const k of SIDES) {
      // Trụ cổng: bó ba cây tre lớn, bên cao bên thấp.
      const tall = h * (k > 0 ? 1.1 : 0.98);
      for (const [dx, dz, dh] of [[0, 0.06, 1.14], [0.09, -0.05, 1.04], [-0.07, -0.05, 1.22]] as const) b.tube([[k * m + dx, 0, dz], [k * (m + 0.02) + dx * 1.2, tall * dh, dz]], b.lod(0.05, 0.06), b.lod(6, 4), dx ? C.bamboo : C.bambooDark);
      for (const v of b.fine ? [0.3, 0.72] : [0.72]) b.lathe([[0.14, 0], [0.14, 0.05]], b.lod(7, 4), style.edge, { x: k * m + 0.01, y: tall * v }, "both");
      b.rock(0.2, 0.15, style.stoneDark, { x: k * m }, { sides: 6, top: style.stone });
      rampart(b, k < 0 ? [-reach + 0.08, 0] : [m + 0.12, 0], k < 0 ? [-m - 0.12, 0] : [reach - 0.08, 0], by(size, 0.66, 0.78, 0.9), 0.2, style, 0, "rich");
    }
    b.tube([[-m - 0.24, h * 0.8, 0.02], [m + 0.24, h * 0.86, 0.02]], 0.055, b.lod(6, 4), C.wood);
    b.at({ y: h * 0.98, rz: 0.05 }, () => {
      b.box(m * 2.5, 0.06, 0.34, C.woodLight, {}, { under: true });
      roof(b, m * 2 + by(size, 0.74, 0.84, 0.92), by(size, 0.82, 0.96, 1.08), style, { y: 0.05 }, { detail: "rich", pitch: 0.66, crest: true });
    });
    // Biển gỗ mộc và hồ lô treo lủng lẳng.
    b.at({ x: -0.06, y: h * 0.62, z: 0.1, rz: -0.07 }, () => {
      b.box(m * 0.9, 0.2, 0.04, C.woodLight, {}, { under: true });
      for (const k of b.fine ? SIDES : []) b.tube([[k * m * 0.34, 0.19, 0], [k * m * 0.3, 0.38, -0.04]], 0.01, 3, C.straw, false);
    });
    if (size > 1) gourd(b, by(size, 0, 0.34, 0.42), { x: m * 0.66, y: h * 0.42, z: 0.14 });
    const watch = (x: number, th: number, s: number) =>
      b.at({ x, z: -0.04 }, () => {
        for (const sx of SIDES) for (const sz of SIDES) b.tube([[sx * 0.27 * s, 0, sz * 0.25 * s], [sx * 0.2 * s, th + 0.52 * s, sz * 0.19 * s]], 0.034, b.lod(5, 4), C.bamboo, false);
        if (b.fine) b.tube([[-0.26 * s, 0.1, 0.25 * s], [0.22 * s, th - 0.06, 0.2 * s]], 0.02, 4, C.bambooDark);
        b.box(0.66 * s, 0.05, 0.6 * s, C.woodLight, { y: th }, { under: true, topPaint: C.wood });
        if (b.fine) for (const v of [0.12, 0.22]) b.tube([[-0.28 * s, th + v, 0.27 * s], [0.28 * s, th + v, 0.27 * s]], 0.014, 3, C.bambooDark);
        b.box(0.4 * s, 0.34 * s, 0.05, style.wall, { y: th + 0.05, z: -0.17 * s }, { under: true });
        roof(b, 0.86 * s, 0.8 * s, style, { y: th + 0.48 * s }, { detail: size === 1 ? "mid" : "rich", pitch: 0.74 });
      });
    watch(-by(size, 1.16, 1.3, 1.4), by(size, 0.76, 1.02, 1.3), by(size, 0.86, 1, 1.12));
    if (size === 3) watch(1.44, 0.86, 0.94);
    guardian(b, style, by(size, 0.62, 0.8, 0.94), { x: m + 0.12, z: by(size, 0.52, 0.7, 0.86) });
    banner(b, by(size, 1.1, 1.35, 1.6), style, { x: -m - 0.16, z: by(size, 0.5, 0.62, 0.72) }, -1);
    if (size > 1) cauldron(b, by(size, 0, 0.17, 0.22), { x: by(size, 0, 1.2, 1.28), z: by(size, 0, 0.6, 0.76) });
    if (size === 3) clothesline(b, [-1.52, 0.66, 0.62], [-0.84, 0.72, 0.74], ["#a5673f", "#7f8a63", "#c9a66a"]);
    if (size === 3) for (const [x, z] of [[-1.52, 0.62], [-0.84, 0.74]] as const) b.tube([[x, 0, z], [x, 0.7, z]], 0.02, 4, C.bambooDark);
  });
}

/** Đường Môn: tường đá thấp dày bịt kín, cửa tối nhỏ xíu, khe nỏ sáng xanh, trúc rậm trùm sau lưng. */
function sealedGate(b: Sculpt, style: Style, size: Size): void {
  const reach = by(size, 1.5, 1.74, 1.9);
  b.box(reach * 2, 0.07, by(size, 1.3, 1.62, 1.86), style.stoneDark, { z: by(size, 0.14, 0.18, 0.22) }, { bevel: 0.16, topPaint: style.stone });
  const y = 0.065;
  const m = by(size, 0.27, 0.3, 0.33);
  const [w, h, d] = [by(size, 1.5, 1.8, 2.0), by(size, 0.74, 0.86, 0.94), by(size, 0.5, 0.58, 0.66)];
  b.at({ y }, () => {
    // Trúc mọc sau tường.
    for (const [x, s] of ([[-0.74, 1.3], [0.82, 1.2], [-1.24, 1.1], [1.3, 1.24], [0.1, 1.5]] as const).slice(0, by(size, 2, 4, 5))) thicket(b, 3, { x: x * (reach / 1.9), z: -d * 0.5 - 0.22, s: s * by(size, 0.9, 1.05, 1.2) }, undefined, undefined, 3);
    portal(b, w, h, d, "square", m, h * 0.72, style.wall, style.stoneDark);
    for (const k of SIDES) b.box((w - m * 2) / 2 + 0.03, h * 0.3, d * 1.1, style.stoneDark, { x: k * (m + (w - m * 2) / 4 + 0.015) }, { top: [1, 0.94] });
    b.box(m * 2, h * 0.72, 0.06, style.door, { z: d * 0.2 });
    if (b.fine) for (const k of SIDES) for (const v of [0.2, 0.38, 0.56]) for (const u of [0.35, 0.75]) b.lathe([[0.022, 0], [0, 0.028]], 4, style.edge, { x: k * m * u, y: h * v, z: d * 0.2 + 0.03, rx: Math.PI / 2 });
    b.box(0.012, h * 0.7, 0.01, style.window, { z: d * 0.2 + 0.034 });
    for (const k of SIDES) for (const u of size === 1 ? [0.5] : [0.34, 0.7]) lattice(b, k * lerp(m + 0.06, w / 2, u), h * 0.44, 0.2, h * 0.22, d / 2 + 0.004, style, b.fine);
    let top = h - 0.02;
    if (size === 3) {
      top += skirt(b, w * 1.14, d * 1.7, w * 0.62, d * 0.72, style, { y: top }, { detail: "rich", pitch: 0.4, tile: 0.24, horn: 0.12 });
      b.box(w * 0.62, 0.34, d * 0.72, style.wallDark, { y: top - 0.03 });
      for (const k of [-1.5, -0.5, 0.5, 1.5]) lattice(b, k * 0.28, top + 0.04, 0.18, 0.17, d * 0.36, style, b.fine);
      top += 0.28;
      roof(b, w * 0.84, d * 1.34, style, { y: top }, { detail: "rich", pitch: 0.46, tile: 0.22, gable: true, crest: true });
    } else roof(b, w * 1.14, d * 1.74, style, { y: top }, { detail: "rich", pitch: 0.46, tile: 0.2, gable: size === 2, crest: size === 2 });
    for (const k of SIDES) {
      const tw = by(size, 0.36, 0.42, 0.48);
      const x = k * (reach - tw * 0.62);
      rampart(b, k < 0 ? [x, 0] : [w / 2, 0], k < 0 ? [-w / 2, 0] : [x, 0], h * 0.84, 0.26, style, 0, "mid");
      const th = by(size, 0.84, 1.14, 1.34);
      b.at({ x }, () => {
        b.box(tw, th, tw, style.stoneDark, {}, { top: 0.86 });
        b.box(tw * 0.74, 0.2, tw * 0.74, style.wallDark, { y: th });
        lattice(b, 0, th + 0.03, tw * 0.5, 0.13, tw * 0.372, style, b.fine);
        spire(b, tw * 0.94, 4, tw * 0.68, style, { y: th + 0.18 }, { detail: "rich", finial: tw * 0.34, tile: 0.2, horn: 0.16 });
      });
      hangingLamp(b, by(size, 0.07, 0.085, 0.1), { x: k * (m + 0.16), y: h * 0.96, z: d * 0.62 }, style.window, style.edge);
      if (size > 1) guardian(b, style, by(size, 0, 0.8, 0.92), { x: k * (m + 0.3), z: by(size, 0, 0.66, 0.8), ry: k > 0 ? 0 : Math.PI });
    }
  });
}

/** Minh Giáo: hai sừng đá khổng lồ uốn thành vòm ngậm lửa, cổng nanh viền son, tường bậc thang cắm chông. */
function hornGate(b: Sculpt, style: Style, size: Size): void {
  const dark = "#4d4340";
  const reach = by(size, 1.5, 1.74, 1.9);
  b.box(reach * 2, 0.08, by(size, 1.3, 1.64, 1.9), dark, { z: by(size, 0.18, 0.24, 0.3) }, { bevel: 0.28, topPaint: style.stone });
  const y = 0.07;
  const m = by(size, 0.42, 0.47, 0.52);
  const [w, h, d] = [m * 2 + by(size, 0.5, 0.58, 0.64), by(size, 1.06, 1.24, 1.4), by(size, 0.4, 0.46, 0.52)];
  const claw = (x0: number, tall: number, r: number, z: number, lean: number) => {
    for (const k of SIDES) {
      const at = (x: number, t: number): P => [k * x, tall * t, z];
      b.smooth(() => b.tube([at(x0, 0), at(x0 * 1.24, 0.3), at(x0 * 1.18, 0.62)], [r, r * 0.84, r * 0.6], b.lod(7, 4), dark, false), 70);
      b.smooth(() => b.tube([at(x0 * 1.18, 0.62), at(lerp(x0 * 0.86, x0, lean), 0.86), at(lerp(x0 * 0.3, x0 * 0.66, lean), 1)], [r * 0.6, r * 0.38, 0], b.lod(7, 4), style.edge, false), 70);
    }
  };
  b.at({ y }, () => {
    portal(b, w, h, d, "fang", m, h * 0.82, dark, style.edge);
    b.box(w * 1.06, 0.09, d * 1.16, style.edge, { y: h - 0.02 }, { under: true, topPaint: style.stoneDark });
    for (const k of SIDES) b.box((w - m * 2) / 2 + 0.07, 0.2, d * 1.24, style.stoneDark, { x: k * (m + (w - m * 2) / 4 + 0.03) }, { top: 0.94 });
    // Răng nanh rủ xuống từ vòm cổng.
    if (b.fine) for (const u of [-0.5, -0.18, 0.18, 0.5]) b.lathe([[0, -0.2], [0.045, 0]], 4, style.stone, { x: u * m, y: h * (0.84 - Math.abs(u) * 0.24), z: d / 2 - 0.05 }, "none");
    claw(by(size, 0.86, 1.04, 1.14), by(size, 1.9, 2.55, 3.05), by(size, 0.14, 0.18, 0.21), 0.02, 0);
    // Đài lửa giữa hai mũi sừng.
    let top = h + 0.06;
    if (size > 1) {
      top += skirt(b, w * 1.36, d * 2.1, w * 0.6, d * 0.7, style, { y: top }, { detail: "rich", pitch: 0.7, tile: 0.18, horn: 0.34 });
      b.box(w * 0.6, 0.12, d * 0.7, style.edge, { y: top - 0.03 }, { top: 1.1, topPaint: style.stoneDark });
      top += 0.08;
    } else for (let i = 0; i < 5; i++) b.lathe([[0.055, 0], [0, 0.26 + 0.14 * (i % 2)]], 4, style.edge, { x: lerp(-w * 0.44, w * 0.44, i / 4), y: top });
    b.lathe([[0.08, -0.02], [0.06, 0.1], [0.22, 0.24], [0.19, 0.24]], b.lod(7, 5), [style.stoneDark, style.edge, C.coal], { y: top });
    flame(b, by(size, 0.16, 0.2, 0.23), by(size, 0.56, 0.72, 0.88), { y: top + 0.22 });
    for (const k of SIDES) {
      const [x0, x1] = [w / 2, reach - 0.06];
      const parts = by(size, 2, 2, 3);
      for (let i = 0; i < parts; i++) {
        const [a, c] = [lerp(x0, x1, i / parts), lerp(x0, x1, (i + 1) / parts)];
        const wall = lerp(h * 0.84, h * 0.58, i / (parts - 1));
        b.box(c - a, wall, d * 0.72, style.wall, { x: (k * (a + c)) / 2 });
        b.box(c - a + 0.03, 0.06, d * 0.84, style.edge, { x: (k * (a + c)) / 2, y: wall - 0.01 }, { under: true });
        for (const u of b.fine ? [0.25, 0.75] : [0.5]) b.lathe([[0.045, 0], [0, 0.26]], 3, style.edge, { x: k * lerp(a, c, u), y: wall + 0.04 });
      }
      // Tháp gai đầu tường.
      if (size > 1) b.at({ x: k * (reach - 0.24) }, () => {
        const th = by(size, 0, 0.94, 1.14);
        b.box(0.4, th, 0.4, style.wall, {}, { top: 0.86 });
        lattice(b, 0, th * 0.56, 0.16, th * 0.26, 0.186, style, b.fine);
        spire(b, 0.36, 4, by(size, 0, 0.5, 0.62), style, { y: th }, { detail: "rich", finial: 0.2, tile: 0.18, horn: 0.34 });
      });
      brazier(b, by(size, 0.13, 0.15, 0.17), by(size, 0.3, 0.4, 0.5), style, { x: k * (m + 0.14), z: by(size, 0.56, 0.74, 0.9) }, b.lod(3, 2));
      if (size > 1) banner(b, by(size, 0, 1.3, 1.6), style, { x: k * (w / 2 + 0.24), z: d * 0.5 + 0.12 }, k);
    }
  });
}

/** Mặc Gia: hai tháp gỗ nẹp đồng kéo cầu ván bằng xích, lưới cổng treo lơ lửng, bánh răng quay trước mặt tháp. */
function machineGate(b: Sculpt, style: Style, size: Size): void {
  const reach = by(size, 1.5, 1.74, 1.9);
  court(b, style, reach * 2, by(size, 1.3, 1.64, 1.9), by(size, 0.2, 0.26, 0.32));
  const y = 0.07;
  const m = by(size, 0.42, 0.46, 0.5);
  const tw = by(size, 0.46, 0.54, 0.62);
  const th = by(size, 1.12, 1.4, 1.66);
  const x = m + tw / 2;
  b.at({ y }, () => {
    for (const k of SIDES) {
      b.at({ x: k * x }, () => {
        b.box(tw * 1.12, 0.2, tw * 1.12, style.stoneDark, {}, { topPaint: style.stone });
        b.box(tw * 0.9, th, tw * 0.9, style.wall);
        for (const sx of SIDES) for (const sz of SIDES) b.box(0.085, th, 0.085, style.pillar, { x: sx * tw * 0.45, z: sz * tw * 0.45 });
        for (const v of [0.46, 0.84]) b.box(tw * 1.02, 0.055, tw * 1.02, style.edge, { y: th * v }, { under: true });
        gear(b, tw * 0.46, 0.08, 9, { y: th * 0.66, z: tw * 0.52 }, style.edge, style.ridge);
        if (size > 1) gear(b, tw * 0.26, 0.07, 7, { x: -k * tw * 0.16, y: th * 0.33, z: tw * 0.52, rz: 0.2 }, "#b07a35", style.ridge);
        b.at({ ry: (k * Math.PI) / 2 }, () => lattice(b, 0, th * 0.54, tw * 0.44, th * 0.2, tw * 0.455, style, b.fine));
        if (size === 1) roof(b, tw * 1.3, tw * 1.3, style, { y: th }, { detail: "rich" });
        else {
          // Chòi hở trên đỉnh tháp.
          b.box(tw * 1.2, 0.06, tw * 1.2, style.pillar, { y: th }, { under: true, topPaint: style.roof });
          const up = by(size, 0, 0.34, 0.4);
          for (const sx of SIDES) for (const sz of SIDES) b.box(0.06, up, 0.06, style.pillar, { x: sx * tw * 0.44, y: th + 0.06, z: sz * tw * 0.44 });
          b.lathe([[0.06, 0], [0.1, 0.05], [0.1, 0.18], [0.04, 0.24]], b.lod(6, 4), [style.ridge, style.window, style.ridge], { y: th + 0.06 });
          roof(b, tw * 1.36, tw * 1.36, style, { y: th + 0.05 + up }, { detail: "rich" });
        }
        // Xích kéo cầu ván.
        const hook: P = [-k * (tw * 0.34), th * 0.42, tw * 0.5];
        b.tube([hook, [-k * (x - m * 0.72), 0.09, by(size, 0.94, 1.14, 1.3)]], 0.016, b.lod(4, 3), style.ridge, false);
      });
      rampart(b, k < 0 ? [-reach + 0.06, 0] : [x + tw / 2, 0], k < 0 ? [-x - tw / 2, 0] : [reach - 0.06, 0], by(size, 0.68, 0.78, 0.9), 0.26, style, 0, "rich");
    }
    // Dầm ngang và lưới cổng kéo lên lưng chừng.
    b.box(m * 2, by(size, 0.2, 0.24, 0.26), tw * 0.7, style.pillar, { y: th * 0.72 }, { under: true });
    b.box(m * 2, 0.06, tw * 0.8, style.edge, { y: th * 0.72 + by(size, 0.2, 0.24, 0.26) }, { under: true });
    for (let i = 0; i < 5; i++) b.box(0.045, th * 0.3, 0.045, style.ridge, { x: lerp(-m * 0.8, m * 0.8, i / 4), y: th * 0.44, z: 0.06 }, { under: true });
    for (const v of b.fine ? [0.52, 0.64] : [0.58]) b.box(m * 1.9, 0.035, 0.03, style.ridge, { y: th * v, z: 0.06 }, { under: true });
    // Cầu ván.
    const run = by(size, 0.66, 0.84, 1.0);
    b.at({ y: 0.03, z: tw * 0.4 + 0.08 }, () => {
      const planks = b.lod(6, 1);
      for (let i = 0; i < planks; i++) b.box(m * 1.7, 0.035, (run / planks) * 0.9, i % 2 ? style.roof : style.roofAlt, { z: (run * (i + 0.5)) / planks });
      for (const k of SIDES) b.box(0.06, 0.06, run, style.edge, { x: k * m * 0.84, z: run / 2 });
    });
    if (size > 1) {
      const top = th * 0.72 + by(size, 0, 0.3, 0.32);
      b.at({ y: top }, () => {
        const cw = m * 1.56;
        b.box(cw, 0.36, tw * 0.56, style.wall);
        for (const k of SIDES) lattice(b, k * cw * 0.24, 0.1, cw * 0.3, 0.18, tw * 0.285, style, b.fine);
        roof(b, cw * 1.2, tw * 0.86, style, { y: 0.35 }, { detail: "rich" });
        if (size === 3) gear(b, 0.34, 0.1, 10, { y: 0.74 }, style.edge, style.ridge);
      });
    }
    if (size === 3) hoist(b, 0.95, style, { x: 1.44, z: 0.72, ry: -0.8 });
    for (const k of SIDES) if (size !== 3 || k < 0) guardian(b, style, by(size, 0.66, 0.82, 0.96), { x: k * (m + by(size, 0.24, 0.3, 0.36)), z: by(size, 0.6, 0.78, 0.94) });
  });
}

const shapes: Record<SectId, Build> = {
  thieu_lam: threeGates,
  vo_dang: moonGate,
  nga_mi: silkGate,
  hoa_son: swordGate,
  cai_bang: bambooGate,
  duong_mon: sealedGate,
  minh_giao: hornGate,
  mac_gia: machineGate,
};

/** Mái hai đầu hơi thò ra khỏi khuôn 4 × 4 nên thu bề ngang lại một chút. */
export const gate: Build = (b, style, size) => b.at({ sx: 0.95 }, () => shapes[style.sect](b, style, size));
