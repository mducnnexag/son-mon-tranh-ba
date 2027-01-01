import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const WINE = new Color("#dd9a22");
const WINE_DEEP = new Color("#a9661c");
const FOAM = new Color("#fff5d2");
const GOURD = new Color("#cf7428");
const GOURD_LIGHT = new Color("#ffd08a");
const STRAW = new Color("#d6ad55");
const STRAW_LIGHT = new Color("#fdf2c8");
const LEAF = new Color("#8fb04a");
const BAMBOO = new Color("#74a02e");
const BAMBOO_DEEP = new Color("#4f7a2a");
const BAMBOO_LIGHT = new Color("#dcea8c");
const TWINE = new Color("#b5622a");
const TAU = Math.PI * 2;

/** Camera luôn nhìn từ phía +z xuống, nghiêng chừng này: đi lên một đoạn trên màn hình là cao lên và lùi ra xa. */
const UP_Y = 0.74;
const UP_Z = -0.67;

/** Tiêu Bất Y: hồ lô khổng lồ ngả nghiêng trên trời, sóng rượu đổ ập xuống từng đạo. Mất nhiều quân thì hồ lô và sóng càng to. */
const sayNghiengTroi: SignatureFx = {
  impact: 0.62,
  stagger: 0.1,
  play({ kit, x, y, z, dirX, dirZ, aims, grow, power, count, between, calm }) {
    const g = grow * (0.92 + 0.42 * power);
    const flip = dirX < 0 ? -1 : 1;
    const size = 1.08 * g;
    const gx = x - flip * 0.7 * g;
    const gy = y + 2.05 * g * UP_Y + 0.3;
    const gz = z + 2.05 * g * UP_Z;
    const gourd = { shape: "gourd", x: gx, y: gy, z: gz, size, wide: flip, tint: GOURD, light: GOURD_LIGHT } as const;
    // Đứng thẳng một nhịp, ngả nhanh, rồi lắc lư như người say.
    const lean = flip * 1.95;
    kit.glyph({ ...gourd, angle: -flip * 0.3, delay: 0.08, life: 0.2, in: 0.14, out: 0 });
    kit.glyph({ ...gourd, angle: -flip * 0.3, spin: (lean + flip * 0.3) / 0.12, appear: "none", delay: 0.28, life: 0.12, out: 0 });
    kit.glyph({ ...gourd, angle: lean, spin: calm ? 0 : flip * 0.25, appear: "none", delay: 0.4, life: 0.8, out: 0.3 });

    // Rượu trào ra khỏi miệng hồ lô thành một dòng, chân dòng chạy trước sóng.
    const mx = gx + Math.sin(lean) * size * 0.9;
    const mu = Math.cos(lean) * size * 0.9;
    for (const [i, w, tint] of [[0, 0.3, WINE], [1, 0.12, FOAM]] as const) {
      kit.path({ x: mx, y: gy + mu * UP_Y, z: gz + mu * UP_Z + 0.12 * i, tx: x + dirX * 1.1 * g, ty: y + 0.15, tz: z + dirZ * 1.1 * g + 0.4, arch: 0.55 * g, width: w * g, style: "silk", tint, light: FOAM, draw: 0.13, tail: 1, ease: 1.2, thinTail: 0.2, thinHead: 0.05, delay: 0.35 + i * 0.03, life: 0.6, out: 0.28 });
    }
    for (let i = 0; i < count(7); i++) {
      const a = flip * between(0.3, 1.5);
      kit.glyph({ shape: "drop", x: mx, y: gy + mu * UP_Y, z: gz + mu * UP_Z + 0.2, vx: Math.sin(a) * between(1.5, 3.2), vy: Math.cos(a) * 2 + 1, vz: between(-0.4, 0.6), gravity: -9, size: between(0.1, 0.17) * g, tint: i % 2 ? WINE : FOAM, light: FOAM, angle: a, delay: 0.3 + i * 0.015, life: 0.55, out: 0.15, vanish: "shrink" });
    }

    // Vẽ từ xa tới gần để lớp trước che lớp sau.
    for (const [i, aim] of [...aims.entries()].sort((a, b) => a[1].z - b[1].z)) {
      const hit = 0.62 + i * 0.1;
      const s = (0.95 + 0.25 * aim.weight) * g * (i ? 0.85 : 1);
      const ax = aim.x - dirX * 0.1;
      const az = aim.z + 0.55;
      // Ba lớp sóng: lớp sâu phía sau, sóng chính, lớp bọt nhỏ chạy trước.
      for (const [late, scale, dx, dz, tint] of [[0, 1.04, -0.42, -0.55, WINE_DEEP], [0.03, 0.96, 0.08, 0, WINE], [0.08, 0.52, 0.85, 0.35, WINE]] as const) {
        const h = s * scale;
        const lift = h * 0.86;
        kit.glyph({
          shape: "billow", wide: flip, x: x + dirX * 0.2 + flip * dx * 0.4, y: y + lift * UP_Y * 0.7, z: z + dirZ * 0.2 + 0.4 + lift * UP_Z * 0.7,
          move: "fly", tx: ax + flip * dx * s, ty: aim.y + lift * UP_Y, tz: az + dz + lift * UP_Z, arrive: 0.22 - late, ease: 1.4, size: h, grow: 1.1, angle: calm ? 0 : -flip * 0.14, spin: calm ? 0 : flip * 0.3,
          tint, light: FOAM, delay: hit - 0.22 + late, life: 0.52 - late, in: 0.24 - late, out: 0.27 - late * 0.5,
        });
      }
      // Sóng vỡ là tan ngay, chỉ còn dòng rượu xoáy cuốn quanh chân quân địch.
      const w = Math.max(aim.radius * 0.8, g * 0.9);
      for (let k = 0; k < 3; k++) {
        kit.arc({ x: aim.x, y: aim.y + (0.14 + k * 0.17) * g, z: aim.z, radius: (1.05 + k * 0.28) * w, radiusEnd: (1.5 + k * 0.22) * w, from: Math.PI / 2 + k * 2.1, sweep: -flip * (calm ? 3 : 5.2), width: (0.26 - k * 0.05) * g, style: "ink", facing: k ? "upright" : "plane", tint: k === 1 ? FOAM : WINE, light: FOAM, thinTail: 0.6, thinHead: 0.25, draw: 0.34, tail: 0.6, ease: 0.8, delay: hit + 0.03 + k * 0.05, life: 0.85, out: 0.35 });
      }
      kit.glyph({ shape: "splat", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.75 * s, tint: WINE, light: FOAM, appear: "spread", delay: hit, life: 1.9, in: 0.2, out: 0.9 });
      kit.glyph({ shape: "ripple", face: "ground", x: aim.x, y: aim.y + 0.06, z: aim.z, size: 2 * s, grow: 1.35, tint: FOAM, light: FX_COLOR.white, appear: "spread", delay: hit + 0.04, life: 1, in: 0.3, out: 0.5 });
      const n = count(10);
      for (let k = 0; k < n; k++) {
        const a = between(-0.9, 0.9);
        kit.glyph({ shape: "drop", x: aim.x + between(-0.5, 0.5) * s, y: aim.y + 0.5 * s, z: aim.z + 0.4, vx: dirX * between(0.5, 2.6) + Math.sin(a) * 1.4, vy: between(2.2, 4.2), vz: dirZ * between(0.5, 2) + Math.cos(a) * 0.7, gravity: -8, floor: aim.y + 0.06, size: between(0.1, 0.2) * g, tint: k % 3 ? WINE : FOAM, light: FOAM, delay: hit - 0.02 + (k % 4) * 0.025, life: between(0.7, 1), out: 0.25, vanish: "shrink" });
      }
    }
  },
};

