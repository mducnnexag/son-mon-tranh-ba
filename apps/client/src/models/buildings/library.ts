/** Tàng Kinh Các: công trình cao nhất sơn môn, mỗi phái một kiểu tháp. */
import type { SectId } from "@smtb/config";
import {
  armillary, cloudScroll, doorway, flame, gear, gourd, greatSword, hangingLamp, heron, hoist, horn, lattice, lotus, pagoda, panel, plinth, roof, room, skirt, spire, steps,
} from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { lerp, type At, type P, type P2, type Sculpt } from "../sculpt.ts";
import { blossom, by, clothesline, court, guardian, ringRail, sectTree, SIDES, slab, thicket, yard, type Build, type Size } from "./common.ts";

/** Bàn gỗ phơi sách và cuộn kinh. */
function bookTable(b: Sculpt, style: Style, at: At): void {
  b.at(at, () => {
    if (!b.fine) return b.box(0.5, 0.2, 0.26, C.wood, {}, { topPaint: C.paper });
    b.box(0.5, 0.03, 0.26, C.woodLight, { y: 0.17 }, { under: true });
    for (const x of SIDES) b.box(0.04, 0.18, 0.22, C.wood, { x: x * 0.2 });
    b.box(0.17, 0.05, 0.13, style.banner, { x: -0.12, y: 0.2, ry: 0.2 });
    b.box(0.16, 0.045, 0.12, C.paper, { x: -0.12, y: 0.25, ry: -0.1 });
    for (const [x, z] of [[0.1, -0.04], [0.1, 0.06]] as const) b.tube([[x - 0.08, 0.225, z], [x + 0.08, 0.225, z]], 0.026, 5, C.paper);
  });
}

/** Thiếu Lâm: tháp gạch sáu cạnh mái dày san sát, chóp chín vòng vàng. */
function denseTower(b: Sculpt, style: Style, size: Size): void {
  const r = by(size, 0.74, 0.86, 0.96);
  const out = by(size, 1.24, 1.5, 1.72);
  let y = 0;
  for (let i = 0; i < (size === 1 ? 1 : 2); i++) {
    const k = i ? r * 1.3 : out;
    const h = i ? 0.24 : by(size, 0.2, 0.14, 0.16);
    b.lathe([[k, y], [k, y + h * 0.7], [k + 0.03, y + h * 0.7], [k + 0.03, y + h]], 6, [style.stoneDark, style.stone, style.stone], {}, "top");
    y += h;
  }
  const front = (size === 1 ? out : r * 1.3) * Math.cos(Math.PI / 6);
  steps(b, 0.42, size === 1 ? y : 0.24, 0.3, style, { y: size === 1 ? 0 : y - 0.24, z: front + 0.02 });
  if (size > 1) {
    steps(b, 0.5, y - 0.24, 0.2, style, { z: out * 0.866 + 0.02 });
    ringRail(b, out - 0.06, y - 0.24, 0.16, style, by(size, 0, 7, 13), 0.36);
  }
  const top = y + pagoda(b, r, by(size, 4, 5, 7), 6, by(size, 0.4, 0.42, 0.37), style, { y }, { detail: "rich", taper: by(size, 0.86, 0.885, 0.9), finial: 0, eave: 1.1, tile: by(size, 0.3, 0.38, 0.34) });
  // Chóp tháp: các vòng vàng thon dần.
  const ring = by(size, 0.1, 0.12, 0.14);
  const bands = b.lod(4, 2);
  b.at({ y: top - 0.05 }, () => {
    const line: P2[] = [[ring * 1.3, 0], [ring * 0.5, ring * 0.7]];
    for (let i = 0; i < bands; i++) {
      const k = ring * (1 - i * 0.16);
      line.push([k, ring * (1 + i * 0.95)], [k * 0.45, ring * (1.4 + i * 0.95)]);
    }
    b.lathe([...line, [0, ring * (2.6 + bands * 0.95)]], b.lod(7, 5), C.hoe);
  });
  if (size === 1) return;
  for (const k of SIDES) guardian(b, style, by(size, 0, 0.6, 0.72), { x: k * by(size, 0, 0.72, 0.82), y: 0.14, z: by(size, 0, 0.98, 1.14) });
  bookTable(b, style, { x: out * 0.78, y: 0.15, z: 0.28, ry: -1.1 });
  if (size === 3) bookTable(b, style, { x: -out * 0.78, y: 0.15, z: 0.28, ry: 1.1 });
}

