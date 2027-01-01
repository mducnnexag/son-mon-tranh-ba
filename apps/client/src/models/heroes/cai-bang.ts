import { C } from "../palette.ts";
import { type At, lerp, mix, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  arm, atHead, band, belt, bend, bun as hairBun, chinBeard, face, hair, lapels, leg, lock, makeHead, panel, patch, physique, type Physique, ribbon, skirt, strap, torso, whiskers, type Head,
} from "./parts.ts";
import { aimed, bamboo, chest, hairline, into, mustache, shell, slope, stand, toes } from "./tools.ts";

const OLIVE = "#8d8a3a";
const OLIVE_DARK = "#6c692c";
const BRICK = "#a5502f";
const CLOTH = "#c9ad72";
const PATCH = "#5f7f74";
const GOURD = "#c9752c";
const GOURD_DARK = "#9c5220";

// ───────────── Đạo cụ ─────────────

/** Hồ lô đứng, đáy ở gốc, cao 0,6. Miệng mở ở đầu trên. */
function gourd(b: Sculpt, at: At, paint: Paint = GOURD): void {
  b.at(at, () => {
    const full: P2[] = [
      [0, 0], [0.13, 0.02], [0.188, 0.11], [0.165, 0.21], [0.088, 0.3], [0.118, 0.36], [0.108, 0.435], [0.036, 0.52],
    ];
    const lean: P2[] = [[0, 0.005], [0.172, 0.04], [0.201, 0.14], [0.094, 0.3], [0.127, 0.39], [0.036, 0.52]];
    b.smooth(() => b.lathe(b.fine ? full : lean, b.lod(10, 6), paint, {}, "none"), 70);
    b.lathe([[0.034, 0.515], [0.05, 0.56], [0.048, 0.59], [0.02, 0.58]], b.lod(7, 4), C.woodDark, {}, "top");
    if (!b.fine) return;
    // Dây buộc ngang eo và hai dải rủ.
    b.lathe([[0.1, 0.276], [0.108, 0.3], [0.096, 0.322]], 9, BRICK, {}, "none");
    b.at({ z: 0.105, y: 0.3 }, () => {
      b.lathe([[0, -0.03], [0.03, 0], [0, 0.03]], 5, BRICK);
      for (const k of [-1, 1]) b.flap([[k * 0.004, 0, 0.01], [k * 0.03, -0.13, 0.085], [k * 0.07, -0.12, 0.078], [k * 0.028, 0.004, 0.01]], BRICK);
    });
    b.face([[-0.012, 0.09, 0.192], [0.012, 0.09, 0.192], [0.012, 0.19, 0.185], [-0.012, 0.19, 0.185]], GOURD_DARK);
  });
}

/** Nón lá: đỉnh ở +y, lòng nón quay xuống. */
function leafHat(b: Sculpt, r: number, tall: number, at: At): void {
  b.at(at, () => {
    const sides = b.lod(16, 8);
    b.lathe(b.fine ? [[r, 0], [r * 0.99, 0.014], [r * 0.62, tall * 0.42], [r * 0.3, tall * 0.76], [0, tall]] : [[r * 1.05, 0], [0, tall * 1.1]], sides, (row, side) => (b.fine && row === 0 ? C.woodLight : (row + side) % 2 ? C.paper3 : "#e3d2a4"), {}, "none");
    b.lathe([[0, tall * 0.85], [r * b.lod(1, 1.05), 0]], sides, C.woodLight, {}, "none");
  });
}

