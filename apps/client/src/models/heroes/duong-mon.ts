import { C } from "../palette.ts";
import { type At, lerp, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  arm, atHead, belt, bend, bun, face, type Face, hair, headband, lapels, leg, lock, makeHead, panel, physique, type Physique, ribbon, skirt, strap, torso,
} from "./parts.ts";
import { mustache, shell, toes } from "./tools.ts";

const NIGHT = "#3b3250";
const PLUM = "#584a70";
const LILAC = "#a58fc0";
const MIST = "#d9c6ec";
const VENOM = "!#a9e27f";
const LEAF = "#4f7a5c";
const FEATHER = "#453d57";

// ───────────── Đạo cụ ─────────────

/** Ô giấy giấu kim: cán dọc trục y, chóp ở gốc, mỗi đầu nan một mũi kim chĩa ra. Tay cầm ở y = -0,62. */
function needleUmbrella(b: Sculpt, r: number, h: number, at: At): void {
  b.at(at, () => {
    const n = 12;
    const point = (i: number, k: number, lift = 0): P => {
      const a = (i / n) * Math.PI * 2;
      return [Math.sin(a) * r * k, -h * k ** 1.7 + lift, Math.cos(a) * r * k];
    };
    const rings = b.fine ? [1, 0.9, 0.8, 0.42, 0.05] : [1, 0.55, 0.05];
    const outer = b.fine ? [LILAC, NIGHT, LILAC, PLUM] : ["#6f6188", PLUM];
    for (let i = 0; i < n; i++) {
      rings.slice(1).forEach((inner, k) => {
        b.flap([point(i, rings[k]!), point(i + 1, rings[k]!), point(i + 1, inner), point(i, inner)], outer[k]!, (i + k) % 2 ? "#8d7aa6" : "#7f6c99");
      });
      const a = (i / n) * Math.PI * 2;
      const tip = point(i, 1, -0.004);
      if (b.fine) b.tube([point(i, 0.06, -0.03), point(i, 0.55, -0.014), tip], [0.005, 0.006, 0.008], 3, NIGHT, false);
      b.tube([tip, [tip[0] + Math.sin(a) * 0.12, tip[1] - 0.1, tip[2] + Math.cos(a) * 0.12]], [0.0125, 0], b.lod(4, 3), C.steel, false);
    }
    b.lathe([[0.03, -0.012], [0.022, 0.03], [0, 0.06]], b.lod(8, 4), C.silver);
    b.tube([[0, 0, 0], [0, -h - 0.5, 0]], 0.012, b.lod(6, 3), C.woodDark);
    if (b.fine) b.lathe([[0.015, -0.7], [0.017, -0.69], [0.017, -0.56], [0.015, -0.55]], 7, LILAC, {}, "both");
  });
}

/** Kim kẹp giữa các ngón tay, xòe theo hướng `out`. */
function needles(b: Sculpt, hand: P, out: P, length: number): void {
  for (const k of [-0.34, 0, 0.34]) {
    b.tube([[hand[0] + k * 0.05, hand[1], hand[2]], [hand[0] + (out[0] + k) * length, hand[1] + out[1] * length, hand[2] + out[2] * length]], [0.008, 0], b.lod(4, 3), C.steel, false);
  }
}

/** Hoa chuông độc treo ngược, cuống ở gốc. */
function bell(b: Sculpt, at: At, petal: Paint = LILAC): void {
  b.at(at, () => {
    const sides = b.lod(9, 5);
    // Bản xa gộp năm cánh vào miệng chuông ngũ giác, xoay nửa bước cho đỉnh trùng đầu cánh.
    const turn = { ry: b.lod(0, Math.PI / 5) };
    b.smooth(() => b.lathe(b.fine ? [[0.1, -0.19], [0.064, -0.14], [0.056, -0.06], [0.014, 0]] : [[0.146, -0.215], [0.06, -0.1], [0, 0.005]], sides, petal, turn, "none"), 70);
    b.lathe(b.fine ? [[0, -0.1], [0.045, -0.145], [0.094, -0.188]] : [[0, -0.12], [0.142, -0.215]], sides, PLUM, turn, "none");
    if (b.fine) b.lathe([[0.046, -0.05], [0.01, 0.014]], 6, LEAF, {}, "none");
    if (b.fine) {
      for (let i = 0; i < 5; i++) {
        b.at({ ry: (i / 5) * Math.PI * 2, y: -0.187 }, () => b.flap([[-0.05, 0, 0.085], [0.05, 0, 0.085], [0.012, -0.035, 0.145], [-0.012, -0.035, 0.145]], MIST, petal));
      }
    }
    if (b.fine) b.lathe([[0, -0.262], [0.026, -0.232], [0.008, -0.2], [0.006, -0.08]], 5, VENOM, {}, "none");
  });
}