/** Võ Đang: tháp tròn thân trắng, hành lang vòng, mái nón khói lam, mây đá quấn quanh đài bát quái. */
function cloudTower(b: Sculpt, style: Style, size: Size): void {
  const n = b.lod(size === 1 ? 14 : 16, 9);
  const out = by(size, 1.3, 1.56, 1.8);
  b.lathe([[out, 0], [out, 0.09], [out - 0.1, 0.09], [out - 0.1, 0.1]], 8, [style.stoneDark, style.pillar, style.stone], {}, "top");
  // Quẻ bát quái khắc quanh mép đài.
  if (b.fine) {
    for (let i = 0; i < 8; i++) {
      b.at({ ry: (i * Math.PI) / 4 }, () => {
        for (let row = 0; row < 3; row++) {
          const z = out * 0.86 - row * 0.07;
          const broken = (i >> row) % 2 === 1;
          const half = broken ? 0.07 : 0.17;
          for (const x of broken ? [-0.1, 0.1] : [0]) b.face([[x - half, 0.11, z + 0.02], [x + half, 0.11, z + 0.02], [x + half, 0.11, z - 0.02], [x - half, 0.11, z - 0.02]], "#3a4246");
        }
      });
    }
  }
  const r = by(size, 0.6, 0.7, 0.78);
  b.lathe([[r * 1.34, 0.1], [r * 1.3, 0.24], [r * 1.34, 0.24], [r * 1.34, 0.3]], n, [style.stoneDark, style.stone, style.stone], {}, "top");
  steps(b, 0.36, 0.2, 0.26, style, { y: 0.1, z: r * 1.32 });
  const tiers = by(size, 2, 3, 4);
  let y = 0.3;
  let rr = r;
  for (let t = 0; t < tiers; t++) {
    const h = by(size, 0.66, 0.64, 0.64) * (1 - t * 0.05);
    const last = t === tiers - 1;
    b.at({ y }, () => {
      b.smooth(() => b.lathe([[rr * 0.84, 0], [rr * 0.8, h + 0.02]], n, style.wall, {}, "none"));
      b.lathe([[rr * 0.83, h * 0.86], [rr * 0.83, h]], n, style.pillar, {}, "none");
      const posts = b.lod(8, 0);
      for (let i = 0; i < posts; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / posts;
        b.tube([[Math.sin(a) * rr, 0, Math.cos(a) * rr], [Math.sin(a) * rr, h, Math.cos(a) * rr]], 0.022, 3, style.pillar, false);
      }
      // Hành lang: sàn nhô và tay vịn mực.
      if (t) b.lathe([[rr * 0.9, -0.04], [rr * 1.1, 0], [rr * 1.1, 0.03], [rr * 0.8, 0.035]], n, [style.pillar, style.pillar, style.stone], {}, "none");
      if (t && b.fine) b.lathe([[rr * 1.04, 0.16], [rr * 1.08, 0.16], [rr * 1.08, 0.19], [rr * 1.04, 0.19], [rr * 1.04, 0.16]], n, style.pillar, {}, "none");
      const flat = rr * 0.82 * Math.cos(Math.PI / n);
      for (const k of [-1, 0, 1]) b.at({ ry: k * 0.785 }, () => (t || k ? lattice(b, 0, h * 0.3, 0.24, h * 0.42, flat, style, b.fine) : doorway(b, 0, 0.28, h * 0.78, flat, 2, style)));
    });
    y += h;
    const next = rr * 0.86;
    y += spire(b, rr * by(size, 1.5, 1.46, 1.44), n, last ? rr * 1.25 : rr * 0.26, style, { y }, { detail: "rich", top: last ? 0.04 : next * 0.92, sag: last ? 0.55 : 0.3 });
    rr = next;
  }
  b.lathe([[0.09, -0.05], [0.06, 0.06]], b.lod(7, 5), style.ridge, { y });
  b.smooth(() => b.lathe([[0, 0], [0.08, 0.05], [0.09, 0.12], [0.05, 0.2], [0, 0.32]], b.lod(7, 5), "#d9a441", { y: y + 0.04 }), 60);
  // Mây đá quấn chân tháp.
  const clouds: readonly (readonly [number, number, number])[] = [[-0.62, 0.78, 0.5], [0.72, 0.62, 0.46], [-1.02, -0.1, 0.42], [1.05, -0.2, 0.5]];
  for (const [x, z, w] of clouds.slice(0, by(size, 2, 3, 4))) cloudScroll(b, w * by(size, 1, 1.2, 1.35), { x: x * out * 0.78, y: 0.1, z: z * out * 0.84, ry: Math.atan2(x, z) * 0.7 });
  if (size > 1) heron(b, 0.5, { x: 0.36, y: 0.1, z: out * 0.74, ry: 0.5 });
  if (size === 3) for (const k of SIDES) sectTree(b, style, { x: k * 1.2, y: 0.09, z: -0.9, s: 0.95 });
}