/** Chồng xửng hấp bánh `count` tầng, đáy ở gốc. */
function steamers(b: Sculpt, count: number, at: At): void {
  b.at(at, () => {
    const r = 0.17;
    const tall = 0.105;
    if (!b.fine) {
      const top = count * tall;
      b.lathe([[r * 1.06, 0], [r * 1.06, top]], 7, C.woodLight, {}, "both");
      b.lathe([[0.13, 0], [0, 0.09]], 5, C.paper, { y: top, z: 0.05 }, "none");
      b.lathe([[0, 0], [r * 1.08, 0], [0, 0.075]], 7, [C.wood, C.straw], { x: -0.02, y: top + 0.065, z: -0.05, rx: -0.42, rz: 0.12 }, "none");
      return;
    }
    const sides = 11;
    for (let i = 0; i < count; i++) {
      // Tầng nào cũng lệch một chút cho ra vẻ sắp đổ mà không đổ.
      b.at({ x: i === 0 ? 0 : i % 2 ? 0.014 : -0.012, y: i * tall, z: i % 2 ? 0.008 : 0, ry: i * 0.5 }, () =>
        b.lathe([[r, 0], [r, 0.03], [r * 0.945, 0.036], [r * 0.945, 0.07], [r, 0.076], [r, tall - 0.003]], sides, (row) => (row === 2 ? C.straw : C.woodLight), {}, i ? "top" : "both"),
      );
    }
    // Nắp hé, bánh bao trắng lấp ló.
    b.at({ y: count * tall }, () => {
      for (const [x, z] of [[-0.075, 0.05], [0.07, 0.06], [0.005, 0.1], [0, -0.05]] as const) bun(b, { x, z, s: 1.05 });
      b.at({ x: -0.02, y: 0.065, z: -0.05, rx: -0.42, rz: 0.12 }, () => {
        b.lathe([[0, 0.002], [r * 1.02, 0], [r * 1.02, 0.024], [r * 0.5, 0.055], [0, 0.066]], sides, [C.wood, C.woodLight, C.straw, C.paper3]);
        b.tube([[-0.03, 0.05, 0], [-0.018, 0.09, 0], [0.018, 0.09, 0], [0.03, 0.05, 0]], 0.009, 4, C.woodDark, false);
      });
    });
  });
}

function bun(b: Sculpt, at: At): void {
  b.smooth(() => b.lathe(b.fine ? [[0.036, 0], [0.056, 0.02], [0.042, 0.052], [0, 0.066]] : [[0.05, 0], [0, 0.066]], b.lod(6, 4), C.paper, at, "none"), 80);
}

function bowl(b: Sculpt, at: At): void {
  b.at(at, () => {
    const sides = b.lod(9, 5);
    b.lathe(b.fine ? [[0.035, 0], [0.04, 0.014], [0.075, 0.045], [0.088, 0.075]] : [[0.035, 0], [0.088, 0.075]], sides, PATCH, {}, "none");
    b.lathe([[0.088, 0.075], [0.07, 0.066], [0, 0.084]], sides, [C.paper2, C.paper], {}, "none");
  });
}

/** Nồi cháo gang ba chân, miệng ở y = 0,36. */
function cauldron(b: Sculpt, at: At): void {
  b.at(at, () => {
    const sides = b.lod(14, 8);
    const profile: P2[] = b.fine
      ? [[0.1, 0.05], [0.225, 0.115], [0.265, 0.19], [0.262, 0.265], [0.235, 0.315]]
      : [[0, 0.05], [0.21, 0.1], [0.265, 0.2], [0.235, 0.315]];
    b.smooth(() => b.lathe(profile, sides, "#4b4a4d", {}, "none"), 60);
    b.lathe([[0.235, 0.315], [0.285, 0.33], [0.285, 0.358], [0.235, 0.358], [0.225, 0.325]], sides, [C.ironDark, C.iron, C.ironLight, C.ironDark], {}, "none");
    b.lathe([[0.232, 0.335], [0.12, 0.345], [0, 0.35]], sides, (band, side) => (band === 0 && side % 3 === 0 ? C.paper2 : C.paper));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      b.tube([[x * 0.15, 0.1, z * 0.15], [x * 0.225, 0.05, z * 0.225], [x * 0.23, 0, z * 0.23]], [0.03, 0.026, 0.02], b.lod(5, 4), C.ironDark);
    }
    if (!b.fine) return;
    for (const k of [-1, 1]) {
      b.tube([[k * 0.26, 0.24, 0.05], [k * 0.315, 0.262, 0.045], [k * 0.325, 0.265, 0], [k * 0.315, 0.262, -0.045], [k * 0.26, 0.24, -0.05]], 0.014, 5, C.ironDark);
    }
    // Lát hành và khoai nổi trên mặt cháo.
    for (const [x, z, c] of [[-0.1, 0.1, C.leaf], [0.13, 0.05, C.leaf], [0.02, -0.13, C.leaf], [-0.13, -0.05, C.straw], [0.08, 0.15, C.straw]] as const) b.lathe([[0.02, 0], [0.014, 0.008]], 5, c, { x, y: 0.345, z });
  });
}

