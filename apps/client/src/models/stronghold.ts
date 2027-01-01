/** Sơn môn trên bản đồ giang hồ: 3 × 3 ô, tám phái tám dáng, ba cỡ. Bóng phải đọc được khi chỉ cao vài chục điểm ảnh. */
import type { SectId } from "@smtb/config";
import {
  archway, banner, brazier, cauldron, cloudScroll, doorway, flame, gear, gourd, greatSword, hall, hangingLamp, hoist, lattice, lotus, pagoda, panel, rampart, roof, room, spire, steps, taiji,
  waterWheel,
} from "./architecture.ts";
import { guardian, sectTree, type Size } from "./buildings.ts";
import { blossom, by, SIDES, slab, thicket } from "./buildings/common.ts";
import { outline, terrace } from "./nature.ts";
import { C, styles, type Style } from "./palette.ts";
import { lerp, mix, type At, type P, type P2, type Sculpt } from "./sculpt.ts";

type Shape = (b: Sculpt, style: Style, size: Size) => void;

/** Tường chạy theo một đường gấp khúc. */
function wall(b: Sculpt, line: readonly P2[], h: number, t: number, style: Style, y: number, rich = false): void {
  for (let i = 1; i < line.length; i++) rampart(b, line[i - 1]!, line[i]!, h, t, style, y, rich ? "rich" : "mid");
}

/** Tường bao hình chữ nhật, chừa cổng ở mặt trước. Mặt trước có ngói, ba mặt kia lược bớt. */
function enclosure(b: Sculpt, w: number, d: number, h: number, t: number, style: Style, y: number, gap: number): void {
  const [x, z] = [w / 2, d / 2];
  wall(b, [[-x, z], [-gap, z]], h, t, style, y, true);
  wall(b, [[gap, z], [x, z]], h, t, style, y, true);
  wall(b, [[x, z], [x, -z], [-x, -z], [-x, z]], h, t, style, y);
}

/** Cổng chính. Bản xa chỉ còn hai trụ và mái. */
function gate(b: Sculpt, w: number, h: number, style: Style, at: At, double = false): void {
  if (b.fine) return void archway(b, w, h, style, at, { double });
  b.at(at, () => {
    for (const s of SIDES) b.tube([[s * w * 0.42, 0, 0], [s * w * 0.42, h, 0]], h * 0.06, 3, style.pillar, false);
    b.box(w * 0.94, h * 0.26, h * 0.1, style.pillar, { y: h * 0.72 });
    b.box(w * 1.14, w * 0.18, w * 0.34, style.roof, { y: h * 0.96 }, { top: [0.76, 0.1], under: true, topPaint: style.ridge });
    if (double) b.box(w * 0.82, w * 0.18, w * 0.28, style.roof, { y: h + w * 0.2 }, { top: [0.76, 0.1], under: true, topPaint: style.ridge });
  });
}

/** Bậc thềm. Bản xa là một mặt dốc. */
function flight(b: Sculpt, w: number, h: number, run: number, style: Style, at: At): void {
  if (b.fine) return steps(b, w, h, run, style, at);
  const x = w / 2 + 0.03;
  b.at(at, () => {
    b.face([[-x, 0, run], [x, 0, run], [x, h, 0], [-x, h, 0]], style.stone);
    b.face([[x, 0, run], [x, 0, 0], [x, h, 0]], style.stoneDark);
    b.face([[-x, 0, 0], [-x, 0, run], [-x, h, 0]], style.stoneDark);
  });
}

/** Cây riêng của phái. Bản xa gộp cả tán thành một khối. */
function tree(b: Sculpt, style: Style, at: At): void {
  const crowns: Partial<Record<SectId, readonly [readonly P2[], readonly string[]]>> = {
    hoa_son: [[[0, 0.38], [0.3, 0.34], [0.2, 0.7], [0, 1.06]], [C.leafDark, C.leafDark, C.leaf]],
    vo_dang: [[[0, 0.38], [0.3, 0.34], [0.2, 0.7], [0, 1.06]], ["#47685f", "#47685f", "#7c9c8a"]],
    mac_gia: [[[0, 0.38], [0.3, 0.34], [0.2, 0.7], [0, 1.06]], ["#6a6f3c", "#6a6f3c", "#94904e"]],
    thieu_lam: [[[0, 0.34], [0.33, 0.56], [0.24, 0.84], [0, 1.0]], [C.sonDark, "#c9552c", "#dd8a33"]],
    nga_mi: [[[0, 0.42], [0.34, 0.62], [0, 0.96]], [C.blossom, C.blossomLight]],
  };
  const crown = crowns[style.sect];
  if (b.fine || !crown) return sectTree(b, style, at);
  b.at(at, () => {
    b.tube([[0, 0, 0], [0, 0.5, 0]], 0.05, 3, C.woodDark, false);
    b.lathe(crown[0], 5, crown[1]);
  });
}

/** Nhà phụ. Bản xa chỉ còn thân và mái bốn dốc. */
function lodge(b: Sculpt, w: number, d: number, wall: number, style: Style, at: At): void {
  if (b.fine) return void hall(b, w, d, style, at, { base: 0.06, wall, columns: 0 });
  b.at(at, () => {
    b.box(w * 0.86, wall + 0.08, d * 0.82, style.wall);
    b.box(w * 1.3, d * 0.5, d * 1.36, style.roof, { y: wall + 0.05 }, { top: [0.55, 0.06], under: true, topPaint: style.ridge });
  });
}

/** Điểm trên vòng tròn, 0 là phía trước, tăng dần sang phải. */
const around = (a: number, r: number): P2 => [Math.sin(a) * r, Math.cos(a) * r];

