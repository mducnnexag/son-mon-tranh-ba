import { C } from "../palette.ts";
import { mix, type P, type P2, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  add, arm, atHead, band, belt, bend, between, chinBeard, face, hair, headband, hoop, lapels, leg, lock, loft, makeHead, necklace, panel, patch, physique, skirt,
  staff, strap, sweep, torso, whiskers, type Head,
} from "./parts.ts";

const BLUSH = mix(C.skin, "#e2705c", 0.3);

/** Chấm giới trên đỉnh đầu, trong hệ trục đầu. */
function scars(b: Sculpt, h: Head, rows: readonly P2[]): void {
  if (!b.fine) return;
  for (const [x, y] of rows) patch(b, h.front, [[x - 0.02, y], [x, y - 0.02], [x + 0.02, y], [x, y + 0.02]], 0.008, mix(C.skin, C.sonDark, 0.6));
}
const SIX: readonly P2[] = [[-0.09, 0.91], [0, 0.915], [0.09, 0.91], [-0.085, 0.965], [0, 0.97], [0.085, 0.965]];

// ───────────── Viên Dung: quả núi khoác cà sa, tích trượng cao quá đầu ─────────────

function vienDung(b: Sculpt): void {
  const k = physique({ belly: 0.45, shoulder: 1.12, bulk: 1.12 });
  const h = makeHead({
    skin: C.skin,
    wide: 1.03,
    cheek: 1.25,
    age: 1,
    lobe: 1.6,
    nose: { size: 1.1, wide: 1.2 },
    eyes: { open: 0.5, tilt: -6 },
    brow: { paint: C.hairWhite, thick: 1.35, tilt: -4, droop: 1 },
    mouth: { smile: 0.5 },
  });
  const inner = C.hoe;
  b.at({ s: 0.79 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.1, 0, 0.2], pants: C.hoeDark, boot: { kind: "shoe", paint: C.woodDark }, from: 0.88, turn: s * 0.2 });
    skirt(b, k, {
      paint: C.son,
      hem: 0.03,
      flare: 0.35,
      deep: 0.29,
      folds: 12,
      swell: 1.05,
      ruffle: 0.018,
      border: C.hoeDark,
      // Áo tràng vàng hở phía trước, cà sa son kẻ sọc vàng.
      tone: (angle) => {
        const a = ((angle + 180) % 360) - 180;
        if (a > -52 && a < 8) return inner;
        return Math.round(a / 15) % 4 === 2 ? C.hoe : undefined;
      },
    });
    torso(b, k, { paint: C.son, skin: C.skin, half: { side: -1, paint: inner } });
    lapels(b, k, { paint: C.hoeDark, under: C.paper });
    // Mép cà sa vắt từ vai trái xuống hông phải, khoen cài trước ngực.
    strap(b, k, [[225, 0.45], [188, 0.56], [110, 0.672], [52, 0.645], [8, 0.55], [-48, 0.43]], 0.06, C.hoeDark, 0.02);
    const ring = k.front(0.075, 0.585, 0.045);
    if (b.fine) hoop(b, ring, 0.028, 0.028, 0.007, C.glow.slice(1), 9, 3);
    necklace(b, k, { paint: C.woodDark, low: 0.49, bead: 0.024, count: 15, big: C.son });
    const grip: P = [-0.34, 0.6, 0.17];
    arm(b, k, -1, { hand: grip, skin: C.skin, sleeve: { paint: inner, cuff: C.hoeDark, lining: C.sonDark, mouth: 0.115 }, hold: { kind: "grip", axis: [0, 1, 0] } });
    arm(b, k, 1, {
      hand: [0.05, 0.52, 0.24],
      skin: C.skin,
      elbow: [1, -0.9, 0],
      sleeve: { paint: C.son, cuff: C.hoeDark, lining: C.sonDark, mouth: 0.115 },
      hold: { kind: "open", palm: [-1, 0, 0.1], fingers: [-0.1, 1, 0.05], curl: 0.05, spread: 0 },
    });
    atHead(b, {}, () => {
      face(b, h, { scalp: true });
      scars(b, h, SIX);
      chinBeard(b, h, { paint: C.hairWhite, length: 1.15, width: 1.05, sway: [0.03, 0.05] });
      whiskers(b, h, { paint: C.hairWhite, droop: 1, long: 1.7, thick: 1.2 });
    });
    // Tích trượng: vòng lớn hai khuyên, sáu khoen nhỏ.
    const [x, z] = [grip[0], grip[2]];
    staff(b, [x, 0, z], [x, 1.08, z], 0.016, C.woodDark, { bands: [0.03, 0.34, 0.97], metal: C.hoe });
    hoop(b, [x, 1.2, z], 0.105, 0.125, 0.013, C.hoe);
    b.smooth(() => b.lathe([[0.012, 1.06], [0.03, 1.1], [0.012, 1.15], [0.022, 1.2], [0.01, 1.3], [0.03, 1.345], [0.02, 1.38], [0, 1.44]], b.lod(6, 4), C.hoe, { x, z }), 35);
    if (b.fine) for (const s of [-1, 1]) for (const [dx, dy] of [[0.1, 1.16], [0.074, 1.11]] as const) hoop(b, [x + s * dx, dy - 0.028, z + 0.01 * s], 0.021, 0.027, 0.005, C.hoeDark, 7, 3);
  });
}