/** Giá gùi của người bán rong: khung trúc, bao gạo, giỏ, cuộn vải, mái rơm. Gốc ở chỗ tựa lưng dưới, hàng ở phía -z. */
function packRack(b: Sculpt): void {
  for (const k of [-1, 1]) {
    bamboo(b, [k * 0.19, 0, 0], [k * 0.19, 0.98, 0], 0.017, 3);
    b.tube([[k * 0.19, 0, -0.27], [k * 0.19, 0.88, -0.27]], 0.015, b.lod(5, 3), C.bamboo);
  }
  for (const y of [0.03, 0.5]) b.box(0.42, 0.022, 0.31, C.woodLight, { y, z: -0.135 }, { under: true });
  const sack = (at: At, paint: Paint) =>
    b.at(at, () => {
      const profile: P2[] = b.fine ? [[0.11, 0], [0.16, 0.06], [0.155, 0.15], [0.085, 0.215], [0.04, 0.23]] : [[0.14, 0], [0.16, 0.12], [0, 0.25]];
      b.smooth(() => b.lathe(profile, b.lod(7, 5), paint, { sz: 0.78 }, "none"), 70);
      if (b.fine) b.lathe([[0.04, 0.228], [0.042, 0.246], [0.078, 0.285]], 7, [C.woodDark, paint], { sz: 0.8 });
    });
  sack({ x: -0.06, y: 0.052, z: -0.14, rz: 0.05 }, C.paper3);
  sack({ x: 0.09, y: 0.05, z: -0.15, rz: -0.12, s: 0.86, ry: 0.5 }, CLOTH);
  if (b.fine) b.plate([[-0.04, -0.05], [0.04, -0.045], [0.045, 0.04], [-0.035, 0.045]], 0.006, PATCH, { x: -0.07, y: 0.16, z: -0.27, rx: 0.1 });
  b.at({ x: -0.07, y: 0.522, z: -0.14 }, () => {
    b.lathe([[0.085, 0], [0.115, 0.06], [0.125, 0.13], [0.11, 0.13]], b.lod(9, 5), (band, side) => ((side + band) % 2 ? C.woodLight : C.straw));
    if (b.fine) for (const [x, y, z] of [[-0.048, 0.115, 0.02], [0.05, 0.12, 0.03], [0.005, 0.135, -0.045]] as const) bun(b, { x, y, z });
    else bun(b, { y: 0.11, s: 1.9 });
  });
  const roll = (x: number, y: number, paint: Paint) => {
    b.tube([[x, y, 0.01], [x, y, -0.29]], 0.05, b.lod(7, 4), paint);
    if (b.fine) b.tube([[x, y, 0.014], [x, y, -0.294]], 0.022, 5, C.paper2);
  };
  if (b.fine) {
    roll(0.12, 0.575, PATCH);
    roll(0.125, 0.67, BRICK);
  } else b.box(0.1, 0.2, 0.3, BRICK, { x: 0.12, y: 0.52, z: -0.14 });
  // Mái rơm nhỏ che hàng, mép so le.
  b.at({ y: 0.9, z: -0.13 }, () => {
    const n = b.lod(8, 3);
    for (const side of [1, -1]) {
      const x = (i: number): number => lerp(-0.27, 0.27, side > 0 ? i / n : 1 - i / n);
      const row = (k: number, y: (i: number) => number, z: number): P[] => Array.from({ length: n + 1 }, (_, i): P => [x(i) * k, y(i), side * z]);
      b.sheet([row(1, (i) => (i % 2 ? -0.035 : 0.01), 0.25), row(0.9, () => 0.16, 0)], C.straw, C.woodLight);
      if (b.fine) b.sheet([row(0.97, (i) => (i % 2 ? 0.115 : 0.07), 0.14), row(0.9, () => 0.175, 0.005)], "#e6c878", C.woodLight);
    }
    b.tube([[-0.27, 0.168, 0], [0.27, 0.168, 0]], 0.02, b.lod(5, 4), C.bambooDark);
  });
  if (b.fine) {
    b.smooth(() => b.lathe([[0.03, 0], [0.072, 0.035], [0.068, 0.085], [0.034, 0.118], [0.048, 0.155], [0.02, 0.2], [0.012, 0.235]], 7, GOURD, { x: 0.245, y: 0.16, z: -0.14 }), 70);
    b.tube([[0.2, 0.44, -0.14], [0.245, 0.4, -0.14]], 0.006, 3, C.woodDark, false);
    b.tube([[-0.215, 0.5, -0.1], [-0.235, 0.24, -0.1]], 0.01, 4, C.woodDark);
    b.lathe([[0, 0], [0.035, 0.012], [0.045, 0.035]], 8, C.woodLight, { x: -0.24, y: 0.2, z: -0.1, rz: 0.3 });
  }
}

// ───────────── Người ─────────────