/** Lá dài gập giữa sống, mọc từ gốc về +z. */
function blade(b: Sculpt, length: number, width: number, at: At, paint: Paint = LEAF): void {
  b.at(at, () => {
    const row = (z: number, w: number, y: number): P[] => [[-w, y + w * 0.35, z], [0, y, z], [w, y + w * 0.35, z]];
    b.sheet([row(length * 0.05, width * 0.25, 0), row(length * 0.45, width * 0.5, length * 0.14), row(length, 0.002, -length * 0.06)], paint, "#3c6049");
  });
}

/** Chậu sứ trồng cây hoa độc cao ngang đầu, ngọn uốn ra phía ngoài (+x). Đáy chậu ở gốc. */
function poisonPlant(b: Sculpt, at: At): void {
  b.at(at, () => {
    const sides = b.lod(10, 5);
    b.smooth(() => b.lathe(b.fine ? [[0.065, 0], [0.11, 0.055], [0.125, 0.115], [0.105, 0.165]] : [[0.082, 0], [0.145, 0.1], [0.136, 0.19]], sides, "#ece2e6", {}, b.fine ? "both" : "top"), 50);
    if (b.fine) b.lathe([[0.105, 0.165], [0.13, 0.172], [0.128, 0.192], [0, 0.186]], sides, [LILAC, LILAC, "#4a3a34"], {}, "none");
    const stem: P[] = b.fine ? [[0, 0.17, 0], [-0.03, 0.42, -0.06], [0.005, 0.7, -0.08], [0.11, 0.88, -0.04], [0.24, 0.87, 0.03], [0.32, 0.76, 0.06]] : [[0, 0.17, 0], [-0.035, 0.5, -0.07], [0.07, 0.86, -0.055], [0.24, 0.87, 0.03], [0.32, 0.76, 0.06]];
    b.smooth(() => b.tube(stem, stem.map((_, i) => lerp(0.022, 0.01, i / (stem.length - 1))), b.lod(6, 3), LEAF, false), 80);
    bell(b, { x: 0.32, y: 0.77, z: 0.06, rz: 0.1, s: 1.15 });
    bell(b, { x: 0.1, y: 0.86, z: -0.03, rz: 0.12, rx: -0.25, s: 0.8 }, "#8f6fb5");
    bell(b, { x: -0.005, y: 0.55, z: -0.07, rz: 0.75, s: 0.7 }, "#8f6fb5");
    for (const [ry, y, l] of b.fine ? ([[0.6, 0.24, 0.24], [2.3, 0.3, 0.26], [4.2, 0.22, 0.24]] as const) : ([[0.6, 0.24, 0.24], [2.3, 0.3, 0.26]] as const)) blade(b, l, 0.1, { x: -0.01, y, ry, rx: -0.5 });
  });
}

/** Kéo tỉa hoa. */
function shears(b: Sculpt, hand: P, dir: P, up: P): void {
  b.aim(hand, dir, up, () => {
    for (const k of [-1, 1]) {
      b.at({ rz: k * 0.16 }, () => b.plate([[0.02, -0.012], [0.2, -0.004], [0.2, 0.004], [0.02, 0.014]], 0.012, C.steel));
      if (b.fine) b.tube([[0.02, 0, 0], [-0.03, k * 0.045, 0], [-0.08, k * 0.045, 0], [-0.085, k * 0.012, 0], [0, 0, 0]], 0.009, 4, NIGHT);
    }
  });
}

/** Trường cung đã giương: cán ở gốc, bắn về +x, dây kéo tới `pull` phía sau. Một mũi tên duy nhất. */
function longbow(b: Sculpt, half: number, pull: P, at: At): void {
  b.at(at, () => {
    const limb: P2[] = b.fine
      ? [[-0.15, 1], [-0.215, 0.9], [-0.18, 0.72], [-0.09, 0.42], [-0.01, 0.14], [0, 0], [-0.01, -0.14], [-0.09, -0.42], [-0.18, -0.72], [-0.215, -0.9], [-0.15, -1]]
      : [[-0.15, 1], [-0.215, 0.9], [-0.18, 0.72], [-0.09, 0.42], [0, 0], [-0.09, -0.42], [-0.18, -0.72], [-0.215, -0.9], [-0.15, -1]];
    const path = limb.map(([x, y]): P => [x, y * half, 0]);
    const radii = limb.map(([, y]) => lerp(0.028, 0.012, Math.abs(y)) * b.lod(1, 1.2));
    b.smooth(() => b.tube(path, radii, b.lod(6, 3), path.slice(1).map((_, i) => (b.fine && (i === 0 || i === path.length - 2) ? C.silver : PLUM))), 60);
    if (b.fine) b.tube([[-0.006, -0.1, 0], [0.002, 0, 0], [-0.006, 0.1, 0]], 0.034, 6, LILAC);
    for (const k of [-1, 1]) b.tube([[-0.205, 0.88 * half * k, 0], pull], 0.0045, 3, C.paper2, false);
    b.tube([pull, [0.16, 0, 0]], 0.01, b.lod(5, 3), C.woodLight);
    b.at({ x: 0.15 }, () => b.plate([[0, -0.034], [0.03, -0.012], [0.15, 0], [0.03, 0.012], [0, 0.034], [0.018, 0]], 0.018, C.steel));
    const [x, y, z] = pull;
    for (const k of b.lod(2, 1) > 1 ? [0, 1] : [0]) b.at({ x: x + 0.03, y, z, rx: k * (Math.PI / 2) }, () => b.plate([[0, 0.036], [0.11, 0.028], [0.15, 0], [0.11, -0.028], [0, -0.036], [0.03, 0]], 0.006, MIST));
  });
}

