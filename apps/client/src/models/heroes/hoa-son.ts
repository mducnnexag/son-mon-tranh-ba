import { C } from "../palette.ts";
import { lerp, mix, type P, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  add, arm, atHead, belt, bend, bun, chinBeard, face, hair, headband, lapels, leg, lock, makeHead, panel, physique, ribbon, saber, scabbard, skirt, staff, strap, sweep, sword, torso, unit, whiskers,
} from "./parts.ts";

const SKY = "#a9bfd3";

// ───────────── Thẩm Trường Phong: kiếm ngang ngực mới rút một gang, đợi nghe hết câu trả lời ─────────────

function thamTruongPhong(b: Sculpt): void {
  const k = physique({ shoulder: 1.1 });
  const beard = "#4a4543";
  const h = makeHead({
    skin: C.skin,
    jaw: 1,
    cheek: 0.8,
    age: 0.5,
    nose: { size: 1.05 },
    eyes: { open: 0.6, tilt: 5, iris: "#54443c" },
    brow: { paint: C.hair, thick: 1.2, tilt: 5, long: 1.2 },
    mouth: { smile: 0.1 },
  });
  const sleeve = { paint: C.cham, cuff: C.paper, lining: SKY, mouth: 0.13 };
  b.at({ s: 0.82 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.075, 0, 0.1], pants: C.paper, boot: { kind: "shoe", paint: C.ink, sole: C.paper }, from: 0.88, turn: s * 0.2 });
    skirt(b, k, { paint: C.paper, hem: 0.035, flare: 0.175, deep: 0.15, folds: 10, swell: 1.3, border: SKY });
    // Áo khoác dài xẻ trước, tà trái bị gió núi thổi tạt.
    for (const [angle, side, out] of [[-58, 0.0, 0.07], [60, 0.09, 0.09]] as const) panel(b, k, { angle, width: 0.13, length: 0.36, paint: C.cham, lining: SKY, border: C.hoe, out, spread: 1.5, wind: [side, 0], top: k.waist + 0.02, lifted: 0.016 });
    panel(b, k, { angle: 180, width: 0.2, length: 0.38, paint: C.cham, lining: SKY, border: C.hoe, out: 0.11, spread: 1.6, wind: [0.1, -0.03], top: k.waist + 0.02, lifted: 0.016 });
    torso(b, k, { paint: C.cham, skin: C.skin });
    lapels(b, k, { paint: C.paper, under: SKY, low: 0.6, width: 0.021 });
    belt(b, k, { paint: C.chamDark, tall: 0.055, buckle: C.hoe });
    // Tay trái giữ vỏ, tay phải cầm chuôi: thân kiếm lộ ra một gang giữa hai tay.
    const axis: P = [1, 0.05, -0.04];
    const right: P = [-0.195, 0.535, 0.245];
    const left = add(right, axis, 0.37);
    sword(b, right, axis, [0, 1, 0.1], { length: 0.3, width: 0.046, guard: C.hoe, grip: C.chamDark, tassel: C.son });
    scabbard(b, add(right, axis, 0.25), axis, [0, 1, 0.1], { length: 0.5, width: 0.056, paint: C.ink, metal: C.hoe });
    arm(b, k, -1, { hand: right, elbow: [-1, -0.45, -0.1], skin: C.skin, sleeve, hold: { kind: "grip", axis } });
    arm(b, k, 1, { hand: left, elbow: [1, -0.45, -0.1], skin: C.skin, sleeve, hold: { kind: "grip", axis }, size: 1.08 });
    atHead(b, { nod: 0.02 }, () => {
      face(b, h);
      hair(b, h, { paint: C.hair, front: 0.83, peak: 0.05 });
      // Quan ngọc cao cài trâm vàng.
      b.at({ y: 1.0, z: -0.06 }, () => {
        b.lathe(b.fine ? [[0.15, 0], [0.165, 0.03], [0.13, 0.09], [0.15, 0.33], [0.09, 0.36]] : [[0.15, 0], [0.13, 0.33], [0, 0.36]], b.lod(7, 5), (i, j) => (i === 0 ? C.hoe : j % 2 ? SKY : C.silver), { sz: 0.9 });
        if (b.fine) b.tube([[-0.32, 0.12, 0], [0.32, 0.15, 0]], 0.02, 4, C.hoe);
      });
      // Râu ba chòm.
      chinBeard(b, h, { paint: beard, length: 0.72, width: 0.5, sway: [0.03, 0.02] });
      whiskers(b, h, { paint: beard, droop: 0.9, long: 1.05 });
      for (const s of b.fine ? [-1, 1] : []) lock(b, [[s * 0.3, 0.34, 0.14], [s * 0.3, 0.08, 0.22], [s * 0.26, -0.24, 0.26]], 0.05, beard, { thick: 0.035, soft: 1, sides: 5 });
      lock(b, [[0, 0.6, -0.34], [0, 0.05, -0.5], [0.08, -0.5, -0.48], [0.2, -0.85, -0.42]], 0.26, C.hair, { thick: 0.09, soft: b.lod(2, 1) });
    });
  });
}

