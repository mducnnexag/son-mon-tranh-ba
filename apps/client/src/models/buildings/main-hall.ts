/** Chính Điện: mỗi phái một dáng riêng. */
import type { SectId } from "@smtb/config";
import {
  armillary, balustrade, banner, bell, brazier, cauldron, censer, cloudScroll, column, doorway, drum, flame, gear, gourd, greatSword, hall, hangingLamp, heron, hoist, horn, lattice, lotus, panel,
  plinth, rampart, roof, room, skirt, spire, steepGable, steps, taiji, waterWheel,
} from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { lerp, type At, type P2, type Sculpt } from "../sculpt.ts";
import { blossom, by, clothesline, court, guardian, leanTo, ringRail, sectTree, SIDES, slab, yard, type Build, type Size } from "./common.ts";

/** Lầu nhỏ bốn cột treo chuông hoặc trống. */
function belfry(b: Sculpt, style: Style, s: number, hang: "bell" | "drum", at: At): void {
  b.at({ ...at, s }, () => {
    plinth(b, 0.72, 0.22, 0.72, style, {}, 0, "rich");
    for (const x of SIDES) for (const z of SIDES) b.tube([[x * 0.23, 0.2, z * 0.23], [x * 0.22, 0.86, z * 0.22]], 0.03, 4, style.pillar, false);
    b.box(0.56, 0.07, 0.56, style.edge, { y: 0.8 }, { under: true });
    if (hang === "bell") bell(b, 0.46, { y: 0.82 });
    else drum(b, 0.56, { y: 0.2 });
    roof(b, 0.98, 0.94, style, { y: 0.86 }, { detail: "rich", tile: 0.16, pitch: 0.6, crest: true });
  });
}

/** Thiếu Lâm: điện vuông vức nhiều tầng mái vàng, lầu chuông lầu trống chầu hai bên. */
function temple(b: Sculpt, style: Style, size: Size): void {
  const w = by(size, 2.3, 2.76, 3.0);
  const d = w * 0.64;
  const base = by(size, 0.2, 0.3, 0.38);
  const z = by(size, -0.32, -0.5, -0.66);
  const wide = by(size, 2.9, 3.5, 3.9);
  court(b, style, wide, by(size, 2.9, 3.4, 3.8), by(size, 0.02, 0.05, 0.05));
  hall(b, w, d, style, { y: 0.06, z }, { base, tiers: size, columns: by(size, 4, 6, 6), detail: "rich", eave: 0.21, crest: true, tile: by(size, 0.2, 0.22, 0.25), storeys: [0.56, 0.36, 0.3] });
  const front = z + d * 0.6;
  if (size > 1) {
    const [x, back] = [w * 0.57 - 0.05, z - d * 0.5];
    for (const k of SIDES) balustrade(b, [[k * w * 0.19, front - 0.06], [k * x, front - 0.06], [k * x, back]], 0.15, style, base + 0.06, 0.5);
  }
  if (size < 3) censer(b, by(size, 0.72, 0.85, 0), { z: front + by(size, 0.62, 0.78, 0), y: 0.07 });
  else {
    censer(b, 1.15, { z: 1.42, y: 0.07 });
    belfry(b, style, 1, "bell", { x: -1.45, y: 0.07, z: 1.18 });
    belfry(b, style, 1, "drum", { x: 1.45, y: 0.07, z: 1.18 });
  }
  if (size === 2) for (const k of SIDES) banner(b, 1.5, style, { x: k * 1.45, y: 0.07, z: 1.2 }, k);
}