/** Thiếu Lâm: nền vuông vắn cân xứng, tháp vuông mái vàng nhiều tầng vươn lên sau chính điện. */
const monastery: Shape = (b, style, size) => {
  const w = by(size, 1.84, 2.42, 2.68);
  const y = by(size, 0.2, 0.26, 0.3);
  b.box(w * 1.06, y * 0.8, w * 1.02, style.stoneDark, {}, { top: 0.95, bevel: 0.12, topPaint: style.stone });
  b.box(w, y, w * 0.96, style.stone, {}, { bevel: 0.1, topPaint: "#b9b27a" });
  flight(b, w * 0.22, y, by(size, 0.22, 0.22, 0.19), style, { z: w * 0.475 });
  enclosure(b, w * 0.9, w * 0.86, by(size, 0.2, 0.24, 0.28), 0.08, style, y, w * 0.16);
  gate(b, w * 0.4, by(size, 0.46, 0.56, 0.68), style, { y, z: w * 0.43 });
  const detail = b.fine ? "rich" : "low";

  if (size === 1) {
    hall(b, 0.98, 0.6, style, { y, z: 0.16 }, { base: 0.08, wall: 0.28, columns: 4, detail: "rich", tile: 0.17, crest: true });
    pagoda(b, 0.48, 4, 4, 0.31, style, { y, z: -0.5 }, { detail, taper: 0.84, tile: 0.19 });
  } else if (size === 2) {
    hall(b, 1.3, 0.78, style, { y, z: 0.28 }, { base: 0.1, wall: 0.28, tiers: 2, columns: 4, detail: "rich", tile: 0.2, crest: true });
    pagoda(b, 0.58, 5, 4, 0.36, style, { y, z: -0.62 }, { detail, taper: 0.87, tile: 0.24 });
    for (const k of SIDES) lodge(b, 0.54, 0.46, 0.22, style, { x: k * 0.84, y, z: -0.22, ry: -k * 0.5 });
  } else {
    // Thềm thứ hai nâng tháp bảy tầng.
    const up = y + 0.3;
    b.box(2, 0.3, 1.62, style.stoneDark, { y: y - 0.01, z: -0.42 }, { top: 0.97, bevel: 0.08, topPaint: style.stone });
    flight(b, 0.5, 0.3, 0.28, style, { y, z: 0.37 });
    hall(b, 1.5, 0.78, style, { y: up, z: -0.06 }, { base: 0.06, wall: 0.3, tiers: 2, columns: b.lod(6, 2), detail: "rich", tile: 0.22, crest: true });
    pagoda(b, 0.7, 7, 4, 0.29, style, { y: up, z: -0.82 }, { detail, taper: 0.885, tile: 0.34 });
    for (const k of SIDES) {
      lodge(b, 0.56, 0.46, 0.24, style, { x: k * 0.98, y, z: 0.56, ry: -k * 1.2 });
      // Tháp nhỏ hai góc sau.
      if (b.fine) pagoda(b, 0.26, 3, 4, 0.26, style, { x: k * 1.06, y, z: -1.0 }, { detail: "low", windows: false });
      else {
        b.box(0.26, 0.9, 0.26, style.wall, { x: k * 1.06, y, z: -1.0 }, { top: 0.6 });
        for (let i = 0; i < 3; i++) b.box(0.54 - i * 0.08, 0.13, 0.54 - i * 0.08, style.roof, { x: k * 1.06, y: y + 0.24 + i * 0.25, z: -1.0 }, { top: 0.42, under: true });
        b.lathe([[0.06, 0], [0, 0.26]], 4, style.ridge, { x: k * 1.06, y: y + 0.87, z: -1.0 });
      }
    }
    if (b.fine) guardian(b, style, 0.5, { y, z: 0.94 });
  }
  const spots: readonly P2[] = [[-0.34, 0.2], [0.34, 0.16]];
  if (size < 3) for (const [x, z] of spots) tree(b, style, { x: x * w, y, z: z * w, s: 0.5 });
};

