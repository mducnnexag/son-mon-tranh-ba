import { flame } from "../architecture.ts";
import { C } from "../palette.ts";
import { type At, lerp, mix, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  add, arm, atHead, band, belt, bend, chinBeard, face, hair, type Head, lapels, leg, lock, loft, makeHead, panel, patch, physique, ribbon, skirt, spline, strap, torso,
} from "./parts.ts";
import { aimed, chain, chest, hairline, hoop, into, mustache, pelvis, shell, slope, stand, thighs, toes } from "./tools.ts";

/** Áo đen ánh tím: đen tuyền thì mất hết nếp gấp khi đứng trong bóng. */
const NIGHT = "#4b4150";
const SMOKE = "#d98a7c";
const BLOOD = "#a8231a";
const BLOOD_DARK = "#74160f";
const ROSEWOOD = "#7c3b28";

// ───────────── Đạo cụ ─────────────

/** Đao bản rộng sống dày, lưỡi vát sáng, khoen vàng dọc sống. `up` là phía sống đao. */
function broadsword(b: Sculpt, hand: P, dir: P, up: P, length: number, width: number, rings = 0, tassel: Paint | null = null): void {
  b.aim(hand, dir, up, () => {
    const from = 0.07;
    if (!b.fine) {
      b.tube([[-0.16, 0, 0], [from, 0, 0]], width * 0.16, 3, C.woodDark);
      b.box(0.024, width * 0.6, width * 0.3, C.hoe, { x: from - 0.005, y: -width * 0.3 }, { under: true });
      b.plate(([[0, -0.26], [0.42, -0.56], [0.82, -0.68], [0.93, -0.33], [1, 0.31], [0.84, 0.13], [0.45, 0.15], [0, 0.26]] as const).map(([k, w]): P2 => [from + length * k, width * (w + 0.03)]), width * 0.1, C.silver, {}, C.ironLight);
      if (tassel) b.sheet([[[-0.15, 0.012, 0], [-0.15, -0.012, 0]], [[-0.29, -0.07, 0.02], [-0.26, -0.11, 0.02]]], tassel, BLOOD_DARK);
      return;
    }
    const t = width * 0.085;
    const rows = [0, 0.2, 0.42, 0.64, 0.82, 0.92, 1].map((k): P[] => {
      const x = from + length * k;
      const bow = Math.sin(k * 1.9) * width * 0.16;
      const spine = width * lerp(0.24, 0.3, k) + (k === 1 ? width * 0.16 : 0) - bow;
      const edge = k === 1 ? spine - width * 0.05 : -width * lerp(0.24, 0.62, Math.sin(Math.min(1, k * 1.25) * 1.57)) - bow * 0.4 + (k > 0.85 ? width * 0.35 : 0);
      const ridge = lerp(spine, edge, 0.62);
      return [[x, ridge, t * 0.9], [x, edge, 0], [x, ridge, -t * 0.9], [x, spine, -t], [x, spine, t]];
    });
    loft(b, rows, (_, k) => (k < 2 ? "#eef1ee" : k === 3 ? C.ironLight : C.silver), "both");
    b.lathe([[width * 0.2, -0.012], [width * 0.46, 0], [width * 0.2, 0.014]], 7, C.hoe, { x: from - 0.005, rz: -Math.PI / 2, sz: 0.5 }, "both");
    b.tube([[-0.11, 0, 0], [from, 0, 0]], width * 0.13, 6, C.woodDark);
    hoop(b, { x: -0.138 }, 0.03, 0.01, C.hoe, 6);
    for (const k of [0.3, 0.52, 0.74].slice(0, rings)) hoop(b, { x: from + length * k, y: width * (0.3 - Math.sin(k * 1.9) * 0.16), ry: Math.PI / 2 }, 0.024, 0.006, C.hoe, 5);
    if (tassel) ribbon(b, [[-0.16, 0, 0], [-0.24, -0.02, 0.03], [-0.29, -0.1, 0]], [0.02, 0.05, 0.03], tassel, { back: BLOOD_DARK, soft: 1 });
  });
}

/** Vầng trăng khuyết đỏ sau lưng, sống trăng gồ lên ở giữa, mở về phía trên bên phải. */
function bloodMoon(b: Sculpt, r: number): void {
  const middle = Math.PI * 1.3;
  const n = b.lod(18, 9);
  const arc = (t: number, k: number, shift: number, z = 0): P => {
    const a = middle + (t - 0.5) * 4.5;
    return [Math.cos(a) * r * k - Math.cos(middle) * shift, Math.sin(a) * r * k - Math.sin(middle) * shift, z];
  };
  for (let i = 0; i < n; i++) {
    const at = (j: number) => {
      const t = j / n;
      const out = arc(t, 1, 0);
      const inner = arc(lerp(0.06, 0.94, t), 0.76, r * 0.34);
      const thick = Math.sin(t * Math.PI) * 0.045 + 0.004;
      const mid = (z: number): P => [lerp(out[0], inner[0], 0.42), lerp(out[1], inner[1], 0.42), z];
      return { out, inner, front: mid(thick), back: mid(-thick) };
    };
    const [p, q] = [at(i), at(i + 1)];
    b.face([p.out, q.out, q.front, p.front], "!#c93722");
    b.face([p.front, q.front, q.inner, p.inner], "!#ef5a35");
    b.face([q.out, p.out, p.back, q.back], "!#a32a1a");
    b.face([q.back, p.back, p.inner, q.inner], "!#c93722");
  }
}