// ───────────── Tuệ Minh: chuông đồng treo trên cần gỗ cong ─────────────

/** Chuông chùa, quai ở gốc tọa độ, thân buông xuống. */
function bell(b: Sculpt, tall: number): void {
  const bronze = C.dong;
  const pale = C.dongLight;
  b.at({ s: tall }, () => {
    b.smooth(() =>
      b.lathe(
        b.fine
          ? [[0.36, -0.87], [0.44, -0.98], [0.4, -0.85], [0.355, -0.7], [0.34, -0.65], [0.325, -0.48], [0.315, -0.43], [0.295, -0.28], [0.19, -0.14], [0, -0.1]]
          : [[0.3, -0.9], [0.44, -0.98], [0.34, -0.68], [0.3, -0.3], [0, -0.1]],
        b.lod(12, 7),
        (i) => (b.fine ? (i === 0 ? C.dongDark : i === 1 || i === 3 || i === 5 ? pale : bronze) : i === 0 ? C.dongDark : bronze),
      ), 38);
    b.smooth(() => b.lathe([[0, -0.9], [0.36, -0.87]], b.lod(8, 5), C.ink, {}, "none"));
    if (!b.fine) return;
    hoop(b, [0, -0.06, 0], 0.09, 0.085, 0.03, C.hoeDark, 8);
    // Núm chuông thành hàng và mặt gõ hình hoa.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.at({ x: Math.sin(a) * 0.33, y: -0.57, z: Math.cos(a) * 0.33, ry: a }, () => b.lathe([[0.028, 0], [0, 0.03]], 4, pale, { rx: Math.PI / 2 }));
    }
    b.at({ y: -0.8, z: 0.38, rx: -0.22 }, () => b.smooth(() => b.lathe([[0.07, 0], [0.055, 0.03], [0, 0.03]], 8, C.hoe, { rx: Math.PI / 2 }), 30));
  });
}