/** Mạc Thiên Lý: áp tai nghe đất, chiếc nón lá cưỡi gió bay tới úp gọn đạo địch, gió xoáy giữ nó lại dưới vành nón. */
const ngheGio: SignatureFx = {
  impact: 0.62,
  play({ kit, x, y, z, dirX, aims, grow: g, count, between, calm }) {
    const flip = dirX < 0 ? -1 : 1;
    // Tiếng dội trong đất lan ra từ chỗ áp tai.
    for (let i = 0; i < 2; i++) {
      kit.glyph({ shape: "ripple", face: "ground", x, y: y + 0.05, z, size: (1.3 + i * 0.7) * g, grow: 1.5, tint: STRAW, light: FOAM, appear: "spread", angle: i, delay: 0.12 + i * 0.1, life: 0.75, in: 0.22, out: 0.4 });
    }
    const up = 2.1 * g;
    const sx = x - flip * 0.35 * g;
    const sy = y + up * UP_Y;
    const sz = z + up * UP_Z;
    for (const aim of aims) {
      /** Cỡ của đạo địch: mọi thứ quây quanh nó tính theo số này. */
      const w = Math.max(aim.radius * 0.8, g * 0.92);
      const size = 1.02 * w;
      const over = 2.1 * g;
      const sit = 0.95 * w;
      const ax = aim.x;
      const at = (h: number) => ({ y: aim.y + h * UP_Y, z: aim.z + 0.35 + h * UP_Z });
      const hat = { shape: "nonla", wide: flip, size, tint: STRAW, light: STRAW_LIGHT } as const;
      kit.glyph({ ...hat, x: sx, y: sy, z: sz, angle: -flip * 0.35, delay: 0.16, life: 0.2, in: 0.14, out: 0 });
      kit.glyph({ ...hat, x: sx, y: sy, z: sz, move: "fly", tx: ax, ty: at(over).y, tz: at(over).z, arch: 0.5 * g, arrive: 0.17, ease: 1.3, angle: -flip * 0.35, spin: flip * 1.2, appear: "none", delay: 0.36, life: 0.17, out: 0 });
      kit.glyph({ ...hat, x: ax, y: at(over).y, z: at(over).z, move: "fly", tx: ax, ty: at(sit).y, tz: at(sit).z, arrive: 0.09, ease: 2, angle: -flip * 0.14, spin: flip * 1.5, appear: "none", delay: 0.53, life: 0.09, out: 0 });
      // Úp xuống rồi chòng chành hai nhịp, sau cùng gió hất đi.
      const rock = calm ? 0 : 0.5;
      const rest = { ...hat, x: ax, y: at(sit).y, z: at(sit).z, appear: "none" } as const;
      kit.glyph({ ...rest, angle: 0, spin: -flip * rock, delay: 0.62, life: 0.22, out: 0 });
      kit.glyph({ ...rest, angle: -flip * rock * 0.22, spin: flip * rock, delay: 0.84, life: 0.18, out: 0 });
      kit.glyph({ ...rest, angle: -flip * rock * 0.04, spin: calm ? 0 : flip * 2.2, vx: flip * 1.6, vy: 2.4, vz: -0.8, delay: 1.02, life: 0.55, out: 0.4 });

      // Gió: ba dải cọ cưỡi theo nón rồi cuộn quanh chân quân địch.
      for (let i = 0; i < 3; i++) {
        kit.path({ x: x - flip * 0.9 * g, y: sy - i * 0.35 * g, z: sz + i * 0.3 * g, tx: ax, ty: at(1.1 * g).y, tz: at(1.1 * g).z, arch: (0.7 - i * 0.25) * g, sway: (i - 1) * 0.5 * g, waves: 0.8, phase: i, width: (0.3 - i * 0.07) * g, style: "ink", tint: i === 1 ? FOAM : LEAF, light: FOAM, draw: 0.22, tail: 0.8, ease: 1.1, delay: 0.32 + i * 0.03, life: 0.62, out: 0.3 });
        kit.arc({ x: ax, y: aim.y + (0.12 + i * 0.2) * g, z: aim.z, radius: (1.85 - i * 0.2) * w, radiusEnd: (1.45 - i * 0.12) * w, from: i * 2.1, sweep: flip * TAU * 1.5, width: (0.2 - i * 0.03) * g, style: "ink", tint: i === 1 ? FOAM : LEAF, light: FOAM, draw: 0.55, tail: 0.5, ease: 0.8, delay: 0.56 + i * 0.07, life: 1.15, out: 0.35 });
      }
      kit.shell({ shape: "wave", x: ax, y: aim.y, z: aim.z, radius: 2.3 * w, height: 0.55 * g, tint: FX_COLOR.dust, light: FOAM, glow: 0.6, delay: 0.61, life: 0.65 });
      const n = count(9);
      for (let i = 0; i < n; i++) {
        kit.glyph({ shape: "bamboo", x: ax, y: aim.y + between(0.1, 0.5) * g, z: aim.z, move: "orbit", radius: between(1.4, 1.9) * w, radiusEnd: between(1.6, 2.3) * w, speed: flip * (calm ? 1.2 : between(4, 6.5)), rise: between(0.2, 1.1) * g, angle: (i / n) * TAU, spin: between(3, 7), size: between(0.14, 0.2) * g, tint: LEAF, light: STRAW_LIGHT, delay: 0.58 + i * 0.02, life: between(0.9, 1.3), out: 0.3 });
      }
    }
  },
};