// ───────────── Cố Kiếm Nô: nan quạt bảy thanh kiếm sau lưng, thanh thứ tám vừa tuốt ─────────────

/** Kiếm còn trong vỏ: `at` là giữa vỏ, `dir` hướng về chuôi. */
function sheathed(b: Sculpt, at: P, dir: P, paint: string, reach: number): void {
  const p = (t: number): P => add(at, dir, t);
  const flat: P = [dir[1], -dir[0], 0];
  sweep(b, [p(-0.28), p(reach)], [[0.014, 0.01], [0.03, 0.018]], flat, 4, paint, b.fine ? "start" : "none");
  if (!b.fine) {
    sweep(b, [p(reach - 0.01), p(reach + 0.045)], [[0.05, 0.02], [0.012, 0.01]], flat, 3, C.hoe, "none");
    return sweep(b, [p(reach + 0.02), p(reach + 0.16)], [[0.014, 0.014], [0.022, 0.018]], flat, 3, C.paper2, "end");
  }
  sweep(b, [p(reach - 0.005), p(reach + 0.025)], [[0.052, 0.022], [0.045, 0.018]], flat, 4, C.hoe);
  // Cán bọc vải và đốc kiếm vàng.
  sweep(b, [p(reach + 0.02), p(reach + 0.128), p(reach + 0.13), p(reach + 0.165)], [[0.015, 0.014], [0.017, 0.016], [0.028, 0.02], [0.02, 0.016]], flat, 4, (i) => (i ? C.hoe : C.paper2), "end");
}

