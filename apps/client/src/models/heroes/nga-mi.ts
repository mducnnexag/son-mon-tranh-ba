import { C } from "../palette.ts";
import { lerp, mix, type P, type P2, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  add, arm, atHead, belt, bend, between, blob, bun, cloth, face, hair, hoop, lapels, leaf, leg, lock, makeHead, panel, patch, physique, ribbon, skirt, spline, staff, sweep, sword, tassel, torso, unit,
} from "./parts.ts";

const LOTUS = "#c97b8c";
const LOTUS_DARK = "#8f4560";
const LOTUS_PALE = "#eec6c4";
const PLUM = "#5d3450";
const SILK = "#f7ece4";
const ICE = "#cfe1e6";
const ICE_BLUE = "#9dbccb";
const ICE_DEEP = "#5f8499";
const FROST = "#f2f8f8";
const SKIN_SNOW = "~#fce7d6";

/** Hoa sen nở, đế hoa ở gốc. */
function lotus(b: Sculpt, [x, y, z]: P, size: number): void {
  b.at({ x, y, z, s: size }, () => {
    for (const [count, out, long, paint] of b.fine ? ([[6, 1.5, 1, LOTUS], [5, 0.55, 0.85, LOTUS_PALE]] as const) : ([[3, 1, 1, LOTUS_PALE]] as const)) {
      for (let i = 0; i < count; i++) {
        const a = ((i + (count % 2) / 2) / count) * Math.PI * 2;
        leaf(b, [0, 0, 0], [Math.sin(a) * out, 1, Math.cos(a) * out], [-Math.sin(a), out, -Math.cos(a)], long, 0.62, paint, LOTUS_DARK);
      }
    }
    if (b.fine) blob(b, [0, 0.2, 0], [0.2, 0.2, 0.2], C.hoe, 6, 3);
  });
}

/** Dải lụa múa quanh tâm `around`: bề rộng xoay theo bán kính nên nhìn từ phía nào cũng thấy mặt lụa. */
function danceSilk(b: Sculpt, path: readonly P[], around: P2, width: readonly number[], paint: string, back: string): void {
  const wide = path.map(([x, y], i): P => {
    const out = unit([x - around[0], y - around[1], 0]);
    // Nghiêng mặt lụa ngửa lên trời để bắt sáng.
    return [out[0], out[1], -out[1] * 0.7 + (i % 2 ? 0.25 : 0.05)];
  });
  ribbon(b, path, width, paint, { back, wide, soft: b.lod(3, 2) });
}

// ───────────── Loan Ngọc Dao: múa thủy tụ, hai dải lụa khép thành vòng tròn, váy đuôi phượng ─────────────

