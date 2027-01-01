import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const TAU = Math.PI * 2;
const STONE = new Color("#9a8768");
const STONE_LIGHT = new Color("#dccaa2");
const LACQUER = new Color("#9a4a24");
const BRASS = new Color("#ffe39a");
const WOOD = new Color("#a5683a");
const WOOD_LIGHT = new Color("#e6b273");
const BRONZE = new Color("#d98f1f");
/** Nền tối của con dấu trạng thái xấu, giống hàng dấu trên đầu quân. */
const SEAL = new Color("#3a2f2a");

/**
 * Tuệ Minh, Chuông Sớm: đại hồng chung úp trùm cả đạo, chày gỗ đánh vào đúng lúc mặt trời lên sau lưng chuông;
 * tiếng ngân lan từng vòng. Vừa ngân thì chuông trong suốt, thành vỏ che cho cả khối quân.
 */
const chuongSom: SignatureFx = {
  impact: 0.58,
  play({ kit, body: { x, y, z, radius }, dirX, dirZ, color, power, grow: g, count, between, calm, ailments }) {
    const hit = 0.58;
    const r = radius * 1.18;
    // Miệng chuông rộng vừa trùm khối quân.
    const size = Math.max(1.3 * g, r * 1.28) * (0.95 + 0.1 * power);
    const mid = y + size * 0.7;
    kit.glyph({ shape: "sun", x, y: mid, z, size: size * 1.5, tint: color.main, light: color.light, appear: "spread", spin: calm ? 0 : 0.25, delay: hit - 0.01, life: 0.55, in: 0.12, out: 0.3 });
    // Chuông rơi xuống rồi đứng yên chờ chày; vừa trúng chày thì rung sang bên và trong suốt ngay để thấy quân bên trong.
    const bell = { shape: "greatbell", x, z, size, tint: BRONZE, light: color.light } as const;
    kit.glyph({ ...bell, y: mid + 2.6 * g, move: "fly", tx: x, ty: mid, tz: z, arrive: 0.16, ease: 2, appear: "none", delay: 0.24, life: hit - 0.22, out: 0.001 });
    const sway = calm ? 0 : Math.sign(dirX || 1) * 0.07;
    kit.glyph({ ...bell, y: mid, angle: sway, spin: -sway * 3.2, appear: "none", vanish: "fade", delay: hit, life: 0.3, out: 0.24 });
    kit.shell({ shape: "bell", x, y: y + 0.02, z, radius: r, height: size * 1.35, tint: color.main, light: color.light, delay: hit + 0.04, life: 2, in: 0.02, out: 0.7, spin: calm ? 0 : 0.2 });
    // Chày gỗ treo ngang, lao vào rồi dội ra.
    const reach = 1.25 * g;
    const bx = x - dirX * size * 0.6;
    const bz = z - dirZ * size * 0.6;
    const h = y + size * 0.46;
    const log = { shape: "pillar", face: "along", size: reach, wide: 0.17, tint: WOOD, light: WOOD_LIGHT, y: h } as const;
    kit.solid({ ...log, x: bx - dirX * (reach + 0.9 * g), z: bz - dirZ * (reach + 0.9 * g), move: "fly", tx: bx - dirX * reach, ty: h, tz: bz - dirZ * reach, arrive: 0.2, ease: 2, delay: hit - 0.2, life: 0.22, in: 0.05, out: 0.001 });
    kit.solid({ ...log, x: bx, z: bz, vx: -dirX * 3, vz: -dirZ * 3, drag: 3.5, appear: "none", vanish: "shrink", delay: hit, life: 0.55, out: 0.25 });
    // Giải trạng thái xấu: những con dấu đen đang bám trên đầu quân, nếu có, chuông ngân là bật tung ra ngoài rồi cháy thành tro.
    for (const [i, { icon, ink: dark }] of ailments.entries()) {
      const ink = dark.clone().lerp(FX_COLOR.paper, 0.35);
      const side = ailments.length === 1 ? 0.3 : (i * 2) / (ailments.length - 1) - 1;
      const from = { x: x + side * r * 0.62, y: y + (0.95 + (1 - Math.abs(side)) * 0.35) * g, z: z + 0.2 } as const;
      const out = { vx: side * 3.1 * g, vy: (3 - Math.abs(side) + (i % 2) * 1.1) * g, vz: 0.5, gravity: -5.5, drag: 0.5, spin: calm ? 0 : side * 5 } as const;
      for (const [shape, tint, light, size] of [["fullmoon", SEAL, SEAL, 0.34], [icon, ink, FX_COLOR.paper, 0.25]] as const) {
        const seal = { shape, tint, light, size: size * g } as const;
        kit.glyph({ ...seal, ...from, delay: 0.2 + i * 0.02, life: 0.2 - i * 0.02, in: 0.08, out: 0.02, vanish: "shrink" });
        kit.glyph({ ...seal, ...from, ...out, y: mid, z: z + 0.35, appear: "none", vanish: "burn", delay: hit + 0.02, life: 0.85, out: 0.3 });
      }
    }
    // Tiếng ngân: vòng sóng trên đất, và dấu ngân hai bên chuông.
    for (const [i, k] of [1.7, 2.7].entries()) {
      kit.shell({ shape: "wave", x, y, z, radius: r * k, height: 0.42 * g, from: 0.4, tint: color.main, light: color.light, delay: hit + i * 0.17, life: 0.85, out: 0.45 });
    }
    kit.glyph({ shape: "ripple", face: "ground", x, y: y + 0.05, z, size: r, grow: 3.2, tint: color.main, light: color.light, appear: "fade", delay: hit + 0.05, life: 1.5, in: 0.1, out: 0.8 });
    for (let i = 0; i < 3; i++) {
      for (const side of [0, Math.PI]) {
        kit.arc({ x, y: mid, z, nx: 0, ny: 0.79, nz: 0.61, radius: size * (1.1 + i * 0.2), from: side - 0.42 - i * 0.05, sweep: 0.84 + i * 0.1, width: (0.13 - i * 0.025) * g, style: "ink", tint: i % 2 ? color.main : color.accent, light: color.light, draw: 0.1, tail: 1, thinTail: 0.5, thinHead: 0.5, delay: hit + 0.03 + i * 0.1, life: 0.6, out: 0.28 });
      }
    }
    const n = count(8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + between(-0.2, 0.2);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit.glyph({ shape: "gold", face: "tumble", x: x + c * r, y: y + between(0.6, 2) * g, z: z + s * r, vx: c * 0.7, vy: between(0.2, 0.9), vz: s * 0.7, gravity: -0.6, size: 0.075 * g, spin: between(3, 7), tint: color.main, light: FX_COLOR.white, delay: hit + i * 0.03, life: 1.4 });
      kit.particles.puff({ x: x + c * r, y: y + 0.06, z: z + s * r, vx: c * 2.6, vy: 0.4, vz: s * 2.6, size: 0.12 * g, grow: 2, drag: 2.6, life: 0.8, tint: FX_COLOR.dust, delay: 0.39 });
    }
  },
};