/** Nỏ tay liên châu: báng ở gốc, bắn về `dir`. */
function handCrossbow(b: Sculpt, hand: P, dir: P, up: P): void {
  b.aim(hand, dir, up, () => {
    b.box(0.3, 0.036, 0.04, C.woodDark, { x: 0.1, y: 0.03 }, { under: true });
    b.tube([[-0.02, 0.04, 0], [-0.045, -0.06, 0]], [0.022, 0.018], b.lod(6, 4), C.woodDark);
    const bow: P[] = b.fine
      ? [[0.1, 0.05, 0.2], [0.17, 0.052, 0.15], [0.215, 0.054, 0.06], [0.22, 0.055, 0], [0.215, 0.054, -0.06], [0.17, 0.052, -0.15], [0.1, 0.05, -0.2]]
      : [[0.1, 0.05, 0.2], [0.19, 0.053, 0.125], [0.224, 0.055, 0], [0.19, 0.053, -0.125], [0.1, 0.05, -0.2]];
    b.tube(bow, bow.map(([, , z]) => lerp(0.018, 0.009, Math.abs(z) / 0.2)), b.lod(5, 3), C.silver);
    if (b.fine) {
      for (const k of [-1, 1]) b.tube([[0.1, 0.05, k * 0.198], [0.02, 0.07, 0]], 0.004, 3, C.paper2, false);
    }
    // Ổ tên.
    b.box(0.13, 0.06, 0.034, PLUM, { x: 0.075, y: 0.066 }, { top: [0.9, 0.8], topPaint: LILAC });
    b.tube([[0.1, 0.062, 0], [0.24, 0.062, 0], [0.33, 0.062, 0]], [0.008, 0.014, 0], b.lod(4, 3), C.steel);
  });
}

/** Con quạ quay về +z, chân ở gốc. `spread`: xòe cánh hay khép cánh đậu. */
function crow(b: Sculpt, spread: boolean, at: At): void {
  const ink = "#2b2733";
  b.at(at, () => {
    if (!b.fine) {
      b.tube([spread ? [0, -0.06, -0.19] : [0, -0.03, -0.22], [0, 0.11, 0], [0, spread ? 0.22 : 0.24, 0.09]], [0.03, 0.07, 0.036], 4, ink);
      b.tube([[0, spread ? 0.2 : 0.22, 0.1], [0, 0.18, 0.2]], [0.026, 0], 3, "#d8a13a", false);
      if (spread) for (const k of [-1, 1]) b.flap([[k * 0.04, 0.16, 0.08], [k * 0.19, 0.26, 0.07], [k * 0.45, 0.295, 0], [k * 0.33, 0.235, -0.11], [k * 0.2, 0.22, -0.09], [k * 0.04, 0.14, -0.03]], "#3b3546");
      return;
    }
    b.at({ y: 0.1, rx: spread ? 0.75 : 0.95 }, () => {
      b.smooth(() => b.lathe([[0, -0.13], [0.048, -0.095], [0.068, -0.02], [0.05, 0.065], [0, 0.11]], 8, ink), 80);
      b.plate([[-0.02, -0.08], [0.02, -0.08], [0.055, -0.25], [0, -0.262], [-0.055, -0.25]], 0.014, ink, { z: -0.02 });
    });
    const [hy, hz] = spread ? [0.2, 0.1] : [0.215, 0.085];
    b.at({ y: hy, z: hz }, () => {
      b.smooth(() => b.lathe([[0, -0.045], [0.04, -0.022], [0.042, 0.018], [0, 0.046]], 8, ink), 80);
      b.tube([[0, 0.002, 0.03], [0, -0.004, 0.065], [0, -0.022, 0.108]], [0.022, 0.016, 0], 5, "#d8a13a", false);
      for (const k of [-1, 1]) b.box(0.01, 0.015, 0.015, "!#e9d36a", { x: k * 0.039, y: 0, z: 0.018 });
    });
    for (const k of [-1, 1]) {
      if (!spread) {
        b.at({ x: k * 0.058, y: 0.13, ry: -Math.PI / 2, rx: k * 0.16 }, () => b.plate([[0.07, 0.03], [0.02, 0.065], [-0.1, 0.0], [-0.27, -0.12], [-0.13, -0.085], [0.02, -0.05]], 0.022, "#3b3546"));
        continue;
      }
      // Cánh hai khúc, đầu cánh tẽ lông.
      b.at({ x: k * 0.045, y: 0.15, z: 0.03, sx: k, rz: 0.55 * k, rx: -0.25 }, () => {
        b.plate([[0, 0.045], [0.17, 0.06], [0.17, -0.1], [0.07, -0.11], [0, -0.06]], 0.014, ink, { rx: Math.PI / 2 });
        b.at({ x: 0.165, rz: -0.35 }, () =>
          b.plate(
            [[0, 0.06], [0.12, 0.05], [0.27, 0], [0.17, -0.02], [0.235, -0.075], [0.13, -0.07], [0.165, -0.14], [0, -0.1]],
            0.012,
            "#3b3546",
            { rx: Math.PI / 2 },
          ),
        );
      });
    }
    for (const k of [-1, 1]) b.tube([[k * 0.02, 0.06, 0.02], [k * 0.024, 0, 0.02]], 0.007, 3, "#d8a13a", false);
  });
}