function tueMinh(b: Sculpt): void {
  const k = physique({ shoulder: 0.98, bulk: 0.98 });
  const ash = "#a48a6c";
  const h = makeHead({
    skin: C.skin,
    jaw: 0.92,
    age: 0.5,
    lobe: 1,
    eyes: { shut: "calm" },
    brow: { paint: "#4a3a30", thick: 0.9, tilt: -6 },
    mouth: { smile: 0.55 },
  });
  b.at({ s: 0.79 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.075, 0, 0.1], pants: C.paper2, boot: { kind: "shoe", paint: C.woodDark }, from: 0.88 });
    skirt(b, k, { paint: ash, hem: 0.05, flare: 0.2, deep: 0.17, folds: 11, swell: 1.5, border: C.woodDark });
    torso(b, k, { paint: ash, skin: C.skin });
    lapels(b, k, { paint: C.woodDark, under: C.paper });
    belt(b, k, { paint: C.hoeDark });
    // Khăn cà sa vàng vắt vai trái, buông thành vạt trước.
    strap(b, k, [[168, 0.44], [166, 0.54], [120, 0.655], [70, 0.668], [30, 0.6], [14, 0.5], [10, 0.425]], 0.105, C.hoe, 0.024);
    panel(b, k, { angle: 10, width: 0.1, length: 0.27, paint: C.hoe, border: C.son, lining: C.hoeDark, top: 0.44, out: 0.075, spread: 1.15, lifted: 0.024 });
    panel(b, k, { angle: 168, width: 0.1, length: 0.2, paint: C.hoe, border: C.son, lining: C.hoeDark, top: 0.44, out: 0.055, spread: 1.15, lifted: 0.024 });
    // Cần gỗ cong như cành cây già, chuông treo ngang mặt.
    const grip: P = [0.235, 0.56, 0.16];
    const pole: P[] = [[0.245, 0, 0.15], [0.235, 0.35, 0.155], grip, [0.2, 0.84, 0.13], [0.19, 1.08, 0.12], [0.26, 1.22, 0.12], [0.38, 1.25, 0.13], [0.46, 1.18, 0.14]];
    lock(b, pole.filter((_, i) => i !== 1), 0.021, C.wood, { thick: 0.021, root: 0.95, tip: 0.6, sides: b.lod(6, 4), soft: b.lod(2, 1) });
    b.tube([[0.42, 1.23, 0.135], [0.42, 1.135, 0.135]], 0.007, b.lod(4, 3), C.son, false);
    b.at({ x: 0.42, y: 1.165, z: 0.135, ry: 0.35 }, () => bell(b, 0.4));
    arm(b, k, 1, { hand: grip, skin: C.skin, sleeve: { paint: ash, cuff: C.woodDark, mouth: 0.1 }, hold: { kind: "grip", axis: [-0.1, 1, 0] } });
    // Chày gỗ sắp gõ.
    const mallet: P = [-0.27, 0.545, 0.2];
    arm(b, k, -1, { hand: mallet, skin: C.skin, sleeve: { paint: ash, cuff: C.woodDark, mouth: 0.1 }, hold: { kind: "grip", axis: [0.05, 1, 0.3] } });
    staff(b, add(mallet, [-0.005, -0.09, -0.027]), add(mallet, [0.01, 0.2, 0.06]), 0.011, C.woodLight);
    b.aim(add(mallet, [0.0105, 0.21, 0.063]), [1, -0.05, 0.35], [0.05, 1, 0.3], () => {
      b.smooth(() => b.lathe([[0.034, -0.085], [0.04, -0.075], [0.04, 0.075], [0.034, 0.085]], b.lod(8, 5), C.woodDark, { rz: Math.PI / 2 }, "both"), 40);
      if (b.fine) b.lathe([[0.043, -0.02], [0.043, 0.02]], 9, C.son, { rz: Math.PI / 2 }, "none");
    });
    atHead(b, { nod: 0.06, tip: 0.05 }, () => {
      face(b, h);
      // Mũ ni: trùm kín đầu, chóp gập, hai vạt buông xuống vai.
      hair(b, h, { paint: C.hoe, front: 0.84, temple: 0.74, burn: 0.14, nape: -0.02, puff: b.lod(0.06, 0.09), streak: mix(C.hoe, C.hoeDark, 0.35) });
      headband(b, h, { paint: C.son, y: 0.84, tall: 0.1, lift: 0.092, tilt: 0.02 });
      const ridge = (y: number, w: number, d: number, z: number): P[] => [[w, y, z + d], [w, y, z - d], [-w, y, z - d], [-w, y, z + d]];
      b.smooth(() => loft(b, [ridge(0.86, 0.3, 0.27, -0.02), ridge(1.1, 0.21, 0.23, -0.03), ridge(1.26, 0.05, 0.18, -0.04)], C.hoe, "end"), 35);
      if (b.fine) for (const s of [-1, 1]) lock(b, [[s * 0.4, 0.5, -0.1], [s * 0.42, 0.14, -0.06], [s * 0.4, -0.12, 0.06]], 0.13, C.hoe, { thick: 0.035, wide: [0, 0, 1], tip: 0.75, soft: b.lod(2, 1), sides: b.lod(6, 4) });
      lock(b, [[0, 0.5, -0.42], [0, 0.1, -0.48], [0, -0.22, -0.42]], 0.3, C.hoe, { thick: 0.05, tip: 0.85, soft: b.lod(2, 1) });
    });
  });
}