function loanNgocDao(b: Sculpt): void {
  const k = physique({ female: true });
  const h = makeHead({
    skin: C.skinPale,
    jaw: 0.86,
    nose: { size: 0.72, wide: 0.8 },
    eyes: { open: 0.68, tilt: 11, size: 1.1, look: 0.4, iris: "#8a4a3a" },
    brow: { paint: C.hair, thick: 0.6, tilt: 1, long: 1.1 },
    mouth: { lips: "~#b8343a", smile: 0.55, wide: 0.82 },
    blush: mix(C.skinPale, "#e07a72", 0.28),
    shadow: mix(C.skinPale, LOTUS, 0.4),
    lashes: true,
  });
  const sleeve = { paint: LOTUS_PALE, cuff: C.hoe, lining: SILK, mouth: 0.1 };
  b.at({ s: 0.77 }, () => {
    if (b.fine) leg(b, k, -1, { foot: [-0.02, 0, 0.13], pants: SILK, boot: { kind: "shoe", paint: LOTUS_DARK, sole: C.hoe }, from: 0.9, turn: -0.1 });
    // Váy ngả màu từ cánh sen nhạt tới đậm.
    skirt(b, k, {
      paint: LOTUS,
      hem: 0.02,
      flare: 0.2,
      deep: 0.17,
      folds: 11,
      swell: 1.9,
      border: C.hoe,
      wind: [-0.05, 0.02],
      tone: (angle, down) => (angle < 32 || angle > 328 ? SILK : mix(LOTUS, LOTUS_DARK, down)),
    });
    // Sen nở theo bước múa.
    lotus(b, [-0.3, 0, 0.16], 0.1);
    lotus(b, [0.27, 0, 0.26], 0.075);
    // Năm lông đuôi phượng xòe sau váy, mắt lông thêu vàng.
    for (const s of [-2, -1, 0, 1, 2]) {
      const a = Math.PI + s * 0.52;
      const at = (r: number, y: number): P => [Math.sin(a) * r + 0.01, y, Math.cos(a) * r * 0.92];
      const path = [at(0.07, 0.4), at(0.16, 0.24), at(0.32, 0.1), at(0.47, 0.13), at(0.58, 0.28)];
      const wide: P = [-Math.cos(a), 0, Math.sin(a)];
      ribbon(b, b.fine ? path : path.filter((_, i) => i !== 1), b.fine ? [0.05, 0.075, 0.11, 0.14, 0.012] : [0.06, 0.11, 0.14, 0.012], s % 2 ? LOTUS_PALE : LOTUS, { back: s % 2 ? LOTUS : LOTUS_DARK, wide, soft: b.lod(2, 1) });
      if (!b.fine) continue;
      for (const [r, y, size, paint] of [[0.455, 0.145, 0.085, C.hoe], [0.47, 0.16, 0.05, C.dong]] as const) {
        const d: P = [Math.sin(a) * 0.9, 0.45, Math.cos(a) * 0.9];
        leaf(b, add(at(r, y), d, -size * 0.4), d, [-Math.sin(a) * 0.45, 1, -Math.cos(a) * 0.45], size, size * 0.62, paint);
      }
    }
    bend(b, k, { tip: -0.14, twist: 0.12, lean: -0.03 }, () => {
      torso(b, k, { paint: LOTUS_PALE, skin: C.skinPale });
      lapels(b, k, { paint: LOTUS_DARK, under: SILK, low: 0.6 });
      belt(b, k, { paint: LOTUS_DARK, tall: 0.075, y: k.waist + 0.02, knot: 0, tails: 0.26, out: 0.1, wind: [-0.04, 0] });
      // Tay phải vươn cao, tay trái đưa ngang; thủy tụ nối hai tay thành vòng lớn.
      const right: P = [-0.17, 0.985, 0.08];
      const left: P = [0.34, 0.66, 0.15];
      arm(b, k, -1, { hand: right, elbow: [-1, 0.2, 0], skin: C.skinPale, sleeve, hold: { kind: "open", palm: [0.5, 1, 0.2], fingers: [0.75, 0.55, 0.1], curl: -0.25, spread: 0.35 } });
      arm(b, k, 1, { hand: left, elbow: [0.5, -1, -0.2], skin: C.skinPale, sleeve, hold: { kind: "open", palm: [0, -1, 0.3], fingers: [1, 0.25, 0.25], curl: -0.35, spread: 0.35 } });
      danceSilk(b, [[-0.2, 0.96, 0.06], [-0.3, 1.16, 0.0], [-0.02, 1.34, -0.05], [0.34, 1.26, -0.08], [0.56, 0.98, -0.06], [0.58, 0.7, 0.0]], [0.05, 0.75], [0.05, 0.1, 0.12, 0.12, 0.1, 0.02], SILK, LOTUS_PALE);
      danceSilk(b, [[0.3, 0.64, 0.14], [0.48, 0.5, 0.2], [0.42, 0.24, 0.3], [0.1, 0.1, 0.38], [-0.28, 0.17, 0.34], [-0.5, 0.42, 0.22], [-0.5, 0.68, 0.1]], [0, 0.65], [0.05, 0.1, 0.12, 0.12, 0.12, 0.09, 0.015], SILK, LOTUS_PALE);
      atHead(b, { turn: 0.1, tip: 0.2, nod: 0.03, move: [0.006, 0, 0.008] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.83, peak: 0.05, burn: 0.36 });
        // Hoa điền giữa trán.
        if (b.fine) patch(b, h.front, [[0, 0.655], [0.022, 0.69], [0, 0.735], [-0.022, 0.69]], 0.006, C.son);
        bun(b, [0, 1.06, -0.14], 0.17, C.hair, { tall: 1.25 });
        // Mũ phượng: lông vàng xòe quạt trước búi tóc.
        for (const [a, long] of b.fine ? ([[-1.05, 0.26], [-0.52, 0.33], [0, 0.42], [0.52, 0.33], [1.05, 0.26]] as const) : ([[-0.8, 0.3], [0, 0.42], [0.8, 0.3]] as const)) {
          leaf(b, [Math.sin(a) * 0.1, 0.94, 0.2 - Math.abs(a) * 0.05], [Math.sin(a), Math.cos(a), 0.12], [0, -0.1, 1], long, b.lod(0.13, 0.2), a ? C.hoe : "#efbb4a", C.hoeDark);
        }
        if (b.fine) blob(b, [0, 0.96, 0.25], [0.04, 0.05, 0.03], C.son, 6, 3);
        for (const s of b.fine ? [-1, 1] : []) tassel(b, [s * 0.38, 0.72, 0.12], 0.3, C.hoe);
        lock(b, [[0, 0.62, -0.34], [-0.03, 0.1, -0.5], [-0.12, -0.5, -0.48], [-0.24, -0.95, -0.42]], 0.24, C.hair, { thick: 0.09, soft: b.lod(2, 1) });
      });
    });
  });
}

// ───────────── Hàn Bích Vân: đứng lặng như băng, hai tay chống kiếm sương ─────────────

/** Cụm tinh thể băng, gốc ở mặt đất. */
function iceCrystal(b: Sculpt, [x, y, z]: P, tall: number, r: number, lean: P2): void {
  b.at({ x, y, z, rx: lean[0], rz: lean[1] }, () => b.lathe([[r, 0], [r * 0.86, tall * 0.68], [0, tall]], b.lod(5, 3), (i, j) => (i ? FROST : j % 2 ? ICE : ICE_BLUE)));
}