/** Võ Đang: đài tròn ba bậc trên sân bát giác, điện tròn mái nón xếp tầng, mây cuộn quanh chân đài, âm dương trước cửa. */
const skyAltar: Shape = (b, style, size) => {
  const out = by(size, 1.1, 1.3, 1.43);
  const n = b.lod(14, 10);
  const z = -out * 0.3;
  b.lathe([[out, 0], [out * 0.97, 0.1], [out * 0.94, 0.1], [out * 0.94, 0.13]], 8, [style.stoneDark, style.stone, style.stone]);
  let y = 0.13;
  for (let i = 0; i < size; i++) {
    const r = out * (0.66 - i * 0.07);
    if (b.fine) b.lathe([[r, y - 0.01], [r, y + 0.1], [r + 0.03, y + 0.1], [r + 0.03, y + 0.15]], n, [style.stoneDark, style.stone, style.stone], { z });
    else b.lathe([[r, y - 0.01], [r + 0.03, y + 0.15], [0, y + 0.15]], n, [style.stoneDark, style.stone], { z });
    y += 0.15;
  }
  const rim = out * (0.66 - (size - 1) * 0.07);
  flight(b, 0.3, y - 0.13, 0.1 + size * 0.07, style, { y: 0.13, z: z + rim });

  let bulk = rim * 0.62;
  let eave = rim * by(size, 1.02, 1.1, 1.18);
  for (let t = 0; t < size; t++) {
    const h = t ? by(size, 0.2, 0.2, 0.25) : by(size, 0.36, 0.38, 0.42);
    b.at({ y, z }, () => {
      b.smooth(() => b.lathe([[bulk, 0], [bulk, h + 0.02]], n, style.wall, {}, "none"));
      b.lathe([[bulk + 0.015, h * 0.82], [bulk + 0.015, h]], n, style.pillar, {}, "none");
      const flat = bulk * Math.cos(Math.PI / n);
      if (!t) {
        b.at({ z: bulk * 0.01 }, () => doorway(b, 0, 0.24, h * 0.8, flat, 2, style));
        if (b.fine) for (let i = 0; i < 8; i++) {
          const [x, pz] = around(((i + 0.5) * Math.PI) / 4, bulk + 0.07);
          b.tube([[x, 0, pz], [x, h, pz]], 0.026, 5, style.pillar, false);
        }
      }
      for (const k of t ? [-1, 0, 1] : SIDES) b.at({ ry: k * 0.8 }, () => lattice(b, 0, h * 0.22, 0.17, h * 0.56, flat + 0.006, style, b.fine));
    });
    y += h;
    const last = t === size - 1;
    const next = bulk * 0.74;
    y += spire(b, eave, n, last ? eave * 0.66 : (eave - next) * 0.6, style, { y, z }, { detail: "rich", top: last ? 0.05 : next, sag: last ? 0.5 : 0.3 });
    eave *= 0.78;
    bulk = next;
  }
  // Bảo đỉnh bằng đồng.
  const ball = by(size, 0.09, 0.11, 0.13);
  b.smooth(() => b.lathe([[ball * 0.5, -0.03], [ball * 0.6, ball * 0.4], [ball, ball * 1.1], [ball * 0.66, ball * 1.8], [0, ball * 2.7]], b.lod(8, 5), "#d9a441", { y, z }), 60);

  const sign = out * 0.21;
  b.lathe([[sign * 1.14, 0.129], [sign * 1.14, 0.134], [0, 0.134]], b.lod(16, 10), "#5f8582", { z: out * 0.86 - sign });
  taiji(b, sign, { y: 0.136, z: out * 0.86 - sign });
  // Mây cuộn ôm chân đài, càng lên cỡ càng dày.
  const clouds: readonly (readonly [number, number])[] = [[0.72, 0.62], [-0.72, 0.62], [1.45, 0.72], [-1.45, 0.72], [2.25, 0.66], [-2.25, 0.66]];
  for (const [a, cw] of clouds.slice(0, by(size, 2, 4, 6))) {
    const [x, cz] = around(a, out * by(size, 0.84, 0.82, 0.78));
    const s = cw * by(size, 0.86, 1, 1.15);
    if (b.fine) cloudScroll(b, s, { x, y: 0.12, z: cz, ry: a * 0.55 });
    else b.box(s * 0.96, s * 0.38, s * 0.22, "#c4d0cc", { x, y: 0.12, z: cz, ry: a * 0.55 }, { top: [0.36, 0.8] });
  }
  if (size === 1) return tree(b, style, { x: -out * 0.66, y: 0.12, z: -out * 0.5, s: 0.6 });
  for (const k of SIDES) {
    b.at({ x: k * out * 0.74, y: 0.13, z: -out * by(size, 0, 0.44, 0.34), s: by(size, 1, 0.9, 1.1) }, () => {
      b.lathe([[0.26, 0], [0.24, 0.1]], 8, style.stone);
      b.lathe([[0.17, 0.1], [0.17, 0.5]], 8, style.wall, {}, "none");
      if (b.fine) for (let i = 0; i < 8; i++) {
        const [x, pz] = around(((i + 0.5) * Math.PI) / 4, 0.2);
        b.tube([[x, 0.1, pz], [x, 0.5, pz]], 0.018, 3, style.pillar, false);
      }
      spire(b, 0.34, 8, 0.28, style, { y: 0.5 }, { detail: size === 3 ? "rich" : "mid", finial: 0.18, tile: 0.2 });
    });
  }
};

/** Nga Mi: đóa sen khổng lồ nở trên đài, các lầu hồng mảnh mai mọc lên từ nhụy, hai dải lụa ngắn buông trước cửa. */
const lotusTowers: Shape = (b, style, size) => {
  const out = by(size, 1.02, 1.24, 1.42);
  slab(b, blossom(out, 8, b.lod(5, 2)), 0, 0.1, style.stoneDark, style.stone);
  const z = by(size, -0.06, -0.14, -0.18);
  const r = out * by(size, 0.92, 0.9, 0.9);
  lotus(b, r, b.lod(12, 8), 1, 0.52, { y: 0.07, z }, "~#cf5f7c", "~#f2a9b4");
  const floorY = by(size, 0.26, 0.32, 0.36);
  b.lathe([[r * 0.4, 0.09], [r * 0.6, floorY], [0, floorY + 0.01]], b.lod(14, 8), [style.pillar, "#f0e3d4"], { z });
  flight(b, 0.3, floorY - 0.08, by(size, 0.36, 0.42, 0.46), style, { y: 0.09, z: z + r * 0.64 });

  const tower = (x: number, tz: number, tr: number, tiers: number, storey: number, rich: boolean): number =>
    pagoda(b, tr, tiers, 6, storey, style, { x, y: floorY, z: z + tz }, { detail: rich ? "rich" : "mid", taper: 0.86, eave: 1.3, roofPitch: 1.15, finial: tr * 0.9, tile: tr * 0.56 });
  const main = by(size, [0, 0, 0.36, 3, 0.42], [-0.2, -0.16, 0.39, 4, 0.46], [0, -0.3, 0.42, 5, 0.5]) as [number, number, number, number, number];
  tower(...main, true);
  /** Hai dải lụa ngắn buông dưới diềm mái tầng trệt, hai bên cửa. */
  const silks = (x: number, tz: number, tr: number, storey: number): void => {
    const [drop, half, front] = [storey * 0.62, b.lod(0.04, 0.05), z + tz + tr * 1.16];
    for (const k of SIDES) {
      const cx = x + k * tr * 0.52;
      const row = (t: number): readonly [P, P] => {
        const [w, y, pz] = [half * (1 - t * 0.25), floorY + storey * 0.98 - drop * t, front + Math.sin(t * 4) * 0.03 + t * 0.05];
        return [[cx - w + k * t * 0.03, y, pz], [cx + w + k * t * 0.03, y - (t === 1 ? 0.04 : 0), pz]];
      };
      b.sheet((b.fine ? [0, 0.35, 0.7, 1] : [0, 1]).map(row), C.blossom, C.paper);
    }
  };
  silks(main[0], main[1], main[2], main[4]);
  if (size === 2) {
    tower(0.5, 0.2, 0.25, 2, 0.36, false);
    lotus(b, 0.2, b.lod(8, 5), 1, 0.9, { x: -0.56, y: 0.1, z: out * 0.72 });
  } else if (size === 3) {
    for (const k of SIDES) {
      tower(k * 0.62, 0.16, 0.27, k > 0 ? 3 : 2, 0.38, false);
      lotus(b, 0.2, b.lod(8, 5), 1, 0.9, { x: k * 0.6, y: 0.1, z: out * 0.74 });
    }
  }
  for (const [x, tz] of by<readonly P2[]>(size, [[-0.82, 0.24]], [[-0.98, 0.2], [0.9, -0.56]], [[-1.14, 0.1], [1.1, -0.66], [-0.86, -0.92]])) tree(b, style, { x, y: 0.09, z: tz, s: by(size, 0.62, 0.7, 0.8) });
};