/** Ống giáp cẳng tay: cổ tay ở gốc, loe dần về khuỷu (-y), ba gai đồng quay về -z. */
function gauntlet(b: Sculpt): void {
  b.lathe(b.fine ? [[0.11, -0.25], [0.135, -0.24], [0.11, -0.12], [0.09, -0.03], [0.1, 0.01]] : [[0.135, -0.24], [0.085, -0.03], [0.1, 0.01]], b.lod(9, 5), b.fine ? [C.hoe, BLOOD, BLOOD, C.hoe] : [BLOOD, C.hoe], {}, "both");
  if (b.fine) for (const k of [-0.9, 0, 0.9]) b.tube([[Math.sin(k) * 0.1, -0.15, -Math.cos(k) * 0.1], [Math.sin(k) * 0.2, -0.19, -Math.cos(k) * 0.2]], [0.024, 0], 4, C.hoe, false);
}

/** Bàn tay giáp khổng lồ: cổ tay ở gốc, ngón hướng +y, lòng bàn tay quay về +z, ngón cái ở phía `thumb`. `curl`: 0 xòe, 1 nắm. */
function ironHand(b: Sculpt, curl: number, thumb: 1 | -1): void {
  b.at({ sx: thumb }, () => {
    b.box(0.21, 0.19, 0.1, BLOOD, { y: -0.005, z: 0.005 }, { top: [1.08, 0.86], under: true, ...(b.fine && { bevel: 0.032 }) });
    if (b.fine) {
      b.plate([[-0.085, 0.02], [0.085, 0.02], [0.095, 0.15], [0, 0.185], [-0.095, 0.15]], 0.024, C.coal, { z: -0.055 }, C.hoe);
      // Ấn đồng giữa lòng bàn tay.
      b.lathe([[0.062, 0], [0.05, 0.016], [0.022, 0.006], [0, 0.006]], 8, [C.hoe, C.hoeDark, C.fire], { y: 0.095, z: 0.052, rx: Math.PI / 2 });
    }
    if (!b.fine && curl > 0.5) b.box(0.24, 0.13, 0.14, BLOOD, { y: 0.1, z: 0.03 }, { top: [0.96, 0.8] });
    else for (let i = 0; i < 4; i++) {
      const x = -0.088 + i * 0.0585;
      const l = [0.16, 0.19, 0.18, 0.14][i]!;
      const fan = (k: number, y: number): P => [x * (1 + k * 0.3 * (1 - curl)), y, 0.01 + Math.sin(curl * 1.5 * k) * l * 0.55 * k];
      const tip: P = curl > 0.5 ? [x, 0.1, 0.085] : fan(1, 0.17 + l);
      if (b.fine) b.tube([[x, 0.17, 0], fan(0.55, lerp(0.17 + l * 0.42, 0.225, curl)), fan(0.9, lerp(0.17 + l * 0.76, 0.17, curl)), tip], [0.031, 0.032, 0.028, 0.018], 5, [BLOOD, C.coal, BLOOD]);
      else b.tube([[x, 0.17, 0], tip], [0.038, 0.032], 3, BLOOD);
    }
    b.tube(curl > 0.5 ? [[-0.09, 0.05, 0.03], [-0.1, 0.11, 0.08], [-0.02, 0.15, 0.1]] : [[-0.09, 0.04, 0.02], [-0.155, 0.1, 0.05], [-0.18, 0.18, 0.06]], [0.036, 0.034, 0.022], b.lod(5, 3), b.fine ? [BLOOD, C.coal] : BLOOD);
  });
}

/** Mảnh cổng thành vỡ làm giáp vai: ván son, đinh đồng, khoen cửa. Mặt ngoài quay về +x. */
function gateShard(b: Sculpt, at: At): void {
  b.at({ ...at }, () => {
    b.at({ ry: Math.PI / 2 }, () => {
      b.plate([[-0.18, 0.15], [-0.12, 0.2], [-0.04, 0.14], [0.03, 0.22], [0.1, 0.17], [0.19, 0.19], [0.17, -0.12], [0.11, -0.2], [0.05, -0.13], [-0.05, -0.22], [-0.11, -0.12], [-0.19, -0.16]], 0.05, C.sonDark, {}, C.woodLight);
      if (!b.fine) return;
      for (const x of [-0.065, 0.06]) b.face([[x - 0.004, -0.13, 0.0265], [x + 0.004, -0.13, 0.0265], [x + 0.004, 0.15, 0.0265], [x - 0.004, 0.15, 0.0265]], "#5c1c12");
      for (const x of [-0.125, 0, 0.125]) for (const y of [-0.07, 0.11]) b.lathe([[0.026, 0], [0, 0.02]], 6, C.hoe, { x, y, z: 0.025, rx: Math.PI / 2 });
      b.lathe([[0.042, 0], [0.034, 0.018], [0, 0.03]], 8, C.hoeDark, { y: 0.03, z: 0.025, rx: Math.PI / 2 });
      hoop(b, { y: -0.015, z: 0.05, rx: -0.15 }, 0.048, 0.009, C.hoe, 8);
    });
  });
}