/** Nga Mi: tháp mảnh mọc từ đài sen, mái sáu cánh cong như hoa nở, đỉnh là đóa sen ngậm châu. */
function lotusTower(b: Sculpt, style: Style, size: Size): void {
  const out = by(size, 1.2, 1.5, 1.72);
  slab(b, blossom(out, 8, b.lod(6, 3)), 0, 0.09, style.stoneDark, style.roof);
  slab(b, blossom(out - 0.1, 8, b.lod(6, 3)), 0.08, 0.1, style.stone, "#f0e3d4");
  const r = by(size, 0.5, 0.56, 0.62);
  const sides = 6;
  lotus(b, r * 1.9, b.lod(10, 7), b.lod(2, 1), 0.72, { y: 0.06 }, "~#dd7f94", "~#fbe3dc");
  b.lathe([[r * 1.1, 0.08], [r * 1.24, 0.3], [0, 0.305]], 8, [style.stone, "#f0e3d4"]);
  steps(b, 0.34, 0.2, 0.42, style, { y: 0.1, z: r * 1.16 });
  const tiers = by(size, 2, 3, 4);
  let y = 0.3;
  let rr = r;
  for (let t = 0; t < tiers; t++) {
    const h = by(size, 0.66, 0.68, 0.7) * (1 - t * 0.05);
    const last = t === tiers - 1;
    b.at({ y }, () => {
      b.lathe([[rr * 0.92, 0], [rr * 0.88, h]], sides, style.wall, {}, "none");
      if (b.fine) b.lathe([[rr * 0.98, 0], [rr * 0.98, h * 0.14], [rr * 0.9, h * 0.14]], sides, [style.pillar, style.edge], {}, "none");
      if (b.fine) for (let i = 0; i < sides; i++) {
        const a = ((i - 0.5) * 2 * Math.PI) / sides;
        b.tube([[Math.sin(a) * rr * 0.93, 0, Math.cos(a) * rr * 0.93], [Math.sin(a) * rr * 0.89, h, Math.cos(a) * rr * 0.89]], 0.024, 4, style.pillar, false);
      }
      if (b.fine) b.lathe([[rr * 0.93, h * 0.84], [rr * 0.93, h]], sides, style.pillar, {}, "none");
      for (const k of [-1, 0, 1]) b.at({ ry: (k * 2 * Math.PI) / sides }, () => {
        const flat = rr * 0.9 * Math.cos(Math.PI / sides);
        if (!t && !k) doorway(b, 0, rr * 0.5, h * 0.78, flat, 2, style);
        else lattice(b, 0, h * 0.28, rr * 0.34, h * 0.46, flat, style, b.fine);
      });
    });
    y += h;
    const next = rr * 0.87;
    y += spire(b, rr * 1.62, sides, last ? rr * 1.1 : rr * 0.36, style, { y }, { detail: "rich", top: last ? rr * 0.3 : next * 0.9, sag: 0.5, tile: 0.2, lift: 0.2, horn: 0.2 });
    rr = next;
  }
  // Đóa sen ngậm châu.
  lotus(b, r * 0.72, b.lod(8, 6), b.lod(2, 1), 0.6, { y: y - 0.06 }, "~#e28a9c", "~#fbe6df");
  b.smooth(() => b.lathe([[0, 0], [0.1, 0.07], [0.1, 0.16], [0, 0.24]], b.lod(7, 5), C.glow, { y: y + 0.08, s: by(size, 1, 1.15, 1.3) }), 70);
  for (const [x, z] of ([[-0.62, 0.66], [0.72, 0.46], [-0.86, -0.3]] as const).slice(0, size)) lotus(b, 0.2, b.lod(7, 5), 2, 0.95, { x: x * out, y: 0.11, z: z * out });
  if (size > 1) sectTree(b, style, { x: -out * 0.72, y: 0.1, z: out * 0.16, s: by(size, 0, 0.9, 1.05) });
  if (size === 3) sectTree(b, style, { x: out * 0.74, y: 0.1, z: -out * 0.3, s: 1.05 });
}

