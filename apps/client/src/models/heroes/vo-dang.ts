import { C } from "../palette.ts";
import { lerp, mix, type P, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  add, arm, atHead, belt, bend, blob, bun, chinBeard, face, hair, headband, lapels, leaf, leg, lock, makeHead, panel, physique, ribbon, skirt,
  staff, strap, sweep, sword, tassel, torso, whiskers,
} from "./parts.ts";

const MIST = "#6f97a3";
const MIST_DARK = "#44687a";
const MIST_PALE = "#b9cfd1";
const SAGE = "#8fae8a";
const CLOUD = "#eef1ea";

/** Mũ đạo sĩ: đài sen nhỏ úp lấy búi tóc, trâm ngang. Trong hệ trục đầu. */
function lotusCrown(b: Sculpt, paint: string, gold: string): void {
  b.at({ y: 1.0, z: -0.05 }, () => {
    b.lathe(b.fine ? [[0.17, 0], [0.19, 0.03], [0.15, 0.1], [0.19, 0.26], [0.12, 0.2]] : [[0.17, 0], [0.19, 0.26], [0.1, 0.2]], b.lod(8, 5), (i, j) => (i === 0 ? gold : j % 2 ? mix(paint, C.paper, 0.06) : paint));
    b.tube([[-0.34, 0.12, 0], [0.34, 0.12, 0]], 0.018, b.lod(4, 3), gold);
  });
}

// ───────────── Huyền Vi: thế thái cực, râu tóc và phất trần cuốn theo một luồng gió ─────────────

function huyenVi(b: Sculpt): void {
  const k = physique({ shoulder: 0.94, bulk: 0.88 });
  const h = makeHead({
    skin: C.skinPale,
    jaw: 0.9,
    cheek: 0.7,
    age: 1,
    nose: { size: 1.05, hook: 0.4 },
    eyes: { open: 0.66, tilt: -3, iris: "#6b6f68" },
    brow: { paint: C.hairWhite, thick: 1.1, tilt: -2, droop: 0.75 },
    mouth: { smile: 0.7 },
  });
  const sleeve = { paint: C.paper, cuff: C.ink, lining: MIST, mouth: 0.15 };
  b.at({ s: 0.78 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.08 + 0.01, 0, s * -0.03 + 0.08], pants: MIST, boot: { kind: "shoe", paint: C.ink, sole: C.paper }, from: 0.78 });
    else for (const s of [-1, 1]) lock(b, [[s * 0.08 + 0.01, 0.02, s * -0.03], [s * 0.095 + 0.01, 0.02, s * -0.03 + 0.19]], 0.032, C.ink, { thick: 0.024, root: 1, tip: 0.5, sides: 3 });
    skirt(b, k, { paint: C.paper, hem: 0.035, flare: 0.24, deep: 0.19, folds: 12, swell: 1.35, border: C.ink, wind: [0.07, -0.02] });
    panel(b, k, { angle: 4, width: 0.1, length: 0.33, paint: MIST, lining: MIST_DARK, border: C.ink, out: 0.12, wind: [0.06, 0], top: 0.42, lifted: 0.02 });
    bend(b, k, { twist: 0.12, tip: -0.05 }, () => {
      torso(b, k, { paint: C.paper, skin: C.skinPale });
      lapels(b, k, { paint: C.ink, under: MIST_PALE });
      belt(b, k, { paint: MIST_DARK, tall: 0.05 });
      // Tay phải vung phất trần lên cao, đuôi phất trần vòng qua đầu theo gió.
      const right: P = [-0.34, 0.83, 0.1];
      arm(b, k, -1, { hand: right, elbow: [-1, -0.7, 0.1], skin: C.skinPale, sleeve, hold: { kind: "grip", axis: [0.35, 1, 0] } });
      staff(b, add(right, [-0.05, -0.14, 0]), add(right, [0.085, 0.24, 0]), 0.011, C.woodDark, { bands: [0.04, 0.95], metal: C.hoe });
      const root = add(right, [0.088, 0.25, 0]);
      for (const [i, drop] of [[0, 0], [1, 0.05], [2, 0.1]] as const) {
        const tail: P[] = [[0, 0, 0], [0.1, 0.12 - drop * 0.4, -0.01 * i], [0.3, 0.13 - drop, -0.04 * i], [0.5, 0.02 - drop * 1.5, -0.05 * i], [0.62, -0.13 - drop, -0.05 * i]];
        if (!b.fine) ribbon(b, tail.map((p) => add(root, p)), [0.03, 0.075, 0.08, 0.055, 0.01], C.hairWhite);
        else lock(b, tail.map((p) => add(root, p)), 0.034, i === 1 ? mix(C.hairWhite, MIST_PALE, 0.35) : C.hairWhite, { thick: 0.022, wide: [0, 1, 0], root: 0.5, soft: 2, sides: i === 1 ? 4 : 5 });
      }
      // Tay trái đặt một quân cờ đen vào gió.
      const left: P = [0.29, 0.5, 0.19];
      arm(b, k, 1, { hand: left, elbow: [1, -0.5, -0.3], skin: C.skinPale, sleeve, hold: { kind: "point", axis: [-0.3, 1, 0], fingers: [0.45, -0.1, 1] } });
      if (b.fine) blob(b, add(left, [0.043, 0.008, 0.088]), [0.02, 0.009, 0.02], C.ink, 7, 4);
      atHead(b, { turn: 0.06, tip: 0.05 }, () => {
        face(b, h);
        hair(b, h, { paint: C.hairWhite, front: 0.84, peak: 0.03, burn: 0.3, puff: b.lod(0.045, 0.07) });
        lotusCrown(b, C.ink, C.hoe);
        chinBeard(b, h, { paint: C.hairWhite, length: 1.25, width: 0.95, sway: [0.42, 0.06] });
        whiskers(b, h, { paint: C.hairWhite, droop: 0.9, long: 1.5 });
        // Tóc dài thổi sang trái.
        for (const [x, drop, w] of b.fine ? ([[-0.1, 0.04, 0.24], [0.2, -0.08, 0.2]] as const) : ([[0.05, 0.03, 0.34]] as const)) {
          lock(b, [[x, 0.55, -0.36], [x + 0.12, 0.08 - drop, -0.52], [x + 0.42, -0.35 - drop, -0.5], [x + 0.85, -0.5 - drop, -0.4]], w, C.hairWhite, { thick: 0.06, soft: b.lod(2, 1), sides: b.lod(5, 4) });
        }
      });
    });
  });
}