function coKiemNo(b: Sculpt): void {
  const k = physique({ shoulder: 0.98, bulk: 0.94 });
  const h = makeHead({
    skin: C.skin,
    jaw: 0.98,
    cheek: 0.6,
    age: 0.9,
    nose: { size: 1.1, hook: 0.3 },
    eyes: { open: 0.52, tilt: -7, iris: "#6b6258" },
    brow: { paint: C.hairGrey, thick: 1.5, tilt: 11 },
    mouth: { smile: -0.05 },
  });
  const worn = "#2c4059";
  b.at({ s: 0.78 }, () => {
    leg(b, k, -1, { foot: [-0.095, 0, 0.065], pants: C.paper3, boot: { kind: "shoe", paint: C.ink, sole: C.paper3 }, from: 0.68, knee: [0, 0.1, 0.6], turn: -0.35 });
    leg(b, k, 1, { foot: [0.1, 0, -0.04], pants: C.paper3, boot: { kind: "shoe", paint: C.ink, sole: C.paper3 }, from: 0.6, knee: [0.1, 0.1, 0.6], turn: 0.4 });
    skirt(b, k, { paint: worn, hem: 0.15, flare: 0.185, deep: 0.18, folds: 8, border: C.chamLight, wind: [0.01, 0.01] });
    bend(b, k, { lean: 0.13, twist: -0.12 }, () => {
      torso(b, k, { paint: worn, skin: C.skin });
      lapels(b, k, { paint: C.paper2, under: C.coal });
      if (b.fine) belt(b, k, { paint: C.woodDark, tall: 0.05, buckle: C.hoeDark });
      if (b.fine) strap(b, k, [[120, 0.66], [56, 0.665], [8, 0.56], [-50, 0.45]], 0.042, C.wood, 0.024);
      // Nan quạt bảy thanh kiếm, chuôi hướng ra ngoài.
      [C.chamDark, C.son, C.woodDark, C.dong, C.hoeDark, C.sonDark, C.chamLight].forEach((paint, i) => {
        const a = ((i - 3) / 3) * 1.13;
        sheathed(b, [0, 0.47, -0.145 - (i % 2) * 0.04], unit([Math.sin(a), Math.cos(a), -0.05]), paint, 0.5 + (i % 2 ? 0 : 0.06));
      });
      if (b.fine) b.plate([[-0.09, -0.07], [0.09, -0.07], [0.1, 0.07], [-0.1, 0.07]], 0.03, C.wood, { y: 0.47, z: -0.225 }, C.woodDark);
      // Thanh thứ tám chếch xuống, tay trái bắt kiếm quyết lắng nghe.
      const right: P = [-0.29, 0.53, 0.19];
      const blade: P = [-0.9, 0.12, 0.32];
      const sleeve = { paint: worn, cuff: C.chamLight, lining: C.coal, mouth: 0.07, reach: 0.86 };
      arm(b, k, -1, { hand: right, elbow: [-0.7, -1, -0.3], skin: C.skin, sleeve, hold: { kind: "grip", axis: blade } });
      sword(b, right, blade, [0.1, 1, 0], { length: 0.66, width: 0.05, guard: C.hoe, grip: C.ink });
      arm(b, k, 1, { hand: [0.13, 0.6, 0.27], elbow: [1, -0.8, 0], skin: C.skin, sleeve, hold: { kind: "point", axis: [-0.9, 0.1, 0.2], fingers: [-0.1, 1, 0.1] } });
      atHead(b, { nod: 0.06, turn: -0.06, move: [0, -0.005, 0.03] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hairGrey, front: 0.86, peak: 0.02, temple: 0.72, burn: 0.34, streak: mix(C.hairGrey, C.ink, 0.1) });
        bun(b, [0, 1.07, -0.1], 0.12, C.hairGrey, { tie: C.cham });
        chinBeard(b, h, { paint: C.hairGrey, length: 0.52, width: 0.7, sway: [-0.03, 0.03] });
        if (b.fine) whiskers(b, h, { paint: C.hairGrey, droop: 0.75, long: 1.1 });
        // Tóc dài nửa buộc nửa xõa xuống vai.
        for (const s of b.fine ? [-1, 1] : []) lock(b, [[s * 0.36, 0.62, 0.04], [s * 0.42, 0.24, 0.06], [s * 0.4, -0.12, 0.16], [s * 0.34, -0.4, 0.24]], 0.07, C.hairGrey, { thick: 0.04, soft: 1, sides: 4 });
      });
    });
  });
}

// ───────────── Thẩm Tiểu Lâu: chạy như gió, kiếm mảnh đi trước, khăn lam bay sau ─────────────