// ───────────── Giác Hải: tấn rộng, côn bịt sắt vắt ngang người ─────────────

function giacHai(b: Sculpt): void {
  const k = physique({ bulk: 1.3, shoulder: 1.32, belly: 0.35 });
  const h = makeHead({
    skin: C.skinDark,
    jaw: 1.18,
    wide: 1.03,
    age: 0.5,
    nose: { size: 1.25, wide: 1.45 },
    eyes: { open: 0.6, tilt: 13, size: 0.92, iris: "#5d3a2a" },
    brow: { paint: C.ink, thick: 1.75, tilt: 22 },
    mouth: { smile: -0.55, teeth: true, wide: 0.95 },
  });
  b.at({ s: 0.8 }, () => {
    for (const s of [-1, 1] as const) {
      leg(b, k, s, { foot: [s * 0.215, 0, s < 0 ? 0.11 : -0.07], pants: C.paper2, wraps: C.paper3, boot: { kind: "shoe", paint: C.woodDark }, turn: s * 0.5, baggy: 1.05 });
    }
    skirt(b, k, { paint: C.son, hem: 0.255, flare: 0.245, deep: 0.205, folds: 10, border: C.sonDark });
    panel(b, k, { angle: 0, width: 0.13, length: 0.3, paint: C.hoe, lining: C.hoeDark, border: C.sonDark, out: 0.085, spread: 1.15 });
    bend(b, k, { lean: 0.07, twist: 0.16 }, () => {
      torso(b, k, { paint: C.son, skin: C.skinDark });
      lapels(b, k, { paint: C.sonDark, under: C.skinDark, low: 0.55, width: 0.02 });
      belt(b, k, { paint: C.ink, tall: 0.06, buckle: C.hoe, lift: 0.027 });
      // Cà sa vàng vắt chéo.
      strap(b, k, [[215, 0.44], [180, 0.58], [115, 0.67], [60, 0.67], [25, 0.6], [-50, 0.45]], 0.1, C.hoe, 0.022);
      if (b.fine) necklace(b, k, { paint: C.woodDark, low: 0.52, bead: 0.029, count: 12 });
      const from: P = [-0.63, 0.13, 0.36];
      const to: P = [0.62, 0.99, 0.2];
      const along = (t: number): P => between(from, to, t);
      staff(b, from, to, [0.026, 0.037], C.wood, { bands: b.fine ? [0.16, 0.84, 0.91, 0.98] : [0.9] });
      // Đầu côn mòn vẹt vì hay bị phạt quét sân.
      b.smooth(() => sweep(b, [along(-0.06), along(-0.015), along(0.05)], [[0.013, 0.007], [0.024, 0.015], [0.028, 0.028]], [0.3, 0.2, 1], b.lod(8, 4), C.woodLight), 50);
      const axis = between([0, 0, 0], [0.8, 0.6, -0.09], 1);
      const sleeve = { paint: C.sonDark, cuff: C.hoe, reach: 0.56 };
      arm(b, k, -1, { hand: along(0.27), skin: C.skinDark, bracer: C.woodDark, sleeve, hold: { kind: "grip", axis }, size: 1.4 });
      arm(b, k, 1, { hand: along(0.68), skin: C.skinDark, bracer: C.woodDark, sleeve, hold: { kind: "grip", axis }, size: 1.4, elbow: [0.8, -1, -0.2] });
      atHead(b, { turn: -0.1, nod: 0.05, s: 0.97, move: [0, 0, 0.012] }, () => {
        face(b, h, { scalp: true });
        scars(b, h, SIX);
        chinBeard(b, h, { paint: C.ink, length: 0.24, full: true });
        whiskers(b, h, { paint: C.ink, droop: 0.15, thick: 1.5, long: 0.8 });
      });
    });
  });
}