/** Võ Đang: điện tròn mái nón xếp tầng trên đài đá tròn, sân bát quái vẽ hình âm dương. */
function roundHall(b: Sculpt, style: Style, size: Size): void {
  const n = b.lod(by(size, 18, 20, 20), 10);
  const m = b.lod(16, 10);
  const out = by(size, 1.5, 1.78, 1.98);
  const z = by(size, -0.38, -0.52, -0.6);
  // Sân bát giác viền mực.
  b.lathe([[out, 0], [out, 0.07], [out - 0.11, 0.07], [out - 0.11, 0.085]], 8, [style.stoneDark, style.pillar, style.stone], { z: 0 });
  const r = by(size, 0.9, 1.08, 1.17);
  let y = 0.08;
  const steps3 = size;
  for (let i = 0; i < steps3; i++) {
    const k = r * (1.18 - i * 0.12);
    b.lathe([[k - 0.02, y], [k - 0.02, y + 0.09], [k, y + 0.09], [k, y + 0.13]], m, [style.stoneDark, style.stone, style.stone], { z });
    y += 0.13;
  }
  const edge = r * (1.18 - (steps3 - 1) * 0.12);
  const run = 0.2 + size * 0.06;
  steps(b, 0.5, y - 0.08, run, style, { y: 0.08, z: z + edge - 0.02 });
  if (size > 1) ringRail(b, edge - 0.06, y, 0.14, style, by(size, 0, 10, 11), 0.42);
  // Thân điện tròn: tường giấy, cột mực, cửa và cửa sổ bát giác.
  let wall = r * 0.66;
  let roofR = r * by(size, 1.06, 1.02, 1);
  for (let t = 0; t < size; t++) {
    const first = t === 0;
    const h = first ? by(size, 0.52, 0.54, 0.56) : 0.26;
    b.at({ y, z }, () => {
      b.smooth(() => b.lathe([[wall, 0], [wall, h + 0.02]], n, style.wall, {}, "none"));
      b.lathe([[wall + 0.02, h * 0.84], [wall + 0.02, h]], n, style.pillar, {}, "none");
      if (b.fine) b.lathe([[wall + 0.02, 0], [wall + 0.02, h * 0.1], [wall, h * 0.1]], n, style.stoneDark, {}, "none");
      const posts = first ? b.lod(8, 0) : b.lod(6, 0);
      for (let i = 0; i < posts; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / posts;
        const k = wall + (first ? 0.1 : 0.01);
        if (first) column(b, 0.034, h, style, { x: Math.sin(a) * k, z: Math.cos(a) * k });
        else b.tube([[Math.sin(a) * k, 0, Math.cos(a) * k], [Math.sin(a) * k, h, Math.cos(a) * k]], 0.022, 3, style.pillar, false);
      }
      const flat = wall * Math.cos(Math.PI / n);
      if (first) b.at({ z: wall * 0.02 }, () => doorway(b, 0, 0.34, h * 0.8, flat, 2, style));
      for (const k of b.fine ? (first ? [-1, 1] : [-1, 0, 1]) : [-1, 1]) b.at({ ry: k * 0.785 }, () => lattice(b, 0, h * 0.3, first ? 0.26 : 0.17, first ? h * 0.44 : h * 0.5, flat + 0.012, style, b.fine));
    });
    y += h;
    const last = t === size - 1;
    const next = wall * 0.72;
    y += spire(b, roofR, n, last ? roofR * 0.62 : (roofR - next) * 0.56, style, { y, z }, { detail: "rich", top: last ? 0.05 : next, sag: last ? 0.5 : 0.3 });
    roofR *= 0.76;
    wall = next;
  }
  // Bảo đỉnh bằng đồng, đế mực.
  const ball = by(size, 0.1, 0.12, 0.14);
  b.lathe([[ball * 1.1, -0.04], [ball * 0.9, 0.05], [ball * 0.5, 0.07]], b.lod(8, 5), style.ridge, { y, z });
  b.smooth(() => b.lathe([[0, 0], [ball * 0.8, ball * 0.4], [ball, ball * 1.05], [ball * 0.66, ball * 1.75], [0, ball * 2.6]], b.lod(8, 5), "#d9a441", { y: y + 0.05, z }), 60);
  const front = z + edge + run;
  const sign = by(size, 0.36, 0.44, 0.5);
  taiji(b, sign, { y: 0.085, z: Math.min(out * 0.92 - sign, front + sign * 1.05) });
  if (size === 1) return;
  for (const k of SIDES) cloudScroll(b, by(size, 0, 0.62, 0.7), { x: k * by(size, 0, 0.98, 1.1), y: 0.085, z: by(size, 0, 0.98, 1.16), ry: k * 0.5 });
  heron(b, 0.56, { x: -0.66, y: 0.085, z: by(size, 0, 1.25, 1.48), ry: -0.3 });
  if (size === 3) heron(b, 0.5, { x: 0.68, y: 0.085, z: 1.46, ry: Math.PI + 0.4 });
  if (size === 3) {
    // Hai đình bát giác hầu hai bên.
    for (const k of SIDES) b.at({ x: k * 1.5, y: 0.08, z: 0.28 }, () => {
      b.lathe([[0.34, 0], [0.32, 0.12]], 8, [style.stone]);
      for (let i = 0; i < b.lod(8, 4); i++) {
        const a = ((i + 0.5) * Math.PI * 2) / b.lod(8, 4);
        b.tube([[Math.sin(a) * 0.24, 0.1, Math.cos(a) * 0.24], [Math.sin(a) * 0.24, 0.58, Math.cos(a) * 0.24]], 0.02, 3, style.pillar, false);
      }
      b.lathe([[0.2, 0.1], [0.2, 0.56]], 8, style.wall, {}, "none");
      spire(b, 0.42, 8, 0.34, style, { y: 0.56 }, { detail: "rich", finial: 0.2, tile: 0.17 });
    });
  }
}

