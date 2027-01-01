import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const TAU = Math.PI * 2;
const WATER = new Color("#2f8fb8");
const WATER_DEEP = new Color("#1f6f9c");
const FOAM = new Color("#f4fdff");
const SKY = new Color("#9fd3e0");
const LIMP = new Color("#56748f");
const LIMP_LIGHT = new Color("#e3edf4");
/** Mặt phẳng nhìn thẳng vào người xem, dùng cho vòng tròn dựng đứng. */
const SEEN = { nx: 0, ny: 0.79, nz: 0.61 } as const;

/**
 * Tống Hành Chu, Thuận Thủy Kiếm: ba con sóng nối nhau, con sau lớn hơn con trước; con thứ ba đổ ập xuống đích, mũi kiếm vọt ra từ đầu sóng.
 */
const thuanThuyKiem: SignatureFx = {
  impact: 0.6,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, count, between }) {
    const hit = 0.6;
    const aim = aims[0]!;
    const flip = dirX < 0 ? -1 : 1;
    const big = (1.35 + 0.35 * power) * g;
    for (const [i, [size, go, land]] of ([[0.52, 0.24, 0.39], [0.75, 0.33, 0.49], [1, 0.42, hit]] as const).entries()) {
      const last = i === 2;
      // Đánh ngược lên trên màn hình thì sóng dâng từ trước mặt, không tràn qua người mình.
      const from = (-0.9 + 1.3 * Math.max(0, -dirZ)) * g;
      const to = last ? 0.25 : -0.15;
      // Sóng dựng đứng, chân bám đất; con sau đè lên con trước.
      kit.glyph({
        shape: "breaker", face: "stand", x: x + dirX * from, y: y - 0.1 * g, z: z + dirZ * from + 0.1 * i, move: "fly", tx: aim.x + dirX * to, ty: aim.y - 0.12 * g, tz: aim.z + dirZ * to + 0.1 * i + 0.2, arrive: land - go, ease: 1.2, size: big * size, wide: flip, grow: last ? 1.08 : 1,
        tint: last ? WATER_DEEP : WATER, light: FOAM, appear: "pop", vanish: "erode", delay: go, life: land - go + (last ? 0.3 : 0.1), in: 0.1, out: last ? 0.22 : 0.09,
      });
      kit.arc({ x: aim.x, y: aim.y + (0.3 + i * 0.16) * g, z: aim.z, radius: (0.9 + i * 0.3) * g, from: i * 2.3, sweep: TAU * 0.8 * (i % 2 ? -1 : 1), width: (0.12 + i * 0.05) * g, tint: WATER, light: FOAM, draw: 0.16, tail: 0.7, delay: land - 0.02, life: 0.6, out: 0.34 });
    }
    // Dòng nước chảy dưới chân sóng.
    for (const side of [-1, 1]) {
      kit.path({ x: x - dirX * 0.8 * g, y: y + 0.18 * g, z: z - dirZ * 0.8 * g, tx: aim.x + dirX * 1.2 * g, ty: aim.y + 0.18 * g, tz: aim.z + dirZ * 1.2 * g, sway: side * 0.42 * g, waves: 1.1, width: 0.2 * g, style: "silk", tint: side > 0 ? WATER : color.main, light: FOAM, draw: 0.34, tail: 0.85, delay: 0.25, life: 1, out: 0.4 });
    }
    // Mũi kiếm theo đầu sóng đâm ra.
    const reach = (0.95 + 0.25 * power) * g;
    kit.glyph({ shape: "sword", face: "along", x: aim.x - dirX * 2.1 * g, y: aim.y + 1.9 * g, z: aim.z - dirZ * 2.1 * g, move: "fly", tx: aim.x + dirX * 0.75 * g, ty: aim.y + 0.75 * g, tz: aim.z + dirZ * 0.75 * g + 0.4, arrive: 0.13, ease: 1.6, size: reach, tint: color.main, light: FX_COLOR.white, delay: hit - 0.1, life: 0.85, in: 0.05, out: 0.35 });
    kit.glyph({ shape: "ripple", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.2 * g, grow: 2.1, tint: WATER, light: FOAM, appear: "spread", delay: hit, life: 1.3, in: 0.16, out: 0.7 });
    kit.shell({ shape: "wave", x: aim.x, y: aim.y, z: aim.z, radius: 2.4 * g, height: 0.85 * g, tint: WATER, light: SKY, delay: hit, life: 0.65 });
    const n = count(16);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const s = between(0.8, 2.6);
      kit.glyph({ shape: "drop", x: aim.x, y: aim.y + 0.5 * g, z: aim.z, vx: (Math.cos(a) * s + dirX * 1.2) * g, vy: between(2.2, 4.6), vz: (Math.sin(a) * s + dirZ * 1.2) * g, gravity: -8, floor: aim.y + 0.05, size: between(0.08, 0.16) * g, tint: WATER, light: FOAM, delay: hit + (i % 3) * 0.03, life: between(0.7, 1), out: 0.2, vanish: "shrink" });
    }
  },
};

