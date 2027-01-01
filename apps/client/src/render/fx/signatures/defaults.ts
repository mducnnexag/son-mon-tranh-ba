import type { ActiveSkill } from "@smtb/config";
import { FX_COLOR } from "../kit.ts";
import type { Cast, SignatureFx } from "./types.ts";

/** Tám kiểu tuyệt kỹ. Hiệp khách chưa có hình riêng thì dùng bản này, tô theo màu phái. */

const TAU = Math.PI * 2;
/** Góc trên mặt đất (0 là +x) của một hướng. */
const angleOf = (x: number, z: number): number => Math.atan2(z, x);

/** Chuông úp xuống trùm cả hàng quân, sóng dội ra. */
const guard: SignatureFx = {
  impact: 0.5,
  play({ kit, body: { x, y, z, radius }, color, grow: g, count, between }) {
    const r = radius * 1.18;
    kit.shell({ shape: "bell", x, y: y + 0.02, z, radius: r, height: 1.9 * g, tint: color.main, light: color.light, delay: 0.24, life: 2, in: 0.2, out: 0.7, spin: 0.25 });
    kit.shell({ shape: "wave", x, y, z, radius: r * 2, height: 0.5 * g, from: 0.45, tint: color.main, light: color.light, delay: 0.42, life: 0.7, out: 0.4 });
    kit.glyph({ shape: "mandala", face: "ground", x, y: y + 0.05, z, size: r * 1.5, tint: color.main, light: color.light, appear: "spread", spin: 0.3, delay: 0.3, life: 2.2, in: 0.35, out: 0.8 });
    const n = count(10);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      kit.particles.puff({ x: x + Math.cos(a) * r, y: y + 0.06, z: z + Math.sin(a) * r, vx: Math.cos(a) * 2, vy: 0.5, vz: Math.sin(a) * 2, size: 0.1 * g, grow: 1.8, drag: 2.4, life: 0.9, tint: FX_COLOR.dust, delay: 0.42 });
      kit.glyph({ shape: "gold", x: x + Math.cos(a) * r, y: y + between(0.2, 1.4) * g, z: z + Math.sin(a) * r, vy: between(0.5, 1.1), size: 0.07 * g, face: "tumble", spin: between(3, 7), tint: color.main, light: color.light, delay: 0.45 + i * 0.03, life: 1.3 });
    }
  },
};

/** Côn quét trọn một vòng, đất dậy sóng. */
const sweep: SignatureFx = {
  impact: 0.5,
  stagger: 0.06,
  play({ kit, x, y, z, dirX, dirZ, color, grow: g, count }) {
    const from = angleOf(dirX, dirZ) - 2.2;
    for (const [i, r] of [1.9, 1.55, 1.15].entries()) {
      kit.arc({ x, y: y + (0.5 - i * 0.13) * g, z, radius: r * g, from, sweep: TAU * 1.06, width: (0.42 - i * 0.11) * g, facing: "plane", tint: i === 2 ? color.accent : color.main, light: color.light, draw: 0.34, tail: 0.62, ease: 0.8, delay: 0.26 + i * 0.03, life: 0.85, out: 0.4 });
    }
    kit.shell({ shape: "wave", x, y, z, radius: 2.7 * g, height: 0.75 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay: 0.42, life: 0.75 });
    kit.glyph({ shape: "crack", face: "ground", x, y: y + 0.05, z, size: 2.2 * g, tint: FX_COLOR.earth, light: color.light, appear: "spread", delay: 0.4, life: 2, in: 0.25, out: 0.9 });
    const n = count(16);
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * TAU;
      const delay = 0.28 + (i / n) * 0.3;
      kit.particles.puff({ x: x + Math.cos(a) * 1.5 * g, y: y + 0.08, z: z + Math.sin(a) * 1.5 * g, vx: Math.cos(a) * 3.2, vy: 0.9, vz: Math.sin(a) * 3.2, size: 0.1 * g, grow: 2, drag: 2.6, life: 1, tint: FX_COLOR.dust, delay });
      if (i % 2) kit.solid({ shape: "rock", x: x + Math.cos(a) * 1.4 * g, y: y + 0.1, z: z + Math.sin(a) * 1.4 * g, vx: Math.cos(a) * 2.4, vy: 3, vz: Math.sin(a) * 2.4, gravity: -9, floor: y, spin: 8, size: 0.1 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.3, delay, life: 0.9 });
    }
  },
};