/** Hoa Sơn: tháp dựng như thanh kiếm cắm xuống đá: thân trắng là lưỡi, mái xòe là đốc, lầu nhỏ phía trên là chuôi. */
function bladeTower(b: Sculpt, style: Style, size: Size): void {
  const rockTone = { cliff: "#b2bfc7", lip: "#a3b6ab", top: "#b0c3b4", rough: 0.24 } as const;
  const out = by(size, 2.3, 2.8, 3.3);
  terrace(b, outline(b, out, out * 0.94, b.lod(12, 8), 2.5, 0.05), 0, 0.12, { ...rockTone, spread: 0.07, bands: 1 });
  const h0 = by(size, 0.24, 0.34, 0.46);
  const pw = by(size, 1.36, 1.56, 1.74);
  terrace(b, outline(b, pw, pw * 0.92, b.lod(11, 8), 2.8, 0.05, [0, -0.08]), 0.1, 0.12 + h0, { ...rockTone, spread: 0.18, bands: b.lod(2, 1), top: style.stone });
  const y0 = 0.12 + h0;
  steps(b, 0.38, h0 - 0.02, h0 * 1.05, style, { y: 0.12, z: pw * 0.46 - 0.1 });
  const w = by(size, 0.72, 0.8, 0.88);
  const blade = by(size, 1.15, 1.6, 2.0);
  b.at({ y: y0, z: -0.08 }, () => {
    b.box(w * 1.12, 0.1, w * 1.12, style.stoneDark, {}, { topPaint: style.stone });
    b.box(w * 0.94, blade, w * 0.94, style.wall, { y: 0.08 }, { top: 1.1 });
    const floors = by(size, 2, 3, 4);
    for (let i = 0; i < floors; i++) {
      const t = (i + 0.06) / floors;
      const half = w * 0.47 * (1 + 0.1 * t);
      if (i) b.box(half * 2.1, 0.06, half * 2.1, style.pillar, { y: 0.06 + blade * t }, { under: true });
      if (!i) doorway(b, 0, 0.32, 0.44, half + 0.02, 2, style);
      for (const s of b.fine ? [0, 1, -1] : [0]) b.at({ ry: (s * Math.PI) / 2 }, () => {
        const sill = 0.08 + blade * t + (blade / floors) * 0.34;
        if (i || s) for (const k of SIDES) lattice(b, k * w * 0.23, sill, w * 0.24, (blade / floors) * 0.46, half + 0.012, style, b.fine);
      });
    }
    for (const sx of SIDES) for (const sz of SIDES) b.tube([[sx * w * 0.47, 0.08, sz * w * 0.47], [sx * w * 0.515, blade + 0.08, sz * w * 0.515]], 0.03, 4, style.pillar, false);
    // Đốc kiếm: mái ngang rất rộng, rất nông.
    let y = 0.08 + blade;
    const gw = w * by(size, 2.5, 2.7, 2.8);
    y += skirt(b, gw, w * 1.75, w * 0.8, w * 0.7, style, { y }, { detail: "rich", pitch: 0.62, tile: 0.2, horn: 0.3 });
    // Chuôi: lầu mảnh hai, ba tầng rồi chóp kim.
    const grip = by(size, 1, 2, 3);
    let gwid = w * 0.66;
    for (let i = 0; i < grip; i++) {
      const gh = by(size, 0.4, 0.38, 0.38);
      b.box(gwid, gh, gwid, style.wall, { y: y - 0.02 });
      b.box(gwid * 1.06, 0.05, gwid * 1.06, style.pillar, { y: y + gh - 0.07 }, { under: true });
      for (const s of b.fine ? [0, 1, -1] : [0]) b.at({ ry: (s * Math.PI) / 2, y }, () => lattice(b, 0, gh * 0.3, gwid * 0.42, gh * 0.46, gwid / 2, style, b.fine));
      y += gh - 0.02;
      if (i === grip - 1) spire(b, gwid * 1.05, 4, gwid * by(size, 1.7, 1.9, 2.1), style, { y }, { detail: "rich", finial: 0.34, tile: 0.14, horn: 0.2 });
      else y += skirt(b, gwid * 1.62, gwid * 1.62, gwid * 0.8, gwid * 0.8, style, { y }, { detail: "rich", pitch: 0.7, tile: 0.2, horn: 0.16 });
      gwid *= 0.86;
    }
  });
  const swords: readonly (readonly [number, number, number, number])[] = by(size, [], [[-1.0, 0.7, 1.05, 0.12]], [[-1.2, 0.8, 1.35, 0.12], [1.22, 0.72, 1.0, -0.14], [-1.16, -0.5, 0.8, -0.1]]);
  for (const [x, z, h, tilt] of swords) {
    b.rock(h * 0.18, h * 0.12, rockTone.cliff, { x, y: 0.1, z }, { sides: 6, top: rockTone.top });
    greatSword(b, h, style, { x, y: 0.14, z, rz: tilt });
  }
  sectTree(b, style, { x: by(size, 0.82, 1.02, 1.2), y: 0.1, z: by(size, 0.1, 0.1, -0.5), s: by(size, 0.7, 0.85, 1) });
  if (size === 3) sectTree(b, style, { x: 0.66, y: 0.1, z: 1.24, s: 0.66 });
}