// ───────────── Giác Không: quyền giơ trước mặt, hổ ngồi bên chân ─────────────

const TIGER = "#dd8a36";

/** Điểm trên đường gấp khúc, `t` từ 0 tới 1. */
const curve3 = (points: readonly P[]) => (t: number): P => {
  const at = t * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(at));
  return between(points[i]!, points[i + 1]!, at - i);
};

/** Hổ ngồi, cao khoảng 0,5, mặt nhìn +z. */
function tiger(b: Sculpt): void {
  const pale = "#f4e4c6";
  const stripe = C.ink;
  const spine = curve3([[0, 0.11, -0.25], [0, 0.17, -0.19], [0, 0.25, -0.1], [0, 0.33, -0.02], [0, 0.4, 0.03]]);
  const girth = (t: number): P2 => (t < 0.3 ? [0.06 + t * 0.19, 0.07 + t * 0.18] : [0.117 - (t - 0.3) * 0.075, 0.124 - (t - 0.3) * 0.08]);
  // Vằn là những khoang hẹp chỉ có ở lưng và sườn.
  const cuts = b.fine ? [0, 0.14, 0.2, 0.34, 0.4, 0.54, 0.6, 0.74, 0.79, 1] : [0, 0.3, 1];
  b.smooth(() => sweep(b, cuts.map(spine), cuts.map(girth), [1, 0, 0], b.lod(9, 5), (i, j) => (b.fine && i % 2 && j > 1 && j < 7 ? stripe : TIGER)), 60);
  // Yếm ngực trắng.
  b.smooth(() => sweep(b, [[0, 0.14, 0.035], [0, 0.26, 0.075], [0, 0.38, 0.08]], [[0.035, 0.03], [0.06, 0.035], [0.045, 0.03]], [1, 0, 0], b.lod(6, 4), pale), 60);
  for (const s of [-1, 1]) {
    // Bản xa gộp bàn chân vào ống chân.
    lock(b, [[s * 0.07, 0.3, 0.03], [s * 0.072, 0.14, 0.07], [s * 0.073, b.lod(0.03, 0), b.lod(0.075, 0.105)]], 0.042, TIGER, { thick: 0.042, root: 1, tip: 0.75, soft: b.lod(2, 1), sides: b.lod(6, 3) });
    lock(b, [[s * 0.1, 0.16, -0.17], [s * 0.125, 0.1, -0.08], [s * 0.115, b.lod(0.035, 0.02), b.lod(0, 0.055)]], 0.065, TIGER, { thick: 0.055, root: 0.9, tip: b.lod(0.5, 0.7), soft: b.lod(2, 1), sides: b.lod(6, 3) });
    if (!b.fine) continue;
    for (const [x, z, long] of [[0.073, 0.09, 1.35], [0.115, 0.02, 1.5]] as const) b.smooth(() => b.lathe([[0.042, 0], [0.044, 0.026], [0, 0.048]], 6, pale, { x: s * x, z, sz: long }), 60);
  }
  const tail: P[] = [[0, 0.1, -0.28], [-0.08, 0.05, -0.36], [-0.2, 0.06, -0.33], [-0.25, 0.17, -0.3], [-0.2, 0.26, -0.31]];
  lock(b, tail, b.lod(0.027, 0.03), (i) => (b.fine && i % 3 === 2 ? stripe : i > b.lod(5, 2) ? stripe : TIGER), { thick: 0.027, root: 1, tip: 0.8, soft: b.lod(2, 1), sides: b.lod(5, 3) });
  b.at({ y: 0.485, z: 0.085, rx: -0.05 }, () => {
    b.smooth(() => b.lathe(b.fine ? [[0.05, -0.085], [0.1, -0.05], [0.118, 0], [0.105, 0.05], [0.06, 0.085], [0, 0.092]] : [[0.05, -0.085], [0.118, 0], [0.06, 0.085]], b.lod(10, 6), TIGER, { sz: 0.88 }, "both"), 70);
    b.smooth(() => sweep(b, [[0, -0.025, 0.06], [0, -0.03, 0.108], [0, -0.03, 0.135]], [[0.07, 0.045], [0.055, 0.037], [0.026, 0.02]], [1, 0, 0], b.lod(8, 4), pale, "end"), 60);
    if (b.fine) b.smooth(() => b.lathe([[0.019, 0], [0.013, 0.014], [0, 0.014]], 5, C.ink, { y: -0.012, z: 0.126, rx: Math.PI / 2, sz: 0.8 }), 30);
    for (const s of [-1, 1]) {
      b.at({ x: s * 0.085, y: 0.065, z: 0, rz: -s * 0.5 }, () => b.smooth(() => b.lathe([[0.036, -0.01], [0.032, 0.03], [0, 0.05]], b.lod(7, 3), TIGER, { sz: 0.55 }), 50));
      if (!b.fine) {
        b.face([[s * 0.047 - 0.016, 0.01, 0.105], [s * 0.047 + 0.016, 0.01, 0.105], [s * 0.047 + 0.016, 0.032, 0.1], [s * 0.047 - 0.016, 0.032, 0.1]], C.ink);
        continue;
      }
      b.at({ x: s * 0.087, y: 0.07, z: 0.014, rz: -s * 0.5 }, () => b.face([[-0.018, 0, 0.008], [0.018, 0, 0.008], [0, 0.03, 0.006]], pale));
      // Mắt vàng xếch.
      const on = (x: number, y: number): P => [s * x, y, 0.108 - x * x * 5 - Math.max(0, y) * 0.28];
      const flat = (points: readonly P2[], lift: number, paint: string): void => {
        const list = points.map(([x, y]) => add(on(x, y), [0, 0, lift]));
        b.face(s > 0 ? list : list.reverse(), paint);
      };
      flat([[0.024, 0.014], [0.05, 0.01], [0.068, 0.028], [0.046, 0.035]], 0.004, C.hoe);
      flat([[0.04, 0.012], [0.052, 0.013], [0.052, 0.034], [0.042, 0.033]], 0.006, C.ink);
      flat([[0.02, 0.015], [0.048, 0.034], [0.073, 0.03], [0.048, 0.044]], 0.008, C.ink);
      flat([[0.006, 0.05], [0.04, 0.058], [0.006, 0.062]], 0.004, C.ink);
      flat([[0.006, 0.068], [0.03, 0.074], [0.006, 0.078]], 0.006, C.ink);
      for (const y of [-0.015, 0.012]) b.flap([[s * 0.1, y - 0.01, 0.045], [s * 0.114, y, 0.005], [s * 0.108, y + 0.01, 0.03]], C.ink);
    }
  });
}