/** Tỳ bà: tâm bầu đàn ở gốc, cần hướng +y, mặt đàn quay về +z. */
function pipa(b: Sculpt, at: At): void {
  b.at(at, () => {
    const body: P2[] = b.fine ? [[0, -0.235], [0.1, -0.215], [0.155, -0.14], [0.158, -0.06], [0.12, 0.04], [0.064, 0.13], [0.034, 0.2], [0.026, 0.25]] : [[0, -0.235], [0.155, -0.11], [0.12, 0.04], [0.026, 0.25]];
    b.smooth(() => b.lathe(body, b.lod(10, 5), ROSEWOOD, { sz: 0.42 }, "none"), 60);
    const front = [...body.slice(1), ...[...body.slice(1)].reverse().map(([r, y]): P2 => [-r, y])].map(([x, y]): P2 => [x * 0.93, y * 0.97]);
    b.plate(front, 0.03, "#dcb37a", { z: 0.05 }, ROSEWOOD);
    b.tube([[0, 0.2, 0.03], [0, 0.42, 0.02], [0, 0.5, -0.015], [0, 0.56, -0.07]], [0.027, 0.023, 0.022, 0.012], b.lod(6, 3), ROSEWOOD);
    if (!b.fine) {
      b.box(0.2, 0.05, 0.02, C.hoe, { y: 0.455 });
      b.plate([[-0.03, 0], [0.036, 0.03], [0, 0.1]], 0.02, C.son, { y: 0.54, z: -0.07, rx: -0.5 });
      return;
    }
    const z = 0.067;
    b.box(0.1, 0.014, 0.014, ROSEWOOD, { y: -0.15, z });
    for (const k of [-1, 1]) b.sheet([[[k * 0.035, 0.0, z], [k * 0.05, 0.005, z]], [[k * 0.07, -0.035, z], [k * 0.075, -0.02, z]], [[k * 0.05, -0.075, z], [k * 0.062, -0.085, z]]], C.ink);
    for (let i = 0; i < 4; i++) {
      const x = -0.024 + i * 0.016;
      b.tube([[x, -0.143, z + 0.008], [x * 0.6, 0.44, 0.048]], 0.0022, 3, C.paper, false);
      const k = i % 2 ? 1 : -1;
      b.tube([[0, 0.455 + i * 0.016, 0], [k * 0.08, 0.465 + i * 0.016, -0.005]], [0.007, 0.012], 4, C.hoe);
    }
    for (let i = 0; i < 4; i++) b.box(0.05 - i * 0.003, 0.007, 0.012, C.paper, { y: 0.17 + i * 0.055, z: 0.05 - i * 0.003 });
    // Ngọn lửa chạm ở đầu cần.
    b.plate([[-0.022, 0], [0.022, 0], [0.036, 0.04], [0.008, 0.1], [0.002, 0.055], [-0.02, 0.085], [-0.034, 0.035]], 0.016, C.son, { y: 0.54, z: -0.07, rx: -0.5 });
  });
}

/** Dải khói lượn sóng quanh `path`, bề rộng riêng từng điểm, màu chuyển dần từ `from` sang `to`. */
function smokeTrail(b: Sculpt, path: readonly P[], widths: readonly number[], from: Paint, to: Paint): void {
  const line = spline(path, b.lod(3, 2));
  const last = line.length - 1;
  const rows = line.map((p, i): P[] => {
    const t = (i / last) * (widths.length - 1);
    const w = lerp(widths[Math.floor(t)]!, widths[Math.ceil(t)]!, t % 1) / 2;
    // Vừa nhấp nhô vừa xoay mặt lụa; hai đầu dải giữ nguyên chỗ.
    const phase = (i / last) * Math.PI * 2 * 2.5;
    const swell = Math.sin(phase) * 0.055 * Math.sin((i / last) * Math.PI) ** 0.5;
    const turn = 0.2 + 0.75 * Math.sin(phase + 1.1);
    const across: P = [0, Math.cos(turn) * w, Math.sin(turn) * w];
    const middle = add(p, [0, swell, 0]);
    return [add(middle, across, -1), add(middle, across)];
  });
  b.smooth(() => rows.slice(1).forEach((row, i) => b.flap([rows[i]![0]!, rows[i]![1]!, row[1]!, row[0]!], mix(from, to, i / (last - 1)), mix(from, C.sonDark, 0.4))), 60);
}

/** Bao tải đầy của trộm được, đáy ở gốc. */
function lootSack(b: Sculpt, at: At): void {
  b.at(at, () => {
    const profile: P2[] = b.fine ? [[0.1, 0], [0.24, 0.06], [0.315, 0.18], [0.315, 0.31], [0.25, 0.46], [0.1, 0.61]] : [[0.14, 0], [0.33, 0.16], [0.305, 0.38], [0.1, 0.61]];
    b.smooth(() => b.lathe(profile, b.lod(12, 7), C.paper3, { sz: 0.9 }, "none"), 60);
    b.lathe(b.fine ? [[0.1, 0.6], [0.112, 0.62], [0.11, 0.65], [0.095, 0.66]] : [[0.13, 0.56], [0.1, 0.66]], b.lod(9, 5), C.son, { sz: 0.9 }, "none");
    b.lathe(b.fine ? [[0.095, 0.655], [0.13, 0.72], [0.185, 0.775], [0.06, 0.72]] : [[0.095, 0.62], [0.18, 0.78], [0.05, 0.7]], b.lod(9, 5), b.fine ? [C.paper3, C.paper2, C.woodDark] : [C.paper3, C.woodDark], { sz: 0.9 });
    // Của cải lòi ra: cuộn tranh, chân nến vàng, chuỗi ngọc.
    b.tube([[-0.05, 0.66, 0], [-0.17, 0.95, -0.03]], 0.034, b.lod(7, 4), C.paper);
    b.tube([[-0.165, 0.935, -0.028], [-0.185, 0.985, -0.033]], [0.044, 0.02], b.lod(7, 3), C.son);
    b.at({ x: 0.06, y: 0.7, z: 0.03, rz: -0.35, rx: 0.1 }, () => b.lathe(b.fine ? [[0.018, 0], [0.018, 0.1], [0.042, 0.12], [0.016, 0.145], [0.055, 0.22], [0.02, 0.235]] : [[0.02, 0], [0.018, 0.17], [0.055, 0.23]], b.lod(7, 3), C.hoe));
    if (!b.fine) return;
    b.lathe([[0.016, 0.215], [0.016, 0.28], [0, 0.285]], 5, C.paper, { x: 0.06, y: 0.7, z: 0.03, rz: -0.35, rx: 0.1 });
    for (let i = 0; i < 6; i++) b.lathe([[0, -0.018], [0.018, 0], [0, 0.018]], 4, i % 2 ? "#7fb09a" : "#a8cdb8", { x: 0.1 + Math.sin(i * 0.5) * 0.09, y: 0.755 - i * 0.033, z: 0.12 + i * 0.022 });
    // Miếng vá khâu chéo.
    for (const [ry, y, paint, rz] of [[-0.6, 0.24, C.woodLight, 0.2], [1.3, 0.34, C.son, -0.3], [2.9, 0.22, C.chamLight, 0.1]] as const) {
      b.at({ ry, y, rx: y > 0.3 ? -0.28 : 0 }, () => b.plate([[-0.06, -0.05], [0.055, -0.06], [0.06, 0.05], [-0.05, 0.06]], 0.016, paint, { z: 0.299, rz }));
    }
  });
}

