import { C } from "../palette.ts";
import { type At, lerp, mix, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import type { HeroModel } from "./index.ts";
import {
  arm, atHead, band, belt, bend, between, bun, chinBeard, face, hair, headband, lapels, leg, lock, makeHead, panel, physique, type Physique, ribbon, skirt, strap, torso, whiskers,
} from "./parts.ts";
import { beam, chain, hairline, hoop, into, mustache, pelvis, shell, stand, thighs, toes } from "./tools.ts";

const BRASS = "#d09a42";
const BRASS_DARK = "#94652a";
const UMBER = "#5f4433";
const TAN = "#c4a67e";
const RUST = "#a5673f";
const TEAL = "#3f7f7b";
const TEAL_DARK = "#2c5a5a";
const IRON = "#46545a";
const PINE = "#d9b27a";
const PINE_DARK = "#b98d5c";

// ───────────── Đạo cụ ─────────────

/** Bánh răng đứng trong mặt phẳng xy, tâm ở gốc, rỗng giữa và có nan. */
function gear(b: Sculpt, r: number, teeth: number, depth: number, at: At, paint: Paint = BRASS, dark: Paint = BRASS_DARK): void {
  b.at(at, () => {
    const inner = r * 0.6;
    const z = depth / 2;
    if (!b.fine) {
      // Bản xa: đĩa mười hai cạnh so le cao thấp.
      const edge = (i: number, d: number): P => [Math.cos((i / 12) * Math.PI * 2) * r * (i % 2 ? 0.87 : 1.01), Math.sin((i / 12) * Math.PI * 2) * r * (i % 2 ? 0.87 : 1.01), d];
      for (let i = 0; i < 12; i++) {
        b.face([edge(i, z), edge(i + 1, z), [0, 0, z * 2]], paint);
        b.face([edge(i + 1, -z), edge(i, -z), [0, 0, -z * 1.6]], paint);
        b.face([edge(i, z), edge(i, -z), edge(i + 1, -z), edge(i + 1, z)], dark);
      }
      return;
    }
    const step = (Math.PI * 2) / teeth;
    const at2 = (a: number, k: number, d: number): P => [Math.cos(a) * k, Math.sin(a) * k, d];
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      // Chân răng rộng hơn đầu răng.
      const [a0, a1, a2, a3, a4] = [a, a + step * 0.12, a + step * 0.42, a + step * 0.54, a + step];
      const low = r * 0.84;
      // Mép trong ở giữa răng nằm đúng trên dây cung, khít với vách lõi.
      const mid = (inner * Math.cos(step / 2)) / Math.cos(step * 0.04);
      for (const s of [1, -1]) {
        const q = (...points: P[]) => b.face(s > 0 ? points : points.reverse(), paint);
        q(at2(a0, inner, s * z), at2(a0, low, s * z), at2(a3, low, s * z), at2(a3, mid, s * z));
        q(at2(a3, mid, s * z), at2(a3, low, s * z), at2(a4, low, s * z), at2(a4, inner, s * z));
        q(at2(a0, low, s * z), at2(a1, r, s * z), at2(a2, r, s * z), at2(a3, low, s * z));
      }
      const wall = (x: number, kx: number, y: number, ky: number) => b.face([at2(x, kx, z), at2(x, kx, -z), at2(y, ky, -z), at2(y, ky, z)], dark);
      wall(a0, low, a1, r);
      wall(a1, r, a2, r);
      wall(a2, r, a3, low);
      wall(a3, low, a4, low);
      wall(a4, inner, a0, inner);
    }
    // Lõi bánh răng bịt kín, nan nổi lên trên.
    b.lathe([[inner * 1.06, -z * 0.5], [inner * 1.06, z * 0.5]], teeth, dark, { rx: Math.PI / 2 }, "both");
    const spokes = 4;
    for (let i = 0; i < spokes; i++) b.at({ rz: (i / spokes) * Math.PI * 2 }, () => b.box(r * 0.13, r * 0.56, depth * 0.9, paint, { y: r * 0.08 }, { top: [0.75, 1] }));
    b.lathe([[r * 0.22, -depth * 0.75], [r * 0.22, depth * 0.6], [r * 0.12, depth * 0.9], [r * 0.12, depth * 1.15]], 8, [dark, paint, C.ironDark], { rx: Math.PI / 2 }, "both");
  });
}

/** Khớp đồng tròn, trục nằm theo z. */
function joint(b: Sculpt, [x, y, z]: P, r: number, w: number): void {
  b.at({ x, y, z: z - w / 2, rx: Math.PI / 2 }, () => b.lathe([[r * 0.65, -w * 0.12], [r, 0], [r, w], [r * 0.65, w * 1.12]], 8, [BRASS_DARK, BRASS, BRASS_DARK], {}, "both"));
}

/** Tay máy gỗ hai đốt: từ vai `a` qua khuỷu `e` tới cổ `w`; móng gắp vẽ riêng ở cổ. */
function crane(b: Sculpt, a: P, e: P, w: P, thick: number): void {
  // Bản gần vát cạnh nên bản xa phải gầy đi cho hai bóng bằng nhau.
  const girth = thick * b.lod(1, 0.86);
  // Bản xa bỏ khớp vai, kéo đốt đầu lùi lại cho vừa chỗ khớp.
  const root = b.fine ? a : between(a, e, -0.1);
  beam(b, root, e, girth, girth * 0.82, [0, 0, 1], RUST, 0.95);
  beam(b, e, w, girth * 0.84, girth * 0.62, [0, 0, 1], RUST, 0.95);
  // Pít tông đồng chống giữa hai đốt.
  const piston: P[] = [[lerp(a[0], e[0], 0.35), lerp(a[1], e[1], 0.35), a[2] + thick * 0.62], [lerp(e[0], w[0], 0.4), lerp(e[1], w[1], 0.4), lerp(e[2], w[2], 0.4) + thick * 0.5]];
  b.tube(piston, b.lod(0.015, 0.018), b.lod(5, 3), BRASS, b.fine);
  if (!b.fine) {
    b.lathe([[thick * 0.72, -thick * 0.6], [thick * 0.72, thick * 0.6]], 4, BRASS, { x: e[0], y: e[1], z: e[2], rx: Math.PI / 2 }, "both");
    return;
  }
  for (const [p, q, t] of [[a, e, thick * 1.02], [e, w, thick * 0.84]] as const) {
    const at = (k: number): P => [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)];
    b.aim(at(0.5), [q[0] - p[0], q[1] - p[1], q[2] - p[2]], [0, 0, 1], () => b.box(0.03, t, t, C.ironDark, { y: -t / 2 }, { under: true }));
  }
  joint(b, a, thick * 0.72, thick * 1.25);
  joint(b, e, thick * 0.68, thick * 1.2);
}

