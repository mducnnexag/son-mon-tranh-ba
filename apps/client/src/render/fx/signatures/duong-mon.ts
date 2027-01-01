import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const SHADE = new Color("#4a3a78");
const STEEL = new Color("#c9b8f0");
const CLOUD = new Color("#fffaf2");
const CLOUD_SHADE = new Color("#b9a6dc");
const STEM = new Color("#3f7350");
const VENOM = new Color("#b6ea7e");
const VIOLET = new Color("#6a3fae");
const LILAC = new Color("#b48ce8");
const TAU = Math.PI * 2;

/** Camera luôn nhìn từ phía +z xuống, nghiêng chừng này: đi lên một đoạn trên màn hình là cao lên và lùi ra xa. */
const UP_Y = 0.74;
const UP_Z = -0.67;

/** Đường Vô Ảnh: ô giấy bung ra trên đầu địch, rồi chính chiếc ô đổ mưa kim. Đạo thứ hai trúng chiếc ô bóng. */
const muaKim: SignatureFx = {
  impact: 0.66,
  stagger: 0.12,
  play({ kit, x, y, z, aims, color, grow: g, count, between, calm }) {
    // Vẽ từ xa tới gần để lớp trước che lớp sau.
    for (const [i, aim] of [...aims.entries()].sort((a, b) => a[1].z - b[1].z)) {
      const hit = 0.66 + i * 0.12;
      const open = 0.26 + i * 0.07;
      /** Cỡ của đạo địch: vùng mưa và bóng ô tính theo số này. */
      const w = Math.max(aim.radius * 0.8, g * 0.92);
      const size = (1.22 + 0.25 * aim.weight) * g * (i ? 0.88 : 1);
      const up = 2.55 * g;
      const ux = aim.x;
      const uy = aim.y + up * UP_Y;
      const uz = aim.z + up * UP_Z;
      // Ô bay từ tay chủ tướng lên.
      kit.path({ x, y: y + 0.7 * g, z, tx: ux, ty: uy, tz: uz, arch: 0.3 * g, width: 0.2 * g, style: "ink", tint: color.main, light: color.light, draw: 0.13, tail: 0.7, delay: open - 0.11, life: 0.34, out: 0.18 });
      // Ngàn ảnh: những chiếc ô bóng lùi dần hai bên.
      for (const side of [-1, 1]) {
        kit.glyph({ shape: "parasol", x: ux + side * 0.5 * size, y: uy - 0.1, z: uz - 0.2, move: "fly", tx: ux + side * 1.25 * size, ty: uy - 0.28 * size * UP_Y, tz: uz - 0.2 - 0.28 * size * UP_Z, arrive: 0.25, ease: 0.5, angle: side * 0.3, size: size * 0.62, tint: SHADE, light: color.main, alpha: 0.9, delay: open + 0.1, life: 0.95, in: 0.14, out: 0.35 });
      }
      const sway = calm ? 0 : 0.35;
      kit.glyph({ shape: "parasol", x: ux, y: uy, z: uz, vy: 0.18, angle: -sway * 0.4, spin: sway, size, tint: i ? SHADE : color.main, light: i ? color.main : color.light, delay: open, life: 1.25, in: 0.16, out: 0.4 });
      // Bóng ô đổ xuống đất, địch đứng trọn trong đó.
      kit.glyph({ shape: "fullmoon", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.8 * w, tint: SHADE, light: SHADE, alpha: 0.6, appear: "spread", delay: open + 0.06, life: 1.5, in: 0.2, out: 0.5 });

      const n = count(22);
      for (let k = 0; k < n; k++) {
        const a = k * 2.4;
        const r = Math.sqrt((k + 0.5) / n);
        const fx = Math.cos(a) * r;
        const fz = Math.sin(a) * r;
        const late = k < n * 0.5 ? between(-0.05, 0.02) : between(0.04, 0.36);
        const sx = ux + fx * 1.15 * size;
        const sy = uy - 0.35 * size * UP_Y;
        const sz = uz - 0.35 * size * UP_Z;
        const tx = aim.x + fx * 1.4 * w;
        const tz = aim.z + fz * 1.2 * w;
        const ty = aim.y + 0.3 * g;
        kit.glyph({ shape: "needle", face: "along", x: sx, y: sy, z: sz, move: "fly", tx, ty, tz, arrive: 0.17, ease: 1.3, size: 0.46 * g, wide: 1.7, tint: STEEL, light: FX_COLOR.white, appear: "none", delay: hit - 0.17 + late, life: 0.72 - late, out: 0.25 });
        // Vệt mưa xen giữa các mũi kim.
        kit.path({ x: sx + 0.07 * g, y: sy, z: sz, tx: tx + 0.07 * g, ty, tz, width: 0.045 * g, style: "ray", tint: color.main, light: color.light, draw: 0.15, ease: 1.2, tail: 0.9, thinTail: 0.5, thinHead: 0.05, delay: hit - 0.18 + late, life: 0.34, out: 0.14 });
        if (k % 4 === 0) kit.glyph({ shape: "spark", x: tx, y: ty, z: tz + 0.1, size: 0.17 * g, tint: color.main, light: FX_COLOR.white, delay: hit + late, life: 0.2, in: 0.04, out: 0.1, vanish: "shrink" });
      }
      for (let k = 0; k < count(6); k++) kit.particles.puff({ x: aim.x + between(-1, 1) * g, y: aim.y + 0.08, z: aim.z + between(-0.9, 0.9) * g, vx: between(-0.5, 0.5), vy: between(0.4, 0.9), vz: between(-0.5, 0.5), size: between(0.1, 0.17) * g, grow: 1.9, life: 1, tint: k % 2 ? SHADE : color.main, delay: hit + k * 0.04 });
    }
  },
};