// ───────────── Lạc Vân Tử: nằm nghiêng ngủ trên đụn mây ─────────────

/** Quạt giấy xòe trong mặt phẳng xy, nhài quạt ở gốc. */
function paperFan(b: Sculpt, r: number): void {
  const ribs = b.lod(9, 5);
  const rim = (k: number): P[] =>
    Array.from({ length: ribs }, (_, i): P => {
      const a = lerp(0.98, 0.1, i / (ribs - 1)) * Math.PI;
      return [Math.cos(a) * r * k, Math.sin(a) * r * k, b.fine ? (i % 2) * 0.012 : 0];
    });
  b.sheet([rim(0.12), rim(0.44)], C.woodLight);
  b.sheet([rim(0.44), rim(b.lod(0.9, 1))], C.paper, MIST_PALE);
  if (b.fine) b.sheet([rim(0.9), rim(1)], C.ink);
}

function lacVanTu(b: Sculpt): void {
  const k = physique({ bulk: 0.98, belly: 0.25 });
  const h = makeHead({
    skin: C.skin,
    age: 0.5,
    cheek: 1.25,
    nose: { size: 1.05, wide: 1.1 },
    eyes: { shut: "calm" },
    brow: { paint: C.hair, tilt: -9, raise: 0.4 },
    mouth: { smile: 0.6, smirk: 0.5 },
  });
  const sleeve = { paint: MIST, cuff: C.ink, lining: C.paper, mouth: 0.12 };
  // Mây: các đụn tròn xếp dài.
  const puffs: readonly (readonly [number, number, number, number])[] = [
    [-0.26, 0.1, 0.02, 0.145], [0.16, 0.1, 0, 0.165], [-0.05, 0.1, -0.05, 0.16], [0.34, 0.075, 0.03, 0.11], [-0.12, 0.07, 0.14, 0.12], [0.12, 0.065, 0.15, 0.11],
  ];
  for (const [x, y, z, r] of puffs) blob(b, [x, y, z], [r * 1.25, r * 0.92, r], (i) => (i < 1 ? MIST_PALE : CLOUD), b.lod(9, 5), b.lod(4, 3));
  // Hai đuôi mây cuộn ốc.
  for (const s of [-1, 1]) lock(b, [[s * 0.28, 0.05, 0.05], [s * 0.44, 0.035, 0.06], [s * 0.525, 0.09, 0.06], [s * 0.465, 0.15, 0.06], ...(b.fine ? [[s * 0.41, 0.11, 0.06] as P] : [])], 0.036, CLOUD, { thick: 0.06, wide: [0, 1, 0], root: 1, tip: 0.5, soft: b.lod(2, 1), sides: b.lod(5, 3) });
  // Người nằm nghiêng, đầu về phía tay phải: trục thân nằm dọc -x.
  b.at({ x: 0.4, y: 0.25, z: 0.03, rz: 1.5, s: 0.735 }, () => {
    leg(b, k, -1, { foot: [-0.06, 0.02, 0.02], pants: C.paper2, boot: { kind: "shoe", paint: C.ink, sole: C.paper }, from: 0.55, turn: -0.1 });
    leg(b, k, 1, { foot: [0.05, 0.1, 0.05], knee: [0.6, 0, 1], pants: C.paper2, boot: { kind: "shoe", paint: C.ink, sole: C.paper }, from: 0.55, turn: 0 });
    skirt(b, k, { paint: MIST, hem: 0.1, flare: 0.155, deep: 0.13, folds: 10, swell: 0.9, border: C.ink, wind: [-0.02, 0.03] });
    // Vạt áo chảy tràn khỏi mây.
    if (b.fine) panel(b, k, { angle: 18, width: 0.13, length: 0.33, paint: C.paper, lining: MIST_PALE, border: C.ink, out: 0.05, wind: [-0.15, 0.05], lifted: 0.02 });
    bend(b, k, { tip: 0.62, lean: 0.12 }, () => {
      torso(b, k, { paint: MIST, skin: C.skin });
      lapels(b, k, { paint: C.ink, under: C.paper, low: 0.56 });
      belt(b, k, { paint: C.ink, tall: 0.05, knot: 15, tails: 0.16, wind: [-0.1, 0.02] });
      // Tay phải chống má, khuỷu tì xuống mây.
      arm(b, k, -1, { hand: [-0.16, 0.77, 0.1], elbow: [-1, 0.25, 0.5], skin: C.skin, sleeve: { ...sleeve, reach: 0.8 }, hold: { kind: "open", palm: [1, 0.2, 0], fingers: [0.1, 1, 0.15], curl: 0.3, spread: 0.1 } });
      // Tay trái gác hông, quạt giấy xòe úp lên bụng.
      const left: P = [0.15, 0.45, 0.2];
      arm(b, k, 1, { hand: left, elbow: [1, 0, -0.2], skin: C.skin, sleeve, hold: { kind: "grip", axis: [-0.55, 0.8, 0.2] } });
      b.aim(add(left, [-0.005, 0.01, 0.01]), [1, -0.1, 0.3], [0.1, 1, 0.1], () => paperFan(b, 0.235));
      atHead(b, { tip: 0.42, nod: 0.08, turn: 0.05, move: [0, 0, 0.01] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.82, peak: 0.03 });
        bun(b, [-0.05, 1.13, -0.1], 0.14, C.hair, { tie: C.paper, pin: b.fine ? C.woodLight : undefined, tilt: -0.2 });
        if (b.fine) chinBeard(b, h, { paint: C.hair, length: 0.3, width: 0.55, sway: [-0.08, 0.02] });
        else lock(b, [[0, 0.16, 0.36], [-0.08, -0.26, 0.42]], 0.1, C.hair, { thick: 0.05, root: 1, sides: 3 });
        if (b.fine) whiskers(b, h, { paint: C.hair, droop: 0.8, long: 0.9, thick: 0.9 });
        for (const [x, z] of b.fine ? ([[-0.33, 0.02], [-0.26, -0.2]] as const) : []) {
          lock(b, [[x, 0.6, z], [x - 0.08, 0.3, z], [x - 0.2, 0.05, z + 0.02], [x - 0.42, -0.12, z + 0.06]], 0.07, C.hair, { thick: 0.04, soft: 1, sides: b.lod(5, 3) });
        }
      });
    });
  });
}