function hanBichVan(b: Sculpt): void {
  const k = physique({ female: true });
  const h = makeHead({
    skin: SKIN_SNOW,
    jaw: 0.85,
    cheek: 0.9,
    nose: { size: 0.75, wide: 0.75 },
    eyes: { open: 0.5, tilt: 6, iris: "#4b6c80" },
    brow: { paint: C.hair, thick: 0.75, tilt: 3 },
    mouth: { lips: "~#b9808a", smile: -0.12, wide: 0.74 },
    shadow: mix(SKIN_SNOW, ICE_BLUE, 0.35),
    lashes: true,
  });
  b.at({ s: 0.79 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.055, 0, 0.09], pants: ICE, boot: { kind: "shoe", paint: PLUM }, from: 0.9, turn: s * 0.1 });
    skirt(b, k, { paint: PLUM, hem: 0.025, flare: 0.155, deep: 0.135, folds: 10, swell: 1.7, border: ICE_BLUE });
    torso(b, k, { paint: ICE, skin: SKIN_SNOW });
    lapels(b, k, { paint: PLUM, under: SILK, low: 0.6 });
    belt(b, k, { paint: ICE_DEEP, tall: 0.05, buckle: C.silver });
    // Áo choàng dài chạm đất, mở phía trước.
    const turns = b.lod(13, 7);
    const row = (y: number, r: number, open: number, wave: number): P[] =>
      Array.from({ length: turns }, (_, i): P => {
        const a = (lerp(open, 360 - open, i / (turns - 1)) * Math.PI) / 180;
        const reach = r * (1 + (b.fine ? (i % 2 ? 1 : -1) * wave : i % (turns - 1) ? wave * 0.9 : -wave));
        return [Math.sin(a) * reach, y, Math.cos(a) * reach * 0.82 - 0.012];
      });
    const rows = [row(0.7, 0.085, 62, 0), row(0.655, 0.165, 62, 0.01), ...(b.fine ? [row(0.56, 0.205, 58, 0.03)] : []), row(0.34, 0.235, 50, 0.06), ...(b.fine ? [row(0.1, 0.285, 42, 0.08)] : []), row(0.015, 0.3, 40, 0.09)];
    b.smooth(() => cloth(b, rows.map((r) => [...r].reverse()), (i, j) => (i === rows.length - 2 && b.fine ? FROST : j % 2 ? ICE : mix(ICE, ICE_BLUE, 0.45)), ICE_DEEP), 42);
    // Cổ lông trắng.
    const ring = b.lod(14, 7);
    b.smooth(
      () =>
        b.tube(
          Array.from({ length: ring + 1 }, (_, i): P => {
            const a = (lerp(24, 336, i / ring) * Math.PI) / 180;
            return [Math.sin(a) * 0.112, 0.685 - Math.cos(a) * 0.022, Math.cos(a) * 0.1 - 0.008];
          }),
          Array.from({ length: ring + 1 }, (_, i) => (i === 0 || i === ring ? 0.02 : i % 2 || !b.fine ? 0.045 : 0.034)),
          b.lod(5, 3),
          FROST,
          "end",
        ),
      30,
    );
    // Hai tay chồng lên đốc kiếm, mũi kiếm cắm xuống băng.
    const sleeve = { paint: ICE, cuff: SILK, lining: PLUM, mouth: 0.075, reach: 0.92 };
    const grip: P = [0, 0.505, 0.225];
    sword(b, grip, [0, -1, 0.02], [1, 0, 0], { length: 0.5, width: 0.056, steel: "#dcedf2", guard: C.silver, grip: PLUM });
    arm(b, k, -1, { hand: add(grip, [-0.008, -0.008, 0]), elbow: [-1, -0.5, 0.1], skin: SKIN_SNOW, sleeve, hold: { kind: "grip", axis: [0, 1, 0] } });
    arm(b, k, 1, { hand: add(grip, [0.006, 0.048, 0.006]), elbow: [1, -0.5, 0.1], skin: SKIN_SNOW, sleeve, hold: { kind: "open", palm: [0, -1, 0], fingers: [-0.9, -0.1, 0.45], curl: 0.5, spread: 0.1 } });
    // Băng mọc quanh mũi kiếm.
    blob(b, [0, 0, 0.23], [0.16, 0.022, 0.09], ICE, b.lod(8, 5), b.lod(3, 2));
    const shards: readonly (readonly [number, number, number, number, number, number])[] = [
      [-0.055, 0.2, 0.17, 0.03, 0.1, 0.3], [0.05, 0.235, 0.22, 0.032, 0.12, -0.24], [0.11, 0.2, 0.12, 0.026, 0, -0.6], [-0.115, 0.22, 0.13, 0.026, 0.1, 0.6], [0.005, 0.285, 0.1, 0.026, 0.5, 0.05], [-0.08, 0.27, 0.08, 0.02, 0.5, 0.5],
    ];
    for (const [x, z, tall, r, rx, rz] of b.fine ? shards : shards.slice(0, 2)) iceCrystal(b, [x, 0, z], tall, r, [rx, rz]);
    // Hai cánh băng dựng sau tà áo choàng.
    for (const s of [-1, 1]) {
      for (const [x, z, tall, r, out] of [[0.25, -0.02, 0.44, 0.045, 0.3], [0.3, 0.07, 0.27, 0.036, 0.5], [0.2, -0.16, 0.33, 0.04, 0.24]] as const) iceCrystal(b, [s * x, -0.01, z], tall * (s > 0 ? 1 : 0.88), r, [z * 0.8, -s * out]);
    }
    atHead(b, { nod: 0.04, move: [0, 0.012, 0.01] }, () => {
      face(b, h);
      hair(b, h, { paint: C.hair, front: 0.84, peak: 0.02, burn: 0.34 });
      // Tóc dài thẳng tắp, mai tóc cắt bằng.
      lock(b, [[0, 0.6, -0.34], [0, 0.1, -0.55], [0, -0.6, -0.62], [0, -1.15, -0.68]], 0.28, C.hair, { thick: 0.08, tip: 0.75, soft: b.lod(2, 1) });
      for (const s of b.fine ? [-1, 1] : []) lock(b, [[s * 0.365, 0.66, 0.12], [s * 0.4, 0.36, 0.14], [s * 0.385, 0.06, 0.2]], 0.055, C.hair, { thick: 0.03, tip: 0.85, soft: 1, sides: 5 });
      // Vương miện băng: ba mũi nhọn trước búi tóc.
      bun(b, [0, 1.05, -0.12], 0.13, C.hair, { tie: C.silver });
      for (const [x, long] of b.fine ? ([[-0.13, 0.2], [0, 0.34], [0.13, 0.2]] as const) : []) {
        b.at({ x, y: 0.95, z: 0.12 - Math.abs(x) * 0.4, rz: -x * 2.4, rx: 0.1 }, () => b.lathe([[0.03, 0], [0.045, long * 0.4], [0, long]], 4, (_, j) => (j % 2 ? ICE : FROST), { sz: 0.55 }));
      }
    });
  });
}