/** Đường Cô Hồng: một mũi tên duy nhất. Giương cung, mây tụ trên đường bắn, rồi tên xuyên thẳng qua tất cả và cắm xuống đất. */
const coTien: SignatureFx = {
  impact: 0.54,
  play({ kit, x, y, z, dirX, dirZ, aims, color, grow: g, between, calm }) {
    const aim = aims[0]!;
    const go = 0.42;
    /** 1 khi địch ở phía xa người xem. Lúc ấy bắn gần như ngang, vì chúc xuống là trùng hướng nhìn và mũi tên bị bóp dẹt. */
    const away = Math.max(0, -dirZ);
    // Đường tên: thẳng từ tay cung qua giữa đạo địch, chúc dần tới khi chạm đất.
    const hand = { x: x - dirX * 0.1 * g, y: y + (1.35 - 0.5 * away) * g, z: z - dirZ * 0.1 * g };
    const drop = Math.max((0.35 - 0.3 * away) * g, hand.y - aim.y - (0.7 + 0.1 * away) * g);
    const far = Math.min(3.2 - 0.7 * away, (hand.y - aim.y - 0.12) / drop);
    const on = (t: number) => ({ x: hand.x + (aim.x - hand.x) * t, y: hand.y - drop * t, z: hand.z + (aim.z - hand.z) * t });
    const end = on(far);
    const time = (0.54 - go) * far;

    // Cung vẽ trong mặt phẳng màn hình nên nhìn hướng nào cũng ra dáng cung.
    const right = aim.x - hand.x;
    const rise = -drop * UP_Y + (aim.z - hand.z) * UP_Z;
    const turn = Math.atan2(-rise, right);
    const flat = (r: number, a: number, from = { ...hand }) => ({ x: from.x + Math.cos(a) * r, y: from.y - Math.sin(a) * r * UP_Y, z: from.z - Math.sin(a) * r * UP_Z });
    const big = 1.3 * g;
    const center = flat(-0.85 * g, turn);
    const nock = flat(-0.6 * g, turn);
    for (const [r, width, tint] of [[big, 0.17, color.main], [big - 0.02 * g, 0.06, SHADE]] as const) {
      kit.arc({ ...center, nx: 0, ny: -UP_Z, nz: UP_Y, radius: r, from: turn - 1.0, sweep: 2.0, width: width * g, facing: "plane", thinTail: 0.5, thinHead: 0.5, tint, light: color.light, draw: 0.1, tail: 1, delay: 0.1, life: 0.68, out: 0.24 });
    }
    for (const side of [-1, 1]) {
      const tip = flat(big, turn + side * 0.96, center);
      kit.path({ ...tip, tx: nock.x, ty: nock.y, tz: nock.z, width: 0.035 * g, style: "ray", tint: color.light, light: FX_COLOR.white, draw: 0.1, tail: 1, delay: 0.16, life: go - 0.16, out: 0.01 });
      const middle = flat(big * 0.57, turn, center);
      kit.path({ ...tip, tx: middle.x, ty: middle.y, tz: middle.z, width: 0.035 * g, style: "ray", tint: color.light, light: FX_COLOR.white, draw: 0, tail: 1, delay: go, life: 0.34, out: 0.2 });
    }
    // Tên quay mặt về người xem và xoay theo đường bay trên màn hình, nên bắn hướng nào cũng dài đủ cỡ.
    const arrow = { shape: "greatarrow", angle: Math.atan2(right, rise), move: "fly", size: 1.4 * g, wide: 1.15, tint: color.main, light: color.light } as const;
    const held = on(0.12);
    const creep = on(0.13);
    kit.glyph({ ...arrow, ...held, tx: creep.x, ty: creep.y, tz: creep.z, delay: 0.14, life: go - 0.14, in: 0.12, out: 0 });

    // Mây tụ trước, bị rẽ làm đôi khi tên đi qua.
    for (const [i, t] of [0.62, 1 + (far - 1) * 0.42, far * 0.97].entries()) {
      const at = on(t);
      const pass = go + time * (t / far);
      const s = (0.56 + i * 0.08) * g;
      kit.glyph({ shape: "cloud", ...at, size: s, tint: CLOUD_SHADE, light: CLOUD, delay: 0.16 + i * 0.05, life: pass - 0.16 - i * 0.05, in: 0.12, out: 0 });
      for (const side of [-1, 1]) {
        const v = side * between(1.7, 2.3) * (calm ? 0.5 : 1);
        const a = turn + Math.PI / 2;
        kit.glyph({ shape: "cloud", ...flat(side * 0.3 * s, a, at), vx: Math.cos(a) * v, vy: -Math.sin(a) * v * UP_Y, vz: -Math.sin(a) * v * UP_Z, drag: 2.4, size: s * 0.75, spin: calm ? 0 : side * 0.6, tint: CLOUD_SHADE, light: CLOUD, appear: "none", delay: pass, life: 0.9, out: 0.5 });
      }
      // Vòng khí bị xuyên thủng.
      kit.arc({ ...at, nx: dirX, ny: 0, nz: dirZ, radius: (0.5 + i * 0.1) * g, radiusEnd: (0.85 + i * 0.12) * g, from: i, sweep: TAU, width: 0.08 * g, style: "ink", tint: color.main, light: color.light, draw: 0.16, tail: 1, delay: pass, life: 0.5, out: 0.3 });
    }
    kit.path({ ...on(0), tx: end.x, ty: end.y, tz: end.z, width: 0.44 * g, style: "mist", tint: CLOUD_SHADE, light: CLOUD, draw: time, ease: 1, tail: 1, thinTail: 0.5, thinHead: 0.2, delay: go + 0.01, life: 1.1, out: 0.6 });
    kit.path({ ...nock, tx: end.x, ty: end.y, tz: end.z, width: 0.2 * g, tint: color.main, light: FX_COLOR.white, draw: time, ease: 1, tail: 1, thinTail: 0.6, thinHead: 0.05, delay: go, life: 0.66, out: 0.4 });
    kit.glyph({ ...arrow, ...held, tx: end.x, ty: end.y, tz: end.z, arrive: time, appear: "none", delay: go, life: 1.6, out: 0.45 });
    if (end.y - aim.y < 0.3) kit.glyph({ shape: "crack", face: "ground", x: end.x, y: aim.y + 0.05, z: end.z, size: 0.55 * g, tint: FX_COLOR.earth, light: color.light, appear: "spread", delay: go + time, life: 1.4, in: 0.1, out: 0.6 });
  },
};