/**
 * Giác Hải, Côn Quét Ngàn Quân: cây côn nặng mòn đầu như cây chổi, quét trọn một vòng quanh mình, hất theo bụi và lá phong như quét sân.
 * Mỗi bóng côn là một tờ giấy cắt đặt lệch góc nên thấy rõ cả đường quét.
 */
const conQuet: SignatureFx = {
  impact: 0.52,
  stagger: 0.07,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, count, between, ground, calm }) {
    const hit = 0.52;
    const toward = Math.atan2(dirZ, dirX);
    // Vung từ sau lưng vòng qua, tới đúng hướng đích lúc chạm đòn rồi đi nốt vòng.
    const from = toward - 4.3;
    const sweep = TAU + 0.7;
    const draw = 0.42;
    const ease = 1.35;
    const start = hit - draw * (4.3 / sweep) ** (1 / ease);
    const when = (s: number) => start + draw * s ** (1 / ease);
    const reach = (1.3 + 0.2 * power) * g;
    const poses = calm ? 7 : 15;
    for (let i = 0; i <= poses; i++) {
      const s = i / poses;
      const a = from + sweep * s;
      const last = i === poses;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      kit.glyph({ shape: "sweeper", face: "along", x: x + c * reach * 0.96, y: y + 0.62 * g, z: z + d * reach * 0.96, vx: c * 0.01, vz: d * 0.01, size: reach, wide: 1.1, tint: LACQUER, light: BRASS, appear: "none", vanish: last ? "erode" : "fade", delay: when(s), life: last ? 0.75 : 0.17, out: last ? 0.4 : 0.11 });
    }
    for (const [i, r] of [2.4, 2.0, 1.5].entries()) {
      kit.arc({ x, y: y + (0.55 - i * 0.14) * g, z, radius: r * g, from, sweep, width: (0.46 - i * 0.12) * (0.8 + 0.4 * power) * g, facing: "plane", tint: i === 2 ? color.accent : color.main, light: color.light, draw, tail: 0.5, ease, delay: start + i * 0.02, life: 0.92, out: 0.36 });
    }
    kit.shell({ shape: "wave", x, y, z, radius: 2.9 * g, height: 0.8 * g, from: 0.3, tint: FX_COLOR.earth, light: FX_COLOR.dust, delay: hit - 0.06, life: 0.75 });
    kit.glyph({ shape: "enso", face: "ground", x, y: y + 0.05, z, size: 2.55 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, appear: "turn", angle: from + Math.PI / 2, delay: start + 0.05, life: 1.7, in: draw, out: 0.9 });
    // Từng đích ăn trọn một nhát riêng, đúng lúc số của nó nảy lên.
    for (const [i, aim] of aims.entries()) {
      const far = Math.hypot(aim.x - x, aim.z - z);
      const a = Math.atan2(aim.z - z, aim.x - x);
      const at = hit + i * 0.07;
      const half = Math.min(1.1, (0.95 * g) / far);
      kit.arc({ x, y: aim.y + 0.5 * g, z, radius: far, from: a - half, sweep: half * 2, width: (0.3 + 0.2 * aim.weight) * g, facing: "plane", tint: color.accent, light: FX_COLOR.white, draw: 0.07, tail: 1, thinTail: 0.5, thinHead: 0.5, delay: at - 0.04, life: 0.42, out: 0.26 });
      kit.glyph({ shape: "crack", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.5 * g, angle: a, tint: FX_COLOR.earth, light: color.light, appear: "spread", delay: at, life: 1.6, in: 0.12, out: 0.8 });
    }
    const n = count(18);
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      const a = from + sweep * s;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const at = when(s);
      const [px, pz] = [x + c * 1.7 * g, z + d * 1.7 * g];
      // Văng theo tiếp tuyến như bị chổi hất.
      const [vx, vz] = [(c * 1.6 - d * 2.6) * g, (d * 1.6 + c * 2.6) * g];
      if (i % 3) kit.glyph({ shape: "maple", face: "tumble", x: px, y: y + 0.35 * g, z: pz, vx, vy: between(1.4, 2.8), vz, gravity: -3.4, drag: 1.3, floor: ground(px, pz) + 0.06, size: between(0.13, 0.2) * g, spin: between(4, 8), tint: i % 2 ? color.accent : color.main, light: color.light, delay: at, life: 1.5, in: 0.06, out: 0.5 });
      else kit.solid({ shape: "rock", x: px, y: y + 0.15, z: pz, vx, vy: 2.6, vz, gravity: -9, floor: y, spin: 8, size: between(0.08, 0.13) * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, delay: at, life: 0.9 });
      kit.particles.puff({ x: px, y: y + 0.08, z: pz, vx: vx * 0.7, vy: 0.5, vz: vz * 0.7, size: 0.11 * g, grow: 2, drag: 2.6, life: 0.9, tint: FX_COLOR.dust, delay: at });
    }
  },
};