// ───────────── Liễu Như Sương: lướt trên một chân, kiếm đâm tới, cánh hoa bay theo ─────────────

function petal(b: Sculpt, at: P, dir: P, up: P, size: number, paint: string): void {
  leaf(b, add(at, unit(dir), -size * 0.4), dir, up, size, size * 0.7, paint, mix(paint, LOTUS_DARK, 0.35));
}

function lieuNhuSuong(b: Sculpt): void {
  const k = physique({ female: true });
  const h = makeHead({
    skin: C.skinPale,
    jaw: 0.88,
    nose: { size: 0.72, wide: 0.8 },
    eyes: { open: 1, tilt: 10, size: 1.06, look: -0.5 },
    brow: { paint: C.hair, thick: 1, tilt: 14 },
    mouth: { lips: "~#c04a50", smile: 0.5, smirk: 0.6, wide: 0.78 },
    blush: mix(C.skinPale, "#e07a72", 0.22),
    lashes: true,
  });
  b.at({ s: 0.78, ry: -0.95, x: 0.05 }, () => {
    leg(b, k, -1, { foot: [-0.02, 0, 0.06], pants: SILK, boot: { kind: "boot", paint: LOTUS_DARK, cuff: C.hoe }, knee: [0, 0, 1], turn: 0, tiptoe: 0.35 });
    leg(b, k, 1, { foot: [0.07, 0.43, -0.37], pants: SILK, boot: { kind: "boot", paint: LOTUS_DARK, cuff: C.hoe }, knee: [0.1, -1, 0.1], hip: [0.05, 0.37, 0.03], turn: 0, tiptoe: 1.35 });
    skirt(b, k, { paint: LOTUS, hem: 0.26, flare: 0.15, deep: 0.16, folds: 9, border: LOTUS_DARK, wind: [0, -0.11] });
    for (const [angle, side, up] of [[150, 0.1, 0.16], [212, -0.1, 0.1]] as const) panel(b, k, { angle, width: 0.11, length: 0.42, paint: LOTUS_PALE, lining: SILK, border: LOTUS, out: 0.2, wind: [side, -0.2], lift: up, point: 0.6 });
    bend(b, k, { lean: 0.48, twist: 0.12 }, () => {
      torso(b, k, { paint: LOTUS, skin: C.skinPale });
      lapels(b, k, { paint: SILK, under: LOTUS_DARK, low: 0.59 });
      belt(b, k, { paint: LOTUS_DARK, tall: 0.055, buckle: C.hoe });
      const sleeve = { paint: LOTUS, cuff: SILK, reach: 0.62 };
      const right: P = [-0.1, 0.71, 0.315];
      const d: P = [-0.05, 0.36, 1];
      arm(b, k, -1, { hand: right, elbow: [-1, -0.6, 0], skin: C.skinPale, sleeve, bracer: LOTUS_DARK, hold: { kind: "grip", axis: d } });
      sword(b, right, d, [0.4, 1, -0.3], { length: 0.66, width: 0.042, guard: C.hoe, grip: PLUM });
      const left: P = [0.29, 0.79, -0.16];
      arm(b, k, 1, { hand: left, elbow: [1, -0.4, 0], skin: C.skinPale, sleeve, bracer: LOTUS_DARK, hold: { kind: "point", axis: [-0.5, 0.6, 0.4], fingers: [0.5, 0.5, -0.8] } });
      // Khăn lụa vắt tay trái, dòng hoa cuốn từ khăn theo lưỡi kiếm.
      const stream: readonly P[] = [[0.2, 0.69, -0.1], [0.3, 0.62, -0.24], [0.28, 0.74, -0.46], [0.36, 0.64, -0.66], [0.3, 0.8, -0.86]];
      ribbon(b, stream, [0.03, 0.09, 0.1, 0.08, 0.01], SILK, { back: SILK, wide: [[0, 1, 0], [0.2, 1, 0], [0.5, 1, 0], [0.2, 1, 0], [0, 1, 0]], soft: b.lod(3, 2) });
      for (const [i, size] of [[0.3, 0.1], [0.5, 0.085], [0.7, 0.1], [0.9, 0.075]] as const) {
        const p = add(right, unit(d), 0.1 + i * 0.52);
        const a = i * 15;
        petal(b, add(p, [Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0]), [Math.cos(a), Math.sin(a), 0.7], [-Math.sin(a), Math.cos(a), 0.4], size, i > 0.6 ? LOTUS_PALE : LOTUS);
      }
      for (const [i, x, y, size] of b.fine ? ([[1, 0.04, -0.03, 0.1], [2, -0.02, 0.08, 0.11], [3, 0.03, -0.05, 0.1], [4, 0, 0.02, 0.1]] as const) : ([[2, -0.02, 0.08, 0.11], [3, 0.03, -0.05, 0.1], [4, 0, 0.02, 0.1]] as const)) petal(b, add(stream[i]!, [x, y, 0]), [x * 8, y * 9, -0.5], [1, 0.4, 0.2], size, i % 2 ? LOTUS : LOTUS_DARK);
      atHead(b, { turn: 0.42, nod: -0.34, tip: -0.06, move: [0, 0.005, 0.02] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.81, peak: 0.04, burn: 0.4, puff: b.lod(0.05, 0.088), nape: b.lod(0.06, 0.1) });
        bun(b, [-0.02, 1.02, -0.22], 0.15, C.hair, { tie: LOTUS, tilt: -0.3 });
        // Đuôi tóc và dải buộc hất ngược về sau.
        lock(b, [[0, 0.98, -0.34], [0.05, 1.02, -0.66], [0, 0.82, -1.0], [0.08, 0.88, -1.4]], 0.15, C.hair, { thick: 0.1, soft: b.lod(3, 1) });
        if (b.fine) for (const s of [-1, 1]) ribbon(b, [[s * 0.04, 0.96, -0.34], [s * 0.16, 0.84, -0.64], [s * 0.14, 0.94, -0.95]], 0.065, LOTUS, { back: LOTUS_DARK, soft: 2 });
        for (const s of b.fine ? [-1, 1] : []) lock(b, [[s * 0.34, 0.72, 0.16], [s * 0.39, 0.45, 0.08], [s * 0.4, 0.28, -0.1]], 0.05, C.hair, { thick: 0.03, soft: 1, sides: 5 });
        for (let i = 0; i < b.lod(5, 0); i++) {
          const a = (i / 5) * Math.PI * 2;
          petal(b, [0.3 + Math.cos(a) * 0.05, 0.86 + Math.sin(a) * 0.05, 0.2], [Math.cos(a), Math.sin(a), 0.2], [0.5, 0.3, 1], 0.13, LOTUS_PALE);
        }
      });
    });
  });
}