/** Ôn Nhược Lan: cành hoa chuông độc vươn qua đầu địch, nở bung rồi rũ phấn; bảy đóa con nở lần lượt quanh đạo trúng độc. */
const huongBayNgay: SignatureFx = {
  impact: 0.66,
  play({ kit, x, y, z, dirX, aims, color, grow: g, count, between, calm }) {
    const flip = dirX < 0 ? -1 : 1;
    for (const aim of aims) {
      const w = Math.max(aim.radius * 0.8, g * 0.92);
      const size = 1.18 * g;
      const up = 2.15 * g;
      const bx = aim.x;
      const by = aim.y + up * UP_Y;
      const bz = aim.z + up * UP_Z;
      const top = { x: bx, y: by + size * UP_Y * 0.93, z: bz + size * UP_Z * 0.93 };
      const root = x - flip * 0.3 * g;
      // Cành uốn từ chân Ôn Nhược Lan, hai nét: thân và sống sáng.
      for (const [wide, tint] of [[0.15, STEM], [0.05, VENOM]] as const) kit.path({ x: root, y: y + 0.05, z: z - 0.1, tx: top.x, ty: top.y, tz: top.z, arch: 1.05 * g, width: wide * g, style: "ink", thinTail: 0.1, thinHead: 0.35, tint, light: VENOM, draw: 0.22, tail: 1, ease: 0.8, delay: 0.14, life: 1.75, out: 0.45 });
      for (const [t, side] of [[0.35, -1], [0.55, 1], [0.78, -1]] as const) {
        kit.glyph({ shape: "bamboo", face: "stand", x: root + (top.x - root) * t, y: y + (top.y - y) * t + 4.2 * g * t * (1 - t), z: z + (top.z - z) * t, size: 0.28 * g, wide: 1.5, angle: side * flip * 1.1, tint: STEM, light: VENOM, delay: 0.16 + t * 0.2, life: 1.6, in: 0.14, out: 0.4 });
      }
      const sway = calm ? 0 : 0.5;
      const bell = { shape: "bellflower", wide: flip, x: bx, y: by, z: bz, tint: color.main, light: color.light } as const;
      kit.glyph({ ...bell, size, angle: -flip * 0.2, spin: flip * sway * 1.4, delay: 0.32, life: 0.34, in: 0.2, out: 0 });
      kit.glyph({ ...bell, size, angle: flip * (sway * 0.476 - 0.2), spin: -flip * sway * 0.35, appear: "none", delay: 0.66, life: 1.2, out: 0.45 });

      // Phấn đổ từ miệng hoa xuống, trùm kín đạo địch như một bức rèm.
      const mouth = { x: bx, y: by - size * 0.4 * UP_Y, z: bz - size * 0.4 * UP_Z };
      const n = count(20);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4;
        const r = Math.sqrt((i + 0.5) / n);
        const [dx, dz] = [Math.cos(a) * r, Math.sin(a) * r];
        const delay = 0.46 + (i % 5) * 0.045;
        kit.path({ x: mouth.x + dx * 0.75 * g, y: mouth.y, z: mouth.z + dz * 0.2, tx: aim.x + dx * 1.35 * w, ty: aim.y + 0.15, tz: aim.z + dz * 1.15 * w, arch: 0.12 * g, width: between(0.08, 0.13) * g, style: "ray", tint: i % 3 ? color.main : VIOLET, light: color.light, draw: 0.2, tail: 0.7, ease: 1.2, thinTail: 0.7, thinHead: 0.2, delay, life: 0.5, out: 0.25 });
        kit.glyph({ shape: i % 4 ? "fullmoon" : "spark", x: mouth.x + dx * 0.8 * g, y: mouth.y, z: mouth.z + dz * 0.25, vx: dx * 0.8, vy: -0.6, vz: 0.5 + dz * 0.5, gravity: -1.6, floor: aim.y + between(0.1, 0.9) * g, drag: 0.4, size: (i % 4 ? between(0.06, 0.1) : 0.14) * g, tint: i % 4 ? color.main : VENOM, light: color.light, delay: delay + 0.06, life: between(1.3, 2), in: 0.1, out: 0.6 });
      }
      kit.glyph({ shape: "splat", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 2.1 * w, tint: VIOLET, light: color.main, alpha: 0.85, appear: "spread", delay: 0.62, life: 2.3, in: 0.25, out: 0.9 });
      // Phấn bám lại trên người: cụm khói tím ì ra, không tan ngay.
      for (let i = 0; i < 5; i++) kit.glyph({ shape: "cloud", x: aim.x + (i - 2) * 0.5 * w, y: aim.y + (0.3 + (i % 2) * 0.22) * g, z: aim.z + (i % 2 ? 0.5 : -0.1) * w, vy: 0.16, size: (0.28 + (i % 3) * 0.05) * g, tint: VIOLET, light: LILAC, delay: 0.7 + i * 0.05, life: 1.7, in: 0.18, out: 0.7 });
      // Bảy ngày, bảy đóa.
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * 0.5 - flip * ((i / 7) * TAU + 0.45);
        kit.glyph({ shape: "bellflower", face: "stand", x: aim.x + Math.cos(a) * 1.75 * w, y: aim.y + 0.02, z: aim.z + Math.sin(a) * 1.55 * w, size: 0.42 * g, angle: Math.cos(a) * 0.3, tint: color.main, light: color.light, delay: 0.78 + i * 0.085, life: 1.45 - i * 0.05, in: 0.14, out: 0.4, vanish: "burn" });
      }
    }
  },
};

export const duongMon: Partial<Record<HeroId, SignatureFx>> = { duong_vo_anh: muaKim, duong_co_hong: coTien, on_nhuoc_lan: huongBayNgay };