/** Móng gắp ba ngón, mở về -y. */
function claw(b: Sculpt, s: number, at: At): void {
  b.at({ ...at, s }, () => {
    if (!b.fine) {
      for (let i = 0; i < 3; i++) b.at({ ry: (i / 3) * Math.PI * 2 }, () => b.tube([[0, 0.02, 0.01], [0, -0.12, 0.12], [0, -0.215, 0.04]], [0.036, 0.033, 0], 3, IRON));
      return;
    }
    b.lathe([[0.03, -0.05], [0.06, -0.03], [0.045, 0.025]], 8, BRASS_DARK, {}, "both");
    for (let i = 0; i < 3; i++) b.at({ ry: (i / 3) * Math.PI * 2 }, () => b.tube([[0, -0.02, 0.035], [0, -0.07, 0.11], [0, -0.14, 0.115], [0, -0.21, 0.035]], [0.022, 0.027, 0.022, 0], 4, IRON));
  });
}

/** Thước thợ vuông góc bằng đồng, gốc ở chỗ tay cầm trên cán dài. */
function square(b: Sculpt, hand: P, dir: P, side: P): void {
  b.aim(hand, dir, side, () => {
    b.plate([[-0.3, -0.03], [0.62, -0.03], [0.62, 0.36], [0.56, 0.36], [0.56, 0.03], [-0.3, 0.03]], 0.026, BRASS, {}, BRASS_DARK);
    if (!b.fine) return;
    for (const z of [0.0135, -0.0135]) {
      for (let i = 0; i < 8; i++) {
        const x = 0.03 + i * 0.066;
        const h = i % 3 === 0 ? 0.03 : 0.018;
        const q: P[] = [[x, -0.03 + 0.002, z], [x + 0.008, -0.03 + 0.002, z], [x + 0.008, -0.03 + h, z], [x, -0.03 + h, z]];
        b.face(z > 0 ? q : q.reverse(), C.ink);
      }
      for (let i = 0; i < 4; i++) {
        const y = 0.09 + i * 0.066;
        const q: P[] = [[0.6, y, z], [0.618, y, z], [0.618, y + 0.008, z], [0.6, y + 0.008, z]];
        b.face(z > 0 ? q : q.reverse(), C.ink);
      }
    }
  });
}

/** Trận đồ tám cửa: mâm gỗ bát giác quanh hông, mỗi cạnh một cổng đá và một quẻ; cửa ra duy nhất màu vàng. Tâm mâm ở gốc. */
function formation(b: Sculpt, inner: number, outer: number): void {
  const p = (i: number, k: number, y: number): P => {
    const a = ((i - 0.5) / 8) * Math.PI * 2;
    return [Math.sin(a) * k, y, Math.cos(a) * k];
  };
  const h = 0.045;
  for (let i = 0; i < 8; i++) {
    b.face([p(i, outer, h), p(i + 1, outer, h), p(i + 1, inner, h), p(i, inner, h)], i % 2 ? "#e8d9b8" : TEAL);
    b.face([p(i, inner, 0), p(i + 1, inner, 0), p(i + 1, outer, 0), p(i, outer, 0)], UMBER);
    b.face([p(i, outer, 0), p(i + 1, outer, 0), p(i + 1, outer, h), p(i, outer, h)], BRASS);
    b.face([p(i + 1, inner, 0), p(i, inner, 0), p(i, inner, h), p(i + 1, inner, h)], BRASS_DARK);
    const exit = i === 1;
    b.at({ ry: (i / 8) * Math.PI * 2 }, () => {
      const z = outer * Math.cos(Math.PI / 8) - 0.045;
      const stone = exit ? C.hoe : C.stoneLight;
      const roof = exit ? C.son : TEAL_DARK;
      if (!b.fine) {
        b.box(0.17, 0.17, 0.05, roof, { y: h, z }, { top: [0.86, 0.5] });
        return;
      }
      for (const k of [-1, 1]) b.box(0.034, 0.15, 0.034, stone, { x: k * 0.062, y: h, z }, { top: 0.84 });
      b.box(0.2, 0.03, 0.06, roof, { y: h + 0.145, z }, { under: true, top: [0.8, 0.6] });
      b.box(0.145, 0.018, 0.026, stone, { y: h + 0.112, z }, { under: true });
      // Quẻ ba vạch, vạch liền vạch đứt theo số thứ tự.
      for (let k = 0; k < 3; k++) {
        const y = h + 0.0015;
        const mark = i % 2 ? TEAL_DARK : "#f2e8cf";
        const at = inner + 0.08 + k * 0.032;
        const bar = (x0: number, x1: number) => b.face([[x0, y, at + 0.009], [x1, y, at + 0.009], [x1, y, at - 0.009], [x0, y, at - 0.009]], mark);
        if ((i >> k) & 1) bar(-0.045, 0.045);
        else {
          bar(-0.045, -0.01);
          bar(0.01, 0.045);
        }
      }
    });
  }
}