/** Sáo trúc gọi quạ. */
function flute(b: Sculpt, from: P, to: P): void {
  b.tube([from, to], 0.012, b.lod(6, 3), C.bamboo);
  if (!b.fine) return;
  for (const t of [0.12, 0.88]) b.tube([0, 0.03].map((d): P => [lerp(from[0], to[0], t + d), lerp(from[1], to[1], t + d), lerp(from[2], to[2], t + d)]), 0.0145, 6, NIGHT, false);
}

/** Một vòng lông vũ rủ xuống quanh người, hở phía trước `gap` radian. */
function plumage(b: Sculpt, count: number, top: P2, low: P2, gap: number, paint: readonly Paint[], deep = 0.85, turn = 0): void {
  for (let i = 0; i < count; i++) {
    const at = (k: number): number => gap / 2 + ((i + k) / count) * (Math.PI * 2 - gap) + turn;
    const p = (k: number, [r, y]: P2, out = 0): P => [Math.sin(at(k)) * (r + out), y, Math.cos(at(k)) * (r + out) * deep];
    const mid: P2 = [lerp(top[0], low[0], 0.62), lerp(top[1], low[1], 0.66)];
    b.flap([p(-0.08, mid, 0.012), p(0.5, low), p(1.08, mid, 0.012), p(1, top), p(0, top)], paint[i % paint.length]!, NIGHT);
  }
}

// ───────────── Người ─────────────

/** Cổ áo dựng, hở phía trước. */
function collar(b: Sculpt, k: Physique, tall: number, out: number, paint: Paint, lining: Paint): void {
  const n = b.lod(10, 5);
  const row = (y: number, lift: number): P[] => Array.from({ length: n + 1 }, (_, i) => k.around(lerp(38, 322, i / n), y, lift));
  b.smooth(() => b.sheet([row(0.685, 0.022), row(0.7 + tall, out)], paint, lining), 50);
}