/** Hoa Sơn: điện mái dốc đứng cheo leo trên vách đá, tháp kim trên trụ đá phụ, cự kiếm cắm trước núi, tùng bám vách. */
const swordPeak: Shape = (b, style, size) => {
  const tone = { cliff: "#6f7d8b", lip: "#6b8a73", top: "#6b8a73", rough: 0.3 } as const;
  const w = by(size, 2.0, 2.4, 2.66);
  const y = by(size, 0.2, 0.24, 0.28);
  terrace(b, outline(b, w * b.lod(1, 0.98), w * 0.94, b.lod(12, 9), 2.3, 0.07), 0, y, { ...tone, spread: 0.12, bands: 1 });
  const rise = by(size, 0.5, 0.74, 0.98);
  const top = y + rise;
  const cz = -w * 0.15;
  const cw = by(size, 1.14, 1.3, 1.5);
  terrace(b, outline(b, cw, cw * 0.84, b.lod(11, 8), 2.6, 0.07, [0, cz]), y - 0.02, top, { ...tone, spread: 0.24, bands: b.lod(3, 2), top: style.stone });
  flight(b, w * 0.13, rise, rise * 0.95, style, { y, z: cz + cw * 0.38 });
  hall(b, by(size, 0.94, 1.02, 1.12), by(size, 0.74, 0.8, 0.88), style, { y: top, z: cz }, {
    base: 0.05, tiers: size, columns: b.lod(4, 2), detail: "rich", eave: 0.26, shrink: 0.78, crest: true, pitch: by(size, 1.1, 1.25, 1.4), tile: 0.16, storeys: by(size, [0.42], [0.42, 0.3], [0.44, 0.32, 0.28]),
  });

  // Trụ đá phụ, mỗi trụ một tháp kim.
  const pillars = by<readonly (readonly [number, number, number, number])[]>(size, [], [[0.9, -0.52, 0.42, 0.56]], [[1.02, -0.5, 0.62, 0.8], [-1.0, -0.66, 0.36, 0.6]]);
  for (const [x, z, ph, th] of pillars) {
    terrace(b, outline(b, 0.46, 0.46, 7, 2.4, 0.06, [x, z]), y - 0.02, y + ph, { ...tone, spread: 0.12, bands: 2 });
    b.at({ x, y: y + ph, z }, () => {
      b.box(0.26, th, 0.26, style.wall, {}, { top: 0.84 });
      if (b.fine) b.box(0.27, 0.04, 0.27, style.pillar, { y: th * 0.5 });
      lattice(b, 0, th * 0.62, 0.09, 0.13, 0.118, style, b.fine);
      spire(b, 0.29, 4, 0.62, style, { y: th - 0.02 }, { detail: size === 3 ? "rich" : "mid", finial: 0.22, tile: 0.12, horn: 0.2 });
    });
  }

  // Cự kiếm cắm trên gò đá, nhìn từ xa là biết kiếm phái.
  const swords = by<readonly (readonly [number, number, number, number])[]>(size, [[0.66, 0.4, 1.66, -0.1]], [[-0.86, 0.44, 1.9, 0.1], [0.86, 0.58, 1.3, -0.12]], [[-0.92, 0.5, 2.45, 0.08], [1.0, 0.6, 1.75, -0.12]]);
  for (const [x, z, h, tilt] of swords) {
    b.rock(h * 0.16, h * 0.13, tone.cliff, { x, y: y - 0.02, z }, { sides: 6, top: tone.top });
    greatSword(b, h, style, { x, y: y + 0.06, z, rz: tilt });
  }
  const front = w * 0.37;
  gate(b, w * 0.34, by(size, 0.44, 0.54, 0.64), style, { y, z: front });
  wall(b, [[-w * 0.4, w * 0.27], [-w * 0.14, front]], by(size, 0.16, 0.2, 0.22), 0.07, style, y, true);
  wall(b, [[w * 0.14, front], [w * 0.4, w * 0.27]], by(size, 0.16, 0.2, 0.22), 0.07, style, y, true);
  if (size === 3) {
    // Thác đổ từ đỉnh xuống bên trái điện.
    const fall = (t: number): P => [-0.5 - t * 0.1, top + 0.02 - t * rise, cz + cw * (0.3 + t * 0.24)];
    b.sheet([0, 0.35, 0.7, 1].map((t) => [[fall(t)[0] - 0.09 - t * 0.03, fall(t)[1], fall(t)[2]], [fall(t)[0] + 0.09 + t * 0.03, fall(t)[1], fall(t)[2] + 0.03]]), "#dcebf0", "#9dc0d0");
  }
  const pines: readonly (readonly [number, number, number])[] = [[-0.34, 0.1, 0.66], [0.38, -0.02, 0.52], [0.16, -0.43, 0.6], [-0.42, -0.06, 0.56]];
  for (const [x, z, s] of pines.slice(0, by(size, 2, 3, 4))) tree(b, style, { x: x * w, y: y - 0.02, z: z * w, s: s * by(size, 1, 1.05, 1.2) });
};