// ───────────── Tô Cẩm Tú: khung thêu làm khiên, kim thêu làm giáo ─────────────

/** Khung thêu tròn bán kính r trong mặt phẳng xy, mặt thêu nhìn về +z. */
function embroidery(b: Sculpt, r: number): void {
  const sides = b.lod(18, 8);
  const rim = (k: number, z: number): P[] => Array.from({ length: sides }, (_, i): P => [Math.sin((i / sides) * Math.PI * 2) * r * k, Math.cos((i / sides) * Math.PI * 2) * r * k, z]);
  const fan = (ring: readonly P[], paint: string): void => {
    for (let i = 0; i < ring.length; i++) b.face([ring[(i + 1) % ring.length]!, ring[i]!, [0, 0, ring[0]![2]]], paint);
  };
  // Bản xa: vải dày bằng vành, vành chỉ còn một gờ vát.
  const felt = b.lod(0.004, 0.013);
  fan(rim(0.97, felt), SILK);
  fan(rim(0.97, -felt).reverse(), C.paper2);
  const section = b.fine ? ([[0.94, 0.014], [1.06, 0.014], [1.06, -0.014], [0.94, -0.014]] as const) : ([[0.97, felt], [1.12, 0], [0.97, -felt]] as const);
  section.forEach(([k, z], i) => {
    // Mặt trong của vành nằm khuất sau tấm vải, bản xa bỏ.
    if (!b.fine && i === 2) return;
    const next = section[(i + 1) % section.length]!;
    const [from, to] = [rim(k, z), rim(next[0], next[1])];
    for (let j = 0; j < sides; j++) b.face([from[j]!, from[(j + 1) % sides]!, to[(j + 1) % sides]!, to[j]!], i % 2 ? C.wood : C.woodLight);
  });
  // Tranh thêu: mặt trời, núi, con đường lên núi.
  const shape = (points: readonly P2[], paint: string, up: number): void => {
    const z = up + felt - 0.004;
    const center: P2 = [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]!;
      b.face([[center[0] * r, center[1] * r, z], [q[0] * r, q[1] * r, z], [p[0] * r, p[1] * r, z]], paint);
    });
  };
  const disc = (x: number, y: number, size: number, n: number): P2[] => Array.from({ length: n }, (_, i) => [x + Math.sin((i / n) * Math.PI * 2) * size, y + Math.cos((i / n) * Math.PI * 2) * size]);
  shape(disc(0.36, 0.42, 0.2, b.lod(9, 4)), C.son, 0.007);
  shape([[-0.84, -0.2], [-0.34, 0.5], [0.04, -0.06], [0.05, -0.5], [-0.6, -0.62]], LOTUS, 0.007);
  shape([[-0.3, -0.4], [0.24, 0.24], [0.86, -0.22], [0.66, -0.6], [-0.1, -0.7]], C.dong, 0.01);
  if (!b.fine) return;
  shape([[-0.47, 0.3], [-0.34, 0.5], [-0.19, 0.28], [-0.32, 0.22]], SILK, 0.01);
  for (const [x, y, x2, y2, w] of [[0.22, 0.16, 0.34, -0.06, 0.05], [0.34, -0.06, 0.12, -0.26, 0.07], [0.12, -0.26, 0.38, -0.5, 0.09]] as const) shape([[x - w, y], [x + w, y], [x2 + w, y2], [x2 - w, y2]], C.hoe, 0.013);
  // Hoa sen thêu dưới chân núi.
  for (const a of [-1, -0.4, 0.25, 0.9]) {
    const at = (turn: number, size: number): P2 => [-0.38 + Math.sin(a + turn) * size, -0.74 + Math.cos(a + turn) * size];
    shape([[-0.38, -0.74], at(-0.25, 0.14), at(0, 0.24), at(0.25, 0.14)], a < 0 ? LOTUS_DARK : LOTUS_PALE, 0.013);
  }
}