/** Ổ khóa vàng. */
function padlock(b: Sculpt, at: At): void {
  b.at(at, () => {
    b.box(0.15, 0.13, 0.05, C.hoe, {}, { under: true, ...(b.fine && { bevel: 0.018 }) });
    const arch: P[] = b.fine ? [[-0.045, 0.11, 0], [-0.047, 0.17, 0], [-0.03, 0.212, 0], [0, 0.226, 0], [0.03, 0.212, 0], [0.047, 0.17, 0], [0.045, 0.11, 0]] : [[-0.045, 0.11, 0], [0, 0.226, 0], [0.045, 0.11, 0]];
    b.tube(arch, 0.015, b.lod(5, 3), C.hoeDark);
    b.face([[-0.012, 0.03, 0.027], [0.012, 0.03, 0.027], [0.012, 0.075, 0.027], [-0.012, 0.075, 0.027]], C.ink);
    if (b.fine) for (const y of [0.012, 0.11]) b.box(0.153, 0.01, 0.054, C.hoeDark, { y }, { under: true });
  });
}

// ───────────── Người ─────────────

function daVoNguyet(b: Sculpt): void {
  const k = physique({ shoulder: 1.04, bulk: 0.9 });
  const skin = C.skinPale;
  const dark = "#3a3236";
  const h = makeHead({
    skin, jaw: 0.86, cheek: 0.65, nose: { size: 0.95, wide: 0.8 }, shadow: "~#c98f84",
    eyes: { open: 0.74, tilt: 9, iris: "#b3261a" }, brow: { paint: dark, thick: 0.95, tilt: 12, long: 1.15 }, mouth: { smile: 0.15, smirk: 0.7, wide: 0.85, paint: "~#9c4a3c" },
  });
  b.at({ s: 0.82 }, () => {
    b.at({ y: 1.0, z: -0.27 }, () => bloodMoon(b, 0.46));
    toes(b, 0.07, 0.13, C.ink);
    skirt(b, k, { paint: NIGHT, hem: 0.008, flare: 0.19, folds: 9, ruffle: 0.012, swell: 1.5, border: C.son, tone: (a) => (a > 342 || a < 18 ? BLOOD : undefined) });
    torso(b, k, { paint: NIGHT, skin });
    lapels(b, k, { paint: C.son, under: C.ink, width: 0.016 });
    belt(b, k, { paint: C.silver, tall: 0.04, buckle: C.fire });
    // Áo choàng mở trước, lót son, gấu xẻ nhọn.
    const columns = b.lod(13, 7);
    const row = (r: number, y: (i: number) => number, back = 0): P[] =>
      Array.from({ length: columns }, (_, i) => {
        const a = (0.25 + (i / (columns - 1)) * 1.5) * Math.PI;
        const fold = b.fine && i % 2 ? 0.93 : 1;
        return [Math.sin(a) * r * 1.1 * fold, y(i), (Math.cos(a) * r * 0.82 - 0.02) * fold - back * Math.max(0, -Math.cos(a))];
      });
    b.smooth(() => b.sheet([row(0.4, (i) => (i % 2 ? 0.0 : 0.09), 0.1), row(0.29, () => 0.34, 0.03), ...(b.fine ? [row(0.235, () => 0.55)] : []), row(0.2, () => 0.655), row(0.1, () => 0.715)], NIGHT, BLOOD), 40);
    // Cổ áo dựng cao như hai cánh dơi.
    const wing = (y: number, lift: number, peak = 0): P[] =>
      Array.from({ length: b.lod(9, 5) }, (_, i, ) => {
        const t = i / (b.lod(9, 5) - 1);
        const a = lerp(48, 312, t);
        return k.around(a, y + peak * (Math.abs(Math.sin(t * Math.PI * 2)) ** 0.8 - (t < 0.01 || t > 0.99 ? 0.5 : 0)), lift);
      });
    b.smooth(() => b.sheet([wing(0.69, 0.02), wing(0.8, 0.1, 0.1)], "#5d5163", C.son), 40);
    const right: P = [-0.33, 0.64, 0.25];
    const sleeve = { paint: NIGHT, mouth: 0.085, cuff: C.son, lining: BLOOD };
    arm(b, k, -1, { hand: right, skin, sleeve, hold: { kind: "open", palm: [0.1, 1, 0.1], fingers: [-0.5, 0.25, 1], curl: 0.8, spread: 0.8 } });
    flame(b, b.lod(0.066, 0.07), 0.26, { x: right[0] - 0.012, y: right[1] + 0.025, z: right[2] + 0.02 }, b.lod(3, 1));
    // Tay trái bắt ấn trước ngực.
    arm(b, k, 1, { hand: [0.12, 0.555, 0.235], skin, sleeve, hold: { kind: "point", axis: [0.1, 0.3, 1], fingers: [-0.15, 1, 0.15] } });
    atHead(b, { turn: 0.05, nod: 0.03 }, () => {
      face(b, h);
      hair(b, h, { paint: dark, front: 0.82, peak: 0.06, nape: 0.02 });
      lock(b, [[0, 0.6, -0.4], [0, 0.1, -0.48], [0, -0.35, -0.46]], 0.34, dark, { thick: 0.1, tip: 0.5, soft: b.lod(2, 1) });
      if (b.fine) for (const s of [-1, 1]) lock(b, [[s * 0.33, 0.68, 0.16], [s * 0.41, 0.3, 0.18], [s * 0.35, -0.18, 0.26]], 0.065, dark, { thick: 0.04, soft: b.lod(2, 1) });
      // Mũ bạc ba lưỡi, lưỡi giữa cao như ngọn lửa.
      b.lathe([[0.25, 0.94], [0.29, 1.06], [0.16, 1.05]], b.lod(9, 5), C.silver, { z: -0.03 }, "none");
      b.plate([[-0.07, 0], [0.07, 0], [0.04, 0.2], [0, 0.42], [-0.04, 0.2]], 0.03, C.silver, { y: 1.0, z: 0.22, rx: -0.12 }, C.steel);
      if (b.fine) for (const s of [-1, 1]) b.plate([[-0.05, 0], [0.05, 0], [s * 0.1, 0.24]], 0.026, C.silver, { x: s * 0.17, y: 1.0, z: 0.16, ry: s * 0.7 });
      if (b.fine) b.lathe([[0, -0.045], [0.034, 0], [0, 0.045]], 5, C.fire, { y: 1.06, z: 0.25 });
    });
  });
}