/** Hàng rào cọc tre vót nhọn cao thấp so le, chạy theo đường gấp khúc. */
function pickets(b: Sculpt, line: readonly P2[], h: number, y: number): void {
  const tones = [C.bamboo, mix(C.bamboo, C.straw, 0.5), C.bambooDark];
  const gap = b.lod(0.095, 0.3);
  for (let i = 1; i < line.length; i++) {
    const [a, c] = [line[i - 1]!, line[i]!];
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const count = Math.max(1, Math.round(length / gap));
    b.at({ x: a[0], y, z: a[1], ry: -Math.atan2(c[1] - a[1], c[0] - a[0]) }, () => {
      for (let j = 0; j < count; j++) {
        const [x0, x1] = [(j / count) * length, ((j + 0.94) / count) * length];
        const top = h * b.range(0.88, 1.16);
        b.flap([[x0, 0, 0], [x1, 0, 0], [x1, top, 0], [(x0 + x1) / 2, top + 0.09, 0], [x0, top, 0]], tones[(j * 2 + i) % 3]!);
      }
      if (b.fine) b.box(length, 0.03, 0.045, C.woodDark, { x: length / 2, y: h * 0.6 }, { under: true });
    });
  }
}

/** Cái Bang: trại tròn rào tre, lều tranh mái cao ngất đội hồ lô, lều con vây quanh, vạc cháo giữa sân, chòi canh bằng tre. */
const beggarCamp: Shape = (b, style, size) => {
  const r = by(size, 1.05, 1.26, 1.42);
  const y = 0.1;
  // Trúc vẽ trước tiên để hai mức chi tiết bốc cùng số ngẫu nhiên, khóm trúc mới trùng nhau.
  const grove = by<readonly P2[]>(size, [[-0.62, -0.5]], [[-0.84, -0.5], [0.86, -0.44]], [[1.02, -0.5], [0.86, -0.82]]);
  for (const [x, gz] of grove) sectTree(b, style, { x, y, z: gz, s: by(size, 1, 1.15, 1.1) });
  terrace(b, outline(b, r * 2, r * 1.94, b.lod(14, 10), 2.1, 0.05), 0, y, { spread: 0.05, cliff: "#8d6d45", lip: "#a98553", top: "#b8975f", bands: 1, rough: 0 });
  const posts = b.lod(13, 9);
  pickets(b, Array.from({ length: posts }, (_, i) => around(lerp(0.36, Math.PI * 2 - 0.36, i / (posts - 1)), r * 0.93)), by(size, 0.2, 0.24, 0.28), y);

  /** Lều tròn: vách đất, mái tranh chóp nhọn. */
  const hut = (x: number, z: number, hr: number, h: number, steep: number): void => {
    b.at({ x, y, z }, () => {
      b.lathe([[hr * 0.72, 0], [hr * 0.7, h + 0.06]], b.lod(8, 6), (_, side) => (side === 0 ? style.door : side % 2 ? style.wall : style.wallDark), {}, "none");
      if (b.fine) spire(b, hr * 1.04, 8, hr * steep, style, { y: h }, { detail: "rich" });
      else b.lathe([[0, h], [hr * 1.06, h - 0.05], [hr * 0.68, h + hr * steep * 0.62], [0, h + hr * steep * 1.14]], 7, [style.roofAlt, style.roof, style.roof]);
    });
  };
  const z = by(size, -0.24, -0.3, -0.34);
  const [w, d, h] = by<[number, number, number]>(size, [1.16, 0.84, 0.3], [1.36, 1.0, 0.36], [1.54, 1.12, 0.42]);
  const pitch = by(size, 0.86, 0.92, 0.98);
  b.at({ y, z }, () => {
    b.box(w * 0.84, h + 0.04, d * 0.76, style.wall);
    panel(b, 0, 0, 0.26, h * 0.86, d * 0.38 + 0.008, style.door);
    for (const k of SIDES) panel(b, k * w * 0.27, h * 0.3, 0.18, h * 0.42, d * 0.38 + 0.008, style.window);
    for (let i = 0; i < 4; i++) b.tube([[lerp(-w * 0.48, w * 0.48, i / 3), 0, d * 0.5], [lerp(-w * 0.46, w * 0.46, i / 3), h + 0.06, d * 0.48]], 0.034, b.lod(5, 3), i % 2 ? style.pillar : C.bamboo, false);
    roof(b, w * 1.18, d * 1.26, style, { y: h }, { detail: "rich", pitch, crest: true });
    gourd(b, by(size, 0.36, 0.5, 0.66), { y: h + d * 1.26 * pitch + 0.02 });
  });
  if (size === 1) hut(0.66, 0.24, 0.27, 0.2, 1);
  else {
    hut(r * 0.64, by(size, 0, 0.2, 0.16), 0.32, 0.22, 1.05);
    hut(-r * 0.66, by(size, 0, 0.24, 0.18), 0.29, 0.2, 1);
  }
  const pot = by(size, 0.17, 0.2, 0.25);
  const hearth: At = { x: by(size, -0.34, -0.2, -0.24), y, z: r * 0.6 };
  if (b.fine) cauldron(b, pot, hearth);
  else b.lathe([[pot * 0.3, 0], [pot * 0.5, pot * 0.5], [pot * 1.05, pot * 1.05], [pot * 0.9, pot * 1.05], [0, pot]], 7, [C.fire, C.coal, C.coal, C.paper], hearth);
  if (size === 3) {
    // Chòi canh bằng tre, cao hơn cả mái nhà chính.
    b.at({ x: -0.98, y, z: -0.56, ry: 0.3 }, () => {
      for (const x of SIDES) for (const k of SIDES) b.tube([[x * 0.24, 0, k * 0.24], [x * 0.15, 1.9, k * 0.15]], 0.034, b.lod(5, 3), C.bamboo, false);
      for (const k of SIDES) b.tube([[k * 0.22, 0.2, 0.22], [-k * 0.18, 1.3, 0.18]], 0.018, 3, C.bambooDark, false);
      b.box(0.5, 0.05, 0.5, C.woodLight, { y: 1.34 }, { under: true });
      b.box(0.46, 0.16, 0.46, style.wall, { y: 1.39 });
      spire(b, 0.42, 4, 0.36, style, { y: 1.84 }, { detail: "rich" });
    });
  }
  banner(b, by(size, 1.25, 1.55, 1.5), style, { x: by(size, -0.78, 0.72, 0.54), y, z: r * by(size, 0.3, 0.5, 0.7) }, 1);
};