/** Khăn vuông trùm đầu, chừa mái tóc trước trán, hai tai khăn thắt nút trên đỉnh trán. */
function kerchief(b: Sculpt, h: Head, paint: Paint): void {
  shell(b, h, { paint, edge: slope(0.84, 0.3), lift: 0.1 });
  const at = h.around(10, 0.9, 0.12);
  b.at({ x: at[0], y: at[1], z: at[2] }, () => {
    b.smooth(() => b.lathe([[0, -0.05], [0.055, 0], [0, 0.05]], b.lod(7, 4), paint), 90);
    for (const k of [-1, 1]) ribbon(b, [[0, 0, 0], [k * 0.12, 0.07, 0.03], [k * 0.22, 0.17, 0.01]], [0.05, 0.12, 0.05], paint, { back: mix(paint, C.ink, 0.2), soft: b.lod(2, 1) });
  });
}

/** Miếng vá vuông khâu mũi to, dán lên mặt trước thân. */
function mend(b: Sculpt, k: Physique, x: number, y: number, size: number, paint: Paint): void {
  if (!b.fine) return;
  patch(b, k.front, [[x - size, y - size * 0.9], [x + size * 0.9, y - size], [x + size, y + size * 0.85], [x - size * 0.85, y + size]], 0.006, paint);
  for (const [u, v] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) band(b, k.front, [[x + u * size * 0.75, y + v * size * 0.75, 0.003], [x + u * size * 1.25, y + v * size * 1.25, 0.003]], 0.009, C.ink);
}

function tieuBatY(b: Sculpt): void {
  const k = physique({ shoulder: 1.22, bulk: 1.12, belly: 0.12 });
  const skin = "~#e6ab7e";
  const h = makeHead({
    skin, jaw: 1.12, cheek: 1.15, age: 0.45, nose: { size: 1.15, wide: 1.25 }, blush: "~#d2704f",
    eyes: { open: 0.55, tilt: -2 }, brow: { paint: C.hair, thick: 1.5, tilt: 4, raise: 0.5 }, mouth: { smile: 1, wide: 1.25, teeth: true },
  });
  b.at({ s: 0.82 }, () => {
    const bare = { kind: "bare", paint: skin } as const;
    leg(b, k, 1, { foot: [0.1, 0, 0.02], pants: C.earth, boot: bare, skin, cut: 0.66, turn: 0.5, baggy: 1.2 });
    leg(b, k, -1, { foot: [-0.24, 0.13, 0.3], pants: C.earth, boot: bare, skin, cut: 0.66, turn: -0.5, tiptoe: -0.5, baggy: 1.2 });
    skirt(b, k, {
      paint: OLIVE, hem: 0.24, flare: b.lod(0.21, 0.19), folds: 9, ruffle: 0.022, wind: [-0.04, 0.03], lining: OLIVE_DARK,
      tone: (a, down) => (down > 0.75 ? ((Math.round(a / 20) % 3) ? OLIVE_DARK : undefined) : a > 60 && a < 100 ? PATCH : a > 250 && a < 290 && down > 0.3 ? CLOTH : undefined),
    });
    const sway = { lean: -0.24, tip: 0.2, twist: -0.12 };
    bend(b, k, sway, () => {
      torso(b, k, { paint: OLIVE, skin });
      chest(b, k, [[0.7, 0.075], [0.66, 0.07], [0.6, 0.056], [0.53, 0.04], [0.45, 0.02]], skin);
      for (const s of [-1, 1]) band(b, k.front, [[s * 0.084, 0.706, 0.018], [s * 0.08, 0.66, 0.018], [s * 0.066, 0.6, 0.018], [s * 0.05, 0.53, 0.017], [s * 0.026, 0.44, 0.015]], 0.014, OLIVE_DARK);
      mend(b, k, 0.112, 0.53, 0.024, CLOTH);
      belt(b, k, { paint: BRICK, tall: 0.05, knot: 28, tails: 0.2, wind: [0.05, 0.03] });
      // Miệng hồ lô kề môi, đáy chổng lên trời.
      const lip: P = [-0.112, 0.712, 0.17];
      const up: P = [0.82, -0.57, 0.1];
      const size = 1;
      const neck: P = [lip[0] - up[0] * 0.17, lip[1] - up[1] * 0.17, lip[2] - up[2] * 0.17];
      stand(b, [lip[0] - up[0] * 0.6 * size, lip[1] - up[1] * 0.6 * size, lip[2] - up[2] * 0.6 * size], up, [0, 0, 1], () => gourd(b, { s: size }));
      arm(b, k, -1, { hand: [neck[0] - 0.01, neck[1] - 0.06, neck[2] + 0.06], skin, elbow: [-1, -0.3, 0.3], sleeve: { paint: OLIVE, mouth: 0.085, reach: 0.66, lining: OLIVE_DARK }, hold: { kind: "open", palm: [0.1, 1, -0.3], fingers: [-0.3, 0.3, 1], curl: 0.7, spread: 0.4 } });
      arm(b, k, 1, { hand: into(k, sway, [0.37, 0.64, 0.12]), skin, sleeve: { paint: OLIVE, mouth: 0.085, reach: 0.66, lining: OLIVE_DARK }, hold: { kind: "grip", axis: [0.12, 1, 0.02] } });
      atHead(b, { turn: -0.2, nod: -0.1, tip: -0.12 }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.82, burn: 0.3, puff: b.lod(0.085, 0.125) });
        chinBeard(b, h, { paint: C.hair, length: 0.22, full: true });
        // Tóc rối tung về sau.
        const wild = [[-0.3, 0.75, -0.2, -0.3, 0.05, -0.25], [0.32, 0.7, -0.2, 0.3, -0.1, -0.25], [-0.2, 0.4, -0.4, -0.25, -0.4, -0.2], [0.2, 0.4, -0.4, 0.25, -0.42, -0.2], [0, 0.6, -0.45, 0.02, -0.5, -0.35]] as const;
        for (const [x, y, z, dx, dy, dz] of b.fine ? wild : [wild[0], wild[4]]) {
          lock(b, [[x, y, z], [x + dx * 0.55, y + dy * 0.35 + 0.06, z + dz * 0.6], [x + dx, y + dy, z + dz]], b.lod(0.14, 0.2), C.hair, { thick: 0.09, soft: 1, sides: b.lod(5, 3) });
        }
        hairBun(b, [0.06, 1.07, -0.12], 0.14, C.hair, { tilt: -0.3, ...(b.fine && { tie: BRICK }) });
      });
    });
    bamboo(b, [0.46, 0, 0.1], [0.3, 1.12, 0.14], 0.021, 5);
  });
}