/** Cái Bang: chòi tre chồng chòi tre, tầng nào xoay hướng tầng nấy, thang bắc lên tận cửa. */
function shackTower(b: Sculpt, style: Style, size: Size): void {
  const out = by(size, 2.3, 2.8, 3.3);
  yard(b, out, out * 0.94, [0, 0], "#7c6b40", "#a09547");
  const tiers = by(size, 2, 3, 4);
  const w = by(size, 1.0, 1.08, 1.16);
  const walls = [style.wall, "#9a7a4e", "#b39a6b", "#8c6a47"];
  let y = 0.08;
  // Bốn cột tre cả cây.
  const leg = w * 0.6;
  const tall = by(size, 1.4, 2.2, 3.0);
  for (const x of SIDES) for (const z of SIDES) b.tube([[x * leg * 1.12, y, z * leg * 1.12], [x * leg * 0.9, y + tall * 0.5, z * leg * 0.9], [x * leg * 0.6, y + tall, z * leg * 0.6]], [0.05, 0.045, 0.035], b.lod(6, 4), C.bamboo);
  for (let t = 0; t < tiers; t++) {
    const k = 1 - t * 0.13;
    const [tw, h] = [w * k, t ? 0.5 : 0.52];
    b.at({ x: [0, 0.1, -0.1, 0.06][t]!, y, ry: [0, 0.34, -0.3, 0.3][t]!, rz: [0, -0.03, 0.035, -0.02][t]! }, () => {
      b.box(tw * 1.34, 0.06, tw * 1.16, C.woodLight, {}, { under: true, topPaint: C.wood });
      b.box(tw, h, tw * 0.82, walls[t]!, { y: 0.05 });
      const z = tw * 0.41;
      if (b.fine) for (let i = 0; i <= 5; i++) panel(b, lerp(-tw * 0.47, tw * 0.47, i / 5), 0.05, 0.022, h, z + 0.006, style.wallDark);
      panel(b, -tw * 0.18, 0.05, tw * 0.28, h * 0.78, z + 0.012, style.door);
      panel(b, tw * 0.24, 0.05 + h * 0.34, tw * 0.24, h * 0.4, z + 0.012, style.window);
      // Lan can tre trước chòi.
      if (b.fine) {
        for (const rail of [0.13, 0.22]) b.tube([[-tw * 0.66, 0.05 + rail, tw * 0.57], [tw * 0.66, 0.05 + rail, tw * 0.57]], 0.014, 3, C.bambooDark);
        for (const x of [-0.66, -0.2, 0.2, 0.66]) b.tube([[x * tw, 0.04, tw * 0.57], [x * tw, 0.3, tw * 0.57]], 0.018, 4, C.bamboo);
      }
      const last = t === tiers - 1;
      const rh = roof(b, tw * 1.42, tw * 1.2, style, { y: 0.04 + h }, { detail: t && !last ? "mid" : "rich", pitch: last ? 0.8 : 0.4, crest: t === 0 || last });
      if (last) gourd(b, by(size, 0.3, 0.36, 0.44), { y: 0.04 + h + rh + 0.02 });
      y += 0.04 + h + rh * (last ? 1 : 0.6);
    });
  }
  // Thang dựng từ sân lên chòi hai.
  const [foot, head]: [P, P] = [[w * 0.62, 0.08, w * 1.05], [w * 0.42, by(size, 1.0, 1.06, 1.1), w * 0.6]];
  const along = (t: number, side: number): P => [lerp(foot[0], head[0], t) + side, lerp(foot[1], head[1], t), lerp(foot[2], head[2], t)];
  for (const k of SIDES) b.tube([along(0, k * 0.08), along(1, k * 0.08)], 0.018, 4, C.bamboo, false);
  for (let i = 1; i < b.lod(7, 0); i++) b.tube([along(i / 7, -0.08), along(i / 7, 0.08)], 0.012, 3, C.bambooDark, false);
  for (const [dx, dz, s] of [[-0.9, 0.62, 0.3], [-0.72, 0.78, 0.22], [0.96, -0.2, 0.26]] as const) gourd(b, s, { x: dx * out * 0.44, y: 0.08, z: dz * out * 0.44 }, dx > 0 ? "#b5772e" : "#c98a3c");
  if (size > 1) {
    const x = -out * 0.42;
    b.tube([[x, 0.08, -0.1], [x, 1.2, -0.1]], 0.024, 4, C.bambooDark);
    clothesline(b, [x, 1.12, -0.1], [-w * 0.5, 1.3, 0.16], ["#a5673f", "#c9a66a", "#7f8a63"]);
    bookTable(b, style, { x: out * 0.24, y: 0.08, z: out * 0.36, ry: -0.3 });
  }
  if (size === 3) for (const [x, z] of [[1.25, -0.8], [-1.2, -0.85]] as const) sectTree(b, style, { x, y: 0.07, z, s: 1.1 });
}