function leHanGiang(b: Sculpt): void {
  const k = physique({ shoulder: 1.5, bulk: 1.5, waist: 0.43 });
  const skin = C.skinDark;
  const mane = "#33262a";
  const h = makeHead({
    skin, jaw: 1.2, cheek: 0.7, wide: 1.02, age: 0.45, nose: { size: 1.15, wide: 1.3, hook: 0.4 },
    eyes: { open: 0.66, tilt: 6, size: 0.95 }, brow: { paint: mane, thick: 1.7, tilt: 19 }, mouth: { smile: -0.5, wide: 1.2, open: 0.45, teeth: true },
  });
  b.at({ s: 0.88 }, () => {
    const boot = { kind: "boot", paint: C.ink, cuff: C.hoeDark } as const;
    leg(b, k, -1, { foot: [-0.25, 0, 0.22], pants: "#4a3a38", boot, turn: -0.35, baggy: 1.25 });
    leg(b, k, 1, { foot: [0.25, 0, -0.2], pants: "#4a3a38", boot, turn: 0.9, baggy: 1.25 });
    pelvis(b, k, "#4a3a38");
    thighs(b, k, "#4a3a38", 1.25);
    for (const a of [0, 180]) panel(b, k, { angle: a, width: 0.17, length: 0.24, paint: BLOOD, lining: BLOOD_DARK, border: C.hoe, out: a ? 0.06 : 0.09, wind: [0.03, -0.02] });
    const push = { lean: 0.28, twist: 0.3 };
    bend(b, k, push, () => {
      torso(b, k, { paint: C.coal, skin });
      chest(b, k, [[0.7, 0.085], [0.64, 0.085], [0.56, 0.065], [0.46, 0.04]], skin);
      if (b.fine) for (const s of [-1, 1]) band(b, k.front, [[s * 0.095, 0.706, 0.018], [s * 0.097, 0.64, 0.018], [s * 0.078, 0.56, 0.018], [s * 0.048, 0.455, 0.016]], 0.014, BLOOD);
      belt(b, k, { paint: BLOOD, tall: 0.06, buckle: C.hoe });
      // Chưởng phải đẩy thẳng tới, ngón dựng; quyền trái thu về hông kéo theo đoạn xích cổng.
      const palm = into(k, push, [-0.46, 0.5, 0.38]);
      const front = aimed(k, push, [-0.35, -0.2, 1]);
      arm(b, k, -1, { hand: palm, skin, hold: { kind: "none" }, elbow: [-1, -0.4, 0] });
      stand(b, palm, front, aimed(k, push, [0, -1, 0]), () => b.at({ s: 1.15 }, () => gauntlet(b)));
      stand(b, palm, aimed(k, push, [-0.16, 1, 0.12]), aimed(k, push, [0.05, 0, 1]), () => b.at({ s: 1.22, y: -0.05, z: 0.03 }, () => ironHand(b, 0, 1)));
      const fist = into(k, push, [0.5, 0.42, 0.06]);
      const ahead = aimed(k, push, [0.1, -0.15, 1]);
      arm(b, k, 1, { hand: fist, skin, hold: { kind: "none" }, elbow: [1, -0.1, -1] });
      stand(b, fist, ahead, aimed(k, push, [0, -1, 0]), () => b.at({ s: 1.12 }, () => {
        gauntlet(b);
        ironHand(b, 1, -1);
      }));
      chain(b, into(k, push, [0.5, 0.4, 0.14]), into(k, push, [0.56, 0.04, 0.02]), 0, 4, 0.034);
      gateShard(b, { x: 0.345, y: 0.72, z: -0.02, rz: 0.5, s: 1.05 });
      atHead(b, { turn: -0.26, nod: -0.16, move: [0, -0.02, 0.045], s: 0.98 }, () => {
        face(b, h);
        hair(b, h, { paint: mane, front: 0.84, peak: 0.05, puff: b.lod(0.06, 0.091), burn: 0.3 });
        // Bờm tóc dựng ngược ra sau, một lọn nhuộm máu.
        const spikes = [[0, 0.98, 0.1, 0, 0.3, -0.24, 0.2], [-0.22, 0.9, -0.05, -0.2, 0.16, -0.3, 0.18], [0.22, 0.9, -0.05, 0.2, 0.16, -0.3, 0.18], [0, 0.8, -0.34, 0, 0.02, -0.42, 0.24]] as const;
        for (const [x, y, z, dx, dy, dz, w] of b.fine ? spikes : spikes.slice(0, 1)) lock(b, [[x, y, z], [x + dx * 0.5, y + dy * 0.9, z + dz * 0.45], [x + dx, y + dy, z + dz]], w, dx ? mane : BLOOD, { thick: 0.1, soft: 1, sides: b.lod(5, 3) });
        // Sẹo chém qua má.
        if (b.fine) band(b, h.front, [[0.1, 0.66, 0.004], [0.155, 0.56, 0.01]], 0.024, "~#a8604a");
        if (b.fine) band(b, h.front, [[0.19, 0.39, 0.01], [0.225, 0.27, 0.004]], 0.012, "~#a8604a");
      });
    });
  });
}