// ───────────── Tống Hành Chu: đứng trên ngọn sóng, kiếm đưa ngang trên đầu ─────────────

/** Sóng cuộn quanh chân: mỗi ngọn là một dải nước thuôn, lưng xanh, mép bọt trắng, đầu cuộn ốc. */
function waves(b: Sculpt): void {
  const pale = mix(C.water, CLOUD, 0.3);
  blob(b, [0, 0, 0], [0.34, 0.045, 0.27], (i) => (i > b.lod(2, 0) ? CLOUD : C.water), b.lod(9, 7), b.lod(4, 2));
  const curl = (flip: number, at: P, size: number, paint: string): void => {
    const path: P[] = [[-0.5, 0.0, 0.3], [-0.12, 0.05, 0.05], [0.3, 0.24, -0.06], [0.5, 0.62, -0.08], [0.36, 0.93, -0.04], [0.08, 0.9, 0.02], [0.06, 0.68, 0.05]];
    const put = (lift: number): P[] => path.map(([x, y, z], i) => {
      const [out, up] = i < 2 ? [0, 1] : i < 4 ? [1, 0.2] : i === 4 ? [0.3, 1] : [-0.7, 0.6];
      return [at[0] + (x + out * lift) * size * flip, at[1] + (y + up * lift) * size, at[2] + z * size];
    });
    lock(b, put(0).filter((_, i) => b.fine || size > 0.4 || (i !== 1 && i !== 4)), size * b.lod(0.17, 0.195), paint, { thick: size * 0.1, wide: [0, 0, 1], root: 0.5, tip: 0.35, soft: b.lod(2, 1), sides: b.lod(4, 3) });
    if (b.fine) lock(b, put(0.1), size * 0.1, CLOUD, { thick: size * 0.05, wide: [0, 0, 1], root: 0.3, tip: 0.3, soft: 2, sides: 3 });
  };
  curl(-1, [-0.16, 0, -0.16], 0.46, C.water);
  curl(1, [0.22, 0, -0.1], 0.33, pale);
  if (b.fine) for (const [x, y, z, r] of [[-0.3, 0.47, -0.17, 0.028], [-0.42, 0.37, -0.16, 0.02]] as const) blob(b, [x, y, z], [r, r, r], CLOUD, 5, 3);
}