/** Kẹp bẫy hàm thép đang há, vành răng đứng trong mặt phẳng xy, bản lề hai bên trên trục x. */
function jawTrap(b: Sculpt, r: number, at: At): void {
  b.at(at, () => {
    const n = b.lod(8, 6);
    for (const side of [1, -1]) {
      b.at({ rx: side * -0.3 }, () => {
        const arc = (t: number, k = 1): P => [-Math.cos(t * Math.PI) * r * k, side * Math.sin(t * Math.PI) * r * k, 0];
        b.tube(Array.from({ length: n + 1 }, (_, i) => arc(i / n, b.lod(1, 1.025))), b.lod(0.024, 0.026), b.lod(4, 3), C.ironLight, b.fine);
        const teeth = 6;
        for (let i = 0; i < teeth; i++) {
          const t = (i + 1) / (teeth + 1);
          if (!b.fine) {
            const tooth = [arc(t - 0.045, 0.95), arc(t, 0.7), arc(t + 0.045, 0.95)];
            b.face(tooth, C.steel);
            b.face(tooth.reverse(), C.steel);
            continue;
          }
          const [q, tip] = [arc(t, 0.97), arc(t, 0.7)];
          b.tube([q, [tip[0], tip[1], 0.03]], [0.03, 0], 4, C.steel, false);
        }
      });
    }
    // Lò xo lá hai đầu và bàn đạp giữa.
    for (const k of [-1, 1]) {
      b.at({ x: k * r }, () => {
        if (!b.fine) return b.box(0.15, 0.07, 0.04, IRON, { x: k * 0.07, y: -0.035 }, { under: true });
        b.lathe([[0.04, -0.035], [0.04, 0.035]], 7, BRASS, { rx: Math.PI / 2 }, "both");
        b.plate([[0, 0.03], [k * 0.13, 0.05], [k * 0.15, 0], [k * 0.13, -0.05], [0, -0.03]], 0.03, IRON);
      });
    }
    b.box(r * 2, 0.034, 0.014, IRON, { y: -0.017, z: -0.03 }, { under: true });
    b.lathe([[b.lod(0.085, 0.1), -0.012], [b.lod(0.08, 0.095), 0.012]], b.lod(9, 4), RUST, { rx: Math.PI / 2, z: -0.01 }, "both");
    if (b.fine) b.lathe([[0.03, 0], [0.03, 0.012], [0, 0.02]], 6, C.hoe, { rx: Math.PI / 2 });
  });
}

/** Vồ gỗ đai sắt khổng lồ: cán từ `butt` tới `top`, đầu vồ nằm ngang theo `side`. */
function mallet(b: Sculpt, butt: P, top: P, side: P, r: number, length: number): void {
  b.tube([butt, top], 0.03, b.lod(6, 3), C.woodDark);
  b.aim(top, side, [0, 1, 0], () => {
    b.at({ x: -length / 2, rz: -Math.PI / 2 }, () => {
      const hoopAt = (y: number): P2[] => [[r * 1.07, y - 0.03], [r * 1.07, y + 0.03]];
      const profile: P2[] = b.fine ? [[r * 0.84, 0], [r * 0.97, 0.03], ...hoopAt(0.1), [r, length * 0.5], ...hoopAt(length - 0.1), [r * 0.97, length - 0.03], [r * 0.84, length]] : [[r * 0.9, 0], [r * 1.04, 0.08], [r * 1.04, length - 0.08], [r * 0.9, length]];
      b.lathe(profile, b.lod(12, 7), (i) => (b.fine ? (i === 2 || i === 5 ? IRON : "#a8764a") : i === 1 ? "#a8764a" : IRON), {}, b.fine ? "none" : "both");
      if (!b.fine) return;
      // Vòng gỗ ở hai đầu và đinh tán trên đai.
      for (const [y, flip] of [[length, 0], [0, Math.PI]] as const) b.at({ y, rx: flip }, () => b.lathe([[r * 0.84, 0], [r * 0.56, 0.005], [r * 0.3, 0.005], [0, 0.007]], 12, [PINE_DARK, PINE, PINE_DARK], {}, "none"));
      for (const y of [0.1, length - 0.1]) for (let i = 0; i < 6; i++) b.at({ ry: (i / 6) * Math.PI * 2, y }, () => b.lathe([[0.019, 0], [0, 0.016]], 4, BRASS, { z: r * 1.04, rx: Math.PI / 2 }, "none"));
    });
  });
}

/** Khiên là một đoạn tường thành: gạch so le, khung sắt, ba mấu tường. Đáy ở gốc, mặt ngoài quay về +z. */
function wallShield(b: Sculpt, w: number, h: number, at: At): void {
  b.at(at, () => {
    const d = 0.09;
    b.box(w, h, d, "#8d8472", {}, { under: true });
    for (const k of [-1, 0, 1]) b.box(w * 0.24, 0.1, d * 1.15, k ? "#b6a98c" : "#a99b7e", { x: k * w * 0.37, y: h }, { top: 0.92 });
    b.box(w * 1.05, 0.045, d * 1.35, IRON, { y: h - 0.02 }, { under: true });
    if (!b.fine) return;
    b.box(w * 1.05, 0.05, d * 1.35, IRON, {}, { under: true });
    const rows = 5;
    const tall = (h - 0.09) / rows;
    for (let i = 0; i < rows; i++) {
      const shift = i % 2 ? 0.5 : 0;
      for (let j = 0; j < (i % 2 ? 4 : 3); j++) {
        const from = Math.max(-0.5, (j - shift) / 3 - 0.5);
        const to = Math.min(0.5, (j + 1 - shift) / 3 - 0.5);
        const wide = (to - from) * w - 0.014;
        b.box(wide, tall - 0.014, 0.022, b.pick(["#b6a98c", "#a99b7e", "#c2b698", "#b08a68"]), { x: ((from + to) / 2) * w, y: 0.052 + i * tall, z: d / 2 + 0.008 }, { top: 0.96 });
      }
    }
    for (const x of [-1, 1]) for (const y of [0.025, h]) b.lathe([[0.02, 0], [0, 0.016]], 6, BRASS, { x: x * w * 0.48, y, z: d * 0.675, rx: Math.PI / 2 });
  });
}