function giacKhong(b: Sculpt): void {
  const k = physique({ bulk: 1.2, shoulder: 1.26 });
  const h = makeHead({
    skin: C.skinDark,
    jaw: 1.12,
    nose: { size: 1.05, wide: 1.25 },
    eyes: { open: 0.92, tilt: 9, iris: "#8a5a2c" },
    brow: { paint: C.ink, thick: 1.5, tilt: 11, raise: 0.2 },
    mouth: { smile: 0.9, smirk: 0.5, wide: 1.1 },
  });
  b.at({ s: 0.79 }, () => {
    b.at({ x: 0.33, z: 0.03, ry: 0.18 }, () => tiger(b));
    b.at({ x: -0.06 }, () => {
      leg(b, k, -1, { foot: [-0.25, 0, 0.1], pants: C.hoe, wraps: C.paper2, boot: { kind: "shoe", paint: C.woodDark }, turn: -0.6, knee: [-0.6, 0.1, 1], baggy: 1.12 });
      leg(b, k, 1, { foot: [0.14, 0, -0.06], pants: C.hoe, wraps: C.paper2, boot: { kind: "shoe", paint: C.woodDark }, turn: 0.5, baggy: 1.12 });
      skirt(b, k, { paint: C.hoe, hem: 0.3, flare: 0.17, deep: 0.145, folds: 8, ruffle: 0.01 });
      panel(b, k, { angle: -12, width: 0.13, length: 0.25, paint: C.son, lining: C.sonDark, border: C.hoeDark, out: 0.06 });
      bend(b, k, { lean: 0.04, twist: -0.12 }, () => {
        // Áo trễ vai phải, để trần cánh tay đánh quyền.
        torso(b, k, { paint: C.hoe, skin: C.skinDark, half: { side: -1, paint: C.skinDark } });
        strap(b, k, [[205, 0.43], [170, 0.54], [118, 0.65], [64, 0.68], [28, 0.63], [-2, 0.53], [-40, 0.44]], 0.062, C.son, 0.016);
        belt(b, k, { paint: C.son, tall: 0.06, knot: -35, tails: b.lod(0.2, 0), wind: [-0.04, 0.02] });
        if (b.fine) {
          const line = mix(C.skinDark, "#7a3b28", 0.4);
          band(b, k.front, [[-0.105, 0.6, 0.0015], [-0.055, 0.583, 0.003], [-0.012, 0.598, 0.0015]], 0.004, line);
          for (const y of [0.535, 0.495]) band(b, k.front, [[-0.055, y, 0.0015], [-0.03, y - 0.003, 0.0025], [-0.008, y, 0.0015]], 0.004, line);
        }
        arm(b, k, -1, { hand: [-0.25, 0.68, 0.27], elbow: [-1, -0.6, 0], skin: C.skinDark, bracer: C.son, hold: { kind: "fist", axis: [0.5, 1, -0.3] }, size: 1.25 });
        arm(b, k, 1, { hand: [0.375, 0.632, 0.05], elbow: [0.9, 0.2, -0.6], skin: C.skinDark, sleeve: { paint: C.hoe, cuff: C.son, reach: 0.66 }, hold: { kind: "open", palm: [0, -1, 0], fingers: [0.15, -0.15, 1], curl: 0.35 }, size: 1.15 });
        atHead(b, { turn: -0.12, s: 0.96, move: [0, 0, 0.01] }, () => {
          face(b, h, { scalp: true });
          scars(b, h, SIX);
        });
      });
    });
  });
}