function thamTieuLau(b: Sculpt): void {
  const k = physique({ shoulder: 0.98, bulk: 0.94 });
  const h = makeHead({
    skin: C.skinPale,
    jaw: 0.92,
    nose: { size: 0.9 },
    eyes: { open: 0.95, tilt: 12, size: 1.08, look: -0.4, iris: "#4f6379" },
    brow: { paint: C.hair, thick: 1.1, tilt: 15 },
    mouth: { smile: 0.4, smirk: -0.9 },
  });
  b.at({ s: 0.78, ry: -0.6 }, () => {
    // Sải chân chạy: chân trước co gối, chân sau đạp mũi.
    leg(b, k, 1, { foot: [0.06, 0.1, 0.24], pants: SKY, boot: { kind: "boot", paint: C.chamDark, cuff: C.paper }, knee: [0.15, 1, 1], turn: 0, tiptoe: -0.25 });
    leg(b, k, -1, { foot: [-0.06, 0.04, -0.26], pants: SKY, boot: { kind: "boot", paint: C.chamDark, cuff: C.paper }, knee: [-0.1, -0.2, 1], turn: 0, tiptoe: 0.75 });
    skirt(b, k, { paint: C.paper, hem: 0.27, flare: 0.155, deep: 0.17, folds: 9, border: C.cham, wind: [0, -0.1] });
    // Ba tà áo bay ngược gió.
    for (const [angle, side, up, paint] of [[140, 0.2, 0.2, C.paper], [180, 0.02, 0.3, C.cham], [220, -0.18, 0.12, C.paper]] as const) panel(b, k, { angle, width: 0.1, length: 0.44, paint, lining: SKY, border: b.fine ? C.cham : undefined, out: 0.24, wind: [side, -0.24], lift: up, point: 0.8 });
    bend(b, k, { lean: 0.34, twist: 0.18 }, () => {
      torso(b, k, { paint: C.paper, skin: C.skinPale });
      lapels(b, k, { paint: C.cham, under: SKY });
      belt(b, k, { paint: C.cham, tall: 0.055, buckle: C.silver });
      const sleeve = { paint: C.paper, cuff: C.cham, reach: 0.6 };
      const right: P = [-0.17, 0.73, 0.29];
      const d: P = [-0.12, 0.92, 0.78];
      arm(b, k, -1, { hand: right, elbow: [-1, -0.7, 0], skin: C.skinPale, sleeve, bracer: C.cham, hold: { kind: "grip", axis: d } });
      sword(b, right, d, [1, 0.1, 0], { length: 0.74, width: 0.036, guard: C.silver, grip: C.chamDark, tassel: C.son });
      // Tay trái vung ra sau giữ thăng bằng.
      arm(b, k, 1, { hand: [0.3, 0.56, -0.17], elbow: [1, 0.2, -0.3], skin: C.skinPale, sleeve, bracer: C.cham, hold: { kind: "open", palm: [0, -1, -0.2], fingers: [0.5, -0.1, -0.8], curl: 0.1, spread: 0.3 } });
      // Khăn quấn cổ màu chàm, hai đuôi dài.
      const ring = b.lod(10, 6);
      b.smooth(
        () =>
          b.tube(
            Array.from({ length: ring + 1 }, (_, i): P => {
              const a = (i / ring) * Math.PI * 2;
              return [Math.sin(a) * 0.083, 0.69 - Math.cos(a) * 0.016, Math.cos(a) * 0.078];
            }),
            Array.from({ length: ring + 1 }, (_, i) => (i % 2 || !b.fine ? 0.034 : 0.028)),
            b.lod(5, 3),
            C.cham,
            false,
          ),
        40,
      );
      ribbon(b, [[0.03, 0.7, -0.07], [0.02, 0.82, -0.26], [0.13, 0.76, -0.5], [0.1, 0.89, -0.78]], [0.06, 0.09, 0.1, 0.05], C.cham, { back: C.chamLight, wide: [0.4, 1, 0], soft: b.lod(3, 1) });
      ribbon(b, [[-0.01, 0.7, -0.07], [0.1, 0.74, -0.24], [0.06, 0.64, -0.44], [0.16, 0.7, -0.62]], [0.05, 0.075, 0.08, 0.03], C.chamLight, { back: C.cham, wide: [0.4, 1, 0], soft: b.lod(3, 1) });
      atHead(b, { turn: 0.3, nod: -0.24, move: [0, 0.008, 0.03] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.79, peak: 0.06, temple: 0.64 });
        // Đuôi ngựa cao, dây buộc chàm.
        b.at({ y: 0.97, z: -0.24, rx: -0.95, rz: -0.25 }, () => b.smooth(() => b.lathe([[0.1, -0.02], [0.115, 0.02], [0.1, 0.1], [0.07, 0.12]], b.lod(7, 4), C.cham), 40));
        lock(b, [[0.01, 1.02, -0.3], [0.13, 1.15, -0.5], [0.32, 1.0, -0.8], [0.42, 0.72, -1.05], [0.5, 0.7, -1.32]], 0.14, C.hair, { thick: 0.11, soft: b.lod(2, 1) });
        for (const [x, s] of b.fine ? ([[-0.07, -1], [0.1, 1]] as const) : []) lock(b, [[x, 0.84, 0.34], [x + s * 0.07, 0.72, 0.44], [x + s * 0.17, 0.57, 0.42]], 0.05, C.hair, { thick: 0.03, soft: 2, sides: 4 });
      });
    });
  });
}