function tongHanhChu(b: Sculpt): void {
  const k = physique({ shoulder: 1.06 });
  const h = makeHead({
    skin: C.skin,
    jaw: 1.02,
    eyes: { open: 0.86, tilt: 9, look: 0.6, iris: "#4f5b52" },
    brow: { paint: C.hair, thick: 1.3, tilt: 13 },
    mouth: { smile: 0.7, smirk: 0.6 },
  });
  const sleeve = { paint: MIST, cuff: C.ink, reach: 0.5 };
  b.at({ s: 0.77 }, () => {
    waves(b);
    b.at({ y: 0.045 }, () => {
      leg(b, k, -1, { foot: [-0.19, 0.03, -0.1], pants: C.paper, boot: { kind: "bare", paint: C.skin }, cut: 0.62, turn: -0.5, baggy: 1.1, tiptoe: 0.25 });
      leg(b, k, 1, { foot: [0.17, 0, 0.16], pants: C.paper, boot: { kind: "bare", paint: C.skin }, cut: 0.62, turn: 0.45, baggy: 1.1, knee: [0.6, 0.1, 1] });
      skirt(b, k, { paint: MIST, hem: 0.3, flare: 0.17, deep: 0.145, folds: 9, border: C.ink, wind: [-0.02, -0.02] });
      panel(b, k, { angle: 185, width: 0.17, length: 0.38, paint: MIST, lining: C.paper, border: C.ink, out: 0.07, wind: [-0.2, -0.1], lift: 0.13, point: 0.3 });
      bend(b, k, { lean: 0.05, twist: 0.3, tip: 0.08 }, () => {
        torso(b, k, { paint: MIST, skin: C.skin });
        lapels(b, k, { paint: C.ink, under: C.paper, low: 0.56 });
        belt(b, k, { paint: C.straw, tall: 0.05, knot: -40, tails: 0.15, wind: [-0.06, 0] });
        // Kiếm nâng ngang qua đỉnh đầu, mũi chúc về trước.
        const right: P = [-0.22, 0.965, 0.09];
        const blade: P = [1, 0.06, 0.42];
        arm(b, k, -1, { hand: right, elbow: [-1, 0.1, 0], skin: C.skin, sleeve, bracer: C.paper3, hold: { kind: "grip", axis: blade }, size: 1.08 });
        sword(b, right, blade, [-0.42, 0.2, 1], { length: 0.74, width: 0.046, guard: C.silver, grip: C.chamDark, tassel: MIST_DARK });
        arm(b, k, 1, { hand: [0.24, 0.6, 0.27], elbow: [0.9, -0.8, 0], skin: C.skin, sleeve, bracer: C.paper3, hold: { kind: "point", axis: [-0.5, 1, 0], fingers: [0.35, 0.25, 1] } });
        atHead(b, { turn: 0.02, nod: 0.02, tip: 0.02, move: [0, 0, 0.01] }, () => {
          face(b, h);
          hair(b, h, { paint: C.hair, front: 0.79, peak: 0.05 });
          headband(b, h, { paint: C.paper, y: 0.75, tall: 0.07, lift: 0.055 });
          // Đuôi ngựa buộc cao, hất theo đà quay.
          if (b.fine) blob(b, [-0.02, 0.98, -0.36], [0.1, 0.1, 0.1], C.paper, 7, 3);
          lock(b, [[-0.02, 0.98, -0.4], [-0.2, 1.05, -0.66], [-0.5, 0.78, -0.82], [-0.72, 0.35, -0.8], [-0.95, 0.15, -0.72]], 0.13, C.hair, { thick: 0.1, soft: b.lod(2, 1), sides: b.lod(6, 3) });
          for (const d of b.fine ? [0.03] : []) ribbon(b, [[-0.05, 0.96, -0.38], [-0.3, 0.84 - d, -0.58], [-0.62, 0.78 - d * 2, -0.6], [-0.9, 0.62 - d * 2, -0.62]], 0.06, C.paper, { back: C.paper2, soft: 2 });
          for (const s of b.fine ? [-1, 1] : []) lock(b, [[s * 0.3, 0.74, 0.22], [s * 0.37, 0.52, 0.2], [s * 0.36, 0.3, 0.19]], 0.035, C.hair, { soft: 1, sides: 4 });
        });
      });
    });
  });
}