function duongVoAnh(b: Sculpt): void {
  const k = physique({ shoulder: 1, bulk: 0.86, waist: 0.45 });
  const skin = "~#f6dcc5";
  const h = makeHead({
    skin, jaw: 0.84, cheek: 0.45, age: 0.42, nose: { size: 1.05, hook: 0.3, wide: 0.85 },
    eyes: { open: 0.62, tilt: 9, iris: "#6b4f9a" }, brow: { paint: "#2d2735", thick: 0.85, tilt: 13, long: 1.15 }, mouth: { smile: -0.1, wide: 0.9, smirk: 0.4 },
  });
  b.at({ s: 0.88 }, () => {
    toes(b, 0.07, 0.11, C.ink);
    skirt(b, k, { paint: NIGHT, hem: 0.008, flare: 0.175, folds: 9, ruffle: 0.012, swell: 1.6, border: LILAC, tone: (a) => (a > 348 || a < 14 ? PLUM : undefined) });
    torso(b, k, { paint: NIGHT, skin });
    lapels(b, k, { paint: LILAC, under: C.ink, width: 0.011 });
    belt(b, k, { paint: PLUM, tall: 0.05, buckle: C.silver });
    collar(b, k, 0.075, 0.05, NIGHT, PLUM);
    const grip: P = [-0.19, 0.57, 0.2];
    b.at({ x: grip[0], y: grip[1], z: grip[2], rx: -0.62, rz: 0.1 }, () => needleUmbrella(b, 0.46, 0.17, { y: 0.63 }));
    arm(b, k, -1, { hand: grip, skin, sleeve: { paint: NIGHT, mouth: 0.085, cuff: PLUM, lining: LILAC }, hold: { kind: "grip", axis: [-0.08, 0.8, -0.58] } });
    const hand: P = [0.23, 0.67, 0.25];
    arm(b, k, 1, { hand, skin, sleeve: { paint: NIGHT, mouth: 0.085, cuff: PLUM, lining: LILAC }, hold: { kind: "open", palm: [-0.3, 0.1, 1], fingers: [0.1, 1, 0.1], spread: 0.9, curl: 0.2 } });
    needles(b, [hand[0], hand[1] + 0.045, hand[2] + 0.012], [0.08, 0.95, 0.18], 0.2);
    atHead(b, { turn: 0.06, nod: 0.05, s: 0.97 }, () => {
      face(b, h);
      hair(b, h, { paint: "#2d2735", front: 0.84, peak: 0.07, nape: 0.02 });
      mustache(b, h, "#2d2735", -0.06, 1.1);
      // Tóc dài xõa lưng, một lọn rủ bên mắt trái.
      lock(b, [[0, 0.62, -0.4], [0, 0.1, -0.5], [0.02, -0.6, -0.48], [0, -1.15, -0.46]], 0.3, "#2d2735", { thick: 0.09, tip: 0.25, soft: b.lod(2, 1) });
      lock(b, [[0.1, 0.86, 0.33], [0.24, 0.72, 0.44], [0.33, 0.36, 0.4], [0.3, 0.05, 0.37]], 0.075, "#37303f", { thick: 0.035, soft: b.lod(2, 1) });
      lock(b, [[-0.33, 0.68, 0.18], [-0.4, 0.3, 0.2], [-0.36, -0.22, 0.24]], 0.05, "#37303f", { thick: 0.035, soft: b.lod(2, 1) });
    });
  });
}

function onNhuocLan(b: Sculpt): void {
  const k = physique({ female: true, bulk: 0.94 });
  const skin = C.skinPale;
  const dark = "#33293a";
  const h = makeHead({
    skin, jaw: 0.84, cheek: 0.95, nose: { size: 0.72, wide: 0.8 }, lashes: true, shadow: "~#c9a3c4", blush: "~#ecb7ae",
    eyes: { open: 0.72, tilt: 8, iris: "#4f7a5c", look: -0.2 }, brow: { paint: dark, thick: 0.6, tilt: 3, long: 1.1 }, mouth: { smile: 0.75, wide: 0.85, lips: "~#9c3f63" },
  });
  b.at({ s: 0.8 }, () => {
    toes(b, 0.06, 0.2, PLUM);
    skirt(b, k, { paint: LILAC, hem: 0.006, flare: 0.27, folds: 13, ruffle: 0.018, swell: 1.45, border: PLUM, tone: (a) => (a > 330 || a < 30 ? "#efe6ee" : undefined) });
    bend(b, k, { tip: -0.06 }, () => {
      torso(b, k, { paint: "#efe6ee", skin });
      lapels(b, k, { paint: LILAC, under: PLUM, width: 0.02 });
      belt(b, k, { paint: LEAF, tall: 0.06, knot: -35, tails: 0.26 });
      poisonPlant(b, { x: 0.26, y: 0.43, z: 0.17 });
      arm(b, k, 1, { hand: [0.24, 0.415, 0.19], skin, elbow: [1, -0.3, -0.6], sleeve: { paint: LILAC, mouth: 0.1, cuff: "#efe6ee", lining: PLUM }, hold: { kind: "open", palm: [0, 1, 0], fingers: [-0.5, 0, 1], curl: 0.4 } });
      const grip: P = [-0.25, 0.62, 0.2];
      arm(b, k, -1, { hand: grip, skin, sleeve: { paint: LILAC, mouth: 0.13, cuff: "#efe6ee", lining: PLUM }, hold: { kind: "grip", axis: [0.25, 1, 0.1] } });
      shears(b, [grip[0] + 0.01, grip[1] + 0.05, grip[2] + 0.005], [0.25, 1, 0.1], [1, -0.2, 0.2]);
      atHead(b, { turn: 0.05, tip: -0.1, nod: 0.03 }, () => {
        face(b, h);
        hair(b, h, { paint: dark, front: 0.79, peak: -0.03, puff: b.lod(0.065, 0.098), burn: 0.36 });
        bun(b, [0, 0.98, -0.3], 0.21, dark, { tilt: -0.5, tie: LEAF });
        for (const s of [-1, 1]) {
          lock(b, [[s * 0.3, 0.72, 0.2], [s * 0.41, 0.42, 0.18], [s * 0.37, 0.02, 0.24], [s * 0.4, -0.3, 0.26]], 0.05, dark, { thick: 0.04, soft: b.lod(2, 1) });
          // Trâm bạc đầu hoa.
          if (!b.fine) continue;
          b.tube([[0, 1.0, -0.3], [s * 0.42, 1.12, -0.2]], 0.012, 4, C.silver);
          b.smooth(() => b.lathe([[0, -0.04], [0.045, 0], [0, 0.04]], 6, VENOM, { x: s * 0.42, y: 1.12, z: -0.2 }));
        }
        lock(b, [[0, 0.5, -0.42], [0.02, 0, -0.5], [0, -0.7, -0.46]], 0.22, dark, { thick: 0.08, tip: 0.2, soft: b.lod(2, 1) });
      });
    });
  });
}