function macThienLy(b: Sculpt): void {
  const k = physique({ shoulder: 0.98, bulk: 0.86 });
  const skin = C.skinDark;
  const robe = "#8f8064";
  const h = makeHead({
    skin, jaw: 0.86, cheek: 0.5, age: 0.85, nose: { size: 1.2, hook: 0.6 },
    eyes: { shut: "calm" }, brow: { paint: "#c9c2b4", thick: 1.3, tilt: -6, raise: 0.9, droop: 0.5 }, mouth: { smile: 0.4, wide: 0.9 },
  });
  const drop = 0.17;
  b.at({ s: 0.86 }, () => {
    b.at({ y: -drop }, () => {
      const straw = { kind: "shoe", paint: C.straw, sole: C.woodDark } as const;
      leg(b, k, 1, { foot: [0.13, drop, 0.13], pants: C.earth, boot: straw, skin, turn: 0.3 });
      leg(b, k, -1, { foot: [-0.12, drop + 0.02, -0.27], pants: C.earth, boot: straw, skin, knee: [-0.1, -1, 0.6], tiptoe: 1.1 });
      // Gót nhón cao lộ miệng ống quần; bản xa không có vành vải nên bịt bằng một cục nhỏ.
      if (!b.fine) b.lathe([[0, -0.045], [0.046, 0], [0, 0.045]], 4, C.straw, { x: -0.12, y: drop + 0.1, z: -0.27 }, "none");
      skirt(b, k, { paint: robe, hem: 0.24, flare: 0.165, folds: 7, lining: C.earth, tone: (a) => (a > 90 && a < 125 ? PATCH : undefined) });
      const crouch = { lean: 0.55, twist: 0.12, tip: 0.08 };
      bend(b, k, crouch, () => {
        torso(b, k, { paint: robe, skin });
        lapels(b, k, { paint: C.paper3, under: C.earth, width: 0.015 });
        belt(b, k, { paint: C.woodDark, tall: 0.04 });
        mend(b, k, -0.07, 0.5, 0.022, PATCH);
        strap(b, k, [[-40, 0.67], [-10, 0.57], [40, 0.48], [90, 0.45]], 0.022, C.woodDark);
        // Nón che lưng, gậy luồn chéo bên dưới.
        bamboo(b, [0.2, 0.34, -0.13], [-0.24, 0.86, -0.15], 0.016, 3);
        leafHat(b, 0.35, 0.16, { x: 0.02, y: 0.56, z: -0.13, rx: -1.45, rz: 0.1 });
        arm(b, k, -1, { hand: into(k, crouch, [-0.2, drop + 0.035, 0.33]), skin, sleeve: { paint: robe, mouth: 0.065, reach: 0.72 }, hold: { kind: "open", palm: [0, -1, 0], fingers: aimed(k, crouch, [0.1, -0.1, 1]), spread: 0.8, curl: 0.1 } });
        const ear: P = [0.165, 0.83, 0.05];
        arm(b, k, 1, { hand: ear, skin, elbow: [1, -0.1, 0.1], sleeve: { paint: robe, mouth: 0.065, reach: 0.72 }, hold: { kind: "open", palm: [-0.5, 0, 0.9], fingers: [-0.1, 1, 0.1], curl: 0.5, spread: 0.1 } });
        atHead(b, { nod: -0.42, tip: 0.22, turn: 0.1 }, () => {
          face(b, h);
          hair(b, h, { paint: C.hairGrey, front: 0.85, temple: 0.68, puff: b.lod(0.04, 0.064) });
          hairBun(b, [0, 0.98, -0.22], 0.12, C.hairGrey, { tilt: -0.5, ...(b.fine && { pin: C.bamboo }) });
          chinBeard(b, h, { paint: "#c9c2b4", length: 0.55, width: 0.7, sway: [0.04, 0.05] });
          if (b.fine) whiskers(b, h, { paint: "#c9c2b4", long: 1.3, droop: 0.8 });
        });
      });
    });
  });
}