/**
 * Viên Dung Đại Sư, Vạn Cân Trụ: cột đá đội đất trồi lên, tòa sen nở trên đỉnh, bóng nhà sư nặng vạn cân giáng xuống ngồi yên.
 * Đất nứt, sáu trụ nhỏ dựng quanh khối quân thành vòng che. Cột đứng rất lâu, đúng như người ngồi trước cổng bốn mươi năm.
 */
const vanCanTru: SignatureFx = {
  impact: 0.52,
  play({ kit, x: leadX, z: leadZ, dirX, dirZ, body, color, power, grow: g, count, between, ground, calm }) {
    // Cột mọc sau lưng chủ tướng để không che ai; địch ở phía trên màn hình thì cột đứng sang bên.
    const aside = dirZ < -0.45;
    const x = leadX - (aside ? (dirX < 0 ? -1.35 : 1.35) : dirX * 0.45) * g;
    const z = leadZ - (aside ? 0.3 : 1.05) * g;
    const y = ground(x, z);
    const sit = 0.52;
    const tall = (1.55 + 0.25 * power) * g;
    const up = 0.25;
    const rise = 0.15;
    const end = 2.1;
    const stone = { shape: "pillar", x, z, tint: STONE, light: STONE_LIGHT, appear: "none", vanish: "erode" } as const;
    // Cột chui lên từ lòng đất: thân, hai đai vàng, đầu cột loe.
    const part = (base: number, height: number, radius: number, tint: Color, light: Color) =>
      kit.solid({ ...stone, tint, light, y: y + base - tall - 0.4 * g, move: "fly", tx: x, ty: y + base, tz: z, arrive: rise, ease: 0.6, size: height, wide: radius / height, delay: up, life: end - up, out: 0.5 });
    part(0, tall, 0.66 * g, STONE, STONE_LIGHT);
    part(tall * 0.3, 0.12 * g, 0.72 * g, color.main, color.light);
    part(tall * 0.82, 0.12 * g, 0.7 * g, color.main, color.light);
    part(tall, 0.2 * g, 0.86 * g, STONE, STONE_LIGHT);
    kit.solid({ ...stone, y, size: 0.2 * g, wide: 1.02 / 0.2, appear: "wipe", delay: up, life: end - up, in: 0.1, out: 0.5 });
    const top = y + tall + 0.2 * g;
    // Vòng hào quang một nét cọ, tòa sen, rồi nhà sư giáng xuống.
    kit.glyph({ shape: "enso", x, y: top + 0.95 * g, z: z - 0.1, size: 1.42 * g, tint: color.main, light: color.light, appear: "turn", spin: calm ? 0 : -0.3, delay: sit - 0.02, life: end - sit, in: 0.2, out: 0.6 });
    kit.glyph({ shape: "lotus", x, y: top + 0.12 * g, z: z + 0.05, size: 0.62 * g, wide: 1.75, tint: color.accent, light: color.light, delay: 0.37, life: end - 0.37, in: 0.13, out: 0.5 });
    kit.glyph({ shape: "monk", face: "stand", x, y: top + 2.9 * g, z: z + 0.1, move: "fly", tx: x, ty: top + 0.12 * g, tz: z + 0.1, arrive: 0.13, ease: 1.8, size: 0.98 * g, tint: color.main, light: color.light, appear: "none", delay: sit - 0.15, life: end - sit + 0.15, out: 0.55 });
    // Sức nặng dồn xuống đất.
    kit.glyph({ shape: "crack", face: "ground", x, y: y + 0.05, z, size: (2.3 + 0.4 * power) * g, tint: FX_COLOR.ink, light: color.main, appear: "spread", delay: sit, life: 2, in: 0.12, out: 0.9 });
    kit.shell({ shape: "wave", x, y, z, radius: 3 * g, height: 0.7 * g, from: 0.35, tint: FX_COLOR.earth, light: FX_COLOR.dust, delay: sit, life: 0.75 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.5;
      const [px, pz] = [body.x + Math.cos(a) * body.radius * 1.35, body.z + Math.sin(a) * body.radius * 1.35];
      const height = (0.62 + (i % 2) * 0.2) * g;
      kit.solid({ ...stone, x: px, y: ground(px, pz) - 0.05, z: pz, size: height, wide: (0.24 * g) / height, appear: "wipe", delay: sit + 0.02 + i * 0.03, life: 1.5, in: 0.11, out: 0.45 });
      kit.solid({ ...stone, x: px, y: ground(px, pz) + height - 0.05, z: pz, tint: color.main, light: color.light, size: 0.1 * g, wide: 3, appear: "pop", delay: sit + 0.11 + i * 0.03, life: 1.41, in: 0.08, out: 0.45 });
    }
    const n = count(10);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + between(-0.2, 0.2);
      const [c, d] = [Math.cos(a), Math.sin(a)];
      if (i % 3) kit.solid({ shape: "rock", x: x + c * 1.1 * g, y: y + 0.1, z: z + d * 1.1 * g, vx: c * 2, vy: between(2.4, 4), vz: d * 2, gravity: -9, floor: y, spin: 7, size: between(0.08, 0.16) * g, tint: STONE, light: STONE_LIGHT, delay: i % 2 ? up + 0.04 : sit, life: 1 });
      kit.particles.puff({ x: x + c * 1.2 * g, y: y + 0.06, z: z + d * 1.2 * g, vx: c * 2.8, vy: 0.4, vz: d * 2.8, size: 0.14 * g, grow: 2, drag: 2.6, life: 1, tint: FX_COLOR.dust, delay: i % 2 ? up + 0.04 : sit });
      kit.glyph({ shape: "gold", face: "tumble", x: x + c * 0.8 * g, y: top + between(0, 1.4) * g, z: z + d * 0.8 * g, vx: c * 0.5, vy: between(0, 0.5), vz: d * 0.5, gravity: -0.7, size: 0.08 * g, spin: between(3, 6), tint: color.main, light: FX_COLOR.white, delay: sit + i * 0.04, life: 1.5 });
    }
  },
};

export const thieuLam: Partial<Record<HeroId, SignatureFx>> = { giac_hai: conQuet, tue_minh: chuongSom, vien_dung: vanCanTru };