/** Mộc nhân: con rối gỗ có khớp, mắt cúc áo, chìa khóa lên dây sau lưng, hai tay giơ lên đỡ ở độ cao `reach`. */
function puppet(b: Sculpt, reach: number, at: At): void {
  b.at(at, () => {
    const n = b.lod(5, 3);
    for (const k of [-1, 1]) {
      const knee: P = [k * 0.085, 0.11, k > 0 ? 0.045 : -0.005];
      const foot: P = [k * 0.09, 0.02, k > 0 ? 0.035 : -0.05];
      const elbow: P = [k * 0.19, 0.38, 0.03];
      const hand: P = [k * 0.15, reach, 0.02];
      if (b.fine) {
        b.tube([[k * 0.05, 0.2, 0], knee], [0.026, 0.032], n, PINE);
        b.tube([knee, foot], [0.022, 0.03], n, PINE_DARK);
        b.tube([[k * 0.09, 0.345, 0], elbow], [0.026, 0.03], n, PINE);
        b.tube([elbow, hand], [0.022, 0.03], n, PINE_DARK);
        b.lathe([[0, -0.03], [0.034, 0], [0, 0.03]], 6, BRASS, { x: k * 0.1, y: 0.35, rx: Math.PI / 2 });
      } else {
        b.tube([[k * 0.05, 0.2, 0], foot], [0.03, 0.03], n, PINE);
        b.tube([[k * 0.09, 0.345, 0], elbow, hand], 0.03, n, PINE);
      }
      b.box(0.065, 0.035, 0.1, RUST, { x: foot[0], y: 0, z: foot[2] + 0.02 }, { top: [0.85, 0.7] });
    }
    b.smooth(() => b.lathe(b.fine ? [[0.05, 0.17], [0.1, 0.24], [0.1, 0.28], [0.088, 0.35], [0.045, 0.385]] : [[0.07, 0.17], [0.1, 0.27], [0.05, 0.385]], b.lod(9, 5), b.fine ? [PINE, TEAL, PINE, PINE] : PINE, { sz: 0.85 }), 50);
    b.at({ y: 0.395, rz: 0.08 }, () => {
      b.smooth(() => b.lathe(b.fine ? [[0.05, 0], [0.108, 0.03], [0.122, 0.09], [0.095, 0.155], [0, 0.185]] : [[0.05, 0], [0.122, 0.08], [0, 0.185]], b.lod(10, 6), "#e4c493", {}, "none"), 60);
      for (const k of [-1, 1]) b.lathe([[0.019, 0], [0.017, 0.01]], b.lod(7, 3), C.ink, { x: k * 0.045, y: 0.092, z: b.lod(0.104, 0.098), rx: Math.PI / 2, ry: k * 0.36 });
      if (!b.fine) return;
      b.tube([[0, 0.068, 0.11], [0, 0.074, 0.16]], [0.015, 0.011], 5, RUST);
      b.sheet([[[-0.04, 0.044, 0.108], [-0.036, 0.054, 0.112]], [[0, 0.03, 0.108], [0, 0.041, 0.116]], [[0.04, 0.044, 0.108], [0.036, 0.054, 0.112]]], C.woodDark);
    });
    if (!b.fine) return;
    b.tube([[0, 0.29, -0.08], [0, 0.29, -0.15]], 0.01, 4, BRASS);
    b.plate([[-0.05, 0.03], [0, 0.008], [0.05, 0.03], [0.05, -0.03], [0, -0.008], [-0.05, -0.03]], 0.012, BRASS, { y: 0.29, z: -0.15 });
  });
}

/** Cưa khung tay: cán ở gốc, lưỡi hướng +x. */
function saw(b: Sculpt, at: At): void {
  b.at(at, () => {
    const teeth = b.lod(7, 0);
    const edge: P2[] = [];
    for (let i = 0; i < teeth; i++) edge.push([0.06 + (i / teeth) * 0.38, -0.05 + i * 0.0035], [0.06 + ((i + 0.5) / teeth) * 0.38, -0.066 + i * 0.0035]);
    b.plate([[0.05, 0.045], [0.05, -0.05], ...edge, [0.44, -0.02], [0.44, 0.02]], 0.008, C.steel);
    b.plate([[0.07, 0.05], [0.07, -0.055], [-0.03, -0.07], [-0.07, -0.01], [-0.04, 0.05]], 0.034, C.wood, {}, C.woodDark);
  });
}

// ───────────── Người ─────────────