function hoaTamNuong(b: Sculpt): void {
  const k = physique({ female: true, shoulder: 1.22, bulk: 1.3, belly: 0.25 });
  const skin = "~#ecb88b";
  const robe = "#b9975a";
  const h = makeHead({
    skin, jaw: 0.94, cheek: 1.6, age: 0.26, nose: { size: 0.72, wide: 1.05 }, blush: "~#dd8a68", lashes: true,
    eyes: { open: 0.95, look: 0.4, tilt: 4 }, brow: { paint: C.hair, thick: 0.75, tilt: 6, raise: 0.5 }, mouth: { smile: 0.6, smirk: 0.8, lips: "~#b5523f" },
  });
  b.at({ s: 0.78 }, () => {
    b.at({ z: -0.2 }, () => {
      toes(b, 0.08, 0.17, C.woodDark);
      skirt(b, k, { paint: robe, hem: 0.012, flare: 0.25, folds: 11, ruffle: 0.02, border: OLIVE_DARK, tone: (a, d) => (a > 205 && a < 240 && d > 0.3 && d < 0.8 ? PATCH : undefined) });
      bend(b, k, { lean: 0.1, twist: 0.1 }, () => {
        torso(b, k, { paint: robe, skin });
        lapels(b, k, { paint: BRICK, under: C.paper2 });
        // Tạp dề.
        panel(b, k, { angle: 0, width: 0.2, length: 0.32, paint: C.paper2, lining: C.paper3, border: BRICK, out: 0.1, spread: 1.15, lifted: 0.02, top: k.waist + 0.03 });
        belt(b, k, { paint: BRICK, tall: 0.05, knot: 165, tails: 0.16 });
        const low: P = [0.05, 0.47, 0.25];
        const high: P = [-0.1, 0.7, 0.2];
        arm(b, k, 1, { hand: low, skin, elbow: [1, -0.4, -0.3], sleeve: { paint: robe, mouth: 0.055, reach: 0.5, cuff: C.paper2 }, hold: { kind: "grip", axis: [-0.5, 1, -0.2] } });
        arm(b, k, -1, { hand: high, skin, elbow: [-1, -0.2, -0.2], sleeve: { paint: robe, mouth: 0.055, reach: 0.5, cuff: C.paper2 }, hold: { kind: "grip", axis: [-0.5, 1, -0.2] } });
        bamboo(b, [0.13, 0.3, 0.3], [-0.32, 1.1, 0.1], 0.021, 5);
        atHead(b, { turn: 0.12, nod: 0.02, tip: 0.08, s: 1.02 }, () => {
          face(b, h);
          hair(b, h, { paint: C.hair, front: 0.76, burn: 0.34, puff: b.lod(0.05, 0.077) });
          kerchief(b, h, BRICK);
        });
      });
    });
    cauldron(b, { z: 0.26 });
  });
}