/** Vòng nhà kín hình khuyên: tường tròn nhiều tầng, mái dốc hai phía trong ngoài. */
function ringHouse(b: Sculpt, style: Style, r: number, depth: number, h: number, floors: number): void {
  const n = b.lod(r < 1.2 ? 11 : 16, 10);
  const inner = r - depth;
  const spot = (i: number, k: number, y: number): P => [Math.sin(((i - 0.5) * 2 * Math.PI) / n) * k, y, Math.cos(((i - 0.5) * 2 * Math.PI) / n) * k];
  const foot = (h * 0.26) / floors;
  b.lathe([[r * 1.02, 0], [r * 1.01, foot], [r, foot], [r * 0.97, h]], n, [style.stoneDark, style.stone, style.wall], {}, "none");
  const ridge = h + depth * 0.52;
  const mid = (r + inner) / 2;
  const fold = b.fine ? 0.04 : 0;
  for (let i = 0; i < n; i++) {
    // Tường trong, quay mặt vào sân.
    b.face([spot(i + 1, inner, 0), spot(i, inner, 0), spot(i, inner, h), spot(i + 1, inner, h)], style.wallDark);
    for (const [edge, out] of [[r * 1.12, true], [inner * 0.84, false]] as const) {
      const m = i + 0.5;
      const quad = (points: P[], paint: string) => b.face(out ? points : points.reverse(), paint);
      const sag = lerp(edge, mid, 0.5);
      b.smooth(() => {
        for (const [lo, hi, yl, yh, fl, fh] of [[edge, sag, h - 0.05, h + depth * 0.18, fold, fold], [sag, mid, h + depth * 0.18, ridge, fold, 0]] as const) {
          quad([spot(i, lo, yl), spot(m, lo, yl + fl), spot(m, hi, yh + fh), spot(i, hi, yh)], style.roof);
          quad([spot(m, lo, yl + fl), spot(i + 1, lo, yl), spot(i + 1, hi, yh), spot(m, hi, yh + fh)], style.roofAlt);
        }
      }, 30);
      quad([spot(i, edge, h - 0.11), spot(i + 1, edge, h - 0.11), spot(i + 1, edge, h - 0.05), spot(m, edge, h - 0.05 + fold), spot(i, edge, h - 0.05)], style.edge);
      // Mặt dưới mái nối mép mái với đầu tường.
      const wall = out ? r * 0.97 : inner;
      quad([spot(i + 1, edge, h - 0.11), spot(i, edge, h - 0.11), spot(i, wall, h - 0.02), spot(i + 1, wall, h - 0.02)], style.edge);
    }
  }
  b.lathe([[mid + 0.035, ridge - 0.02], [mid + 0.03, ridge + 0.06], [mid - 0.03, ridge + 0.06], [mid - 0.035, ridge - 0.02]], n, style.ridge, {}, "none");
  // Khe sáng xanh ở các tầng trên.
  const storey = h / floors;
  for (let f = 0; f < floors; f++) {
    for (const k of b.fine ? [-3, -2, -1, 1, 2, 3] : [-2, 2]) {
      if (f === 0 && Math.abs(k) === 1) continue;
      b.at({ ry: (k * 2 * Math.PI) / n }, () => lattice(b, 0, storey * (f + 0.36), 0.24, storey * 0.5, r * 0.985 * Math.cos(Math.PI / n), style, b.fine));
    }
  }
}

/** Đường Môn: lâu đài tròn kín mít ôm một tháp sáu cạnh thắp đèn xanh. */
function ringTower(b: Sculpt, style: Style, size: Size): void {
  const r = by(size, 1.08, 1.4, 1.66);
  const floors = by(size, 1, 2, 2);
  const h = by(size, 0.5, 0.78, 0.9);
  b.lathe([[r * 1.14, 0], [r * 1.12, 0.1]], b.lod(18, 10), [style.stoneDark, style.stone], {}, "top");
  b.at({ y: 0.1 }, () => {
    ringHouse(b, style, r, by(size, 0.4, 0.46, 0.5), h, floors);
    // Cửa thấp và mái che.
    b.at({ z: r * 0.99 }, () => {
      for (const k of SIDES) b.box(0.12, 0.46, 0.2, style.stoneDark, { x: k * 0.25 });
      b.box(0.62, 0.08, 0.24, style.pillar, { y: 0.44 }, { under: true });
      b.box(0.4, 0.44, 0.08, style.door, {});
      roof(b, 0.96, 0.5, style, { y: 0.52, z: 0.02 }, { detail: "rich", pitch: 0.6, tile: 0.2 });
      for (const k of SIDES) hangingLamp(b, 0.06, { x: k * 0.36, y: 0.5, z: 0.2 }, style.window, style.edge);
    });
    // Tháp giữa sân.
    const tr = by(size, 0.36, 0.44, 0.5);
    const top = pagoda(b, tr, by(size, 2, 3, 5), 6, by(size, 0.58, 0.66, 0.54), style, {}, { detail: "rich", taper: 0.9, finial: 0, eave: 1.3, tile: 0.44, roofPitch: 0.9 });
    b.lathe([[0.05, 0], [0.09, 0.04], [0.02, 0.07]], b.lod(6, 4), style.ridge, { y: top - 0.04 });
    b.smooth(() => b.lathe([[0, 0], [0.09, 0.08], [0.07, 0.18], [0, 0.34]], b.lod(7, 5), style.window, { y: top + 0.02, s: by(size, 1, 1.2, 1.4) }), 60);
    for (const [a, s] of ([[2.2, 0.9], [-2.1, 1], [0.9, 0.8]] as const).slice(0, size)) thicket(b, size === 1 ? 3 : 4, { x: Math.sin(a) * tr * 1.7, z: Math.cos(a) * tr * 1.7, s: s * by(size, 0.9, 1.1, 1.25) });
  });
  if (size > 1) for (const k of SIDES) guardian(b, style, by(size, 0, 0.66, 0.8), { x: k * 0.62, y: 0.08, z: r * 1.0, ry: k > 0 ? 0 : Math.PI });
}