function macDien(b: Sculpt): void {
  const k = physique({ shoulder: 1.06, bulk: 1 });
  const skin = C.skin;
  const grey = C.hairGrey;
  const h = makeHead({
    skin, jaw: 0.96, cheek: 0.5, age: 0.85, nose: { size: 1.1, hook: 0.3 },
    eyes: { open: 0.72, tilt: -2 }, brow: { paint: "#d8d2c6", thick: 1.35, tilt: 9, long: 1.15 }, mouth: { smile: -0.25, wide: 0.9 },
  });
  b.at({ s: 0.82 }, () => {
    toes(b, 0.07, 0.15, C.ink);
    skirt(b, k, { paint: UMBER, hem: 0.01, flare: 0.21, folds: 9, border: BRASS, tone: (a) => (a > 338 || a < 22 ? TAN : undefined) });
    torso(b, k, { paint: UMBER, skin });
    lapels(b, k, { paint: TAN, under: C.paper2, width: 0.022 });
    belt(b, k, { paint: BRASS_DARK, tall: 0.06, buckle: BRASS });
    // Hòm máy sau lưng: bánh răng lớn, hai tay máy vươn qua vai.
    b.box(0.3, 0.34, 0.14, RUST, { y: 0.36, z: -0.2 }, { under: true, top: 0.9, ...(b.fine && { bevel: 0.03 }) });
    gear(b, 0.36, 10, 0.06, { y: 0.74, z: -0.33 });
    crane(b, [-0.2, 0.68, -0.22], [-0.52, 1.12, -0.2], [-0.5, 1.2, 0.28], 0.1);
    claw(b, 1, { x: -0.5, y: 1.15, z: 0.33, rx: -0.3 });
    crane(b, [0.2, 0.68, -0.22], [0.5, 1.22, -0.26], [0.64, 1.0, 0.1], 0.1);
    claw(b, 1, { x: 0.66, y: 0.95, z: 0.14, rx: -0.3, rz: 0.2 });
    const sleeve = { paint: UMBER, mouth: 0.1, cuff: TAN, lining: C.woodDark };
    const rule: P = [-0.27, 0.5, 0.24];
    arm(b, k, -1, { hand: rule, skin, sleeve, hold: { kind: "grip", axis: [0, 1, 0] } });
    square(b, rule, [0, 1, 0], [-1, 0, 0.25]);
    // Tay trái vuốt râu, đang tính xem máy này chạy xong thì bớt được mấy trận.
    arm(b, k, 1, { hand: [0.022, 0.55, 0.2], skin, elbow: [1, -0.9, 0.2], sleeve, hold: { kind: "grip", axis: [0.15, 1, 0.1] } });
    atHead(b, { turn: 0.04, nod: 0.05 }, () => {
      face(b, h);
      shell(b, h, { paint: grey, edge: hairline(0.82, 0.3, 0.04), open: true });
      chinBeard(b, h, { paint: grey, length: 0.72, width: 0.95 });
      mustache(b, h, grey, -0.11, 1.35);
      // Mũ thợ cả: vành đồng, thân cao hơi thắt.
      b.smooth(() => b.lathe(b.fine ? [[0.445, 0.78], [0.455, 0.88], [0.4, 0.89], [0.36, 1.06], [0.4, 1.24], [0, 1.27]] : [[0.49, 0.76], [0.385, 1.0], [0.41, 1.24], [0, 1.27]], b.lod(10, 7), b.fine ? [BRASS, BRASS, UMBER, UMBER, "#6d5040"] : UMBER, { z: -0.03, sx: 1.04 }, "none"), 35);
      if (b.fine) hoop(b, { y: 1.06, z: 0.36, rx: 0.1 }, 0.085, 0.022, BRASS, 8);
    });
  });
}

/** Cờ lệnh đuôi nheo, tay cầm ở `hand`. */
function signal(b: Sculpt, hand: P, top: P, wave: P): void {
  const at = (t: number): P => [lerp(hand[0], top[0], t), lerp(hand[1], top[1], t), lerp(hand[2], top[2], t)];
  b.tube([at(-0.25), top], 0.011, b.lod(5, 3), UMBER);
  if (b.fine) b.lathe([[0.02, 0], [0.014, 0.02], [0, 0.06]], 5, BRASS, { x: top[0], y: top[1], z: top[2] });
  const fly = (t: number, out: number, bulge: number): P => {
    const p = at(t);
    return [p[0] + wave[0] * out, p[1] + wave[1] * out, p[2] + wave[2] * out + bulge];
  };
  b.smooth(() => b.sheet(b.fine ? [[fly(0.45, 0, 0), fly(0.97, 0, 0)], [fly(0.56, 0.4, 0.03), fly(0.94, 0.4, 0.03)], [fly(0.68, 0.75, -0.01), fly(0.86, 0.75, -0.01)], [fly(0.74, 1.1, 0.02), fly(0.78, 1.1, 0.02)]] : [[fly(0.45, 0, 0), fly(0.97, 0, 0)], [fly(0.74, 1.1, 0), fly(0.78, 1.1, 0)]], TEAL, TEAL_DARK), 60);
}

function coThanhLy(b: Sculpt): void {
  const k = physique({ female: true, bulk: 0.96 });
  const skin = C.skinPale;
  const cream = "#efe4cb";
  const dark = "#33291f";
  const h = makeHead({
    skin, jaw: 0.9, cheek: 0.9, nose: { size: 0.78, wide: 0.82 }, lashes: true, blush: "~#ecbba4",
    eyes: { open: 0.9, tilt: 4, iris: "#2c5a5a", look: -0.35 }, brow: { paint: dark, thick: 0.75, tilt: 4, raise: 0.25 }, mouth: { smile: 0.3, wide: 0.8, smirk: -0.5, lips: "~#b8604e" },
  });
  b.at({ s: 0.8 }, () => {
    toes(b, 0.06, 0.16, UMBER);
    skirt(b, k, { paint: cream, hem: 0.006, flare: 0.22, folds: 11, border: TEAL, tone: (a) => ((a > 30 && a < 75) || (a > 285 && a < 330) ? TEAL : undefined) });
    torso(b, k, { paint: cream, skin });
    lapels(b, k, { paint: TEAL, under: C.paper, width: 0.024 });
    belt(b, k, { paint: TEAL_DARK, tall: 0.055 });
    b.at({ y: 0.365 }, () => formation(b, 0.14, 0.47));
    // Hai quai vải mang mâm trận.
    for (const s of [-1, 1]) ribbon(b, [k.front(s * 0.1, 0.69, 0.02), k.front(s * 0.11, 0.58, 0.03), [s * 0.15, 0.41, 0.34]], 0.03, TEAL_DARK, { wide: [1, 0, 0], soft: 1 });
    const sleeve = { paint: cream, mouth: 0.09, cuff: TEAL, lining: TEAL_DARK };
    // Tay phải đặt quân xuống một cửa.
    const piece: P = [-0.2, 0.62, 0.31];
    arm(b, k, -1, { hand: piece, skin, elbow: [-1, -0.2, 0.1], sleeve, hold: { kind: "open", palm: [0.2, -0.5, -0.8], fingers: [0.15, -1, 0.5], curl: 0.9 } });
    b.lathe(b.fine ? [[0.034, -0.014], [0.04, 0], [0.034, 0.014]] : [[0.04, -0.014], [0.034, 0.014]], b.lod(8, 4), C.son, { x: piece[0] + 0.012, y: piece[1] - 0.068, z: piece[2] + 0.03, rx: 0.3 }, "both");
    const flag: P = [0.28, 0.69, 0.17];
    arm(b, k, 1, { hand: flag, skin, elbow: [1, -0.7, 0], sleeve, hold: { kind: "grip", axis: [0.18, 1, 0] } });
    signal(b, flag, [0.36, 1.12, 0.17], [0.3, -0.02, -0.06]);
    atHead(b, { turn: -0.12, nod: 0.12 }, () => {
      face(b, h);
      hair(b, h, { paint: dark, front: 0.76, puff: b.lod(0.06, 0.091), burn: 0.33 });
      // Búi cao cài thước ngắn, tóc mai cắt ngang cằm.
      bun(b, [0, 1.1, -0.12], 0.2, dark, { tie: TEAL, tall: 0.8 });
      b.box(0.78, 0.045, 0.03, BRASS, { y: 1.1, z: -0.12, rz: 0.3 }, { under: true });
      for (const s of [-1, 1]) lock(b, [[s * 0.32, 0.72, 0.18], [s * 0.42, 0.42, 0.18], [s * 0.38, 0.06, 0.2]], 0.1, dark, { thick: 0.05, tip: 0.75, soft: b.lod(2, 1) });
      lock(b, [[0, 0.55, -0.42], [0, 0.15, -0.47], [0, -0.12, -0.42]], 0.3, dark, { thick: 0.1, tip: 0.8, soft: 1 });
    });
  });
}