// ───────────── Nhất Đậu: chú tiểu gánh hai thùng nước ─────────────

/** Thùng nước treo ba dây, `up` là chiều cao tới đầu đòn gánh. */
function bucket(b: Sculpt, x: number, up: number, tilt: number): void {
  b.at({ x, y: up, rz: tilt }, () => {
    b.lathe(
      b.fine
        ? [[0, -0.5], [0.098, -0.5], [0.105, -0.455], [0.11, -0.45], [0.115, -0.415], [0.112, -0.41], [0.123, -0.32], [0.128, -0.315], [0.131, -0.285], [0.128, -0.28], [0.112, -0.28], [0.108, -0.305], [0, -0.3]]
        : [[0, -0.5], [0.098, -0.5], [0.128, -0.28], [0.108, -0.305], [0, -0.3]],
      b.lod(12, 7),
      (i, j) => {
        if (!b.fine) return i === 1 ? C.woodLight : i === 3 ? C.water : C.woodDark;
        if (i === 3 || i === 7 || i === 2 || i === 4 || i === 6 || i === 8) return C.ironDark;
        return i === 0 ? C.woodDark : i >= 11 ? C.water : i >= 9 ? C.woodDark : j % 2 ? C.woodLight : mix(C.woodLight, C.wood, 0.5);
      },
    );
    for (const a of [0.5, 2.6, 4.7]) b.tube([[Math.sin(a) * 0.118, -0.285, Math.cos(a) * 0.118], [0, 0.005, 0]], 0.007, b.lod(4, 3), C.straw, false);
  });
}