/**
 * Lạc Vân Tử, Lấy Nhu Thắng Cương: mây bông từ tay áo lăn tới, phủ lên cả đạo địch như tấm chăn rồi vây quanh chân;
 * binh khí thò ra khỏi mây đều oặt như sợi bún, địch quay cuồng buồn ngủ.
 */
const layNhuThangCuong: SignatureFx = {
  impact: 0.6,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, calm }) {
    const hit = 0.6;
    const aim = aims[0]!;
    const r = Math.max(0.95 * g, aim.radius * 1.05);
    const puffy = { shape: "cloud", light: FX_COLOR.white, move: "fly", arrive: 0.3, ease: 0.7, vanish: "erode" } as const;
    for (const side of [-1, 1]) {
      kit.path({ x, y: y + 0.7 * g, z, tx: aim.x, ty: aim.y + 0.5 * g, tz: aim.z, arch: 0.5 * g, sway: side * 0.5 * g, waves: 0.8, width: 0.3 * g, style: "mist", tint: SKY, light: FX_COLOR.white, draw: 0.3, tail: 0.8, thinTail: 0.5, delay: 0.25, life: 0.8, out: 0.35 });
    }
    // Mây trùm kín một nhịp, rồi dạt thấp xuống quanh chân quân địch; chừa phía có chủ tướng hai bên.
    const toward = Math.atan2(dirZ, dirX);
    const part = hit + 0.05;
    const billow = (dx: number, dz: number, h: number, size: number, i: number, aside: number) => {
      const look = { ...puffy, size: size * r, wide: i % 2 ? -1 : 1, tint: i % 2 ? SKY : color.main } as const;
      const on = { x: aim.x + dx * r, y: aim.y + h * g, z: aim.z + dz * r } as const;
      const start = 0.3 + (i % 3) * 0.02;
      kit.glyph({ ...look, x: x + dirX * 0.7 * g, y: y + 1.1 * g, z: z + dirZ * 0.7 * g, tx: on.x, ty: on.y, tz: on.z, arch: (0.5 + (i % 3) * 0.25) * g, arrive: 0.24, delay: start, life: part - start + 0.02, in: 0.2, out: 0.001 });
      const a = toward + aside;
      kit.glyph({ ...look, ...on, tx: aim.x + Math.cos(a) * r * 1.3, ty: aim.y + 0.3 * g, tz: aim.z + Math.sin(a) * r * 1.25, arrive: 0.2, ease: 0.6, grow: 0.66, appear: "none", delay: part, life: 1.25 + (i % 3) * 0.1, out: 0.5 });
    };
    const limp = (aside: number, size: number, i: number) => {
      const a = toward + aside;
      kit.glyph({ shape: "limp", face: "stand", x: aim.x + Math.cos(a) * r * 1.25, y: aim.y + 0.3 * g, z: aim.z + Math.sin(a) * r * 1.2 + 0.1, vy: 0.08, size: size * g, wide: i % 2 ? -1 : 1, angle: (i % 2 ? 1 : -1) * 0.14, spin: calm ? 0 : (i % 2 ? 1 : -1) * 0.1, tint: LIMP, light: LIMP_LIGHT, delay: part + 0.08 + i * 0.05, life: 1.15, in: 0.2, out: 0.45 });
    };
    // Phía xa vẽ trước, phía gần người xem vẽ sau.
    const near = dirX < 0 ? -1 : 1;
    billow(-0.62, -0.75, 0.75, 0.64, 0, near * -1.75);
    billow(0.68, -0.7, 0.8, 0.68, 1, near * -0.95);
    billow(0.05, -0.4, 0.95, 0.86 + 0.12 * power, 2, near * -0.2);
    billow(0.78, 0.3, 0.5, 0.68, 4, near * 0.5);
    limp(near * -0.5, 0.7, 0);
    limp(near * 0.25, 0.74, 1);
    billow(-0.72, 0.3, 0.5, 0.66, 3, near * 1.75);
    billow(0.05, 0.78, 0.42, 0.84, 5, near * 1.15);
    limp(near * 1.2, 0.66, 2);
    kit.arc({ x: aim.x, y: aim.y + 0.28 * g, z: aim.z, radius: 1.5 * r, from: 1, sweep: TAU * 1.2, width: 0.2 * g, style: "mist", tint: color.main, light: FX_COLOR.white, draw: 0.22, tail: 1, ease: 0.6, thinTail: 0.15, thinHead: 0.15, delay: 0.52, life: 1.55, out: 0.5 });
    kit.shell({ shape: "wave", x: aim.x, y: aim.y, z: aim.z, radius: r * 2.1, height: 0.5 * g, tint: color.main, light: SKY, delay: hit - 0.02, life: 0.7 });
    for (let i = 0; i < 3; i++) kit.glyph({ shape: "swirl", x: aim.x + (i - 1) * 1.25 * r, y: aim.y + (1.45 - (i % 2) * 0.5) * g, z: aim.z, vy: 0.35, size: (0.2 + (i % 2) * 0.06) * g, spin: calm ? 0.6 : 3.4, tint: color.accent, light: color.light, delay: hit + 0.2 + i * 0.14, life: 1.2, in: 0.16, out: 0.4 });
  },
};