// ───────────── Diệp Tĩnh: vác cuốc thuốc, giỏ hoa treo đầu cán ─────────────

/** Giỏ đan tròn đầy lá, tâm miệng giỏ ở gốc. */
function basket(b: Sculpt, r: number, tall: number): void {
  b.lathe(
    b.fine ? [[0, -tall], [r * 0.72, -tall], [r * 0.9, -tall * 0.66], [r * 0.98, -tall * 0.33], [r, 0], [r * 1.08, 0.012], [r * 1.02, 0.03], [r * 0.85, 0], [0, -tall * 0.12]] : [[0, -tall], [r * 0.75, -tall], [r, 0], [0, -tall * 0.1]],
    b.lod(9, 6),
    (i, j) => (b.fine ? (i === 5 || i === 6 ? C.wood : i > 6 ? C.leafDark : (i + j) % 2 ? C.woodLight : C.straw) : i === 2 ? C.leafDark : C.woodLight),
  );
}

function diepTinh(b: Sculpt): void {
  const k = physique({ female: true });
  const h = makeHead({
    skin: C.skinPale,
    jaw: 0.87,
    cheek: 1.05,
    nose: { size: 0.72, wide: 0.8 },
    eyes: { open: 0.7, tilt: -4, size: 1.05, iris: "#66703f" },
    brow: { paint: C.hair, thick: 0.75, tilt: -8, raise: 0.2 },
    mouth: { lips: "~#c9665a", smile: 0.45, wide: 0.82 },
    blush: mix(C.skinPale, "#e58a78", 0.22),
    lashes: true,
  });
  const sleeve = { paint: C.paper, cuff: SAGE, lining: MIST_PALE, mouth: 0.1 };
  b.at({ s: 0.76 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.05, 0, 0.1], pants: C.paper, boot: { kind: "shoe", paint: MIST_DARK }, from: 0.9, turn: s * 0.15 });
    skirt(b, k, { paint: C.paper, hem: 0.03, flare: 0.185, deep: 0.155, folds: 12, swell: 1.6, border: MIST });
    // Áo khoác dài không cài: hai vạt trước và lưng màu cỏ thuốc.
    for (const angle of [-62, 62]) panel(b, k, { angle, width: 0.1, length: 0.31, paint: SAGE, border: C.ink, lining: MIST_PALE, out: 0.068, spread: 1.4, top: k.waist + 0.02, lifted: 0.016 });
    panel(b, k, { angle: 180, width: 0.16, length: 0.33, paint: SAGE, border: C.ink, lining: MIST_PALE, out: 0.085, spread: 1.5, top: k.waist + 0.02, lifted: 0.016 });
    torso(b, k, { paint: SAGE, skin: C.skinPale });
    lapels(b, k, { paint: C.ink, under: C.paper, low: 0.57, width: 0.014 });
    belt(b, k, { paint: MIST, tall: 0.05, knot: 12, tails: 0.24, out: 0.08 });
    // Cuốc gác vai phải, giỏ thuốc treo gần lưỡi cuốc.
    const grip: P = [-0.105, 0.545, 0.19];
    const d: P = [-0.52, 0.55, -0.5];
    const at = (t: number): P => add(grip, d, t);
    staff(b, at(-0.16), at(0.86), 0.0115, C.woodDark, { bands: [0.97], metal: C.ironDark });
    b.aim(at(0.84), [-0.1, -1, 0.1], [-0.6, 0, -0.6], () => b.plate([[-0.02, -0.03], [-0.02, 0.03], [0.06, 0.035], [0.17, 0.055], [0.17, -0.045], [0.06, -0.025]], 0.014, C.ironLight, {}, C.steel));
    const hook = at(0.66);
    b.at({ x: hook[0], y: hook[1] - 0.2, z: hook[2] }, () => {
      basket(b, 0.1, 0.12);
      for (const s of b.fine ? [-1, 1] : [1]) b.tube([[s * 0.1, 0.01, 0], [s * 0.06, 0.12, 0], [0, 0.195, 0]], 0.006, b.lod(4, 3), C.wood, false);
      const herbs: readonly (readonly [number, number, string])[] = [[0.3, 0.13, C.leaf], [1.4, 0.15, SAGE], [2.6, 0.12, C.leaf], [3.7, 0.14, C.leafDark], [5, 0.15, SAGE]];
      for (const [a, long, paint] of herbs) leaf(b, [Math.sin(a) * 0.03, 0, Math.cos(a) * 0.03], [Math.sin(a), 1.1, Math.cos(a)], [-Math.sin(a), 1, -Math.cos(a)], long, 0.055, paint);
      for (const [x, y, z] of b.fine ? ([[0.05, 0.05, 0.05], [-0.05, 0.065, 0.03], [0, 0.085, -0.03]] as const) : ([[0, 0.05, 0.03]] as const)) blob(b, [x, y, z], [0.024, 0.02, 0.024], C.paper, 5, b.lod(3, 2));
    });
    arm(b, k, -1, { hand: grip, elbow: [-1, -0.8, 0], skin: C.skinPale, sleeve, hold: { kind: "grip", axis: d } });
    // Tay trái hạ ngang bụng, lòng bàn tay úp: giữ nhịp thở.
    arm(b, k, 1, { hand: [0.14, 0.485, 0.21], elbow: [1, -0.5, -0.2], skin: C.skinPale, sleeve, hold: { kind: "open", palm: [0, -1, 0.1], fingers: [-0.8, 0.05, 0.6], curl: 0.15, spread: 0.1 } });
    atHead(b, { turn: 0.08, nod: 0.07, tip: 0.05, move: [0, 0, 0.008] }, () => {
      face(b, h);
      hair(b, h, { paint: C.hair, front: 0.81, peak: 0.03, burn: 0.36 });
      // Búi lệch sau đầu cài trâm gỗ, tóc dài buông thẳng sau lưng.
      bun(b, [0.03, 1.04, -0.3], 0.16, C.hair, { tie: SAGE, pin: C.woodLight, tilt: -0.5, tall: 0.85 });
      lock(b, [[0, 0.6, -0.34], [0, 0.1, -0.5], [0.02, -0.5, -0.46], [0, -1.05, -0.42]], 0.26, C.hair, { thick: 0.09 });
      for (const s of b.fine ? [-1, 1] : []) lock(b, [[s * 0.37, 0.52, 0.1], [s * 0.39, 0.2, 0.12], [s * 0.34, -0.16, 0.2], [s * 0.3, -0.42, 0.26]], 0.05, C.hair, { thick: 0.03, soft: 2, sides: 5 });
      if (b.fine) for (const [x, y] of [[0.5, 0.7], [0.95, 0.2]] as const) leaf(b, [0.2, 0.9, 0.16], [x, y, 0.1], [0.1, 0.5, 1], 0.17, 0.09, SAGE);
    });
  });
}