function hongYen(b: Sculpt): void {
  const k = physique({ female: true, bulk: 0.94 });
  const skin = C.skinPale;
  const red = "#c9452f";
  const dark = "#33262a";
  const h = makeHead({
    skin, jaw: 0.84, cheek: 0.95, nose: { size: 0.7, wide: 0.8 }, lashes: true, shadow: "~#e39a86", blush: "~#eda592",
    eyes: { open: 0.68, tilt: 9, iris: "#7a3b22", look: 0.35 }, brow: { paint: dark, thick: 0.55, tilt: 7, long: 1.15, raise: 0.3 }, mouth: { smile: 0.45, wide: 0.8, lips: "~#b32a22" },
  });
  b.at({ s: 0.8 }, () => {
    toes(b, 0.06, 0.18, C.sonDark, 0, true);
    skirt(b, k, { paint: red, hem: 0.006, flare: 0.25, folds: 11, ruffle: 0.016, swell: 1.45, border: C.hoe, tone: (a) => (a > 335 || a < 25 ? "#f2d9cc" : undefined), wind: [0.04, -0.03] });
    const sway = { tip: -0.1, twist: 0.12 };
    bend(b, k, sway, () => {
      torso(b, k, { paint: red, skin });
      lapels(b, k, { paint: "#f2d9cc", under: C.sonDark, width: 0.018 });
      belt(b, k, { paint: C.hoe, tall: 0.07, knot: 40, tails: 0.28 });
      const body: P = [-0.03, 0.55, 0.215];
      const lean = 0.66;
      b.at({ x: body[0], y: body[1], z: body[2], rz: -lean, rx: -0.14 }, () => pipa(b, { s: 0.95 }));
      // Điểm trên cần đàn cách tâm bầu một đoạn.
      const neck = (d: number, z = 0.03): P => [body[0] + Math.sin(lean) * d, body[1] + Math.cos(lean) * d, body[2] + z - d * 0.1];
      const sleeve = { paint: red, mouth: 0.1, cuff: "#f2d9cc", lining: C.sonDark };
      arm(b, k, 1, { hand: neck(0.34, 0.03), skin, elbow: [1, -0.7, 0], sleeve, hold: { kind: "grip", axis: [Math.sin(lean), Math.cos(lean), 0] } });
      arm(b, k, -1, { hand: [-0.135, 0.57, 0.335], skin, elbow: [-1, -0.5, 0.1], sleeve, hold: { kind: "open", palm: [0.25, -0.1, -1], fingers: [0.8, -0.55, -0.05], curl: 0.7, spread: 0.6 } });
      atHead(b, { turn: 0.06, tip: -0.12, nod: 0.06 }, () => {
        face(b, h);
        hair(b, h, { paint: dark, front: 0.79, peak: -0.02, puff: b.lod(0.06, 0.091), burn: 0.36 });
        // Hai búi vòng cao.
        for (const s of [-1, 1]) {
          hoop(b, { x: s * 0.24, y: 1.2, z: -0.1, rz: -s * 0.35, ry: s * 0.3, sy: 1.45 }, 0.2, 0.066, dark, b.lod(10, 6));
          if (b.fine) lock(b, [[s * 0.33, 0.68, 0.16], [s * 0.4, 0.36, 0.18], [s * 0.37, 0.02, 0.22]], 0.05, dark, { thick: 0.035, soft: 2 });
        }
        b.smooth(() => b.lathe([[0.1, 1.0], [0.15, 1.05], [0.08, 1.12], [0, 1.13]], b.lod(8, 4), C.hoe, { z: -0.06 }), 40);
        if (b.fine) {
          // Hoa lửa điểm giữa trán, trâm vàng thả ngọc.
          patch(b, h.front, [[0, 0.63], [0.028, 0.67], [0.01, 0.7], [0, 0.74], [-0.01, 0.7], [-0.028, 0.67]], 0.014, C.son);
          b.tube([[0.1, 1.02, 0.1], [0.44, 0.98, 0.1]], 0.012, 4, C.hoe);
          for (const y of [0.9, 0.82, 0.74]) b.lathe([[0, -0.03], [0.026, 0], [0, 0.03]], 5, y === 0.74 ? C.fire : C.hoe, { x: 0.43, y, z: 0.1 });
          b.tube([[0.43, 0.97, 0.1], [0.43, 0.74, 0.1]], 0.005, 3, C.hoe, false);
        }
      });
    });
    // Tiếng đàn hóa dải khói hồng quấn quanh người, khởi từ khuỷu tay phải.
    const path: P[] = [[-0.25, 0.5, 0.04], [-0.43, 0.36, -0.03], [-0.46, 0.28, -0.26], [-0.2, 0.42, -0.42], [0.16, 0.68, -0.4], [0.44, 0.88, -0.24], [0.52, 1.06, -0.02], [0.38, 1.2, 0.06]];
    smokeTrail(b, path, [0.04, 0.1, 0.13, 0.14, 0.14, 0.12, 0.09, 0.01], C.son, SMOKE);
  });
}