// ───────────── Lục Đoạn Thủy: hai tay vung đại đao, sắp chém suối ─────────────

function lucDoanThuy(b: Sculpt): void {
  const k = physique({ shoulder: 1.3, bulk: 1.32, belly: 0.15 });
  const h = makeHead({
    skin: C.skinDark,
    jaw: 1.18,
    wide: 1.03,
    cheek: 1.2,
    nose: { size: 1.1, wide: 1.3 },
    eyes: { open: 1.12, size: 0.95, tilt: 0 },
    brow: { paint: C.hair, thick: 1.9, tilt: -4, raise: 0.5 },
    mouth: { open: 0.55, smile: 1, wide: 1.2 },
  });
  b.at({ s: 0.83 }, () => {
    leg(b, k, -1, { foot: [-0.25, 0, 0.06], pants: C.chamDark, boot: { kind: "boot", paint: C.woodDark, cuff: C.paper3, sole: C.ink }, turn: -0.6, knee: [-0.7, 0.1, 1], baggy: 1.18 });
    leg(b, k, 1, { foot: [0.24, 0, 0.02], pants: C.chamDark, boot: { kind: "boot", paint: C.woodDark, cuff: C.paper3, sole: C.ink }, turn: 0.6, knee: [0.7, 0.1, 1], baggy: 1.18 });
    skirt(b, k, { paint: C.cham, hem: 0.28, flare: 0.205, deep: 0.17, folds: 9, border: C.paper2, ruffle: 0.012 });
    bend(b, k, { twist: -0.42, tip: -0.06 }, () => {
      // Áo gi lê hở cánh tay, lót trắng, khăn son thắt lưng.
      torso(b, k, { paint: C.cham, skin: C.skinDark });
      lapels(b, k, { paint: C.paper2, under: C.skinDark, low: 0.55, width: 0.022 });
      belt(b, k, { paint: C.son, tall: 0.085, knot: 40, tails: 0.24, out: 0.1, wind: [0.05, 0] });
      const low: P = [-0.045, 0.565, 0.27];
      const high: P = [-0.115, 0.695, 0.25];
      const d = unit(add(high, low, -1));
      const sleeve = b.fine ? { paint: C.cham, cuff: C.paper2, reach: 0.24 } : undefined;
      arm(b, k, -1, { hand: high, elbow: [-1, -0.2, -0.1], skin: C.skinDark, sleeve, bracer: C.woodDark, hold: { kind: "grip", axis: d }, size: 1.3 });
      arm(b, k, 1, { hand: low, elbow: [0.6, -1, 0.1], skin: C.skinDark, sleeve, bracer: C.woodDark, hold: { kind: "grip", axis: d }, size: 1.3 });
      // Đại đao bản to bằng nửa người.
      saber(b, high, d, [-0.5, -0.1, 0.9], { length: 0.86, width: 0.21, ring: true, long: 0.42, guard: C.hoe, grip: C.sonDark, steel: "#c3ced4" });
      atHead(b, { turn: 0.38, tip: -0.06, s: 0.98, move: [0, 0, 0.012] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.78, temple: 0.64, burn: 0.34, puff: b.lod(0.06, 0.085) });
        headband(b, h, { paint: C.son, y: 0.765, tall: 0.1, lift: 0.066 });
        bun(b, [0, 1.06, -0.16], 0.15, C.hair, { tie: C.son });
        // Đuôi khăn đỏ bay.
        for (const t of b.fine ? [0, 1] : [0]) ribbon(b, [[0.34, 0.76, -0.24], [0.54, 0.84 - t * 0.14, -0.34], [0.72, 0.72 - t * 0.2, -0.34], [0.94, 0.8 - t * 0.3, -0.38]], [0.06, 0.1, 0.1, 0.05], C.son, { back: C.sonDark, soft: b.lod(2, 1) });
        // Chòm râu cằm ngắn, để hở nụ cười.
        chinBeard(b, h, { paint: C.hair, length: 0.13, width: 0.6 });
      });
    });
  });
}