/** Đường Môn: bốn dãy nhà thấp tím than quây kín sân trong, rừng trúc mọc giữa sân, đèn xanh ngoài cổng, vọng lâu khi đã lớn. */
const darkCourt: Shape = (b, style, size) => {
  const w = by(size, 2.1, 2.5, 2.76);
  const d = w * 0.96;
  const y = by(size, 0.1, 0.14, 0.18);
  b.box(w, y, d, style.stoneDark, {}, { bevel: 0.08, topPaint: style.stone });
  const t = by(size, 0.5, 0.56, 0.6);
  const h = by(size, 0.28, 0.31, 0.34);
  const [ix, iz] = [w / 2 - t * 0.62, d / 2 - t * 0.62];
  /** Một dãy nhà dài `length`, mặt tường ngoài quay về +z. */
  const wing = (length: number, at: At, rich: boolean, tall = h): void =>
    b.at(at, () => {
      b.box(length, tall, t * 0.8, style.wall);
      if (b.fine) b.box(length * 1.01, tall * 0.24, t * 0.83, style.stoneDark);
      const bays = Math.max(2, Math.round(length / 0.46));
      if (rich && b.fine) for (let i = 0; i < bays; i++) lattice(b, lerp(-length / 2, length / 2, (i + 0.5) / bays), tall * 0.34, 0.2, tall * 0.5, t * 0.4, style, b.fine);
      roof(b, length + t * 0.4, t * 1.32, style, { y: tall - 0.02 }, { detail: rich ? "rich" : "mid", pitch: 0.46, tile: by(size, 0.26, 0.24, 0.2), horn: 0.06 });
    });
  for (const k of SIDES) wing(d - t * 1.2, { x: k * ix, y, ry: (k * Math.PI) / 2 }, true);
  wing(w - t * 0.5, { y, z: -iz, ry: Math.PI }, false, h * 1.2);
  const half = w / 2 - 0.34;
  for (const k of SIDES) wing(half - 0.14, { x: k * (0.3 + half / 2), y, z: iz }, true, h * 0.94);
  // Cổng hẹp và tối, mái riêng nhô lên, hai đèn xanh.
  b.at({ y, z: iz + 0.03 }, () => {
    const gh = h * 1.35;
    b.box(0.56, gh, t * 0.7, style.stoneDark, {}, { top: 0.95 });
    panel(b, 0, 0, 0.26, gh * 0.74, t * 0.36, style.door);
    roof(b, 0.82, t * 1.3, style, { y: gh }, { detail: "rich", pitch: 0.6, tile: 0.2, gable: true });
    for (const k of SIDES) hangingLamp(b, 0.06, { x: k * 0.32, y: gh, z: t * 0.66 }, style.window, style.ridge);
  });
  // Bốn góc là chòi vuông chóp nhọn, nóc cắm chùm ống tiêu.
  for (const x of SIDES) {
    for (const z of SIDES) {
      if (size === 1 && z > 0) continue;
      const tall = h * by(size, 1.5, 1.6, z < 0 ? 2.5 : 1.7);
      b.at({ x: x * (ix + 0.02), y, z: z * (iz + 0.02) }, () => {
        b.box(t * 0.86, tall, t * 0.86, style.wallDark, {}, { top: 0.9 });
        lattice(b, 0, tall * 0.62, 0.2, tall * 0.26, t * 0.4, style, b.fine);
        if (!b.fine) return b.box(t * 1.56, t * 0.62, t * 1.56, style.roof, { y: tall - 0.03 }, { top: 0.04, under: true });
        spire(b, t * 0.78, 4, t * 0.5, style, { y: tall - 0.01 }, { detail: size === 3 && z < 0 ? "rich" : "mid", finial: 0.16, tile: 0.2 });
      });
    }
  }
  // Rừng trúc giữa sân.
  const [gx, gz] = [ix - t * 0.5, iz - t * 0.5];
  const grove = by<readonly P2[]>(size, [[-0.5, 0.2], [0.5, -0.1], [0, -0.6], [0.1, 0.5]], [[-0.6, 0.3], [0.6, 0.1], [0, -0.1], [-0.3, -0.7], [0.5, -0.7]], [[-0.7, 0.4], [0.7, 0.3], [-0.1, 0.1], [-0.6, -0.5], [0.6, -0.5], [0.2, 0.7]]);
  for (const [x, z] of grove) thicket(b, b.lod(4, 2), { x: x * gx, y, z: z * gz, s: by(size, 0.86, 1, 1.14) });
  if (size < 3) return;
  // Vọng lâu hai tầng trên dãy sau, đèn hiệu xanh trên đỉnh.
  b.at({ y, z: -iz + 0.02 }, () => {
    b.box(0.78, 1.16, 0.56, style.wall, {}, { top: 0.84 });
    b.box(0.82, 0.42, 0.6, style.stoneDark, {}, { top: 0.95 });
    for (const k of [-0.2, 0, 0.2]) lattice(b, k, 0.84, 0.13, 0.22, 0.25, style, b.fine);
    const top = 1.14 + roof(b, 1.16, 0.9, style, { y: 1.14 }, { detail: "rich", pitch: 0.62, tile: 0.2, gable: true });
    b.lathe([[0.03, top - 0.03], [0.1, top + 0.08], [0.08, top + 0.2], [0, top + 0.34]], b.lod(6, 4), style.window);
  });
};