/** Kiếm xòe thành quạt trên đầu quân rồi lao tới thành loạt. */
const frontal: SignatureFx = {
  impact: 0.56,
  stagger: 0.08,
  play({ kit, x, y, z, dirX, dirZ, aims, color, grow: g, count, between }) {
    const n = Math.max(aims.length * 5, count(15));
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const aim = aims[Math.min(aims.length - 1, Math.floor(t * aims.length))]!;
      // Quạt dựng đứng sau lưng chủ tướng, xòe ngang theo hướng đánh.
      const lean = (t - 0.5) * 2.5;
      const side = Math.sin(lean) * 1.35 * g;
      const sx = x - dirX * 0.55 * g - dirZ * side;
      const sz = z - dirZ * 0.55 * g + dirX * side;
      const sy = y + (0.75 + Math.cos(lean) * 1.15) * g;
      const go = 0.3 + ((i * 7) % n) * (0.2 / n);
      const ex = aim.x + between(-0.5, 0.5) * aim.radius;
      const ez = aim.z + between(-0.5, 0.5) * aim.radius;
      const ey = aim.y + 0.3 * g;
      // Một bản treo trên cao chờ lệnh, tới lượt thì bản thứ hai bay đi.
      const hang = { shape: "sword", face: "along", x: sx, y: sy, z: sz, move: "fly", size: 0.46 * g, tint: color.main, light: color.light } as const;
      kit.glyph({ ...hang, tx: sx + (ex - sx) * 0.06, ty: sy + (ey - sy) * 0.06, tz: sz + (ez - sz) * 0.06, delay: 0.06 + t * 0.1, life: go - 0.06 - t * 0.1, in: 0.09, out: 0.001 });
      kit.glyph({ ...hang, tx: ex, ty: ey, tz: ez, arrive: 0.2, ease: 1.7, appear: "none", delay: go, life: 0.95, out: 0.45 });
      kit.path({ x: sx, y: sy, z: sz, tx: ex, ty: ey, tz: ez, width: 0.1 * g, tint: color.main, light: color.light, draw: 0.2, ease: 1.7, tail: 0.6, thinHead: 0.1, delay: go, life: 0.42, out: 0.2 });
    }
    for (const aim of aims) kit.glyph({ shape: "crack", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.3 * g, tint: FX_COLOR.ink, light: color.light, appear: "spread", delay: 0.54, life: 1.6, in: 0.15, out: 0.8 });
  },
};

/** Trăng máu treo cao, dải đỏ hút từ địch về. */
const lifesteal: SignatureFx = {
  impact: 0.6,
  play({ kit, x, y, z, aims, color, grow: g, count, between }) {
    kit.glyph({ shape: "fullmoon", x: x - 0.5 * g, y: y + 2.1 * g, z, size: 0.62 * g, tint: FX_COLOR.blood, light: color.light, delay: 0.2, life: 2.6, in: 0.3, out: 0.7, vanish: "burn" });
    kit.glyph({ shape: "splat", face: "ground", x, y: y + 0.05, z, size: 1.5 * g, tint: FX_COLOR.blood, appear: "spread", delay: 0.3, life: 2.4, in: 0.4, out: 0.9 });
    for (const aim of aims) {
      const n = count(5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        kit.path({
          x: aim.x + Math.cos(a) * 0.5 * aim.radius, y: aim.y + 0.3 * g, z: aim.z + Math.sin(a) * 0.5 * aim.radius, tx: x, ty: y + 0.6 * g, tz: z,
          arch: between(0.5, 1.2) * g, sway: between(0.1, 0.3) * g, waves: 1.4, phase: a, width: 0.13 * g, style: "silk", tint: FX_COLOR.blood, light: color.light,
          draw: 0.5, tail: 0.75, ease: 0.9, delay: 0.5 + i * 0.09, life: 1.15, out: 0.35,
        });
      }
    }
  },
};

/** Âm dương xoay dưới chân quân, lốc cuốn quanh chủ tướng. */
const reflect: SignatureFx = {
  impact: 0.5,
  play({ kit, x, y, z, body, color, grow: g }) {
    kit.glyph({ shape: "taiji", face: "ground", x: body.x, y: body.y + 0.05, z: body.z, size: body.radius * 1.5, tint: color.main, light: color.light, appear: "turn", spin: -1.6, delay: 0.2, life: 2.4, in: 0.35, out: 0.7 });
    kit.shell({ shape: "vortex", x, y, z, radius: 1.05 * g, height: 1.7 * g, twist: 1.5, spin: -4, tint: color.main, light: color.light, delay: 0.3, life: 1.6, in: 0.3, out: 0.6 });
    for (const [i, h] of [0.35, 0.75, 1.2].entries()) {
      kit.arc({ x, y: y + h * g, z, radius: (0.8 + i * 0.2) * g, from: i * 2.1, sweep: -TAU * 1.3, rise: 0.25 * g, width: 0.15 * g, style: "ink", tint: color.accent, light: color.light, draw: 0.7, tail: 0.5, delay: 0.3 + i * 0.08, life: 1.3, out: 0.3 });
    }
  },
};