function toCamTu(b: Sculpt): void {
  const k = physique({ female: true, bulk: 1.06 });
  const h = makeHead({
    skin: C.skin,
    jaw: 0.95,
    cheek: 1.25,
    age: 0.2,
    nose: { size: 0.8, wide: 0.9 },
    eyes: { open: 0.74, tilt: -3, size: 1, iris: "#6b3f2c" },
    brow: { paint: C.hair, thick: 0.85, tilt: -5, long: 0.85 },
    mouth: { lips: "~#b9524a", smile: 0.8, wide: 0.9 },
    blush: mix(C.skin, "#d8604e", 0.26),
    lashes: true,
  });
  const sleeve = { paint: SILK, cuff: PLUM, lining: LOTUS_PALE, mouth: 0.07, reach: 0.82 };
  b.at({ s: 0.76 }, () => {
    if (b.fine) for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.085, 0, 0.09], pants: SILK, boot: { kind: "shoe", paint: LOTUS_DARK }, from: 0.9, turn: s * 0.25 });
    else for (const s of [-1, 1]) lock(b, [[s * 0.085, 0.02, 0.09], [s * 0.11, 0.02, 0.2]], 0.03, LOTUS_DARK, { thick: 0.024, root: 1, tip: 0.5, sides: 3 });
    skirt(b, k, { paint: PLUM, hem: 0.03, flare: 0.205, deep: 0.17, folds: 11, swell: 1.25, border: LOTUS });
    // Tạp dề thợ thêu.
    panel(b, k, { angle: -8, width: 0.15, length: 0.27, paint: SILK, border: LOTUS, lining: LOTUS_PALE, out: 0.085, spread: 1.35, lifted: 0.018 });
    torso(b, k, { paint: SILK, skin: C.skin });
    lapels(b, k, { paint: PLUM, under: LOTUS_PALE, low: 0.59 });
    belt(b, k, { paint: LOTUS, tall: 0.055 });
    // Kim thêu cao quá đầu, mũi cắm xuống đất, trôn kim ở trên.
    const right: P = [-0.32, 0.6, 0.15];
    const foot: P = [-0.335, 0, 0.16];
    const top: P = [-0.3, 1.14, 0.14];
    b.smooth(() => sweep(b, [foot, add(foot, [0.004, 0.16, 0]), right, top], b.fine ? [[0.002, 0.002], [0.012, 0.012], [0.017, 0.017], [0.019, 0.019]] : [[0.003, 0.003], [0.015, 0.015], [0.02, 0.02], [0.022, 0.022]], [1, 0, 0], b.lod(7, 4), (_, j) => (j % 2 ? C.steel : C.silver), "end"), 30);
    const eye = add(top, [0.002, 0.085, 0]);
    hoop(b, eye, 0.032, 0.085, 0.013, C.steel, b.lod(10, 4), b.lod(4, 3));
    arm(b, k, -1, { hand: right, elbow: [-1, -1, -0.2], skin: C.skin, sleeve, hold: { kind: "grip", axis: [0.03, 1, 0] } });
    // Khung thêu che nửa người bên trái.
    const center: P = [0.17, 0.4, 0.25];
    b.at({ x: center[0], y: center[1], z: center[2], ry: 0.16, rx: -0.06 }, () => embroidery(b, 0.25));
    arm(b, k, 1, { hand: add(center, [0.175, 0.195, -0.03]), elbow: [1, -0.5, 0], skin: C.skin, sleeve, hold: { kind: "grip", axis: [-0.72, 0.7, 0.1] } });
    // Chỉ lục quấn sẵn trên thân kim, hai sợi son và vàng giăng từ trôn kim xuống khung.
    b.smooth(() => sweep(b, [between(right, top, 0.42), between(right, top, 0.47), between(right, top, 0.66), between(right, top, 0.71)].filter((_, i) => b.fine || i % 3 === 0), b.fine ? [[0.018, 0.018], [0.029, 0.029], [0.029, 0.029], [0.019, 0.019]] : [[0.026, 0.026]], [1, 0, 0], b.lod(8, 4), (i) => (b.fine && i === 1 ? C.dongLight : C.dong), "none"), 40);
    const thread = (path: readonly P[], paint: string): void => lock(b, path, 0.0075, paint, { thick: 0.0075, root: 1, tip: 0.9, sides: 3, soft: b.lod(3, 1) });
    [C.son, C.hoe].forEach((paint, i) => {
      const a = 0.55 + i * 0.6;
      const end = add(center, [Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0.006 - Math.sin(a) * 0.04]);
      const path: P[] = [add(eye, [0, 0.02 - i * 0.03, 0]), [lerp(eye[0], end[0], 0.45), 1.3 - i * 0.055, -0.12 - i * 0.03], [end[0] + 0.1 - i * 0.02, 0.9 - i * 0.04, -0.02], end];
      // Bản xa chọn mốc nằm sẵn trên đường cong để sợi không lệch chỗ.
      if (b.fine) thread(path, paint);
      else sweep(b, spline(path, 2), [[0.0078, 0.0078]], [1, 0, 0], 3, paint, "none");
    });
    // Đuôi chỉ đỏ xỏ qua trôn kim, cuộn xuống đất.
    thread([add(eye, [0, -0.03, 0]), [-0.45, 1.05, 0.2], [-0.5, 0.7, 0.24], [-0.4, 0.36, 0.28], [-0.47, 0.06, 0.24]], C.son);
    atHead(b, { turn: -0.05, nod: 0.06, tip: -0.05, move: [0, 0, 0.008] }, () => {
      face(b, h);
      hair(b, h, { paint: C.hair, front: 0.8, peak: 0, burn: 0.38, puff: b.lod(0.05, 0.08) });
      // Khăn mận trùm nửa sau đầu, búi thấp sau gáy cài hai cây kim.
      const wrap = b.lod(11, 4);
      const arch = (y: number, z: number, r: number): P[] =>
        Array.from({ length: wrap }, (_, i): P => {
          const a = lerp(-1.75, 1.75, i / (wrap - 1));
          const w = r * b.lod(1, 1.05);
          return [Math.sin(a) * w, y + Math.cos(a) * w * 1.02, z];
        });
      b.smooth(() => cloth(b, [arch(0.58, 0.16, 0.445), ...(b.fine ? [arch(0.58, 0.1, 0.475)] : []), arch(0.57, -0.14, 0.475), arch(0.52, -0.34, 0.36), ...(b.fine ? [arch(0.5, -0.46, 0.14)] : [])], (i) => (i || !b.fine ? PLUM : LOTUS), LOTUS_DARK), 50);
      bun(b, [0, 0.38, b.lod(-0.5, -0.52)], b.lod(0.17, 0.19), C.hair, { tie: LOTUS, tilt: -1.3 });
      for (const s of b.fine ? [-1, 1] : []) {
        b.tube([[s * 0.28, 0.66, -0.6], [-s * 0.2, 0.2, -0.5]], [0.016, 0.006], 4, C.silver);
        lock(b, [[s * 0.33, 0.7, 0.2], [s * 0.38, 0.45, 0.16], [s * 0.36, 0.22, 0.18]], 0.05, C.hair, { thick: 0.03, soft: 1, sides: 4 });
      }
    });
  });
}