function doTamDao(b: Sculpt): void {
  const k = physique({ shoulder: 1.25, bulk: 1.3, belly: 1, waist: 0.41 });
  const skin = C.skinDark;
  const h = makeHead({
    skin, jaw: 1.16, cheek: 1.4, wide: 1.06, age: 0.4, nose: { size: 1.2, wide: 1.45 }, blush: "~#c4704e",
    eyes: { open: 0.85, tilt: 3, look: 0.2 }, brow: { paint: C.ink, thick: 1.8, tilt: 15 }, mouth: { smile: 0.8, smirk: -0.6, open: 0.5, teeth: true, wide: 1.1 },
  });
  b.at({ s: 0.8 }, () => {
    const boot = { kind: "shoe", paint: C.ink, toe: 1.3 } as const;
    leg(b, k, -1, { foot: [-0.25, 0, 0.1], pants: C.coal, boot, turn: -0.5, baggy: b.lod(1.35, 1.42) });
    leg(b, k, 1, { foot: [0.25, 0, 0], pants: C.coal, boot, turn: 0.7, baggy: b.lod(1.35, 1.42) });
    skirt(b, k, { paint: C.son, hem: b.lod(0.22, 0.235), flare: 0.21, folds: 8, border: C.sonDark, lining: BLOOD_DARK });
    torso(b, k, { paint: C.son, skin });
    chest(b, k, [[0.7, 0.085], [0.64, 0.09], [0.55, 0.085], [0.47, 0.06]], skin);
    if (b.fine) for (const s of [-1, 1]) band(b, k.front, [[s * 0.095, 0.706, 0.024], [s * 0.104, 0.64, 0.024], [s * 0.1, 0.55, 0.024], [s * 0.07, 0.455, 0.022]], 0.014, C.coal);
    belt(b, k, { paint: C.hoeDark, tall: 0.075, buckle: C.hoe });
    if (b.fine) strap(b, k, [[-40, 0.66], [-12, 0.58], [20, 0.5], [60, 0.45]], 0.032, C.woodDark, 0.026);
    // Đao thứ ba đeo chéo sau lưng, sẵn sàng lấy hàng.
    broadsword(b, [0.3, 0.9, -0.2], [-0.62, -0.78, 0], [-0.78, 0.62, 0], 0.66, 0.2, 0, C.hoe);
    const right: P = [-0.44, 0.67, 0.2];
    const left: P = [0.43, 0.5, 0.25];
    const sleeve = { paint: C.sonDark, reach: b.lod(0.5, 0.62), cuff: C.coal } as const;
    arm(b, k, -1, { hand: right, skin, sleeve, bracer: C.woodDark, elbow: [-0.4, -1, 0], hold: { kind: "grip", axis: [-0.42, 0.9, 0.05] } });
    arm(b, k, 1, { hand: left, skin, sleeve, bracer: C.woodDark, elbow: [0.3, -1, -0.2], hold: { kind: "grip", axis: [0.86, 0.32, 0.4] } });
    broadsword(b, right, [-0.42, 0.9, 0.05], [0.9, 0.42, 0], 0.6, 0.21, 2, C.son);
    broadsword(b, left, [0.86, 0.32, 0.4], [-0.3, 0.95, 0], 0.6, 0.21, 2, C.son);
    atHead(b, { turn: 0.12, nod: 0.02, move: [0, -0.015, 0.02] }, () => {
      face(b, h);
      if (b.fine) shell(b, h, { paint: C.ink, edge: hairline(0.86, 0.3), open: true, lift: 0.03 });
      // Khăn đầu đỏ, hai tai khăn bay sau gáy.
      shell(b, h, { paint: C.sonDark, edge: slope(0.73, 0.4, 1), lift: 0.075, rim: C.son });
      for (const [x, y] of [[0.14, 0.62], [0.28, 0.36]] as const) ribbon(b, [[0.04, 0.52, -0.46], [x + 0.06, y + 0.02, -0.66], [x + 0.16, y - 0.2, -0.78]], [0.08, 0.14, 0.05], C.son, { back: C.sonDark, soft: b.lod(2, 1), wide: [1, 0.3, 0] });
      chinBeard(b, h, { paint: C.ink, length: 0.34, width: b.lod(1.1, 1.4), full: b.fine });
      mustache(b, h, C.ink, -0.06, 1.5);
      if (b.fine) hoop(b, { x: 0.43, y: 0.28, z: 0.0, ry: 0.4 }, 0.05, 0.012, C.hoe, 6);
    });
  });
}

/** Khăn bịt mắt ôm sát mặt, khoét hai lỗ bầu dục quanh mắt, mép dưới lượn lên chừa chóp mũi. */
function eyeMask(b: Sculpt, h: Head, paint: Paint): void {
  if (!b.fine) {
    const row = (y: number): P[] => Array.from({ length: 5 }, (_, i) => h.front(lerp(-0.96, 0.96, i / 4) * h.half(y), y, 0.018));
    return b.smooth(() => b.sheet([0.26, 0.56].map(row), paint), 75);
  }
  // Mỗi mốc: một điểm trên mép khăn và góc của điểm tương ứng trên vành lỗ mắt.
  const rim = [
    [0, 0.555, 140], [0.085, 0.566, 114], [0.174, 0.573, 90], [0.26, 0.572, 64], [0.325, 0.56, 38], [0.325, 0.46, 12], [0.325, 0.37, -14], [0.318, 0.292, -42],
    [0.24, 0.271, -68], [0.16, 0.27, -96], [0.075, 0.288, -126], [0, 0.325, -152], [0, 0.44, 176],
  ] as const;
  const [lift, center] = [0.014, [0.174, h.eye]] as const;
  b.smooth(() => {
    for (const s of [1, -1]) {
      const quad = (...points: readonly P2[]): void => b.face((s > 0 ? points : [...points].reverse()).map(([x, y]) => h.front(s * x, y, lift)), paint);
      const hole = (deg: number): P2 => [center[0] + Math.cos((deg * Math.PI) / 180) * 0.128, center[1] + 0.01 + Math.sin((deg * Math.PI) / 180) * 0.123];
      rim.forEach(([x, y, deg], i) => {
        const [nx, ny, next] = rim[(i + 1) % rim.length]!;
        quad([nx, ny], [x, y], hole(deg), hole(next));
        // Dải khăn chạy từ đuôi mắt ra mang tai.
        if (i > 3 && i < 7) quad([nx, ny], [h.half(ny) * 0.97, ny], [h.half(y) * 0.97, y], [x, y]);
      });
    }
  }, 75);
}