/** Minh Giáo: thành đá đen ba bậc, sừng nhọn vây quanh, thánh hỏa rực trên nóc điện. */
const flameFortress: Shape = (b, style, size) => {
  const w = by(size, 2.0, 2.36, 2.6);
  const dark = "#4d4340";
  const layer = (lw: number, y0: number, y1: number, z: number): void => {
    b.box(lw, y1 - y0, lw * 0.9, dark, { y: y0, z }, { top: 0.88, bevel: lw * 0.16, topPaint: style.stone });
    b.box(lw * 0.9, 0.05, lw * 0.81, style.edge, { y: y1 - 0.05, z }, { bevel: lw * 0.145, topPaint: style.stone });
  };
  const h0 = by(size, 0.28, 0.32, 0.36);
  const h1 = h0 + by(size, 0.3, 0.42, 0.5);
  layer(w, 0, h0, 0);
  layer(w * 0.62, h0 - 0.01, h1, -w * 0.1);
  flight(b, w * 0.18, h0, 0.32, style, { z: w * 0.41 });
  flight(b, w * 0.15, h1 - h0, (h1 - h0) * 0.85, style, { y: h0, z: w * 0.165 });

  // Sừng cong vây quanh thành.
  const tall = by(size, 0.74, 1.0, 1.36);
  const spikes = by<readonly P2[]>(size, [[0.78, 1], [2.36, 0.94]], [[0.78, 1], [1.5, 0.84], [2.36, 1.05]], [[0.78, 1], [1.3, 0.8], [1.82, 0.9], [2.4, 1.1]]);
  for (const [a, k] of spikes) for (const s of SIDES) {
    const [x, z] = around(a * s, w * 0.5);
    const [hz, y0, h, r] = [z * 0.88, h0 - 0.06, tall * k, by(size, 0.1, 0.11, 0.12)];
    const at = (k: number, t: number): P => [x * k, y0 + h * t, hz * k];
    if (b.fine) b.smooth(() => b.tube([at(1, 0), at(1.11, 0.3), at(1.12, 0.6), at(1.04, 0.84), at(0.9, 1)], [r, r * 0.8, r * 0.52, r * 0.27, 0], 6, [dark, dark, style.edge], false), 70);
    else b.tube([at(1, 0), at(1.11, 0.45), at(1.1, 0.66), at(0.9, 1)], [r, r * 0.74, r * 0.48, 0], 3, [dark, dark, style.edge], false);
  }
  gate(b, w * 0.36, by(size, 0.48, 0.58, 0.7), style, { y: h0, z: w * 0.36 }, size === 3);
  for (const s of SIDES) wall(b, [[s * w * 0.15, w * 0.36], [s * w * 0.36, w * 0.3]], 0.16, 0.06, style, h0);

  const z = -w * 0.12;
  const ow = by(size, 0.94, 1.1, 1.26);
  const top = h1 + hall(b, ow, ow * 0.74, style, { y: h1, z }, { base: 0.06, tiers: by(size, 1, 2, 2), columns: b.lod(4, 2), detail: "rich", tile: by(size, 0.16, 0.18, 0.2), pitch: by(size, 0.74, 0.8, 0.95), storeys: [0.32, 0.26] });
  // Thánh hỏa trên chậu đồng ở nóc.
  const fire = by(size, 0.17, 0.22, 0.28);
  b.lathe([[0.05, -0.08], [fire * 0.95, 0.08], [fire * 0.8, 0.08]], b.lod(7, 5), style.edge, { y: top, z });
  flame(b, fire, fire * 3, { y: top + 0.05, z }, 3);
  for (const k of SIDES) {
    const [r, h, at] = [by(size, 0.12, 0.14, 0.16), by(size, 0.34, 0.42, 0.5), { x: k * w * 0.24, y: h0, z: w * 0.24 }];
    if (b.fine) brazier(b, r, h, style, at);
    else {
      b.lathe([[r * 0.6, 0], [r, h], [r * 0.5, h]], 5, [style.stoneDark, C.coal], at);
      flame(b, r * 1.05, r * 2.6, { ...at, y: h0 + h * 0.96 }, 1);
    }
  }
  if (size === 1) return;
  for (const k of SIDES) {
    // Tháp nhọn hai bên.
    b.at({ x: k * w * 0.335, y: h0 - 0.01, z: -w * 0.1 }, () => {
      const th = by(size, 0, 0.56, 0.84);
      b.box(0.32, th, 0.32, style.wall, {}, { top: 0.84 });
      lattice(b, 0, th * 0.5, 0.1, 0.18, 0.145, style, b.fine);
      spire(b, 0.34, 4, 0.5, style, { y: th - 0.01 }, { detail: size === 3 ? "rich" : "mid", tile: 0.16, finial: size === 3 ? 0 : 0.26 });
      if (size === 3) flame(b, 0.12, 0.4, { y: th + 0.44 }, b.lod(2, 1));
    });
    banner(b, by(size, 0, 0.86, 1.05), style, { x: k * w * 0.14, y: h1 - 0.02, z: w * 0.13 }, k);
  }
};