function macLinh(b: Sculpt): void {
  const k = physique({ female: true, bulk: 0.9, shoulder: 0.88, waist: 0.42 });
  const skin = C.skin;
  const orange = "#d8893b";
  const brown = "#6a3f2a";
  const h = makeHead({
    skin, jaw: 0.92, cheek: 1.5, nose: { size: 0.62, wide: 0.9 }, lashes: true, blush: "~#e59a76",
    eyes: { open: 1.1, size: 1.12, tilt: 5, iris: "#6b7a2a", look: 0.45 }, brow: { paint: brown, thick: 0.85, tilt: 7, raise: 0.5 }, mouth: { smile: 1, smirk: 0.9, wide: 1.15, open: 0.25, teeth: true },
  });
  b.at({ s: 0.7 }, () => {
    const boot = { kind: "boot", paint: UMBER, cuff: TAN } as const;
    leg(b, k, -1, { foot: [-0.13, 0, 0.08], pants: TEAL_DARK, boot, turn: -0.35, from: 0.3 });
    leg(b, k, 1, { foot: [0.13, 0, -0.06], pants: TEAL_DARK, boot, turn: 0.5, from: 0.3 });
    skirt(b, k, { paint: orange, hem: 0.24, flare: b.lod(0.17, 0.156), folds: 7, border: TAN });
    const cheer = { tip: -0.1 };
    bend(b, k, cheer, () => {
      torso(b, k, { paint: orange, skin });
      lapels(b, k, { paint: TAN, under: TEAL_DARK, width: 0.018 });
      belt(b, k, { paint: UMBER, tall: 0.055, buckle: BRASS });
      const sleeve = { paint: orange, reach: 0.55, cuff: TAN } as const;
      // Tay phải ôm kẹp bẫy to hơn nửa người, tay trái giật sợi xích lên cao.
      const trap: P = [-0.36, 0.5, 0.16];
      jawTrap(b, 0.27, { x: trap[0], y: trap[1], z: trap[2], ry: 0.15, rz: 0.12 });
      arm(b, k, -1, { hand: [-0.17, 0.455, 0.2], skin, elbow: [-1, 0, -0.6], sleeve, bracer: UMBER, hold: { kind: "grip", axis: [-0.1, 1, 0.2] } });
      const pull: P = [0.28, 0.86, 0.12];
      arm(b, k, 1, { hand: pull, skin, elbow: [1, -0.3, 0], sleeve, bracer: UMBER, hold: { kind: "fist", axis: [-0.5, 0.2, 0.5] } });
      chain(b, [-0.1, 0.5, 0.2], [pull[0] - 0.01, pull[1] - 0.02, pull[2] + 0.02], 0.1, 5, b.lod(0.02, 0.013));
      b.tube([[-0.28, 0.5, 0.17], [-0.1, 0.5, 0.2]], 0.014, b.lod(5, 3), IRON);
      atHead(b, { turn: 0.1, tip: -0.08, s: 1.08 }, () => {
        face(b, h);
        hair(b, h, { paint: brown, front: 0.76, puff: b.lod(0.055, 0.105) });
        if (b.fine) lock(b, [[0.0, 0.78, 0.38], [-0.05, 0.7, 0.47], [-0.14, 0.58, 0.45]], 0.09, brown, { thick: 0.045, soft: 1, sides: 5 });
        // Hai bím vểnh ra hai bên, cột bằng đai ốc đồng.
        for (const s of [-1, 1]) {
          // Bím tết ba khúc phình rồi thắt.
          if (b.fine) b.smooth(() => b.tube([[s * 0.3, 0.84, -0.1], [s * 0.5, 0.98, -0.12], [s * 0.66, 0.95, -0.12], [s * 0.72, 0.85, -0.11], [s * 0.82, 0.74, -0.1], [s * 0.82, 0.62, -0.08], [s * 0.88, 0.48, -0.06], [s * 0.84, 0.36, -0.04], [s * 0.94, 0.16, 0]], [0.07, 0.075, 0.115, 0.075, 0.11, 0.07, 0.095, 0.045, 0.0], 6, [brown, brown, "#7a4b32", brown, "#7a4b32", brown, TAN, brown], false), 50);
          else b.tube([[s * 0.3, 0.89, -0.1], [s * 0.7, 1.01, -0.12], [s * 0.86, 0.62, -0.08], [s * 0.93, 0.12, 0]], [0.112, 0.105, 0.115, 0.0], 3, brown, false);
          if (b.fine) b.at({ x: s * 0.43, y: 0.935, z: -0.11, rz: -s * 0.95 }, () => b.lathe([[0.075, -0.035], [0.105, -0.03], [0.105, 0.03], [0.075, 0.035]], 6, BRASS, {}, "none"));
        }
        // Kính thợ đẩy lên trán.
        if (b.fine) headband(b, h, { paint: UMBER, y: 0.86, tall: 0.07, lift: 0.08, tilt: 0.06 });
        for (const s of [-1, 1]) {
          const at = h.front(s * 0.155, 0.86, 0.07);
          b.at({ x: at[0], y: at[1], z: at[2], rx: Math.PI / 2 - 0.5, rz: -s * 0.3 }, () => b.lathe(b.fine ? [[0.125, 0], [0.13, 0.065], [0.095, 0.07], [0, 0.05]] : [[0.13, 0], [0.13, 0.065]], b.lod(9, 5), b.fine ? [BRASS, BRASS, "#a9d5d2"] : BRASS, {}, b.fine ? "none" : "both"));
        }
      });
    });
  });
}