function quyTieuThat(b: Sculpt): void {
  const k = physique({ shoulder: 0.86, bulk: 0.84, waist: 0.4 });
  const skin = C.skin;
  const h = makeHead({
    skin, jaw: 0.94, cheek: 1.5, nose: { size: 0.62, wide: 1 },
    eyes: { open: 1.15, size: 1.15, tilt: 8, look: -0.8, iris: "#7a5a1c" }, brow: { paint: C.ink, thick: 0.9, tilt: 8, raise: 0.7 }, mouth: { smile: 1, open: 0.55, teeth: true, wide: 1.35 },
  });
  b.at({ s: 0.68 }, () => {
    const boot = { kind: "shoe", paint: C.ink, toe: 1.2 } as const;
    leg(b, k, -1, { foot: [-0.15, 0.03, 0.2], pants: C.stoneDark, boot, tiptoe: 0.5, turn: -0.3, wraps: C.coal });
    leg(b, k, 1, { foot: [0.13, 0, -0.1], pants: C.stoneDark, boot, turn: 0.5, wraps: C.coal });
    lootSack(b, { x: 0.03, y: 0.24, z: -0.34, rx: -0.1 });
    const sneak = { lean: 0.3, twist: -0.1 };
    skirt(b, k, { paint: C.coal, hem: 0.27, flare: 0.14, folds: 7, border: C.son });
    bend(b, k, sneak, () => {
      torso(b, k, { paint: C.coal, skin });
      lapels(b, k, { paint: C.son, under: C.ink, width: 0.014 });
      belt(b, k, { paint: C.hoeDark, tall: 0.05, buckle: C.hoe });
      const sleeve = { paint: C.coal, cuff: C.son } as const;
      // Tay trái ghì dây bao trên vai.
      const rope: P = [0.13, 0.6, 0.15];
      arm(b, k, 1, { hand: rope, skin, elbow: [1, -0.8, 0.2], sleeve, hold: { kind: "fist", axis: [0, -0.6, 1] } });
      b.smooth(() => b.tube([[0.15, 0.53, 0.17], rope, [0.12, 0.74, 0.01], into(k, sneak, [0.04, 0.87, -0.4])], 0.013, b.lod(5, 3), C.straw), 60);
      // Tay phải nâng ổ khóa lên ngắm.
      const hand = into(k, sneak, [-0.33, 0.66, 0.34]);
      arm(b, k, -1, { hand, skin, elbow: [-0.7, -1, 0], sleeve, hold: { kind: "open", palm: aimed(k, sneak, [0, 1, 0]), fingers: aimed(k, sneak, [-0.2, 0.15, 1]), curl: 0.5 } });
      stand(b, hand, aimed(k, sneak, [0, 1, 0]), aimed(k, sneak, [0.25, 0, 1]), () => padlock(b, { y: 0.012, s: 1.15 }));
      atHead(b, { turn: -0.12, nod: -0.24, s: 1.14, tip: -0.06 }, () => {
        face(b, h);
        eyeMask(b, h, C.son);
        // Mũ trùm đen chừa khuôn mặt, hai tai mèo lót đỏ.
        shell(b, h, { paint: C.coal, edge: (a) => lerp(0.8, 0.02, Math.min(1, ((a > 180 ? 360 - a : a) / 80) ** 2.4)), lift: 0.07, deep: true, sides: 16, dark: "#3d3532" });
        for (const s of [-1, 1]) {
          b.at({ x: s * 0.27, y: 0.86, z: 0.02, rz: -s * 0.36, ry: s * 0.15 }, () => {
            b.smooth(() => b.tube([[0, 0, 0], [0, 0.2, 0], [s * 0.02, 0.46, -0.02]], [b.lod(0.18, 0.13), 0.13, 0], b.lod(6, 4), C.coal, false), 50);
            if (b.fine) b.face([[-0.085, 0.13, 0.155], [0.085, 0.13, 0.155], [s * 0.015, 0.36, 0.06]], C.son);
          });
        }
        // Đuôi khăn bịt mắt phất sang bên.
        for (const y of b.fine ? [0.02, -0.14] : [0.02]) ribbon(b, [[0.1, 0.48, -0.5], [0.36, 0.5 + y, -0.58], [0.66, 0.42 + y * 2.4, -0.5]], [0.06, 0.1, 0.03], C.son, { back: C.sonDark, soft: b.lod(2, 1) });
      });
    });
  });
}

export const minhGiao = {
  da_vo_nguyet: { draw: daVoNguyet, frame: { y: 0.78, half: 0.4, turn: 0.15 } },
  le_han_giang: { draw: leHanGiang, frame: { y: 0.57, half: 0.47, turn: 0.2, x: -0.03 } },
  hong_yen: { draw: hongYen, frame: { y: 0.72, half: 0.38, turn: 0.1, x: 0.03 } },
  do_tam_dao: { draw: doTamDao, frame: { y: 0.66, half: 0.44, turn: -0.1 } },
  quy_tieu_that: { draw: quyTieuThat, frame: { y: 0.58, half: 0.36, turn: 0.2, x: -0.02 } },
} satisfies Record<string, HeroModel>;