/** Nga Mi: lầu mảnh mái hồng cong vút đứng giữa đài sen, hai lầu nhỏ chầu hai bên. */
function lotusPavilion(b: Sculpt, style: Style, size: Size): void {
  const out = by(size, 1.45, 1.8, 1.98);
  const petals = 8;
  slab(b, blossom(out, petals, b.lod(6, 3)), 0, 0.07, style.stoneDark, style.roof);
  slab(b, blossom(out - 0.11, petals, b.lod(6, 3)), 0.07, 0.085, style.stone, "#f0e3d4");
  const z = by(size, -0.12, -0.36, -0.46);
  const r = by(size, 0.86, 0.92, 1.02);
  // Đài sen.
  lotus(b, r * 1.22, b.lod(12, 8), 1, 0.66, { y: 0.06, z }, "~#dd7f94", "~#fbe3dc");
  const base = by(size, 0.26, 0.32, 0.38);
  b.lathe([[r * 0.8, 0.07], [r * 0.94, base], [r * 0.94, base + 0.05], [0, base + 0.051]], b.lod(16, 8), [style.stone, style.pillar, "#f0e3d4"], { z });
  steps(b, 0.42, base - 0.03, by(size, 0.5, 0.55, 0.6), style, { y: 0.08, z: z + r * 0.9 });
  const w = by(size, 1.22, 1.3, 1.42);
  hall(b, w, w * 0.92, style, { y: base + 0.05, z }, {
    base: 0, tiers: size + 1, columns: 4, detail: "rich", eave: by(size, 0.36, 0.38, 0.4), shrink: 0.76, crest: true, pitch: 0.78, tile: 0.19, storeys: by(size, [0.54, 0.4], [0.56, 0.44, 0.38], [0.6, 0.48, 0.42, 0.36]),
  });
  if (size === 1) {
    guardian(b, style, 0.6, { x: -0.62, y: 0.085, z: 0.98 });
    guardian(b, style, 0.6, { x: 0.62, y: 0.085, z: 0.98 });
    return;
  }
  // Hai lầu nhỏ hầu hai bên.
  const side = by(size, 0, 1.26, 1.4);
  for (const k of SIDES) {
    b.at({ x: k * side, y: 0.08, z: by(size, 0, 0.3, 0.26) }, () => {
      b.lathe([[0.36, 0], [0.34, 0.14]], b.lod(10, 6), style.stone);
      const sides = 6;
      const tall = by(size, 0, 1, 2);
      let y = 0.13;
      let rr = 0.25;
      for (let t = 0; t < tall; t++) {
        b.lathe([[rr * 0.9, y], [rr * 0.86, y + 0.44]], sides, style.wall, {}, "none");
        for (let i = 0; i < sides; i++) {
          const a = ((i - 0.5) * Math.PI * 2) / sides;
          b.tube([[Math.sin(a) * rr, y, Math.cos(a) * rr], [Math.sin(a) * rr, y + 0.44, Math.cos(a) * rr]], 0.018, 3, style.pillar, false);
        }
        for (const i of [-1, 0, 1]) b.at({ ry: (i * Math.PI) / 3, y }, () => panel(b, 0, 0.1, 0.13, 0.24, rr * 0.78, t || i ? style.window : style.door));
        y += 0.44;
        const last = t === tall - 1;
        y += spire(b, rr * 1.85, sides, last ? 0.4 : 0.16, style, { y }, { detail: "rich", top: last ? 0 : rr * 0.7, finial: last ? 0.2 : 0, tile: 0.16, lift: 0.28 });
        rr *= 0.8;
      }
    });
  }
  for (const k of SIDES) lotus(b, 0.24, b.lod(8, 6), 2, 0.95, { x: k * 0.62, y: 0.09, z: by(size, 0, 1.12, 1.24) });
  if (size === 3) sectTree(b, style, { x: -1.3, y: 0.08, z: 1.02, s: 0.86 });
}

/** Hoa Sơn: điện cao mái dốc đứng trên mỏm đá, kiếm khổng lồ cắm trước thềm. */
function swordHall(b: Sculpt, style: Style, size: Size): void {
  const rockTone = { cliff: "#b2bfc7", lip: "#a3b6ab", top: "#b0c3b4", rough: 0.22 } as const;
  const w = by(size, 2.7, 3.3, 3.75);
  terrace(b, outline(b, w, w * 0.96, b.lod(13, 9), 2.5, 0.05, [0, 0]), 0, 0.12, { ...rockTone, spread: 0.07, bands: 1 });
  const h = by(size, 0.3, 0.46, 0.62);
  const z = by(size, -0.3, -0.42, -0.55);
  const pw = by(size, 1.84, 2.1, 2.3);
  terrace(b, outline(b, pw, pw * 0.86, b.lod(12, 8), 3, 0.045, [0, z]), 0.1, 0.1 + h, { ...rockTone, spread: 0.16, bands: b.lod(2, 1), top: style.stone });
  const y = 0.1 + h;
  const front = z + pw * 0.43;
  steps(b, 0.5, h - 0.02, h * 0.95, style, { y: 0.12, z: front - 0.03 });
  const hw = by(size, 1.34, 1.46, 1.56);
  const d = hw * 0.8;
  const hz = z - 0.08;
  hall(b, hw, d, style, { y, z: hz }, { base: 0.08, tiers: size, columns: 4, detail: "rich", eave: 0.26, shrink: 0.8, crest: true, pitch: by(size, 1.05, 1.15, 1.25), tile: 0.18, storeys: by(size, [0.66], [0.64, 0.44], [0.66, 0.46, 0.4]) });
  // Hiên trước: mái chữ A nhọn.
  b.at({ y: y + 0.08, z: hz + d * 0.5 + 0.12 }, () => {
    for (const k of SIDES) column(b, 0.034, 0.52, style, { x: k * 0.3, z: 0.1 });
    steepGable(b, 0.84, 0.46, 0.5, style, { y: 0.5 }, { horn: 0.3 });
    if (b.fine) b.box(0.3, 0.1, 0.03, style.edge, { y: 0.6, z: 0.17 });
  });
  if (size > 1) {
    // Hai tháp kim.
    for (const k of SIDES) {
      const th = by(size, 0, 0.9, 1.3);
      b.at({ x: k * by(size, 0, 1.24, 1.42), y: 0.1, z: by(size, 0, -0.5, -0.6) }, () => {
        b.rock(0.36, 0.3, rockTone.cliff, {}, { sides: 7, top: rockTone.top });
        b.box(0.34, th, 0.34, style.wall, { y: 0.16 }, { top: 0.86 });
        for (const t of [0.34, 0.68]) b.box(0.37 - t * 0.05, 0.045, 0.37 - t * 0.05, style.pillar, { y: 0.16 + th * t });
        for (const t of b.fine ? [0.44, 0.78] : [0.6]) lattice(b, 0, 0.16 + th * t, 0.11, 0.16, 0.163 - t * 0.02, style, b.fine);
        spire(b, 0.36, 4, by(size, 0, 0.74, 0.94), style, { y: 0.14 + th }, { detail: "rich", finial: 0.26, tile: 0.13, horn: 0.2 });
      });
    }
  }
  const swords: readonly (readonly [number, number, number, number])[] = by(size, [[0.86, 0.94, 1.1, -0.1]], [[-0.96, 0.96, 1.5, 0.1], [1.02, 1.0, 1.15, -0.08]], [[-1.12, 1.05, 2.0, 0.08], [1.14, 1.08, 1.55, -0.1]]);
  for (const [x, sz, sh, tilt] of swords) {
    b.rock(sh * 0.17, sh * 0.12, rockTone.cliff, { x, y: 0.1, z: sz }, { sides: 7, top: rockTone.top });
    greatSword(b, sh, style, { x, y: 0.16, z: sz, rz: tilt });
  }
  const pines: readonly (readonly [number, number, number])[] = [[-0.98, -0.1, 0.78], [by(size, 1, 0.62, 0.7), by(size, -0.5, 1.2, 1.4), 0.66], [-1.5, 0.3, 0.84], [1.56, 0.2, 0.9]];
  for (const [x, pz, s] of by(size, pines.slice(0, 1), pines.slice(1, 2), pines.slice(1))) sectTree(b, style, { x, y: 0.1, z: pz, s });
}