/** Mặc Gia: xưởng gỗ nhiều sàn phẳng xếp lệch, guồng nước một bên, cần cẩu trên nóc, bánh răng đồng lộ ra mặt trước. */
const gearWorks: Shape = (b, style, size) => {
  const w = by(size, 2.06, 2.5, 2.8);
  const y = by(size, 0.14, 0.18, 0.22);
  b.box(w, y, w * 0.9, style.stoneDark, {}, { top: 0.97, topPaint: style.stone });
  const edge = w * 0.45;
  for (const s of SIDES) wall(b, [[s * w * 0.15, edge * 0.86], [s * w * 0.46, edge * 0.86]], by(size, 0.18, 0.22, 0.25), 0.08, style, y, true);
  flight(b, w * 0.2, y, 0.2, style, { z: edge - 0.01 });

  /** Một khối xưởng: thân gỗ và sàn mái. Trả về độ cao mặt sàn. */
  const block = (bw: number, bd: number, h: number, at: At, columns: number): number => {
    room(b, bw * 0.9, h + 0.02, bd * 0.84, style, at, { columns, door: columns > 0, detail: "rich", sideWindows: true });
    roof(b, bw * 1.04, bd * 1.04, style, { ...at, y: (at.y ?? 0) + h }, { detail: "rich" });
    return (at.y ?? 0) + h + Math.min(bw, bd) * 1.04 * 0.06;
  };
  const z = -w * 0.06;
  const bw = by(size, 1.3, 1.56, 1.76);
  const x = -w * 0.06;
  const h = by(size, 0.42, 0.46, 0.5);
  const deck = block(bw, bw * 0.68, h, { x, y, z }, 4);
  // Tầng trên xếp lệch về bên trái, mỗi cỡ thêm một tầng.
  const x2 = x - bw * 0.16;
  const deck2 = block(bw * 0.58, bw * 0.48, by(size, 0.34, 0.4, 0.44), { x: x2, y: deck, z: z - 0.06 }, 0);
  const deck3 = size === 1 ? deck2 : block(bw * 0.4, bw * 0.36, by(size, 0, 0.34, 0.4), { x: x2 - 0.04, y: deck2, z: z - 0.08 }, 0);
  const crown = size === 3 ? block(bw * 0.26, bw * 0.26, 0.36, { x: x2 - 0.04, y: deck3, z: z - 0.08 }, 0) : deck3;
  // Ống khói bọc đồng và cột tín hiệu trên nóc.
  b.lathe([[0.07, 0], [0.06, 0.3], [0.09, 0.31], [0.09, 0.38]], b.lod(7, 4), [style.ridge, style.edge, style.edge], { x: x2 - 0.06, y: crown - 0.02, z: z - 0.1 });

  // Cụm bánh răng trước tầng hai.
  const face = z - 0.06 + bw * 0.48 * 0.44;
  const big = by(size, 0.22, 0.28, 0.34);
  gear(b, big, 0.07, 10, { x: x2 + bw * 0.22, y: deck + big * 0.92, z: face + 0.06 }, style.edge);
  gear(b, big * 0.58, 0.06, 7, { x: x2 + bw * 0.22 - big * 1.44, y: deck + big * 0.66, z: face + 0.06, rz: 0.25 }, "#b07a34");

  // Cần cẩu trên sàn chính, vươn ra bên phải.
  hoist(b, by(size, 0.8, 1.12, 1.4), style, { x: x + bw * 0.26, y: deck, z: z - 0.08, ry: -0.35 });

  // Guồng nước lớn bên hông phải và máng nước.
  const wheel = by(size, 0.42, 0.54, 0.66);
  const wx = w / 2 - 0.16;
  b.box(0.42, 0.03, wheel * 1.9, "#7fa9ab", { x: wx, y: y - 0.012, z: z + 0.1 });
  waterWheel(b, wheel, 0.2, { x: wx, y: y + wheel * 0.96, z: z + 0.1 });
  b.box(0.16, 0.06, w * 0.4, style.pillar, { x: wx, y: y + wheel * 1.98, z: z - w * 0.14 }, { under: true, topPaint: "#9cc6c6" });
  b.tube([[wx, y, z - w * 0.3], [wx, y + wheel * 2, z - w * 0.3]], 0.035, 4, style.pillar, false);

  if (b.fine) for (const k of by<readonly (-1 | 1)[]>(size, [-1], SIDES, SIDES)) guardian(b, style, by(size, 0.5, 0.56, 0.62), { x: k * w * 0.2, y, z: w * 0.3 });
  if (size > 1) banner(b, by(size, 0, 0.9, 1.1), style, { x: -w * 0.42, y, z: w * 0.26 }, -1);
  tree(b, style, { x: -w * 0.42, y: y - 0.01, z: -w * 0.34, s: by(size, 0.66, 0.76, 0.9) });
};

const shapes: Record<SectId, Shape> = {
  thieu_lam: monastery,
  vo_dang: skyAltar,
  nga_mi: lotusTowers,
  hoa_son: swordPeak,
  cai_bang: beggarCamp,
  duong_mon: darkCourt,
  minh_giao: flameFortress,
  mac_gia: gearWorks,
};

export function stronghold(b: Sculpt, sect: SectId, size: Size): void {
  shapes[sect](b, styles[sect], size);
}