/** Khuôn mặt chung của hai anh em song sinh, chỉ khác nét biểu cảm. */
const twin = (mood: Pick<Face, "eyes" | "mouth">, frown: number, raise: number) =>
  makeHead({ skin: "~#f8d7b2", jaw: 0.9, cheek: 0.9, nose: { size: 0.9, wide: 0.9 }, brow: { paint: TWIN_HAIR, thick: 1.05, tilt: frown, raise }, ...mood });
const TWIN_HAIR = "#2e2a38";

function duongCoHong(b: Sculpt): void {
  const k = physique({ shoulder: 1.02, bulk: 0.92, waist: 0.44 });
  const skin = "~#f8d7b2";
  const coat = "#454f74";
  const h = twin({ eyes: { open: 0.72, tilt: 5 }, mouth: { smile: -0.2, wide: 0.85 } }, 11, 0);
  // Trong hệ trục này mục tiêu ở hướng +x.
  b.at({ s: 0.86, ry: -0.42 }, () => {
    const boot = { kind: "boot", paint: C.ink, cuff: C.silver } as const;
    leg(b, k, 1, { foot: [b.lod(0.14, 0.11), 0, 0.03], pants: NIGHT, boot, turn: 1.1, from: 0.66, knee: [1, 0.1, 0.1] });
    leg(b, k, -1, { foot: [b.lod(-0.12, -0.1), 0, -0.01], pants: NIGHT, boot, turn: 0.1, from: 0.66, knee: [-1, 0.1, 0.2] });
    skirt(b, k, { paint: coat, hem: 0.075, flare: 0.215, deep: 0.15, folds: 9, ruffle: 0.012, swell: 1.15, border: C.silver, tone: (a) => (a > 345 || a < 15 ? NIGHT : undefined) });
    torso(b, k, { paint: coat, skin });
    lapels(b, k, { paint: C.silver, under: NIGHT, width: 0.012 });
    belt(b, k, { paint: NIGHT, tall: 0.05, buckle: C.silver });
    if (b.fine) strap(b, k, [[-30, 0.66], [0, 0.57], [40, 0.48]], 0.022, NIGHT, 0.02);
    const bow: P = [0.44, 0.655, 0.07];
    // Kéo hết cỡ, dây cung áp sát má phía tai, không cắt ngang mắt.
    const draw: P = [-0.15, 0.665, 0.2];
    arm(b, k, 1, { hand: bow, skin, elbow: [0, -1, -0.3], sleeve: { paint: coat }, bracer: C.silver, hold: { kind: "grip", axis: [0, 1, 0] } });
    arm(b, k, -1, { hand: draw, skin, elbow: [-1, 0.25, -0.15], sleeve: { paint: coat, cuff: C.silver }, hold: { kind: "fist", axis: [0.1, 1, 0.1] } });
    longbow(b, 0.66, [draw[0] - bow[0] + 0.02, draw[1] - bow[1], draw[2] - bow[2] + 0.02], { x: bow[0], y: bow[1], z: bow[2] });
    atHead(b, { turn: 0.85, nod: 0.02 }, () => {
      face(b, h);
      hair(b, h, { paint: TWIN_HAIR, front: 0.84, peak: 0.02, puff: b.lod(0.03, 0.051) });
      bun(b, [0, 1.1, -0.08], 0.12, TWIN_HAIR, { tie: C.silver, pin: C.silver, tall: 1.2 });
      // Đuôi tóc thẳng tắp sau lưng.
      lock(b, [[0, 1.02, -0.2], [0, 0.8, -0.48], [0, 0.2, -0.56], [0, -0.55, -0.5]], 0.11, TWIN_HAIR, { thick: 0.08, tip: 0.3, soft: b.lod(2, 1) });
    });
  });
}