function haBanThanh(b: Sculpt): void {
  const k = physique({ shoulder: 1.15, bulk: 1.2, belly: 0.85, waist: 0.4 });
  const skin = C.skin;
  const gold = "#cf9f43";
  const h = makeHead({
    skin, jaw: 1.18, cheek: 2, wide: 1.1, age: 0.3, nose: { size: 0.9, wide: 1.3 }, blush: "~#e39a78",
    eyes: { shut: "smile" }, brow: { paint: C.hair, thick: 0.9, tilt: -8, raise: 0.8 }, mouth: { smile: 1, wide: 1.25, open: 0.55 },
  });
  b.at({ s: 0.8 }, () => {
    toes(b, 0.1, 0.13, C.woodDark, -0.05);
    skirt(b, k, {
      paint: gold, hem: 0.012, flare: 0.22, folds: 9, ruffle: 0.014, border: PATCH,
      tone: (a, d) => (a > 318 && d < 0.95 && d > 0.25 ? PATCH : a > 40 && a < 75 && d > 0.45 ? CLOTH : a > 100 && a < 130 && d < 0.5 ? BRICK : undefined),
    });
    torso(b, k, { paint: gold, skin });
    lapels(b, k, { paint: PATCH, under: C.paper2, width: 0.02 });
    belt(b, k, { paint: BRICK, tall: 0.055, knot: 20, tails: 0.16 });
    for (const s of [-1, 1]) band(b, k.front, [[s * 0.085, 0.7, 0.014], [s * 0.1, 0.6, 0.014], [s * 0.135, 0.5, 0.014]], 0.024, C.woodDark);
    b.at({ y: 0.2, z: -0.2 }, () => packRack(b));
    arm(b, k, -1, { hand: [-0.19, 0.56, 0.2], skin, sleeve: { paint: gold, mouth: 0.075, cuff: PATCH }, hold: { kind: "grip", axis: [0.3, 1, 0] } });
    arm(b, k, 1, { hand: [0.31, 0.53, 0.26], skin, sleeve: { paint: gold, mouth: 0.075, cuff: PATCH }, hold: { kind: "open", palm: [0, 1, 0.1], fingers: [0.1, 0.1, 1], curl: 0.5 } });
    bowl(b, { x: 0.315, y: 0.55, z: 0.285 });
    atHead(b, { tip: 0.1, turn: 0.1, s: 1.02 }, () => {
      face(b, h);
      shell(b, h, { paint: C.hair, edge: hairline(0.8, 0.34), open: true });
      const chin = h.front(0, 0.06, 0);
      lock(b, [chin, [0, -0.08, chin[2] + 0.02], [0.02, -0.26, chin[2]]], 0.1, C.hair, { thick: 0.07, soft: b.lod(2, 1) });
      mustache(b, h, C.hair, 0.07, 1.25);
      // Mũ viên ngoại bạc màu, hai tai mũ rủ sau gáy.
      b.smooth(
        () =>
          b.lathe(
            b.fine ? [[0.46, 0.76], [0.465, 0.9], [0.42, 0.91], [0.43, 1.06], [0.37, 1.18], [0, 1.2]] : [[0.46, 0.76], [0.44, 1.12], [0, 1.2]],
            b.lod(12, 6),
            b.fine ? [PATCH, PATCH, gold, gold, gold] : gold,
            { z: -0.03, sx: 1.06 },
          ),
        40,
      );
      if (b.fine) b.lathe([[0.06, 1.19], [0, 1.26]], 6, BRICK, { z: -0.03 });
      if (b.fine) for (const s of [-1, 1]) ribbon(b, [[s * 0.18, 0.84, -0.44], [s * 0.3, 0.5, -0.55], [s * 0.34, 0.12, -0.5]], [0.12, 0.17, 0.15], PATCH, { wide: [1, 0, 0], soft: b.lod(2, 1) });
    });
  });
}