/**
 * Huyền Vi Chân Nhân, Vô Cực Hồi Phong: vòng âm dương lớn dựng trước mặt, binh khí địch (đỏ) lao vào thì bị cuốn nửa vòng
 * rồi bay ngược về chính chỗ nó ra, đã đổi sang màu Võ Đang.
 */
const voCucHoiPhong: SignatureFx = {
  impact: 0.66,
  stagger: 0.06,
  play({ kit, x, y, z, body, dirX, dirZ, aims, color, power, grow: g, count, between, calm }) {
    const hit = 0.66;
    const cx = x + dirX * 0.3 * g;
    const cz = z + dirZ * 0.3 * g;
    const cy = y + 1.0 * g;
    const size = (1.25 + 0.25 * power) * g;
    const spin = calm ? -0.5 : -4.2;
    kit.shell({ shape: "vortex", x: body.x, y: body.y, z: body.z, radius: body.radius * 1.35, height: 1.5 * g, twist: 1.5, spin: calm ? -1 : -5, tint: color.main, light: color.light, delay: 0.26, life: 1.3, in: 0.22, out: 0.5 });
    kit.glyph({ shape: "taiji", x: cx, y: cy, z: cz, size, tint: color.accent, light: color.light, appear: "pop", spin, delay: 0.24, life: hit - 0.18, in: 0.14, out: 0.1, vanish: "fade" });
    // Trả kiếm xong thì vòng âm dương nằm dẹt xuống chân, không che ai.
    kit.glyph({ shape: "taiji", face: "ground", x, y: y + 0.06, z, size: size * 1.35, tint: color.accent, light: color.light, appear: "spread", spin: -spin * 0.5, delay: hit - 0.1, life: 1.35, in: 0.12, out: 0.6 });
    // Hai dải đen trắng đuổi nhau quanh vòng.
    for (const side of [0, 1]) {
      kit.arc({ x: cx, y: cy, z: cz, ...SEEN, radius: size * 1.28, from: side * Math.PI, sweep: -TAU * 1.15, width: 0.24 * g, style: "ink", tint: side ? color.accent : color.main, light: color.light, draw: 0.36, tail: 0.42, ease: 0.9, delay: 0.25, life: 0.5, out: 0.16 });
    }
    for (const [k, aim] of aims.entries()) {
      const at = hit + k * 0.06;
      const n = k ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const lift = (i - (n - 1) / 2) * 0.55 * g;
        const blade = { shape: "sword", face: "along", light: FX_COLOR.white, appear: "none" } as const;
        const turnFrom = Math.atan2(dirZ, dirX) + lift * 0.4;
        const ring = size * 0.95;
        const inX = cx + Math.cos(turnFrom) * ring;
        const inZ = cz + Math.sin(turnFrom) * ring;
        const swing = TAU * 0.92;
        const go = 0.26 + i * 0.03;
        const meet = go + 0.13;
        const leave = at - 0.13 - (n - 1 - i) * 0.02;
        // Lao tới.
        kit.glyph({ ...blade, x: aim.x + dirX * 0.6 * g, y: aim.y + 1.3 * g + lift, z: aim.z + dirZ * 0.6 * g, move: "fly", tx: inX, ty: cy + lift * 0.6, tz: inZ, arrive: 0.13, size: 0.52 * g, tint: FX_COLOR.blood, delay: go, life: 0.13, out: 0.001 });
        // Bị cuốn quanh.
        kit.glyph({ ...blade, x: cx, y: cy + lift * 0.6, z: cz, move: "orbit", radius: ring, speed: swing / Math.max(0.08, leave - meet), angle: turnFrom, size: 0.52 * g, tint: color.main, delay: meet, life: leave - meet, out: 0.001 });
        // Trả về.
        const fan = (i - (n - 1) / 2) * 0.7 * aim.radius;
        const ex = aim.x - dirZ * fan + dirX * between(-0.1, 0.3);
        const ez = aim.z + dirX * fan + dirZ * between(-0.1, 0.3);
        kit.glyph({ ...blade, x: inX, y: cy + lift * 0.6, z: inZ, move: "fly", tx: ex, ty: aim.y + 0.55 * g, tz: ez, arrive: 0.13, ease: 1.5, size: 0.72 * g, tint: color.main, delay: leave, life: 0.62, out: 0.25 });
        kit.path({ x: inX, y: cy + lift * 0.6, z: inZ, tx: ex, ty: aim.y + 0.55 * g, tz: ez, width: 0.15 * g, tint: color.main, light: FX_COLOR.white, draw: 0.13, ease: 1.5, tail: 0.9, thinHead: 0.1, delay: leave, life: 0.36, out: 0.2 });
      }
      kit.glyph({ shape: "ripple", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.1 * g, grow: 1.9, tint: color.main, light: color.light, appear: "spread", delay: at, life: 1.1, in: 0.14, out: 0.6 });
    }
    kit.glyph({ shape: "enso", face: "ground", x: body.x, y: body.y + 0.05, z: body.z, size: body.radius * 1.6, tint: color.accent, light: color.light, appear: "turn", delay: 0.28, life: 1.8, in: 0.34, out: 0.8 });
    const n = count(10);
    for (let i = 0; i < n; i++) {
      kit.glyph({ shape: "bamboo", face: "tumble", x: body.x, y: body.y + between(0.2, 1.2) * g, z: body.z, move: "orbit", radius: between(0.9, 1.25) * body.radius, radiusEnd: body.radius * 1.6, speed: calm ? -1 : -between(4, 6), angle: (i / n) * TAU, rise: 0.8 * g, spin: between(3, 6), size: 0.14 * g, tint: FX_COLOR.jade, light: color.light, delay: 0.3 + i * 0.02, life: 1.3 });
    }
  },
};

export const voDang: Partial<Record<HeroId, SignatureFx>> = { tong_hanh_chu: thuanThuyKiem, lac_van_tu: layNhuThangCuong, huyen_vi: voCucHoiPhong };