// ───────────── A Linh: bưng bát thuốc đắng, phe phẩy quạt nan bên siêu thuốc ─────────────

/** Siêu thuốc trên bếp lò đất đang đỏ lửa. */
function stove(b: Sculpt): void {
  const clay = "#a5603f";
  const pot = "#6b4230";
  const around = b.lod(10, 6);
  b.lathe(b.fine ? [[0.075, 0], [0.105, 0.05], [0.115, 0.14], [0.125, 0.155], [0.095, 0.155]] : [[0.08, 0], [0.12, 0.15], [0.09, 0.155]], around, (i) => (i === 2 ? C.earth : clay));
  b.flap([[-0.045, 0.03, 0.097], [0.045, 0.03, 0.097], [0.04, 0.1, 0.113], [-0.04, 0.1, 0.113]], C.fire, clay);
  if (b.fine) b.face([[-0.025, 0.035, 0.101], [0.025, 0.035, 0.101], [0, 0.085, 0.113]], C.fireCore);
  b.lathe(b.fine ? [[0.07, 0.155], [0.105, 0.21], [0.1, 0.26], [0.062, 0.3], [0.07, 0.31], [0.055, 0.325], [0.018, 0.34], [0.018, 0.362], [0, 0.366]] : [[0.07, 0.155], [0.105, 0.22], [0.06, 0.3], [0, 0.35]], around, (i) => (b.fine && i >= 4 ? C.woodDark : i % 2 ? pot : mix(pot, C.earth, 0.3)));
  b.tube([[0.08, 0.25, 0], [0.2, 0.29, 0]], [0.018, 0.022], b.lod(5, 3), C.wood);
  b.tube([[0, 0.24, 0.08], [0, 0.3, 0.15]], [0.024, 0.014], b.lod(5, 3), pot);
}