/** Cái Bang: nhà tranh mái cao ngất vá víu trên cột tre, chái dựa hai bên, vạc cháo bốc khói trước sân. */
function thatchedHall(b: Sculpt, style: Style, size: Size): void {
  const wide = by(size, 2.9, 3.5, 3.85);
  yard(b, wide, wide * 0.94, [0, 0], "#7c6b40", "#a09547");
  const w = by(size, 1.9, 2.15, 2.4);
  const d = by(size, 1.3, 1.4, 1.5);
  const h = by(size, 0.56, 0.7, 0.86);
  const z = by(size, -0.28, -0.42, -0.5);
  const pitch = by(size, 0.72, 0.72, 0.7);
  const y = 0.08;
  b.at({ y, z }, () => {
    b.box(w * 1.1, 0.1, d * 1.16, style.stoneDark, {}, { bevel: 0.12, top: 0.97, topPaint: style.stone });
    b.at({ y: 0.09 }, () => {
      b.box(w * 0.86, h, d * 0.72, style.wall);
      // Phên tre: nẹp đứng và cửa treo mành.
      const zf = d * 0.36;
      for (let i = 0; i <= b.lod(10, 0); i++) panel(b, lerp(-w * 0.42, w * 0.42, i / 10), 0, 0.025, h, zf + 0.006, style.wallDark);
      b.box(w * 0.88, 0.05, d * 0.74, style.pillar, { y: h * 0.52 });
      panel(b, 0, 0, 0.44, h * 0.84, zf + 0.018, style.door);
      b.sheet([[[-0.23, h * 0.34, zf + 0.08], [0.02, h * 0.3, zf + 0.1]], [[-0.23, h * 0.9, zf + 0.03], [0.02, h * 0.9, zf + 0.03]]], "#a5673f", "#8c5a3a");
      for (const k of SIDES) {
        panel(b, k * w * 0.29, h * 0.3, 0.3, h * 0.4, zf + 0.016, style.window);
        b.box(0.36, 0.03, 0.03, style.pillar, { x: k * w * 0.29, y: h * 0.46, z: zf + 0.02 });
      }
      const posts = by(size, 4, 4, 6);
      for (let i = 0; i < posts; i++) {
        const x = lerp(-w * 0.5, w * 0.5, i / (posts - 1));
        for (const s of b.fine ? SIDES : ([1] as const)) b.tube([[x, -0.06, s * d * 0.5], [x + b.range(-0.03, 0.03), h + 0.1, s * d * 0.47]], 0.04, b.lod(6, 4), i % 2 ? style.pillar : C.bamboo, false);
      }
      roof(b, w * 1.24, d * 1.3, style, { y: h + 0.02 }, { detail: "rich", pitch, crest: true });
    });
  });
  const ridgeY = y + 0.09 + h + 0.02 + d * 1.3 * pitch;
  if (size === 2) gourd(b, 0.5, { y: ridgeY + 0.02, z });
  if (size === 3) {
    // Gác canh bằng tre ngồi trên nóc, lan can quanh, treo hồ lô lớn.
    b.at({ y: ridgeY - 0.34, z, ry: 0.16 }, () => {
      for (const x of SIDES) for (const k of SIDES) b.tube([[x * 0.36, -0.2, k * 0.3], [x * 0.33, 0.86, k * 0.27]], 0.034, b.lod(5, 4), C.bamboo, false);
      b.box(0.96, 0.06, 0.82, C.woodLight, { y: 0.24 }, { under: true, topPaint: C.wood });
      b.box(0.56, 0.52, 0.44, style.wall, { y: 0.3 });
      panel(b, 0, 0.3, 0.22, 0.42, 0.226, style.door);
      if (b.fine) for (const v of [0.4, 0.5]) for (const k of [0, 1, -1]) b.at({ ry: (k * Math.PI) / 2 }, () => b.tube([[-0.44, v, k ? 0.46 : 0.39], [0.44, v, k ? 0.46 : 0.39]], 0.014, 3, C.bambooDark));
      const top = roof(b, 1.24, 1.06, style, { y: 0.8 }, { detail: "rich", pitch: 0.66, crest: true });
      gourd(b, 0.46, { y: 0.82 + top });
    });
  }
  if (size > 1) leanTo(b, style, 0.72, 0.98, 0.56, { x: w * 0.52, y, z: z - 0.06 });
  if (size === 3) leanTo(b, style, 0.68, 0.9, 0.52, { x: -w * 0.52, y, z: z - 0.1, ry: Math.PI });
  // Vạc cháo.
  const pot = by(size, 0.23, 0.3, 0.38);
  cauldron(b, pot, { x: by(size, 0.62, 0.72, 0.84), y, z: by(size, 0.86, 1.02, 1.1) });
  const bowls: readonly P2[] = [[-0.16, 1.1], [0.1, 1.2], [-0.42, 1.24], [0.2, 0.98]];
  for (const [x, bz] of bowls.slice(0, size + 1)) b.lathe([[0.035, 0], [0.075, 0.06], [0.06, 0.06], [0, 0.03]], b.lod(7, 4), [C.woodLight, C.woodLight, C.paper], { x: x * (0.8 + size * 0.08), y, z: bz * (0.8 + size * 0.1) });
  // Bó gậy trúc dựng chụm, sào phơi áo vá.
  const line = by(size, -0.98, -1.14, -1.3);
  for (const [dx, dz] of [[-0.12, 0.06], [0.1, 0.1], [0, -0.13]] as const) b.tube([[line + dx * 1.6, y, by(size, 0.62, 0.72, 0.8) + dz * 1.6], [line - dx * 0.4, y + 0.86, by(size, 0.62, 0.72, 0.8) - dz * 0.4]], 0.018, 4, C.bamboo);
  if (size > 1) {
    const [x0, x1, pz] = [-1.5 * (size === 3 ? 1.08 : 0.96), -0.56, by(size, 0, 1.26, 1.44)];
    for (const x of [x0, x1]) b.tube([[x, y, pz], [x, y + 0.72, pz]], 0.022, 4, C.bambooDark);
    clothesline(b, [x0, y + 0.68, pz], [x1, y + 0.66, pz], ["#a5673f", "#7f8a63", "#c9a66a", "#8c5a3a"].slice(0, size + 1));
  }
  if (size === 3) {
    // Thang tre lên gác mái.
    for (const k of SIDES) b.tube([[1.02 + k * 0.08, y, 0.5], [0.94 + k * 0.07, y + 1.0, 0.14]], 0.018, 4, C.bamboo, false);
    for (let i = 1; i < 6; i++) b.tube([[0.92 + 0.02 * (5 - i) * 0.2, y + i * 0.17, 0.5 - i * 0.06], [1.1 - i * 0.014, y + i * 0.17, 0.5 - i * 0.06]], 0.012, 3, C.bambooDark, false);
    b.box(0.64, 0.05, 0.24, C.woodLight, { x: -0.1, y: y + 0.2, z: 1.5, ry: 0.08 }, { under: true });
    for (const k of SIDES) b.box(0.05, 0.2, 0.2, C.wood, { x: -0.1 + k * 0.24, y, z: 1.5 });
  }
  banner(b, by(size, 1.1, 1.3, 1.5), style, { x: by(size, 1.02, 1.36, 1.52), y, z: by(size, 0.3, 0.5, 0.52) }, 1);
}