function duongSongPhi(b: Sculpt): void {
  const k = physique({ shoulder: 1.02, bulk: 0.92, waist: 0.44 });
  const skin = "~#f8d7b2";
  const coat = "#8562b3";
  const h = twin({ eyes: { open: 1, tilt: 5, shut: "wink", look: 0.3 }, mouth: { smile: 1, smirk: 0.8, teeth: true, wide: 1.1 } }, 2, 0.9);
  b.at({ s: 0.84 }, () => {
    const boot = { kind: "boot", paint: C.ink, cuff: C.paper } as const;
    leg(b, k, 1, { foot: [0.12, 0.02, -0.1], pants: NIGHT, boot, tiptoe: 0.8 });
    leg(b, k, -1, { foot: [-0.14, 0.19, 0.24], pants: NIGHT, boot, tiptoe: -0.5, knee: [-0.3, 1, 0.6] });
    // Hai tà đuôi én hất ngược lên vì đang bật lùi.
    for (const s of [-1, 1]) {
      ribbon(b, [[s * 0.05, 0.45, -0.07], [s * 0.1, 0.33, -0.25], [s * 0.2, 0.27, -0.46], [s * 0.36, 0.4, -0.7]], [0.12, 0.17, 0.14, 0.01], coat, { back: C.paper, wide: [1, 0.15 * s, 0] });
      panel(b, k, { angle: s * 62, width: 0.11, length: 0.17, paint: coat, lining: C.paper, out: 0.06, spread: 0.9, point: 0.8 });
    }
    bend(b, k, { lean: -0.2, tip: 0.14, twist: 0.1 }, () => {
      torso(b, k, { paint: coat, skin });
      lapels(b, k, { paint: C.paper, under: NIGHT, width: 0.018 });
      belt(b, k, { paint: NIGHT, tall: 0.05, buckle: C.silver });
      const right: P = [-0.27, 0.56, 0.24];
      const left: P = [0.36, 0.77, 0.08];
      arm(b, k, -1, { hand: right, skin, sleeve: { paint: coat, cuff: C.paper }, hold: { kind: "grip", axis: [-0.1, 1, -0.2] } });
      handCrossbow(b, [right[0], right[1] + 0.01, right[2]], [-0.35, 0.2, 1], [0, 1, 0]);
      arm(b, k, 1, { hand: left, skin, elbow: [0.4, -1, -0.2], sleeve: { paint: coat, cuff: C.paper }, hold: { kind: "grip", axis: [-0.9, 0.4, 0.1] } });
      handCrossbow(b, left, [0.45, 1, 0.1], [-0.85, 0.35, 0.3]);
      atHead(b, { turn: -0.08, tip: -0.1, nod: 0.1 }, () => {
        face(b, h);
        hair(b, h, { paint: TWIN_HAIR, front: 0.8, puff: b.lod(0.07, 0.105) });
        // Tóc buộc nửa, đuôi tóc và mái bay ngược.
        lock(b, [[0.02, 0.92, -0.3], [0.08, 1.12, -0.52], [0.3, 1.02, -0.78], [0.42, 1.14, -1.02]], 0.13, TWIN_HAIR, { thick: 0.1 });
        const fringe = [[-0.08, -0.2], [0.06, 0.16]] as const;
        for (const [x, dx] of b.fine ? fringe : fringe.slice(0, 1)) lock(b, [[x, 0.9, 0.3], [x + dx * 0.5, 0.84, 0.46], [x + dx, 0.62, 0.46]], 0.08, TWIN_HAIR, { thick: 0.04, soft: b.lod(2, 1) });
        headband(b, h, { paint: C.paper, y: 0.765, tall: 0.065, lift: 0.085 });
      });
    });
  });
}