/** Hoa Tam Nương: gậy trúc khuấy một vòng như khuấy nồi cháo, gậy đi tới đâu hàng trúc mọc lên tới đó, lạt buộc thành rào. */
const gayTruc: SignatureFx = {
  impact: 0.5,
  play({ kit, x: leadX, z: leadZ, body, dirX, dirZ, color, grow: g, count, between, rand }) {
    const r = body.radius * 1.2 + 0.1 * g;
    const { x, y, z } = body;
    // Hoa Tam Nương đứng trước quân thì rào chừa đúng chỗ ấy làm cửa, cọc nào che mặt chủ tướng địch (đứng cách một ô) cũng bỏ.
    // Nhìn xa thì hai chủ tướng cách nhau chừng một ô rưỡi, bà đứng giữa rào: rào hở về phía địch, hàng cọc trước thấp xuống.
    const gate = Math.hypot(leadX - x, leadZ - z) > 0.6 ? Math.atan2(leadZ - z, leadX - x) : null;
    const veils = (a: number) => {
      const far = gate === null ? 1.5 : 1;
      const dz = leadZ + dirZ * far - z - Math.sin(a) * r;
      return Math.abs(leadX + dirX * far - x - Math.cos(a) * r) < (gate === null ? 0.34 * g : 0.38) && dz > -1.3 * far && dz < 0.8 * far;
    };
    const from = Math.atan2(dirZ, dirX) - 2.4;
    kit.arc({ x, y: y + 0.55 * g, z, radius: r * 0.98, from, sweep: TAU * 1.05, width: 0.34 * g, facing: "plane", tint: BAMBOO, light: BAMBOO_LIGHT, draw: 0.28, tail: 0.55, ease: 0.9, delay: 0.2, life: 0.6, out: 0.25 });
    // Mọc theo lượt gậy quét, nhưng ghi từ xa tới gần để cây trước che cây sau.
    const n = 24;
    const poles = Array.from({ length: n }, (_, i) => ({ i, a: from + (i / n) * TAU }))
      .filter(({ a }) => !veils(a) && (gate === null || Math.cos(a - gate) < 0.94))
      .sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    for (const { i, a } of poles) {
      const front = Math.sin(a);
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const size = (0.94 - 0.16 * front) * g * (gate === null && front > 0.3 ? 0.55 : 1);
      const delay = 0.24 + (i / n) * 0.24;
      kit.glyph({ shape: "culm", face: "stand", x: px, y: y + 0.02, z: pz, size, wide: (i % 2 ? 1 : -1) * 1.15, angle: (i % 2 ? 1 : -1) * 0.1, tint: front < -0.3 ? BAMBOO_DEEP : BAMBOO, light: BAMBOO_LIGHT, delay, life: 1.95 - (i / n) * 0.2, in: 0.13, out: 0.4 });
      if (i % 2) kit.particles.puff({ x: px, y: y + 0.06, z: pz, vx: Math.cos(a) * 1.4, vy: 0.5, vz: Math.sin(a) * 1.4, size: 0.11 * g, grow: 1.9, drag: 2.4, life: 0.8, tint: FX_COLOR.dust, delay: delay + 0.04 });
    }
    // Lạt rơm buộc hai tầng.
    for (const [i, h] of [0.42, 0.98].entries()) {
      kit.arc({ x, y: y + h * g, z, radius: r, from: from + i, sweep: (i ? -1 : 1) * TAU, width: 0.11 * g, facing: "upright", style: "silk", tint: TWINE, light: STRAW_LIGHT, thinTail: 0.02, thinHead: 0.02, draw: 0.24, tail: 1, ease: 0.9, delay: 0.38 + i * 0.07, life: 1.72, out: 0.4 });
    }
    kit.shell({ shape: "wave", x, y, z, radius: r * 1.6, height: 0.5 * g, from: 0.6, tint: color.main, light: BAMBOO_LIGHT, delay: 0.48, life: 0.65 });
    for (let i = 0; i < count(14); i++) {
      const a = rand() * TAU;
      kit.glyph({ shape: "bamboo", face: "tumble", x: x + Math.cos(a) * r, y: y + between(1, 1.6) * g, z: z + Math.sin(a) * r, vx: Math.cos(a) * between(0.2, 1.3), vy: between(0.6, 1.8), vz: Math.sin(a) * between(0.2, 1.3), gravity: -2.2, drag: 1, floor: y + 0.06, spin: between(3, 6), size: between(0.13, 0.19) * g, tint: BAMBOO, light: BAMBOO_LIGHT, delay: 0.42 + rand() * 0.2, life: between(1.2, 1.7) });
    }
  },
};

export const caiBang: Partial<Record<HeroId, SignatureFx>> = { tieu_bat_y: sayNghiengTroi, mac_thien_ly: ngheGio, hoa_tam_nuong: gayTruc };