// ───────────── Bạch Thạch: gùi thuốc cao quá đầu, đèn lồng trăng tròn ─────────────

/** Củ sâm cau có, cổ củ ở gốc, thân hướng lên. */
function ginseng(b: Sculpt): void {
  const flesh = "#dcb777";
  b.smooth(() => sweep(b, [[0, 0.02, 0], [0, 0.05, 0.005], [0, 0.1, 0.01], [0, 0.15, 0.01]], [[0.016, 0.016], [0.046, 0.04], [0.042, 0.036], [0.016, 0.016]], [1, 0, 0], b.lod(7, 4), flesh), 60);
  for (const s of [-1, 1]) {
    if (b.fine) lock(b, [[s * 0.01, -0.02, 0.01], [s * 0.032, -0.07, 0.015], [s * 0.025, -0.13, 0.03]], 0.02, flesh, { thick: 0.018, soft: 1, sides: 5 });
    if (b.fine) lock(b, [[s * 0.03, 0.08, 0.01], [s * 0.075, 0.075, 0.02], [s * 0.09, 0.11, 0.02]], 0.013, flesh, { thick: 0.012, soft: 1, sides: 4 });
    leaf(b, [0, 0.145, 0.01], [s * 0.9, 1, 0.1], [-s, 0.6, 0.4], 0.13, 0.06, C.leaf);
    if (!b.fine) continue;
    const eye: P[] = [[s * 0.008, 0.098, 0.051], [s * 0.023, 0.1, 0.047], [s * 0.025, 0.113, 0.044], [s * 0.007, 0.105, 0.051]];
    b.face(s > 0 ? eye : eye.reverse(), C.ink);
  }
  if (b.fine) b.face([[-0.011, 0.076, 0.053], [0, 0.083, 0.054], [0.011, 0.076, 0.053], [0, 0.088, 0.054]], C.ink);
}