/** Tạp dề da: yếm trước ngực và vạt dài trước bụng. */
function apron(b: Sculpt, k: Physique, paint: Paint, half: number, low: number, length: number): void {
  b.smooth(() => {
    const row = (y: number, w: number): P[] => [-1, -0.5, 0, 0.5, 1].map((u) => k.front(u * w, y, 0.016));
    b.sheet([row(low, half * 1.15), row(lerp(low, 0.63, 0.5), half * 1.1), row(0.63, half)], paint);
  }, 60);
  if (b.fine) for (const s of [-1, 1]) band(b, k.front, [[s * half * 0.9, 0.62, 0.012], [s * half * 1.05, 0.705, 0.012]], 0.018, mix(paint, C.ink, 0.25));
  panel(b, k, { angle: 0, width: half * 2.5, length, paint, out: 0.06, lifted: 0.02 });
}

function loDaiChuy(b: Sculpt): void {
  const k = physique({ shoulder: 1.38, bulk: 1.42, belly: 0.7, waist: 0.42 });
  const skin = C.skinDark;
  const ginger = "#8a4b26";
  const h = makeHead({
    skin, jaw: 1.18, cheek: 1.6, wide: 1.05, age: 0.5, nose: { size: 1.3, wide: 1.5 }, blush: "~#c9704f",
    eyes: { shut: "smile" }, brow: { paint: ginger, thick: 1.9, tilt: -3, raise: 0.6 }, mouth: { smile: 1, open: 1, teeth: true, wide: 1.35 },
  });
  b.at({ s: 0.9 }, () => {
    const boot = { kind: "boot", paint: C.ink, cuff: IRON } as const;
    leg(b, k, -1, { foot: [-0.2, 0, 0.1], pants: UMBER, boot, turn: -0.4, baggy: 1.2 });
    leg(b, k, 1, { foot: [0.2, 0, -0.06], pants: UMBER, boot, turn: 0.6, baggy: 1.2 });
    pelvis(b, k, UMBER);
    thighs(b, k, UMBER, 1.2);
    torso(b, k, { paint: TAN, skin, hip: UMBER });
    apron(b, k, "#8a5a3a", 0.13, k.waist - 0.02, 0.24);
    belt(b, k, { paint: IRON, tall: 0.055, buckle: BRASS });
    const grip: P = [-0.36, 0.56, 0.24];
    const top: P = [-0.37, 0.98, -0.16];
    const along: P = [top[0] - grip[0], top[1] - grip[1], top[2] - grip[2]];
    arm(b, k, -1, { hand: grip, skin, sleeve: { paint: TAN, reach: 0.28 }, bracer: IRON, elbow: [-1, -0.6, 0], hold: { kind: "grip", axis: along } });
    mallet(b, [grip[0] - along[0] * 0.55, grip[1] - along[1] * 0.55, grip[2] - along[2] * 0.55], top, [1, 0, -0.25], 0.17, 0.5);
    // Tay trái quàng qua mép tường như khoác vai bạn.
    arm(b, k, 1, { hand: [0.44, 0.655, 0.22], skin, sleeve: { paint: TAN, reach: 0.28 }, bracer: IRON, elbow: [0.6, 0.4, -1], hold: { kind: "open", palm: [0, -1, 0.1], fingers: [0.25, -0.15, 1], curl: 0.6 } });
    wallShield(b, 0.46, 0.55, { x: 0.47, z: 0.27, ry: 0.22 });
    atHead(b, { turn: 0.05, nod: -0.1, tip: 0.05, move: [0, -0.02, 0.02] }, () => {
      face(b, h);
      shell(b, h, { paint: "#5a3320", edge: hairline(0.84, 0.28), lift: 0.05 });
      if (b.fine) headband(b, h, { paint: TAN, y: 0.76, tall: 0.1, lift: 0.06 });
      whiskers(b, h, { paint: ginger, long: 1.5, droop: 0.5, thick: 1.5 });
      // Râu cằm tết một bím, cột vòng đồng.
      const chin = h.front(0, 0.05, 0);
      lock(b, [[0, 0.045, chin[2] - 0.06], [0, -0.14, chin[2] + 0.05], [0, -0.42, chin[2] + 0.02], [0.01, -0.62, chin[2] + 0.04]], 0.22, ginger, { thick: 0.13, tip: 0.35, soft: b.lod(2, 1) });
      if (b.fine) b.lathe([[0.09, -0.035], [0.1, 0], [0.09, 0.035]], 7, BRASS, { y: -0.38, z: chin[2] + 0.025, sz: 0.75 }, "none");
    });
  });
}