/** Đường Môn: bốn dãy nhà thấp quây kín sân trong, đèn xanh, ống tiêu trên nóc góc. */
function closedCourt(b: Sculpt, style: Style, size: Size): void {
  const w = by(size, 2.7, 3.3, 3.8);
  const d = by(size, 2.6, 3.1, 3.6);
  const y = by(size, 0.1, 0.16, 0.2);
  b.box(w, y, d, style.stoneDark, {}, { bevel: 0.1, topPaint: style.stone });
  const t = by(size, 0.7, 0.78, 0.86);
  const h = by(size, 0.4, 0.44, 0.48);
  const inner = { x: w / 2 - t * 0.5 - 0.1, z: d / 2 - t * 0.5 - 0.1 };
  const eave = t * 1.36;
  const pitch = 0.46;
  /** Một dãy nhà dài `length`, mặt cửa quay vào sân. */
  const wing = (length: number, at: At, tall = h) =>
    b.at(at, () => {
      b.box(length, tall, t * 0.84, style.wall);
      if (b.fine) b.box(length * 1.01, tall * 0.22, t * 0.87, style.stoneDark);
      const bays = Math.max(2, Math.round(length / 0.5));
      for (let i = 0; i < bays; i++) lattice(b, lerp(-length / 2, length / 2, (i + 0.5) / bays), tall * 0.34, 0.26, tall * 0.5, t * 0.42, style, b.fine);
      roof(b, length + t * 0.42, eave, style, { y: tall - 0.02 }, { detail: "rich", pitch, tile: by(size, 0.34, 0.46, 0.5), horn: size === 1 ? 0.12 : 0 });
    });
  // Hai dãy bên quay mặt ra ngoài cho thấy khe sáng, dãy sau cao hơn, dãy trước là cổng kín.
  for (const k of SIDES) wing(d - t * 1.5, { x: k * inner.x, y, z: -0.02, ry: (k * Math.PI) / 2 });
  const back = h * by(size, 1.15, 1.25, 1.1);
  wing(w - t * 0.5, { y, z: -inner.z }, back);
  if (size === 3) {
    // Vọng lâu: thân đá thon cao giữa dãy sau, hai tầng mái, đèn hiệu xanh trên đỉnh.
    b.at({ y, z: -inner.z + 0.04 }, () => {
      b.box(1.06, 1.36, 0.8, style.wall, {}, { top: 0.84 });
      b.box(1.1, 0.5, 0.84, style.stoneDark, {}, { top: 0.95 });
      for (const k of [-0.27, 0, 0.27]) lattice(b, k, 1.0, 0.17, 0.26, 0.355, style, b.fine);
      let top = 1.34;
      top += skirt(b, 1.34, 1.12, 0.66, 0.5, style, { y: top }, { detail: "rich", pitch: 0.5, tile: 0.3, horn: 0.16 });
      b.box(0.62, 0.36, 0.48, style.wallDark, { y: top - 0.04 });
      for (const k of SIDES) lattice(b, k * 0.15, top + 0.05, 0.18, 0.2, 0.242, style, b.fine);
      top += 0.3;
      top += roof(b, 1.02, 0.84, style, { y: top }, { detail: "rich", pitch: 0.66, tile: 0.26, gable: true });
      b.lathe([[0.03, -0.04], [0.1, 0.04], [0.04, 0.08]], b.lod(6, 4), style.ridge, { y: top });
      b.lathe([[0.04, 0.06], [0.11, 0.14], [0.09, 0.26], [0, 0.42]], b.lod(6, 4), style.window, { y: top });
    });
  }
  if (size === 1) {
    for (const k of SIDES) rampart(b, k < 0 ? [-w / 2 + 0.3, inner.z] : [0.34, inner.z], k < 0 ? [-0.34, inner.z] : [w / 2 - 0.3, inner.z], h * 0.95, 0.18, style, y, "rich");
  } else for (const k of SIDES) wing(w / 2 - 0.62, { x: k * (w / 4 + 0.16), y, z: inner.z }, h * 0.94);
  // Cổng giữa: cửa nhỏ tối, mái riêng nhô lên.
  b.at({ y, z: inner.z + 0.06 }, () => {
    const gh = h * by(size, 1.2, 1.3, 1.42);
    for (const k of SIDES) b.box(0.22, gh, t * 0.72, style.stoneDark, { x: k * 0.32 }, { top: 0.94 });
    b.box(0.86, gh * 0.24, t * 0.7, style.pillar, { y: gh * 0.78 }, { under: true });
    b.box(0.44, gh * 0.8, 0.06, style.door, { z: -0.02 });
    if (b.fine) for (const k of SIDES) for (const v of [0.24, 0.44]) b.lathe([[0.022, 0], [0, 0.03]], 4, style.edge, { x: k * 0.08, y: gh * v, z: 0.012, rx: Math.PI / 2 });
    roof(b, 1.3, t * 1.2, style, { y: gh - 0.01 }, { detail: "rich", pitch: 0.55, tile: 0.24, crest: true, gable: size > 1 });
    for (const k of SIDES) hangingLamp(b, 0.065, { x: k * 0.5, y: gh * 0.96, z: t * 0.46 }, style.window, style.edge);
  });
  steps(b, 0.6, y, 0.14, style, { z: d / 2 - 0.005 });

  // Sân trong trồng trúc.
  const bamboo: readonly P2[] = [[-0.34, 0.1], [0.42, -0.14], [0.05, 0.36]];
  for (const [x, z] of bamboo.slice(0, size)) sectTree(b, style, { x: x * size * 0.72, y: y - 0.02, z: z * size * 0.6, s: by(size, 0.95, 1.1, 1.25) });
  if (size === 1) return;
  // Chòi góc gắn ống tiêu chĩa ra ngoài.
  const spots: readonly P2[] = by(size, [], [[-1, 1], [1, 1]], [[-1, 1], [1, 1], [1, -1], [-1, -1]]);
  for (const [sx, sz] of spots) {
    b.at({ x: sx * (w / 2 - 0.3), y, z: sz * (d / 2 - 0.3) }, () => {
      const th = h * by(size, 0, 1.75, 2);
      b.box(0.46, th, 0.46, style.stoneDark, {}, { top: 0.88 });
      b.box(0.34, 0.2, 0.34, style.wallDark, { y: th });
      spire(b, 0.44, 4, 0.3, style, { y: th + 0.18 }, { detail: sz > 0 ? "rich" : "mid", tile: 0.3, finial: 0.14 });
      if (sz < 0) return;
      hangingLamp(b, 0.055, { x: sx * 0.3, y: th + 0.16, z: 0.32 }, style.window, style.edge);
      for (const [dx, dy] of [[-0.08, 0.05], [0.08, 0.05], [0, 0.13]] as const) b.tube([[dx, th + dy, 0.1], [dx * 1.4 + sx * 0.02, th + dy + 0.05, 0.42]], [0.03, 0.034], b.lod(6, 4), C.bambooDark);
    });
  }
}