function bachThach(b: Sculpt): void {
  const k = physique({ waist: 0.365, shoulder: 0.86, bulk: 0.92 });
  const h = makeHead({
    skin: C.skin,
    wide: 1.03,
    cheek: 1.8,
    jaw: 0.95,
    nose: { size: 0.6, wide: 0.9 },
    eyes: { size: 1.22, open: 1.12, tilt: 2, look: -0.7 },
    brow: { paint: C.hair, tilt: -7, raise: 0.6, long: 0.85 },
    mouth: { open: 0.35, smile: 0.5, wide: 0.6 },
    blush: mix(C.skin, "#e2705c", 0.28),
  });
  const sleeve = { paint: MIST_DARK, cuff: C.paper, reach: 0.72, mouth: 0.065 };
  b.at({ s: 0.67 }, () => {
    leg(b, k, -1, { foot: [-0.09, 0, 0.09], pants: C.paper2, boot: { kind: "shoe", paint: C.straw, sole: C.wood }, turn: -0.15 });
    leg(b, k, 1, { foot: [0.1, 0.01, -0.07], pants: C.paper2, boot: { kind: "shoe", paint: C.straw, sole: C.wood }, turn: 0.3, tiptoe: 0.35 });
    skirt(b, k, { paint: MIST_DARK, hem: 0.215, flare: 0.165, deep: 0.145, folds: 9, border: C.ink });
    bend(b, k, { lean: 0.12 }, () => {
      torso(b, k, { paint: MIST_DARK, skin: C.skin });
      lapels(b, k, { paint: C.ink, under: C.paper });
      belt(b, k, { paint: C.straw, tall: 0.045, knot: 30, tails: 0.1 });
      if (b.fine) for (const s of [-1, 1]) strap(b, k, [[s * 125, 0.655], [s * 58, 0.665], [s * 42, 0.56], [s * 85, 0.45]], 0.03, C.wood, 0.018);
      // Gùi mây đầy cây thuốc.
      b.at({ y: 0.72, z: -0.2, rx: -0.12 }, () => {
        basket(b, 0.16, 0.36);
        // Lá to bản xòe ngang, xen nấm đỏ và cúc trắng cho khỏi giống cặp sừng.
        const greens: readonly (readonly [number, number, number, number, string])[] = [
          [0.5, 0.26, 0.15, 1, C.leaf], [1.45, 0.3, 0.16, 0.45, SAGE], [2.3, 0.3, 0.14, 1.2, C.leafDark], [3.4, 0.32, 0.15, 0.9, C.leaf], [4.1, 0.3, 0.14, 1.3, SAGE], [4.85, 0.3, 0.16, 0.5, C.leaf], [5.7, 0.26, 0.14, 1.1, C.leafDark],
        ];
        for (const [a, long, w, up, paint] of b.fine ? greens : greens.filter((_, i) => i !== 0 && i !== 6)) leaf(b, [Math.sin(a) * 0.07, -0.01, Math.cos(a) * 0.05], [Math.sin(a), up, Math.cos(a) * 0.6], Math.abs(Math.sin(a)) > 0.45 ? [0, 0.5, 1] : [-Math.sin(a) * up, 1, -Math.cos(a) * up], long, w, paint);
        for (const [x, y, z, r] of b.fine ? ([[0.1, 0.17, 0.03, 0.08], [-0.09, 0.13, 0.05, 0.065], [-0.01, 0.27, -0.04, 0.07]] as const) : ([[0.1, 0.17, 0.03, 0.085], [-0.03, 0.27, -0.01, 0.1]] as const)) {
          b.tube([[x, -0.03, z], [x, y, z]], r * 0.3, b.lod(4, 3), C.paper, false);
          b.smooth(() => b.lathe(b.fine ? [[0, y - r * 0.15], [r, y - r * 0.1], [r * 0.82, y + r * 0.45], [0, y + r * 0.75]] : [[0, y - r * 0.15], [r, y], [0, y + r * 0.75]], b.lod(6, 4), (i) => (i ? "#b65a45" : C.paper), { x, z }), 50);
        }
      });
      // Tay trái giơ đèn lồng tròn như trăng.
      const left: P = [0.26, 0.72, 0.16];
      arm(b, k, 1, { hand: left, elbow: [0.8, -1, 0], skin: C.skin, sleeve, hold: { kind: "grip", axis: [0.3, 1, 0.1] } });
      lock(b, [add(left, [-0.04, -0.12, -0.01]), ...(b.fine ? [left] : []), add(left, [0.08, 0.24, 0.02]), add(left, [0.19, 0.33, 0.04]), add(left, [0.26, 0.29, 0.05])], 0.011, C.bambooDark, { thick: 0.011, root: 1, tip: 0.7, soft: b.lod(2, 1), sides: b.lod(4, 3) });
      const lamp = add(left, [0.25, 0.1, 0.05]);
      b.tube([add(lamp, [0, 0.19, 0]), add(lamp, [0, 0.1, 0])], 0.004, 3, C.son, false);
      b.at({ x: lamp[0], y: lamp[1], z: lamp[2] }, () =>
        b.lathe(
          b.fine ? [[0, -0.115], [0.05, -0.115], [0.05, -0.1], [0.092, -0.068], [0.118, 0], [0.092, 0.068], [0.05, 0.1], [0.05, 0.115], [0, 0.115]] : [[0, -0.112], [0.05, -0.112], [0.118, 0], [0.05, 0.112], [0, 0.112]],
          b.lod(8, 6),
          (i, j) => ((b.fine ? i < 2 || i > 5 : i < 1 || i > 2) ? C.woodDark : j % 2 ? C.glow : "!#ffd98a"),
        ),
      );
      if (b.fine) tassel(b, add(lamp, [0, -0.11, 0]), 0.1, C.son);
      const right: P = [-0.22, 0.6, 0.27];
      arm(b, k, -1, { hand: right, elbow: [-0.8, -1, 0], skin: C.skin, sleeve, hold: { kind: "grip", axis: [0, 1, 0.1] } });
      b.at({ x: right[0], y: right[1], z: right[2] }, () => ginseng(b));
      atHead(b, { turn: -0.2, nod: 0.02, tip: -0.05, s: 1.16, move: [0, 0.005, 0.02] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.76, temple: 0.62, burn: 0.44, nape: 0.1, puff: b.lod(0.06, 0.085) });
        bun(b, [0, 1.13, -0.02], 0.12, C.hair, { tie: C.paper });
        for (const [x, s] of b.fine ? ([[-0.09, -1], [0.07, 1]] as const) : []) lock(b, [[x, 0.86, 0.34], [x + s * 0.03, 0.75, 0.43], [x + s * 0.07, 0.66, 0.425]], 0.05, C.hair, { thick: 0.025, soft: 1, sides: 4 });
      });
    });
  });
}

export const voDang = {
  huyen_vi: { draw: huyenVi, frame: { y: 0.71, half: 0.27, turn: 0.15, x: 0.02 } },
  lac_van_tu: { draw: lacVanTu, frame: { y: 0.46, half: 0.25, turn: 0.1, x: -0.12 } },
  tong_hanh_chu: { draw: tongHanhChu, frame: { y: 0.7, half: 0.27, turn: 0.1, x: 0.0 } },
  diep_tinh: { draw: diepTinh, frame: { y: 0.645, half: 0.25, turn: 0.2, x: -0.05 } },
  bach_thach: { draw: bachThach, frame: { y: 0.585, half: 0.27, turn: 0.1, x: 0.03 } },
} satisfies Record<string, HeroModel>;