function mocDinh(b: Sculpt): void {
  const k = physique({ bulk: 0.9, shoulder: 0.94, waist: 0.42 });
  const skin = C.skin;
  const slate = "#7f9aa0";
  const brown = "#54402f";
  const h = makeHead({
    skin, jaw: 0.94, cheek: 1.3, nose: { size: 0.8, wide: 1 }, blush: "~#e0a07c",
    eyes: { open: 0.42, size: 1.1, tilt: -5 }, brow: { paint: brown, thick: 1.1, tilt: -9, raise: 0.9 }, mouth: { smile: 0.2, open: 0.9, wide: 0.55 },
  });
  b.at({ s: 0.7 }, () => {
    const load = { x: 0.05, y: 0.465, z: 0.2, ry: 0.1 } as const;
    b.at({ x: -0.22 }, () => {
      const boot = { kind: "shoe", paint: PINE_DARK } as const;
      leg(b, k, -1, { foot: [-0.11, 0, 0.1], pants: UMBER, boot });
      leg(b, k, 1, { foot: [0.1, 0, -0.06], pants: UMBER, boot });
      skirt(b, k, { paint: slate, hem: 0.27, flare: 0.14, folds: 6 });
      const nap = { tip: -0.08, lean: 0.04 };
      bend(b, k, nap, () => {
        torso(b, k, { paint: slate, skin });
        lapels(b, k, { paint: TAN, under: C.paper2, width: 0.016 });
        belt(b, k, { paint: RUST, tall: 0.05 });
        strap(b, k, [[-32, 0.68], [-5, 0.58], [30, 0.5], [70, 0.45]], 0.026, UMBER, 0.022);
        const sleeve = { paint: slate, reach: 0.52, cuff: TAN } as const;
        const under = { kind: "open", palm: [0, 1, -0.1], fingers: [0, 0.1, 1], curl: 0.9 } as const;
        arm(b, k, -1, { hand: into(k, nap, [-0.15, 0.452, 0.21]), skin, sleeve, hold: under, elbow: [-1, -0.7, -0.5] });
        arm(b, k, 1, { hand: into(k, nap, [0.17, 0.452, 0.18]), skin, sleeve, hold: under, elbow: [1, -0.7, -0.5] });
        // Cưa đeo lưng, cán ló qua vai phải.
        stand(b, [-0.17, 0.82, -0.13], [-0.45, 1, 0], [0, 0, -1], () => saw(b, { rz: -Math.PI / 2, s: 1.2 }));
        atHead(b, { turn: 0.08, tip: -0.16, nod: 0.06, s: 1.1 }, () => {
          face(b, h);
          hair(b, h, { paint: brown, front: 0.77, puff: b.lod(0.07, 0.105) });
          // Tóc ngủ dậy dựng lung tung, dính mấy vỏ bào.
          const cow = [[0.05, 1.0, 0.05, 0.1, 0.22, 0.02], [-0.16, 0.98, -0.05, -0.2, 0.16, 0.0], [0.24, 0.9, -0.08, 0.24, 0.1, -0.06], [-0.04, 0.94, -0.28, -0.06, 0.16, -0.24]] as const;
          for (const [x, y, z, dx, dy, dz] of b.fine ? cow : cow.slice(0, 1)) lock(b, [[x, y, z], [x + dx * 0.4, y + dy * 0.8, z + dz * 0.5], [x + dx, y + dy, z + dz]], 0.13, brown, { thick: 0.08, soft: 1, sides: b.lod(5, 3) });
          for (const [x, l] of [[-0.12, 0.62], [0.1, 0.66]] as const) lock(b, [[x * 0.6, 0.9, 0.3], [x, 0.8, 0.45], [x * 1.9, l, 0.44]], 0.1, brown, { thick: 0.045, soft: 1, sides: b.lod(5, 3) });
          if (!b.fine) return;
          for (const [a, y] of [[20, 0.95], [-38, 0.9], [70, 0.88], [-80, 0.97]] as const) {
            const at = h.around(a, y, 0.085);
            b.at({ x: at[0], y: at[1], z: at[2], ry: a * 0.03, rx: 0.5 }, () => b.flap([[-0.035, 0, 0], [0.035, 0.01, 0], [0.045, 0.03, 0.03], [-0.03, 0.025, 0.035]], PINE));
          }
          // Bút chì than gài tai.
          b.tube([[0.4, 0.58, 0.3], [0.43, 0.64, -0.12]], 0.02, 5, [C.son]);
        });
      });
    });
    // Chồng ván: một đầu Mộc Đinh bưng, đầu kia mộc nhân đội.
    b.at(load, () => {
      b.box(1.16, 0.034, 0.15, PINE, { x: 0.02 }, { under: true });
      b.box(1.1, b.lod(0.034, 0.066), 0.14, PINE_DARK, { x: 0.05, y: 0.036, z: 0.01, ry: 0.03 }, { under: true });
      if (b.fine) b.box(1.0, 0.034, 0.13, PINE, { x: 0, y: 0.072, ry: -0.03 }, { under: true });
    });
    puppet(b, 0.58, { x: 0.38, z: 0.17, s: 0.8, ry: 0.1 });
  });
}

export const macGia = {
  mac_dien: { draw: macDien, frame: { y: 0.78, half: 0.42, turn: 0.1 } },
  co_thanh_ly: { draw: coThanhLy, frame: { y: 0.63, half: 0.42, turn: 0.1, x: 0.04 } },
  mac_linh: { draw: macLinh, frame: { y: 0.55, half: 0.36, turn: 0.1, x: -0.05 } },
  lo_dai_chuy: { draw: loDaiChuy, frame: { y: 0.68, half: 0.47, turn: 0.1 } },
  moc_dinh: { draw: mocDinh, frame: { y: 0.47, half: 0.37, turn: 0.05, x: 0.03 } },
} satisfies Record<string, HeroModel>;