// ───────────── Lão Thiết: búa tạ gác vai, kìm kẹp thỏi sắt đỏ ─────────────

function laoThiet(b: Sculpt): void {
  const k = physique({ shoulder: 1.26, bulk: 1.28, belly: 0.75 });
  const h = makeHead({
    skin: C.skinDark,
    jaw: 1.12,
    cheek: 1.15,
    age: 0.7,
    nose: { size: 1.25, wide: 1.35 },
    eyes: { open: 0.55, tilt: -6, size: 0.95 },
    brow: { paint: C.hairGrey, thick: 1.9, tilt: 4 },
    mouth: { smile: 0.6, smirk: 0.4 },
  });
  const sleeve = { paint: C.chamLight, cuff: C.paper3, reach: 0.5 };
  b.at({ s: 0.76 }, () => {
    leg(b, k, -1, { foot: [-0.16, 0, 0.05], pants: C.chamDark, boot: { kind: "boot", paint: C.ink, cuff: C.coal }, turn: -0.4, baggy: 1.1 });
    leg(b, k, 1, { foot: [0.16, 0, 0.03], pants: C.chamDark, boot: { kind: "boot", paint: C.ink, cuff: C.coal }, turn: 0.4, baggy: 1.1 });
    skirt(b, k, { paint: C.chamLight, hem: 0.22, flare: 0.21, deep: 0.19, folds: 9, swell: 1, border: C.cham });
    torso(b, k, { paint: C.chamLight, skin: C.skinDark });
    // Tạp dề da từ ngực xuống quá gối, có túi.
    const hide = C.wood;
    const rows = ([[0.63, 0.085], [0.56, 0.1], [0.48, 0.135], [0.4, 0.15]] as const).map(([y, half]) => [-1, -0.4, 0.4, 1].map((u): P => k.front(u * half, y, 0.02)));
    const fall = ([[0.28, 0.16, 0.05], [0.13, 0.155, 0.085]] as const).map(([y, half, out]) => [-1, -0.4, 0.4, 1].map((u): P => [u * half, y, rows[3]![1]![2] + out - u * u * 0.04]));
    b.smooth(() => b.sheet([...(b.fine ? rows : [rows[0]!, rows[3]!]), ...(b.fine ? fall : [fall[1]!])], hide, C.woodDark), 50);
    if (b.fine) {
      b.flap([[-0.07, 0.2, 0.245], [0.07, 0.2, 0.245], [0.065, 0.3, 0.226], [-0.065, 0.3, 0.226]], C.woodDark);
      for (const s of [-1, 1]) strap(b, k, [[s * 30, 0.62], [s * 42, 0.668], [s * 110, 0.68], [s * 165, 0.6]], 0.03, C.woodDark, 0.02);
    }
    belt(b, k, { paint: C.woodDark, tall: 0.05, y: k.waist + 0.03, buckle: C.hoe, lift: 0.03 });
    // Búa tạ gác vai phải.
    const grip: P = [-0.315, 0.58, 0.2];
    const top: P = [-0.345, 1.0, -0.1];
    staff(b, add(grip, unit(add(grip, top, -1)), 0.12), top, 0.02, C.woodDark, { bands: [0.06], metal: C.hoeDark });
    b.aim(top, [1, 0, 0], unit([0, 0.82, -0.57]), () => {
      if (b.fine) {
        b.box(0.26, 0.17, 0.17, C.iron, { y: -0.075 }, { under: true, bevel: 0.03 });
        for (const s of [-1, 1]) b.box(0.07, 0.2, 0.2, C.ironLight, { x: s * 0.155, y: -0.09 }, { under: true, bevel: 0.025 });
      } else b.box(0.38, 0.19, 0.19, C.iron, { y: -0.085 }, { under: true });
    });
    arm(b, k, -1, { hand: grip, elbow: [-1, -0.7, -0.2], skin: C.skinDark, sleeve, bracer: C.woodDark, hold: { kind: "grip", axis: add(top, grip, -1) }, size: 1.28 });
    // Kìm dài kẹp thỏi sắt đang đỏ.
    const left: P = [0.28, 0.47, 0.25];
    const iron: P = [0.3, 0.6, 0.47];
    for (const s of b.fine ? [-1, 1] : [0]) lock(b, [add(left, [s * 0.02, -0.06, -0.07]), ...(b.fine ? [left, between3(left, iron, 0.55, s * 0.008)] : []), between3(left, iron, 0.75, s * 0.03), add(iron, [s * 0.016, 0, 0])], b.lod(0.0125, 0.02), C.ironDark, { thick: 0.0125, root: 1, tip: 0.8, sides: b.lod(4, 3), soft: 1 });
    b.aim(add(iron, [-0.09, -0.012, 0.01]), [1, 0.12, 0.1], [0, 1, 0], () => b.plate([[0, 0], [0.19, 0.005], [0.235, 0.03], [0.19, 0.05], [0, 0.05]], 0.05, C.fire, { z: -0.025 }, b.fine ? C.fireCore : C.fire));
    arm(b, k, 1, { hand: left, elbow: [1, -0.8, -0.1], skin: C.skinDark, sleeve, bracer: C.woodDark, hold: { kind: "grip", axis: add(iron, left, -1) }, size: 1.28 });
    atHead(b, { turn: 0.04, nod: 0.03 }, () => {
      face(b, h, { scalp: true });
      // Đầu hói, tóc bạc còn hai bên gom lên búi nhỏ.
      hair(b, h, { paint: C.hairGrey, front: 0.93, temple: 0.72, burn: 0.36, streak: mix(C.hairGrey, C.ink, 0.1) });
      bun(b, [0, 1.07, -0.12], 0.11, C.hairGrey, { tie: C.son });
      headband(b, h, { paint: C.son, y: 0.76, tall: 0.1, lift: 0.05 });
      chinBeard(b, h, { paint: C.hairGrey, length: 0.42, full: true, streak: mix(C.hairGrey, C.ink, 0.1) });
      whiskers(b, h, { paint: C.hairWhite, droop: 0.35, long: 1.35, thick: 1.9 });
    });
  });
}

/** Điểm trên đoạn `a`→`c`, xê sang ngang `x`. */
function between3(a: P, c: P, t: number, x: number): P {
  return [lerp(a[0], c[0], t) + x, lerp(a[1], c[1], t), lerp(a[2], c[2], t)];
}

export const hoaSon = {
  tham_truong_phong: { draw: thamTruongPhong, frame: { y: 0.69, half: 0.27, turn: 0.1, x: 0.01 } },
  co_kiem_no: { draw: coKiemNo, frame: { y: 0.67, half: 0.28, turn: 0.12, x: 0 } },
  tham_tieu_lau: { draw: thamTieuLau, frame: { y: 0.66, half: 0.27, turn: 0.15, x: -0.05 } },
  luc_doan_thuy: { draw: lucDoanThuy, frame: { y: 0.71, half: 0.29, turn: 0.05, x: -0.04 } },
  lao_thiet: { draw: laoThiet, frame: { y: 0.66, half: 0.29, turn: 0.1, x: -0.04 } },
} satisfies Record<string, HeroModel>;