/** Minh Giáo: đàn đá đen bậc thang, mái than viền son dốc nhọn, sừng đá và thánh hỏa. */
function flameHall(b: Sculpt, style: Style, size: Size): void {
  const dark = "#4d4340";
  const w = by(size, 2.5, 3.1, 3.6);
  const z = by(size, -0.16, -0.24, -0.3);
  let y = 0;
  const layers = by(size, [[1, 0.24]], [[1, 0.24], [0.8, 0.28]], [[1, 0.24], [0.84, 0.28], [0.68, 0.3]]) as readonly (readonly [number, number])[];
  for (const [i, [k, h]] of layers.entries()) {
    const [lw, ld] = [w * k, w * 0.92 * k];
    b.box(lw, h, ld, dark, { y, z: i * -0.14 }, { top: 0.94, bevel: lw * 0.15, topPaint: style.stone });
    b.box(lw * 0.965, 0.05, ld * 0.965, style.edge, { y: y + h - 0.045, z: i * -0.14 }, { bevel: lw * 0.145, topPaint: style.stone });
    y += h;
  }
  const lastD = w * 0.92 * layers.at(-1)![0];
  const lastZ = (layers.length - 1) * -0.14;
  // Một dải bậc thang dựng đứng trải thảm son.
  const run = y * 1.15;
  const foot = lastZ + lastD / 2 - 0.07;
  steps(b, by(size, 0.6, 0.66, 0.72), y, run, style, { z: foot });
  b.face([[-0.14, 0.03, foot + run + 0.012], [0.14, 0.03, foot + run + 0.012], [0.14, y + 0.03, foot + 0.02], [-0.14, y + 0.03, foot + 0.02]], style.banner);
  const hw = by(size, 1.62, 1.72, 1.8);
  const d = hw * 0.72;
  const hz = lastZ + by(size, -0.16, -0.14, -0.12) + z * 0.2;
  const top = y + hall(b, hw, d, style, { y: y - 0.01, z: hz }, { base: 0, tiers: size === 3 ? 2 : 1, columns: 4, detail: "rich", eave: 0.3, pitch: by(size, 0.82, 0.9, 1), tile: 0.19, shrink: 0.72, storeys: [0.56, 0.4] });
  // Mào lửa bằng đồng đỏ chạy dọc nóc, thánh hỏa cháy giữa nóc.
  const crest = by(size, 0.3, 0.38, 0.44);
  if (b.fine) for (const k of SIDES) b.at({ x: k * hw * (size === 3 ? 0.15 : 0.22), y: top - 0.02, z: hz, s: crest }, () => b.plate([[-0.5, 0], [0.5, 0], [0.62 * k, 0.5], [0.34 * k, 0.34], [0.26 * k, 0.86], [0.02, 0.42], [-0.16 * k, 0.7], [-0.3 * k, 0.28]], 0.12, style.edge));
  b.lathe([[0.05, 0], [0.15, 0.14], [0.13, 0.14]], b.lod(7, 5), style.edge, { y: top - 0.03, z: hz });
  flame(b, by(size, 0.14, 0.18, 0.23), by(size, 0.48, 0.66, 0.86), { y: top + 0.08, z: hz });
  const corner = w * 0.43;
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) horn(b, sx * corner, sz * corner * 0.9, 0.1, by(size, 0.95, 1.3, 1.7), by(size, 0.11, 0.13, 0.15), dark, style.edge);
  const bowl = by(size, 0.13, 0.16, 0.18);
  for (const k of SIDES) brazier(b, bowl, by(size, 0.3, 0.4, 0.5), style, { x: k * by(size, 0.62, 0.72, 0.8), y: layers[0]![1] - 0.01, z: w * 0.37 }, b.lod(3, 2));
  if (size > 1) for (const k of SIDES) banner(b, by(size, 0, 1.2, 1.5), style, { x: k * by(size, 0, 1.16, 1.32), y: layers[0]![1] - 0.02, z: w * 0.31 }, k);
  if (size === 3) for (const k of SIDES) for (const t of [-0.28, 0.02]) b.tube([[k * w * 0.46, 0.14, t * w], [k * w * 0.53, 0.66, t * w]], [0.07, 0], 4, style.edge, false);
}