function aLinh(b: Sculpt): void {
  const k = physique({ female: true, waist: 0.365, shoulder: 0.9, bulk: 0.95 });
  const h = makeHead({
    skin: C.skinPale,
    wide: 1.04,
    cheek: 1.9,
    jaw: 0.96,
    nose: { size: 0.55, wide: 0.9 },
    eyes: { size: 1.2, open: 1.1, tilt: 2, shut: "wink" },
    brow: { paint: C.hair, tilt: -5, raise: 0.5, long: 0.8 },
    mouth: { open: 0.55, smile: 1, wide: 0.95 },
    blush: mix(C.skinPale, "#e8796a", 0.42),
    lashes: true,
  });
  const sleeve = { paint: LOTUS_PALE, cuff: LOTUS, lining: SILK, mouth: 0.07, reach: 0.78 };
  b.at({ s: 0.64 }, () => {
    for (const s of [-1, 1] as const) leg(b, k, s, { foot: [s * 0.07 - 0.02, 0, s * 0.03 + 0.02], pants: SILK, boot: { kind: "shoe", paint: LOTUS_DARK }, turn: s * 0.3, cut: 0.86, baggy: 1.15 });
    skirt(b, k, { paint: LOTUS, hem: 0.19, flare: 0.185, deep: 0.16, folds: 9, border: LOTUS_DARK, swell: 1.1 });
    panel(b, k, { angle: 0, width: 0.13, length: 0.15, paint: C.dongLight, border: C.dong, lining: C.dongDark, out: 0.07, spread: 1.4, lifted: 0.018 });
    bend(b, k, { lean: 0.06, twist: -0.1, tip: -0.05 }, () => {
      torso(b, k, { paint: LOTUS_PALE, skin: C.skinPale });
      lapels(b, k, { paint: LOTUS, under: SILK });
      belt(b, k, { paint: C.dong, tall: 0.045, knot: 180, tails: 0.1 });
      // Tay phải giơ quạt lá cọ to hơn cả đầu.
      const right: P = [-0.3, 0.83, 0.09];
      arm(b, k, -1, { hand: right, elbow: [-1, -0.4, 0], skin: C.skinPale, sleeve, hold: { kind: "grip", axis: [-0.25, 1, 0] } });
      b.at({ x: right[0], y: right[1], z: right[2], rz: 0.32, ry: 0.15 }, () => {
        staff(b, [0, -0.07, 0], [0, 0.12, 0], 0.012, C.bambooDark);
        const n = b.lod(11, 6);
        const edge = (r: number, z: number): P[] =>
          Array.from({ length: n }, (_, i): P => {
            const a = lerp(-2.35, 2.35, i / (n - 1));
            return [Math.sin(a) * r, 0.24 + Math.cos(a) * r * 1.06, b.fine ? (i % 2 ? z : -z) : 0];
          });
        const heart: P[] = Array.from({ length: n }, () => [0, 0.1, 0]);
        cloth(b, [edge(0.165, 0.012), edge(0.145, 0.01), heart], (i, j) => (i ? (j % 2 ? C.straw : mix(C.straw, C.bamboo, 0.35)) : C.bambooDark), mix(C.straw, C.woodLight, 0.4));
      });
      // Tay trái chìa bát thuốc đen ngòm.
      const left: P = [0.17, 0.53, 0.27];
      arm(b, k, 1, { hand: left, elbow: [1, -0.8, -0.2], skin: C.skinPale, sleeve, hold: { kind: "open", palm: [0, 1, 0], fingers: [-0.2, 0.05, 1], curl: 0.5, spread: 0.3 } });
      b.at({ x: left[0] - 0.004, y: left[1] + 0.016, z: left[2] + 0.02 }, () => {
        b.lathe(
          b.fine ? [[0, 0], [0.032, 0], [0.034, 0.012], [0.062, 0.035], [0.078, 0.072], [0.07, 0.072], [0.062, 0.056], [0, 0.056]] : [[0, 0], [0.034, 0], [0.078, 0.072], [0, 0.058]],
          b.lod(10, 6),
          (i) => (i > b.lod(5, 1) ? "#33241c" : i === b.lod(3, 9) ? LOTUS_DARK : SILK),
        );
        // Hơi thuốc.
        if (b.fine) for (const [s, tall] of [[1, 0.17]] as const) lock(b, [[s * 0.02, 0.05, 0], [s * 0.035, 0.05 + tall * 0.35, 0], [s * 0.008, 0.05 + tall * 0.7, 0], [s * 0.03, 0.05 + tall, 0]], 0.014, "#f4efe2", { thick: 0.01, root: 0.4, soft: 2, sides: 3 });
      });
      atHead(b, { turn: 0.06, tip: -0.12, nod: 0.02, s: 1.18, move: [0, 0.005, 0.015] }, () => {
        face(b, h);
        hair(b, h, { paint: C.hair, front: 0.73, temple: 0.6, burn: 0.4, nape: 0.12, puff: b.lod(0.06, 0.085) });
        for (const s of [-1, 1]) {
          bun(b, [s * 0.34, 0.98, -0.06], 0.19, C.hair, { tie: C.son, tilt: 0 });
          if (b.fine) for (const t of [0, 1]) ribbon(b, [[s * 0.4, 0.84, 0.04], [s * (0.5 + t * 0.06), 0.66, 0.06], [s * (0.44 + t * 0.14), 0.44, 0.08]], 0.05, C.son, { back: C.sonDark, wide: [1, 0, 0.3], soft: 1 });
        }
        // Mái thưa.
        for (const [x, s] of b.fine ? ([[-0.14, -1], [0, 1], [0.14, 1]] as const) : []) lock(b, [[x, 0.84, 0.35], [x + s * 0.02, 0.72, 0.43], [x + s * 0.05, 0.63, 0.425]], 0.065, C.hair, { thick: 0.025, soft: 1, sides: 4 });
      });
    });
    b.at({ x: 0.27, z: 0.05 }, () => stove(b));
  });
}

export const ngaMi = {
  loan_ngoc_dao: { draw: loanNgocDao, frame: { y: 0.72, half: 0.28, turn: 0, x: 0.01 } },
  han_bich_van: { draw: hanBichVan, frame: { y: 0.64, half: 0.26, turn: 0.15, x: 0 } },
  lieu_nhu_suong: { draw: lieuNhuSuong, frame: { y: 0.62, half: 0.27, turn: 0.1, x: -0.08 } },
  to_cam_tu: { draw: toCamTu, frame: { y: 0.64, half: 0.28, turn: 0.1, x: -0.03 } },
  a_linh: { draw: aLinh, frame: { y: 0.57, half: 0.27, turn: 0.05, x: -0.02 } },
} satisfies Record<string, HeroModel>;