/** Đài sen nở, cánh hoa bay tới những đạo được hồi quân. */
const renew: SignatureFx = {
  impact: 0.6,
  play({ kit, x, y, z, color, healed, grow: g, count, between, rand }) {
    kit.shell({ shape: "lotus", x, y: y + 0.02, z, radius: 1.5 * g, height: 0.9 * g, tint: color.main, light: color.light, delay: 0.24, life: 1.9, in: 0.35, out: 0.7, spin: 0.4 });
    for (const spot of healed) {
      kit.glyph({ shape: "mandala", face: "ground", x: spot.x, y: spot.y + 0.05, z: spot.z, size: 1.35 * g, tint: color.main, light: color.light, appear: "spread", spin: 0.5, delay: 0.45, life: 1.8, in: 0.3, out: 0.8 });
      kit.shell({ shape: "column", x: spot.x, y: spot.y, z: spot.z, radius: 0.95 * g, height: 1.7 * g, tint: color.accent, light: color.light, alpha: 0.8, delay: 0.5, life: 1.3, in: 0.25, out: 0.6 });
      const n = count(12);
      for (let i = 0; i < n; i++) {
        kit.glyph({ shape: "petal", face: "tumble", x: spot.x + between(-0.9, 0.9) * g, y: spot.y + between(0.1, 0.5) * g, z: spot.z + between(-0.9, 0.9) * g, vx: between(-0.3, 0.3), vy: between(0.9, 1.7), vz: between(-0.3, 0.3), drag: 0.7, spin: between(2, 5), size: 0.13 * g, tint: color.main, light: color.light, delay: 0.5 + rand() * 0.5, life: 1.3 });
      }
    }
  },
};

/** Khói độc bò tới, trùm lên đích. */
const poison: SignatureFx = {
  impact: 0.65,
  play({ kit, x, y, z, aims, color, grow: g, count, between, rand }) {
    for (const aim of aims) {
      for (let i = 0; i < 3; i++) {
        kit.path({ x, y: y + 0.5 * g, z, tx: aim.x, ty: aim.y + 0.35 * g, tz: aim.z, arch: 0.3 * g, sway: (i - 1) * 0.45 * g, waves: 1, phase: i, width: 0.2 * g, style: "mist", tint: FX_COLOR.poison, light: color.light, draw: 0.4, tail: 0.75, ease: 0.8, delay: 0.26 + i * 0.05, life: 1, out: 0.35 });
      }
      kit.glyph({ shape: "splat", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.6 * g, tint: FX_COLOR.poison, light: color.light, appear: "spread", delay: 0.6, life: 2.2, in: 0.3, out: 0.9 });
      kit.glyph({ shape: "skull", x: aim.x, y: aim.y + 1.3 * g, z: aim.z, vy: 0.35, size: 0.42 * g, tint: FX_COLOR.poison, light: color.light, delay: 0.68, life: 1.4, out: 0.6 });
      const n = count(10);
      for (let i = 0; i < n; i++) {
        kit.particles.puff({ x: aim.x + between(-0.8, 0.8) * g, y: aim.y + 0.1, z: aim.z + between(-0.8, 0.8) * g, vx: between(-0.3, 0.3), vy: between(0.5, 1), vz: between(-0.3, 0.3), size: between(0.12, 0.22) * g, grow: 1.8, life: 1.5, tint: i % 3 ? FX_COLOR.poison : color.main, delay: 0.62 + rand() * 0.5 });
      }
    }
  },
};

/** Xích bắn ra trói đích, dấu khóa đóng xuống. */
const hinder: SignatureFx = {
  impact: 0.58,
  play({ kit, x, y, z, aims, color, grow: g }) {
    for (const aim of aims) {
      for (const side of [-1, 1]) {
        kit.path({ x, y: y + 0.6 * g, z, tx: aim.x, ty: aim.y + 0.35 * g, tz: aim.z, arch: 0.25 * g, sway: side * 0.5 * g, waves: 0.5, width: 0.09 * g, style: "chain", tint: color.main, light: color.light, draw: 0.26, tail: 1, ease: 1.4, thinTail: 0.05, thinHead: 0.05, delay: 0.3, life: 1.1, out: 0.35 });
      }
      for (const [i, h] of [0.2, 0.55].entries()) {
        kit.arc({ x: aim.x, y: aim.y + h * g, z: aim.z, radius: (1.25 - i * 0.2) * g, radiusEnd: (1.05 - i * 0.2) * g, from: i * 2, sweep: (i ? -1 : 1) * TAU, width: 0.1 * g, style: "chain", tint: color.main, light: color.light, draw: 0.3, tail: 1, thinTail: 0.02, thinHead: 0.02, delay: 0.54 + i * 0.06, life: 1.9, out: 0.5 });
      }
      kit.glyph({ shape: "lock", x: aim.x, y: aim.y + 1.35 * g, z: aim.z, size: 0.42 * g, tint: color.main, light: color.light, appear: "stamp", delay: 0.56, life: 1.5, in: 0.14, out: 0.5 });
      kit.glyph({ shape: "bagua", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.5 * g, tint: color.main, light: color.light, appear: "turn", spin: 0.4, delay: 0.5, life: 2, in: 0.3, out: 0.7 });
    }
  },
};

export const defaultSignatures: Record<ActiveSkill["kind"], SignatureFx> = { guard, sweep, frontal, lifesteal, reflect, renew, poison, hinder };

/** Hiệp khách không có tuyệt kỹ chủ động không bao giờ tung chiêu trong trận; bản này chỉ để bảng đủ 40 người. */
export const plain: SignatureFx = frontal;
export type { Cast };