/** Minh Giáo: tháp đá đen năm cạnh xoắn dần, mái tua tủa gai son, vuốt đá ngậm thánh hỏa trên đỉnh. */
function twistedSpire(b: Sculpt, style: Style, size: Size): void {
  const dark = "#4d4340";
  const out = by(size, 1.24, 1.5, 1.74);
  b.lathe([[out, 0], [out * 0.94, 0.16], [out * 0.9, 0.16], [out * 0.9, 0.2]], 5, [dark, style.edge, style.stone], {}, "top");
  const r = by(size, 0.68, 0.78, 0.86);
  if (size > 1) b.lathe([[r * 1.42, 0.18], [r * 1.3, 0.4], [r * 1.26, 0.4], [r * 1.26, 0.44]], 5, [dark, style.edge, style.stone], {}, "top");
  const base = size > 1 ? 0.44 : 0.2;
  steps(b, 0.4, base, base * 1.2, style, { z: r * (size > 1 ? 1.26 : 1.2) * 0.81 });
  const tiers = by(size, 3, 4, 5);
  let y = base;
  let rr = r;
  for (let t = 0; t < tiers; t++) {
    const last = t === tiers - 1;
    const h = by(size, 0.52, 0.52, 0.5) * (1 - t * 0.04);
    b.at({ y, ry: t * 0.24 }, () => {
      b.lathe([[rr * 0.9, 0], [rr * 0.78, h]], 5, style.wall, {}, "none");
      if (b.fine) {
        b.lathe([[rr * 0.96, 0], [rr * 0.94, h * 0.14], [rr * 0.86, h * 0.14]], 5, style.stoneDark, {}, "none");
        for (let i = 0; i < 5; i++) {
          const a = ((i - 0.5) * 2 * Math.PI) / 5;
          b.tube([[Math.sin(a) * rr * 0.92, 0, Math.cos(a) * rr * 0.92], [Math.sin(a) * rr * 0.8, h, Math.cos(a) * rr * 0.8]], rr * 0.06, 4, style.pillar, false);
        }
      }
      const flat = rr * 0.84 * 0.809;
      if (!t) doorway(b, 0, rr * 0.5, h * 0.8, flat + rr * 0.045, 2, style);
      for (const k of t ? [-1, 0, 1] : [-1, 1]) b.at({ ry: (k * 2 * Math.PI) / 5 }, () => lattice(b, 0, h * 0.24, rr * 0.36, h * 0.5, flat + rr * 0.02, style, b.fine));
      y += h;
      if (!last) y += spire(b, rr * 1.36, 5, rr * 0.34, style, { y: h }, { detail: "rich", top: rr * b.lod(0.76, 0.62), tile: 0.34, lift: b.lod(0.16, 0), horn: 0.36 });
    });
    rr *= 0.85;
  }
  // Đỉnh: vuốt đá ngậm lửa.
  b.at({ y }, () => {
    b.lathe([[rr * 0.9, -0.02], [rr * 1.3, 0.14], [rr * 1.2, 0.18]], 5, [dark, style.edge], {}, "both");
    for (let i = 0; i < 5; i++) b.at({ ry: (i * 2 * Math.PI) / 5 }, () => b.tube([[0, 0.1, rr * 1.1], [0, 0.34, rr * 1.5], [0, 0.72, rr * 1.2], [0, 0.98, rr * 0.7]], [0.07, 0.06, 0.04, 0], b.lod(5, 3), [dark, dark, style.edge], false));
    flame(b, rr * 0.7, by(size, 0.66, 0.8, 0.96), { y: 0.14 });
  });
  if (size === 1) return;
  for (let i = 0; i < 5; i++) {
    const a = ((i - 0.5) * 2 * Math.PI) / 5;
    horn(b, Math.sin(a) * out * 0.84, Math.cos(a) * out * 0.84, 0.16, by(size, 0, 0.8, 1.15), 0.1, dark, style.edge);
  }
  for (const k of SIDES) guardian(b, style, by(size, 0, 0.66, 0.8), { x: k * 0.52, y: 0.19, z: out * 0.66 });
}