function hacNha(b: Sculpt): void {
  const k = physique({ shoulder: 0.88, bulk: 0.84, waist: 0.4 });
  const skin = "~#f6dac3";
  const h = makeHead({
    skin, jaw: 0.88, cheek: 1.25, nose: { size: 0.6 }, shadow: "~#b79aa8",
    eyes: { open: 1.1, size: 1.18, iris: "#8a7a2c", look: -0.5 }, brow: { paint: "#26212c", thick: 0.8, tilt: -8, raise: 0.5 }, mouth: { smile: 0.35, wide: 0.75 },
  });
  b.at({ s: 0.67 }, () => {
    const boot = { kind: "boot", paint: C.ink, cuff: PLUM } as const;
    leg(b, k, 1, { foot: [0.09, 0, 0], pants: NIGHT, boot });
    leg(b, k, -1, { foot: [-0.09, 0, 0.06], pants: NIGHT, boot });
    const tones = [FEATHER, "#5b5078", "#353043"];
    bend(b, k, { lean: 0.08, tip: -0.05 }, () => {
      torso(b, k, { paint: PLUM, skin });
      lapels(b, k, { paint: LILAC, under: NIGHT, width: 0.013 });
      if (b.fine) belt(b, k, { paint: C.woodDark, tall: 0.04 });
      // Áo lông quạ ba lớp, gấu lởm chởm.
      plumage(b, 12, [0.16, 0.42], [0.33, 0.07], 1.1, tones);
      if (b.fine) plumage(b, 11, [0.14, 0.54], [0.27, 0.24], 0.9, tones, 0.85, 0.1);
      plumage(b, b.lod(10, 6), [0.07, 0.715], [0.245, 0.4], 0.75, tones);
      const perch: P = [-0.32, 0.74, 0.16];
      arm(b, k, -1, { hand: perch, skin, elbow: [-1, -0.5, 0], sleeve: { paint: FEATHER, mouth: 0.07, lining: PLUM }, bracer: C.woodDark, hold: { kind: "fist", axis: [0.3, 0.2, 1] } });
      crow(b, true, { x: perch[0] - 0.015, y: perch[1] + 0.02, z: perch[2] + 0.01, ry: 0.15, rz: 0.22, s: 0.92 });
      const pipe: P = [0.18, 0.5, 0.2];
      arm(b, k, 1, { hand: pipe, skin, sleeve: { paint: FEATHER, mouth: 0.07, lining: PLUM }, hold: { kind: "grip", axis: [-0.6, 0.8, 0.1] } });
      flute(b, [0.31, 0.33, 0.18], [0.03, 0.7, 0.225]);
      crow(b, false, { x: 0.17, y: 0.685, z: -0.03, ry: 0.5, s: 0.9 });
      atHead(b, { turn: -0.15, tip: -0.06, s: 1.12 }, () => {
        face(b, h);
        // Mũ trùm đầu quạ: mỏ chìa trên trán, hai mắt vàng.
        shell(b, h, { paint: "#51476a", edge: (a) => lerp(0.84, 0.02, Math.min(1, ((a > 180 ? 360 - a : a) / 78) ** 2.2)), lift: 0.1, sides: 16, dark: "#3a3349", rim: "#a99ad0" });
        const fringe = [[-0.16, 0.86, -0.1], [0.14, 0.87, 0.12], [-0.02, 0.88, 0.03]] as const;
        for (const [x, y, dx] of b.fine ? fringe : fringe.slice(0, 2)) lock(b, [[x, y, 0.33], [x + dx * 0.5, y - 0.1, 0.45], [x + dx, y - 0.25, 0.43]], 0.07, "#26212c", { thick: 0.035, soft: b.lod(2, 1) });
        b.smooth(() => b.tube([[0, 0.97, 0.3], [0, 0.98, 0.52], [0, 0.88, 0.76]], [0.13, 0.085, 0], b.lod(7, 4), "#d8a13a", false), 60);
        for (const s of [-1, 1]) {
          const at = h.around(s * 42, 0.93, 0.09);
          b.at({ x: at[0], y: at[1], z: at[2], ry: s * 0.75, rx: -0.5 }, () => b.lathe([[0.055, 0], [0.035, 0.02], [0, 0.026]], b.lod(7, 4), "!#e9d36a", { rx: Math.PI / 2 }));
        }
        // Túm lông dựng sau mũ.
        for (const x of b.fine ? [-0.12, 0, 0.12] : [0]) lock(b, [[x * 0.6, 0.98, -0.2], [x, 1.14, -0.36], [x * 1.8, 1.2, -0.56]], b.lod(0.07, 0.3), "#7668a0", { thick: 0.03, soft: 1 });
      });
    });
  });
}

export const duongMon = {
  duong_vo_anh: { draw: duongVoAnh, frame: { y: 0.74, half: 0.39, turn: 0.2, x: -0.03 } },
  on_nhuoc_lan: { draw: onNhuocLan, frame: { y: 0.71, half: 0.39, turn: 0, x: 0.13 } },
  duong_co_hong: { draw: duongCoHong, frame: { y: 0.66, half: 0.38, turn: -0.15, x: 0.1 } },
  duong_song_phi: { draw: duongSongPhi, frame: { y: 0.65, half: 0.4, turn: 0.15, x: 0.05 } },
  hac_nha: { draw: hacNha, frame: { y: 0.56, half: 0.34, turn: 0.15, x: -0.06 } },
} satisfies Record<string, HeroModel>;