/** Mặc Gia: xưởng gỗ mái phẳng chồng khối so le, bánh răng đồng, guồng nước và cần cẩu trên nóc. */
function workshopHall(b: Sculpt, style: Style, size: Size): void {
  const wide = by(size, 2.8, 3.4, 3.84);
  court(b, style, wide, by(size, 2.5, 3.0, 3.5), 0.02, 0.07);
  const y = 0.08;
  const base = by(size, 0.16, 0.22, 0.28);
  const w = by(size, 1.9, 2.2, 2.44);
  const d = by(size, 1.2, 1.36, 1.5);
  const x = by(size, 0, -0.14, -0.2);
  const z = by(size, -0.34, -0.46, -0.58);
  plinth(b, w * 1.1, base, d * 1.16, style, { x, y, z }, 0.66, "rich");
  let top = y + base;
  const h1 = by(size, 0.62, 0.66, 0.7);
  room(b, w, h1, d, style, { x, y: top, z }, { columns: 6, porch: 0.1, detail: "rich", sideWindows: true });
  top += h1 - 0.01;
  roof(b, w * 1.16, d * 1.24, style, { x, y: top, z: z + 0.03 }, { detail: "rich" });
  top += 0.08;
  // Khối trên lệch về một bên, mặt trước gắn bánh răng lớn.
  const w2 = w * by(size, 0.5, 0.62, 0.66);
  const d2 = d * 0.7;
  const x2 = x + by(size, -0.3, -0.26, -0.24);
  const h2 = by(size, 0.5, 0.62, 0.7);
  room(b, w2, h2, d2, style, { x: x2, y: top, z: z - 0.06 }, { door: false, windows: false, detail: "rich", sideWindows: true });
  for (const k of SIDES) b.box(0.08, h2, 0.08, style.pillar, { x: x2 + k * (w2 / 2 - 0.02), y: top, z: z - 0.06 + d2 / 2 });
  const gz = z - 0.06 + d2 / 2 + 0.06;
  const big = h2 * by(size, 0.5, 0.56, 0.58);
  gear(b, big, 0.09, by(size, 9, 10, 11), { x: x2 - w2 * 0.1, y: top + h2 * 0.56, z: gz }, style.edge, style.ridge);
  gear(b, big * 0.55, 0.08, 8, { x: x2 - w2 * 0.1 + big * 1.4, y: top + h2 * 0.56 + big * 0.5, z: gz, rz: 0.3 }, "#b07a35", style.ridge);
  if (size > 1) gear(b, big * 0.42, 0.08, 6, { x: x2 - w2 * 0.1 - big * 1.28, y: top + h2 * 0.56 - big * 0.38, z: gz, rz: 0.2 }, "#b07a35", style.ridge);
  const deck2 = top + h2 - 0.01;
  roof(b, w2 * 1.16, d2 * 1.3, style, { x: x2, y: deck2, z: z - 0.05 }, { detail: "rich" });
  if (size === 1) hoist(b, 0.92, style, { x: x + w * 0.3, y: top - 0.02, z: z - 0.05 });
  else {
    hoist(b, by(size, 0, 1.0, 1.2), style, { x: x + w * 0.33, y: top - 0.02, z: z + 0.02 });
    // Guồng nước bên hông và máng dẫn.
    const r = by(size, 0, 0.5, 0.64);
    const wx = x + w * 0.55 + 0.3;
    b.box(0.46, 0.05, r * 2.1, style.stoneDark, { x: wx, y: y - 0.02, z: z + 0.16 }, { topPaint: "#7ba9b3" });
    waterWheel(b, r, 0.24, { x: wx, y: y + r * 0.96, z: z + 0.16 }, style.roof);
    b.box(0.16, 0.08, 0.7, C.woodLight, { x: wx, y: y + r * 2.1, z: z - 0.34, rx: 0.1 }, { under: true, topPaint: "#8fb7bf" });
    b.tube([[wx, y, z - 0.6], [wx, y + r * 2.1, z - 0.6]], 0.035, 4, style.pillar, false);
  }
  if (size === 3) {
    // Tầng ba: chòi quan sát có vòng thiên nghi bằng đồng.
    const up = deck2 + 0.08;
    room(b, w2 * 0.52, 0.4, d2 * 0.6, style, { x: x2 - w2 * 0.12, y: up, z: z - 0.1 }, { door: false, detail: "rich" });
    roof(b, w2 * 0.66, d2 * 0.84, style, { x: x2 - w2 * 0.12, y: up + 0.39, z: z - 0.1 }, { detail: "rich" });
    armillary(b, 0.27, style, { x: x2 - w2 * 0.12, y: up + 0.48, z: z - 0.1 });
  }
  // Ống khói đồng và chồng gỗ trước sân.
  b.at({ x: x2 + w2 * 0.38, y: deck2, z: z - 0.18 }, () => {
    b.lathe([[0.075, 0], [0.065, 0.4], [0.1, 0.44], [0.1, 0.52], [0.06, 0.52]], b.lod(7, 5), [style.ridge, style.edge, style.edge, C.ink]);
  });
  for (const k of SIDES) guardian(b, style, by(size, 0.66, 0.8, 0.92), { x: x + k * by(size, 0.66, 0.72, 0.8), y, z: by(size, 0.86, 1.04, 1.16) });
  if (size > 1) {
    b.at({ x: -wide * 0.34, y, z: by(size, 0, 1.06, 1.28), ry: 0.2 }, () => {
      for (const [lx, ly] of [[-0.1, 0.07], [0.1, 0.07], [0, 0.2]] as const) b.at({ x: lx, y: ly, rx: Math.PI / 2 }, () => b.lathe([[0, -0.3], [0.085, -0.3], [0.085, 0.3], [0, 0.3]], b.lod(7, 5), [C.woodLight, C.wood, C.woodLight]));
    });
    banner(b, by(size, 0, 1.3, 1.6), style, { x: wide * 0.4, y, z: by(size, 0, 1.1, 1.36) }, -1);
  }
}

const shapes: Record<SectId, Build> = {
  thieu_lam: temple,
  vo_dang: roundHall,
  nga_mi: lotusPavilion,
  hoa_son: swordHall,
  cai_bang: thatchedHall,
  duong_mon: closedCourt,
  minh_giao: flameHall,
  mac_gia: workshopHall,
};

/** Đầu đao hơi thò ra khỏi khuôn 4 × 4 nên thu lại một chút. */
export const mainHall: Build = (b, style, size) => b.at({ s: 0.95 }, () => shapes[style.sect](b, style, size));