/** Mặc Gia: tháp khung gỗ hở, bánh răng xếp dọc trong lòng, trên nóc là hỗn thiên nghi khổng lồ. */
function clockTower(b: Sculpt, style: Style, size: Size): void {
  const out = by(size, 2.3, 2.8, 3.3);
  court(b, style, out, out * 0.94, 0);
  const w = by(size, 0.98, 1.08, 1.18);
  const z = -0.12;
  let y = 0.07;
  plinth(b, w * 1.5, 0.2, w * 1.4, style, { y, z }, 0.42, "rich");
  y += 0.2;
  const tiers = by(size, 2, 3, 4);
  let k = 1;
  for (let t = 0; t < tiers; t++) {
    const [tw, h] = [w * k, t ? 0.68 : 0.62];
    b.at({ y, z }, () => {
      if (!t) room(b, tw, h, tw * 0.9, style, {}, { columns: 4, porch: 0.06, detail: "rich", sideWindows: true });
      else {
        // Tầng máy: lõi gỗ hẹp, khung ngoài hở, bánh răng nằm giữa.
        b.box(tw * 0.8, h, tw * 0.5, style.wallDark, { z: -tw * 0.14 });
        for (const x of SIDES) for (const zz of SIDES) b.box(0.08, h, 0.08, style.pillar, { x: x * tw * 0.44, z: zz * tw * 0.4 });
        const turn = t % 2 ? -1 : 1;
        const g = h * 0.47;
        gear(b, g, 0.09, 9, { x: turn * tw * 0.14, y: h * 0.5, z: tw * 0.47 }, style.edge, style.ridge);
        gear(b, g * 0.56, 0.08, 7, { x: -turn * tw * 0.32, y: h * (t % 2 ? 0.68 : 0.32), z: tw * 0.45, rz: 0.3 }, "#b07a35", style.ridge);
        b.at({ x: -turn * tw * 0.27, y: h * (t % 2 ? 0.1 : 0.58) }, () => lattice(b, 0, 0, tw * 0.24, h * 0.28, tw * 0.115, style, b.fine));
        for (const s of SIDES) b.at({ ry: (s * Math.PI) / 2 }, () => lattice(b, s * tw * 0.14, h * 0.3, 0.2, h * 0.42, tw * 0.4, style, b.fine));
      }
      roof(b, tw * 1.26, tw * 1.2, style, { y: h - 0.01 }, { detail: "rich" });
    });
    y += h + 0.06;
    k *= 0.87;
  }
  armillary(b, by(size, 0.34, 0.42, 0.5), style, { y, z });
  // Ống đồng chạy dọc hông, cần cẩu dưới đất.
  const side = w * 0.66;
  const pipe: P[] = [[side + 0.12, 0.12, z - 0.16], [side + 0.12, y * 0.5, z - 0.16], [side - 0.06, y * 0.58, z - 0.16], [side - 0.06, y * 0.86, z - 0.16], [w * 0.2, y * 0.9, z - 0.16]];
  b.smooth(() => b.tube(pipe, 0.045, b.lod(6, 4), "#b07a35"), 50);
  if (b.fine) for (const t of [0.24, 0.42]) b.lathe([[0.06, 0], [0.06, 0.05]], 6, style.ridge, { x: side + 0.12, y: y * t, z: z - 0.16 }, "both");
  if (size > 1) {
    hoist(b, by(size, 0, 0.95, 1.15), style, { x: -out * 0.36, y: 0.07, z: 0.5, ry: 0.5 });
    for (const s of SIDES) guardian(b, style, by(size, 0, 0.66, 0.78), { x: s * 0.52, y: 0.07, z: out * 0.38 });
  }
  if (size === 3) {
    bookTable(b, style, { x: 1.16, y: 0.07, z: 0.72, ry: -0.4 });
    b.at({ x: 1.2, y: 0.07, z: -0.86 }, () => {
      b.lathe([[0.26, 0], [0.28, 0.5], [0.2, 0.6]], b.lod(9, 6), [style.edge, style.ridge], {}, "top");
      if (b.fine) for (const h of [0.12, 0.38]) b.lathe([[0.29, h], [0.29, h + 0.05]], 9, style.ridge, {}, "none");
    });
  }
}

const shapes: Record<SectId, Build> = {
  thieu_lam: denseTower,
  vo_dang: cloudTower,
  nga_mi: lotusTower,
  hoa_son: bladeTower,
  cai_bang: shackTower,
  duong_mon: ringTower,
  minh_giao: twistedSpire,
  mac_gia: clockTower,
};

export const library: Build = (b, style, size) => shapes[style.sect](b, style, size);