function aPhuc(b: Sculpt): void {
  const k = physique({ shoulder: 0.9, bulk: 0.86, waist: 0.4 });
  const skin = "~#ebb184";
  const vest = "#d3b066";
  const h = makeHead({
    skin, jaw: 0.95, cheek: 1.7, wide: 1.04, nose: { size: 0.65 }, blush: "~#dd8463",
    eyes: { open: 1.2, size: 1.2, look: 0.3 }, brow: { paint: C.hair, tilt: 2, raise: 0.9 }, mouth: { smile: 1, wide: 1.2, open: 0.8 },
  });
  b.at({ s: 0.66 }, () => {
    const bare = { kind: "bare", paint: skin } as const;
    leg(b, k, 1, { foot: [0.09, 0.2, 0.26], pants: OLIVE, boot: bare, skin, cut: 0.55, tiptoe: -0.35, turn: 0, baggy: 1.3, knee: [0.1, 1, 0.8] });
    leg(b, k, -1, { foot: [-0.08, 0.06, -0.3], pants: OLIVE, boot: bare, skin, cut: 0.55, tiptoe: 0.95, turn: 0, baggy: 1.3 });
    const dash = { lean: 0.3, twist: -0.15 };
    skirt(b, k, { paint: vest, hem: 0.27, flare: 0.16, folds: 6, wind: [0, -0.07], lining: C.earth, border: OLIVE_DARK });
    bend(b, k, dash, () => {
      torso(b, k, { paint: vest, skin });
      chest(b, k, [[0.7, 0.052], [0.64, 0.046], [0.56, 0.034], [0.45, 0.022]], skin);
      for (const s of [-1, 1]) band(b, k.front, [[s * 0.062, 0.706, 0.014], [s * 0.056, 0.64, 0.014], [s * 0.044, 0.56, 0.014], [s * 0.03, 0.44, 0.014]], 0.014, OLIVE_DARK);
      belt(b, k, { paint: BRICK, tall: 0.045, knot: -70, tails: 0.18, wind: [-0.06, -0.14] });
      mend(b, k, 0.065, 0.5, 0.022, PATCH);
      const palm: P = [-0.22, 0.93, 0.1];
      arm(b, k, -1, { hand: palm, skin, elbow: [-1, -0.2, 0.3], sleeve: { paint: vest, reach: 0.2 }, hold: { kind: "open", palm: [0, 1, 0], fingers: [-0.5, 0.15, 0.6], spread: 0.9, curl: 0.2 } });
      arm(b, k, 1, { hand: [0.25, 0.5, -0.22], skin, elbow: [0.7, -0.3, -0.5], sleeve: { paint: vest, reach: 0.2 }, hold: { kind: "fist" } });
      b.at({ x: -0.265, y: 0.95, z: 0.12, rx: -0.2, rz: 0.14, s: 0.92 }, () => steamers(b, 3, {}));
      // Khăn quàng bay thẳng ra sau vì chạy quá nhanh.
      b.smooth(() => b.lathe([[0.075, 0.672], [0.088, 0.69], [0.082, 0.715], [0.06, 0.722]], b.lod(12, 7), BRICK, { z: -0.004 }, "none"), 50);
      for (const [w, y] of [[0.08, 0.0], [0.06, -0.05]] as const) ribbon(b, [[0.03, 0.695, -0.07], [0.08, 0.74 + y, -0.22], [0.05, 0.7 + y, -0.38], [0.11, 0.78 + y * 1.6, -0.56]], [0.045, w, w, w * 0.5], BRICK, { back: "#84391f", soft: b.lod(2, 1) });
      atHead(b, { nod: -0.26, turn: 0.1, s: 1.16 }, () => {
        face(b, h, { scalp: true });
        // Tóc trái đào: một chỏm giữa trán, hai búi tròn hai bên buộc chỉ đỏ.
        b.smooth(() => b.lathe([[0.2, 0.88], [0.21, 0.96], [0.14, 1.05], [0, 1.08]], b.lod(9, 5), C.hair, { z: 0.05 }), 60);
        for (const [x, l] of [[-0.06, 0.8], [0.05, 0.85]] as const) lock(b, [[x * 0.4, 1.0, 0.16], [x, 0.98, 0.34], [x * 2, l, 0.42]], 0.08, C.hair, { thick: 0.05, soft: b.lod(2, 1) });
        for (const s of [-1, 1]) {
          b.at({ x: s * 0.37, y: 0.84, z: -0.05, rz: -s * 0.85 }, () => {
            if (b.fine) b.lathe([[0.07, -0.02], [0.085, 0.02], [0.06, 0.05]], 7, BRICK, {}, "none");
            b.smooth(() => b.lathe(b.fine ? [[0.06, 0.04], [0.13, 0.1], [0.11, 0.2], [0, 0.25]] : [[0.06, 0.04], [0.13, 0.14], [0, 0.25]], b.lod(8, 4), C.hair), 60);
          });
        }
      });
    });
  });
}

export const caiBang = {
  tieu_bat_y: { draw: tieuBatY, frame: { y: 0.67, half: 0.45, turn: 0.35 } },
  mac_thien_ly: { draw: macThienLy, frame: { y: 0.5, half: 0.38, turn: 0.35 } },
  hoa_tam_nuong: { draw: hoaTamNuong, frame: { y: 0.6, half: 0.42, turn: 0.35 } },
  ha_ban_thanh: { draw: haBanThanh, frame: { y: 0.67, half: 0.45, turn: 0.35 } },
  a_phuc: { draw: aPhuc, frame: { y: 0.6, half: 0.38, turn: 0.35 } },
} satisfies Record<string, HeroModel>;