function nhatDau(b: Sculpt): void {
  const k = physique({ waist: 0.35, shoulder: 0.84, bulk: 0.95, belly: 0.5 });
  const h = makeHead({
    skin: C.skin,
    wide: 1.05,
    cheek: 2.3,
    nose: { size: 0.55, wide: 0.9 },
    eyes: { size: 1.22, open: 1.1, tilt: 0, look: -0.5 },
    brow: { paint: C.woodDark, thick: 0.95, tilt: -10, raise: 0.5, long: 0.8 },
    mouth: { smile: 0.8, wide: 0.75 },
    blush: BLUSH,
  });
  b.at({ s: 0.64 }, () => {
    leg(b, k, -1, { foot: [-0.085, 0.045, 0.17], pants: C.paper2, boot: { kind: "sandal", paint: C.straw, sole: C.straw }, cut: 0.72, turn: -0.1, tiptoe: -0.3 });
    leg(b, k, 1, { foot: [0.085, 0.01, -0.1], pants: C.paper2, boot: { kind: "sandal", paint: C.straw, sole: C.straw }, cut: 0.72, turn: 0.1, tiptoe: 0.45 });
    skirt(b, k, { paint: C.hoe, hem: 0.16, flare: 0.185, deep: 0.17, folds: 10, border: C.hoeDark });
    bend(b, k, { lean: 0.06 }, () => {
      torso(b, k, { paint: C.hoe, skin: C.skin });
      lapels(b, k, { paint: C.hoeDark, under: C.paper });
      belt(b, k, { paint: C.son, knot: -25, tails: 0.13, tall: 0.05 });
      // Đòn tre oằn xuống vì nặng.
      const pole: P[] = [[-0.62, 0.64, -0.05], [-0.32, 0.72, -0.07], [0, 0.745, -0.085], [0.32, 0.72, -0.07], [0.62, 0.64, -0.05]];
      lock(b, pole, 0.021, (i) => (b.fine && i % 3 === 2 ? C.bambooDark : C.bamboo), { thick: 0.021, root: 0.7, tip: 0.7, sides: b.lod(7, 4) });
      for (const s of [-1, 1] as const) {
        arm(b, k, s, {
          hand: [s * 0.275, 0.735, -0.066],
          elbow: [s * 0.6, -1, 0.7],
          skin: C.skin,
          sleeve: { paint: C.hoe, cuff: C.hoeDark, mouth: 0.07, reach: 0.86 },
          hold: { kind: "grip", axis: [s * -1, 0.16, 0] },
        });
        bucket(b, s * 0.6, 0.652, s * 0.05);
      }
      atHead(b, { turn: -0.4, tip: -0.06, s: 1.24, move: [0, 0.01, 0.02] }, () => {
        face(b, h, { scalp: true });
        scars(b, h, [[-0.08, 0.93], [0, 0.94], [0.08, 0.93]]);
      });
    });
  });
}

export const thieuLam = {
  vien_dung: { draw: vienDung, frame: { y: 0.665, half: 0.27, turn: 0.3, x: -0.055 } },
  tue_minh: { draw: tueMinh, frame: { y: 0.69, half: 0.275, turn: 0.1, x: 0.075 } },
  giac_hai: { draw: giacHai, frame: { y: 0.6, half: 0.33, turn: 0.2, x: -0.02 } },
  giac_khong: { draw: giacKhong, frame: { y: 0.57, half: 0.33, turn: 0.1, x: 0.03 } },
  nhat_dau: { draw: nhatDau, frame: { y: 0.44, half: 0.335, turn: 0.85 } },
} satisfies Record<string, HeroModel>;
