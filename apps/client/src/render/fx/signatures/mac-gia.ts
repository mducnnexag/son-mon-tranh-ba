import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const BRASS_DEEP = new Color("#7d4a20");
const JADE_STONE = new Color("#6a9c90");
const JADE_LIGHT = new Color("#ecf6e6");
const JADE_DEEP = new Color("#3f7670");
const IRON = new Color("#73858f");
const IRON_DEEP = new Color("#54646f");
const RIVET = new Color("#ffcf72");
const OAK = new Color("#b0713a");

/** Camera luôn nhìn từ phía +z xuống, nghiêng chừng này: đi lên một đoạn trên màn hình là cao lên và lùi ra xa. */
const UP_Y = 0.74;
const UP_Z = -0.67;
const TAU = Math.PI * 2;
/** Góc `angle` của tấm dựng đứng (`face: "wall"`) đặt ở góc `a` trên vòng tròn, nằm theo tiếp tuyến. */
const facing = (a: number): number => Math.atan2(-Math.cos(a), -Math.sin(a));

/** Mặc Diễn: bánh răng đồng lớn trồi lên kéo xích, ở mỗi đạo địch hai bánh răng ập vào khớp răng. Nhiều Cơ Quan thì máy càng to. */
const thanCo: SignatureFx = {
  impact: 0.62,
  stagger: 0.1,
  play({ kit, x, y, z, dirX, dirZ, aims, color, grow, power, count, between, calm }) {
    const g = grow * (0.94 + 0.3 * power);
    const flip = dirX < 0 ? -1 : 1;
    const turn = calm ? 0.5 : 3.4;
    /** Một bánh răng dày: bản sẫm lệch ra sau làm cạnh. Từ độ cao `fh`, chỗ `fx` bay tới `h`, `x`. */
    const gear = (o: { x: number; h: number; base: number; z: number; fx: number; fh: number; size: number; spin: number; angle: number; arrive: number; delay: number; life: number }) => {
      for (const back of [1, 0]) {
        const shift = back * 0.09 * o.size;
        kit.glyph({
          shape: "machine", x: o.fx + shift, y: o.base + (o.fh - shift) * UP_Y, z: o.z + (o.fh - shift) * UP_Z - back * 0.03, move: "fly", tx: o.x + shift, ty: o.base + (o.h - shift) * UP_Y, tz: o.z + (o.h - shift) * UP_Z - back * 0.03, arrive: o.arrive, ease: 1.7,
          size: o.size, angle: o.angle, spin: o.spin, tint: back ? BRASS_DEEP : color.main, light: back ? BRASS_DEEP : color.light, delay: o.delay, life: o.life, in: 0.1, out: 0.42,
        });
      }
    };
    // Địch ở phía xa thì dạt máy sang bên để khỏi che mất nó.
    const mx = x - flip * (0.35 + 1.25 * Math.max(0, -dirZ)) * g;
    const mz = z - 0.2;
    gear({ x: mx, h: 1.75 * g, base: y, z: mz, fx: mx, fh: 0.2 * g, size: 1.4 * g, spin: flip * turn * 0.5, angle: 0, arrive: 0.16, delay: 0.16, life: 1.5 });
    for (const [i, aim] of [...aims.entries()].sort((a, b) => a[1].z - b[1].z)) {
      const hit = 0.62 + i * 0.1;
      const size = (0.9 - i * 0.07) * g;
      const az = aim.z + 0.45;
      // Xích truyền lực từ máy chính.
      kit.path({ x: mx + flip * 0.9 * g, y: y + 1.5 * g, z: mz - 0.4, tx: aim.x, ty: aim.y + 1.1 * g, tz: aim.z, arch: 0.35 * g, width: 0.14 * g, style: "chain", tint: color.main, light: color.light, thinTail: 0.03, thinHead: 0.03, draw: 0.2, tail: 1, ease: 1.1, delay: hit - 0.3, life: 1.05, out: 0.3 });
      // Hai bánh ập từ hai bên, khớp răng đúng giữa đạo địch rồi nghiến thêm nửa giây.
      const gap = size * 0.865;
      for (const side of [-1, 1]) {
        gear({ x: aim.x + side * gap, h: 0.95 * g, base: aim.y, z: az, fx: aim.x + side * (gap + 1.5 * g), fh: 0.35 * g, size, spin: side * flip * turn, angle: side > 0 ? Math.PI / 12 : 0, arrive: 0.2, delay: hit - 0.2, life: 0.76 });
      }
      const sy = aim.y + 0.95 * g * UP_Y;
      const sz = az + 0.95 * g * UP_Z + 0.25;
      kit.glyph({ shape: "burst", x: aim.x, y: sy, z: sz, size: 0.4 * g, angle: i, tint: RIVET, light: FX_COLOR.white, glow: 1.2, delay: hit, life: 0.2, in: 0.03, out: 0.1, vanish: "shrink" });
      for (let k = 0; k < count(9); k++) {
        kit.glyph({ shape: "spark", face: "along", x: aim.x, y: sy, z: sz, vx: between(-3, 3), vy: between(1.5, 4.4), vz: between(-0.4, 1.8), gravity: -8, size: between(0.13, 0.22) * g, wide: 0.45, tint: k % 2 ? RIVET : FX_COLOR.ember, light: FX_COLOR.white, delay: hit + (k % 3) * 0.1, life: between(0.35, 0.6), out: 0.15, vanish: "shrink" });
      }
      for (let k = 0; k < count(3); k++) kit.glyph({ shape: "gear", face: "tumble", x: aim.x, y: sy, z: sz, vx: between(-2.4, 2.4), vy: between(2.6, 4), vz: between(0, 1.6), gravity: -8, floor: aim.y + 0.07, spin: 7, size: between(0.13, 0.2) * g, tint: color.main, light: color.light, delay: hit + 0.02, life: 1.2, out: 0.4 });
      kit.glyph({ shape: "crack", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.25 * g, angle: i, tint: FX_COLOR.earth, light: color.light, appear: "spread", delay: hit, life: 1.7, in: 0.15, out: 0.8 });
    }
    for (let k = 0; k < count(8); k++) kit.particles.puff({ x: mx + between(-1.2, 1.2) * g, y: y + 0.08, z: mz + between(0, 0.6), vx: between(-1.4, 1.4), vy: between(0.5, 1.1), vz: between(0, 1), size: between(0.12, 0.2) * g, grow: 2, drag: 2, life: 1, tint: FX_COLOR.dust, delay: 0.18 + k * 0.012 });
  },
};

/** Cơ Thanh Ly: tám cửa đá rơi xuống lần lượt quanh địch, cửa ra duy nhất đóng sập đúng lúc chạm, xích căng qua tâm trận. */
const tamCua: SignatureFx = {
  impact: 0.62,
  play({ kit, dirX, aims, color, grow: g, count, between }) {
    for (const aim of aims) {
      const r = Math.max(aim.radius * 1.3, 1.55 * g);
      kit.glyph({ shape: "bagua", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: r * 1.5, tint: JADE_STONE, light: JADE_LIGHT, appear: "turn", spin: 0.2, delay: 0.16, life: 2.4, in: 0.3, out: 0.7 });
      // Cửa cuối cùng là lối ra, màu đồng: đặt phía người xem, lệch về bên Cơ Thanh Ly để lúc sập xuống ai cũng thấy.
      const exit = Math.PI / 2 + (dirX < 0 ? -1 : 1) * (Math.PI / 8);
      const size = r * 0.43;
      const gates = Array.from({ length: 8 }, (_, i) => ({ i, a: exit + ((i + 1) / 8) * TAU })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
      for (const { i, a } of gates) {
        const last = i === 7;
        const land = last ? 0.62 : 0.3 + i * 0.036;
        const gx = aim.x + Math.cos(a) * r;
        const gz = aim.z + Math.sin(a) * r;
        // Bốn cửa phía người xem thấp hẳn để không che mặt hai chủ tướng. Cửa đồng sập xuống cỡ lớn, nửa giây sau còn lại cửa thấp.
        const tall = size * (Math.sin(a) > 0.3 ? 0.55 : 1);
        const gate = { shape: "stonegate", face: "wall", angle: facing(a), wide: 0.86, tint: last ? color.main : Math.sin(a) > 0.4 ? JADE_STONE : JADE_DEEP, light: last ? color.light : JADE_LIGHT, x: gx, z: gz } as const;
        const drop = last ? size : tall;
        kit.glyph({ ...gate, size: drop, y: aim.y + drop * 0.96 + 2.4 * g, move: "fly", tx: gx, ty: aim.y + drop * 0.96, tz: gz, arrive: 0.11, ease: 2, appear: "none", delay: land - 0.11, life: last ? 0.58 : 2.3 - land, out: last ? 0.16 : 0.5 });
        if (last) kit.glyph({ ...gate, size: tall, y: aim.y + tall * 0.96, appear: "none", delay: land + 0.3, life: 2 - land, out: 0.5 });
        kit.particles.puff({ x: gx, y: aim.y + 0.07, z: gz, vx: Math.cos(a) * 1.6, vy: 0.6, vz: Math.sin(a) * 1.6, size: 0.14 * g, grow: 2, drag: 2.4, life: 0.8, tint: FX_COLOR.dust, delay: land });
      }
      // Xích khóa bốn cặp cửa đối nhau, gặp nhau ở tâm trận.
      for (let i = 0; i < 4; i++) {
        const a = exit + (i / 8) * TAU;
        const h = aim.y + (0.62 + i * 0.05) * g;
        kit.path({ x: aim.x + Math.cos(a) * r, y: h, z: aim.z + Math.sin(a) * r, tx: aim.x - Math.cos(a) * r, ty: h, tz: aim.z - Math.sin(a) * r, arch: -0.08 * g, width: 0.085 * g, style: "chain", tint: color.main, light: color.light, thinTail: 0.02, thinHead: 0.02, draw: 0.13, tail: 1, ease: 1, delay: 0.64 + i * 0.03, life: 1.5, out: 0.4 });
      }
      kit.arc({ x: aim.x, y: aim.y + size * 1.02, z: aim.z, radius: r, from: exit, sweep: TAU, width: 0.06 * g, facing: "upright", tint: color.main, light: color.light, thinTail: 0.02, thinHead: 0.02, draw: 0.16, tail: 1, delay: 0.62, life: 1.5, out: 0.45 });
      kit.shell({ shape: "wave", x: aim.x, y: aim.y, z: aim.z, radius: r * 1.6, height: 0.5 * g, from: 0.6, tint: JADE_STONE, light: JADE_LIGHT, delay: 0.62, life: 0.6 });
      for (let i = 0; i < count(8); i++) {
        const a = between(0, TAU);
        kit.solid({ shape: "rock", x: aim.x + Math.cos(a) * r, y: aim.y + 0.1, z: aim.z + Math.sin(a) * r, vx: Math.cos(a) * 1.5, vy: between(2, 3.2), vz: Math.sin(a) * 1.5, gravity: -9, floor: aim.y, spin: 8, size: between(0.06, 0.11) * g, tint: JADE_STONE, light: JADE_LIGHT, glow: 0.4, delay: 0.34 + i * 0.035, life: 0.9 });
      }
    }
  },
};

/** Lỗ Đại Chùy: vồ gỗ khổng lồ nện một phát, tám đoạn tường sắt bật lên khép thành vành đai quanh quân mình. */
const tuongSat: SignatureFx = {
  impact: 0.5,
  play({ kit, x, y, z, body, dirX, dirZ, color, grow: g, count, between }) {
    const flip = dirX < 0 ? -1 : 1;
    const r = body.radius * 1.2 + 0.1 * g;
    // Chủ tướng đứng trước quân thì vòng tường chừa khoang ấy làm cổng cho anh ta giữ, khoang nào che mặt chủ tướng địch (đứng cách một ô) cũng bỏ.
    // Nhìn xa anh ta đứng giữa quân thì tường kín.
    const gate = Math.hypot(x - body.x, z - body.z) > 0.6;
    const from = gate ? Math.atan2(z - body.z, x - body.x) : Math.atan2(dirZ, dirX);
    const size = 0.64 * g;
    const wide = (r * Math.tan(Math.PI / 8) * 1.04) / 1.5 / size;
    const veils = (a: number) => {
      const dz = z + dirZ - body.z - Math.sin(a) * r;
      return Math.abs(x + dirX - body.x - Math.cos(a) * r) < 0.25 + r * 0.41 * Math.abs(Math.sin(a)) && dz > -1.1 && dz < 0.75 + r * 0.41 * Math.abs(Math.cos(a));
    };
    const panels = Array.from({ length: 8 }, (_, i) => ({ step: Math.min(i, 8 - i), a: from + (i / 8) * TAU })).filter(({ step, a }) => !gate || (step > 0 && !veils(a))).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    for (const { step, a } of panels) {
      const wx = body.x + Math.cos(a) * r;
      const wz = body.z + Math.sin(a) * r;
      const rise = 0.43 + step * 0.028;
      kit.glyph({ shape: "rampart", face: "wall", angle: facing(a), x: wx, y: body.y - size * 0.95, z: wz, move: "fly", tx: wx, ty: body.y + size * 0.97, tz: wz, arrive: 0.1, ease: 0.6, size, wide, tint: Math.abs(Math.cos(a)) > 0.8 ? IRON_DEEP : IRON, light: RIVET, appear: "wipe", delay: rise, life: 2.25 - rise, in: 0.09, out: 0.45 });
      for (let k = 0; k < 2; k++) kit.particles.puff({ x: wx + between(-0.4, 0.4) * g, y: body.y + 0.07, z: wz + between(-0.2, 0.2) * g, vx: Math.cos(a) * between(1.2, 2.2), vy: between(0.5, 0.9), vz: Math.sin(a) * between(1.2, 2.2), size: between(0.12, 0.18) * g, grow: 2, drag: 2.3, life: 0.9, tint: FX_COLOR.dust, delay: rise + 0.03 });
    }
    // Ánh đồng chạy một vòng trên mặt thành khi tường khép.
    kit.arc({ x: body.x, y: body.y + size * 1.25, z: body.z, radius: r * 1.06, from: from + Math.PI, sweep: TAU, width: 0.13 * g, facing: "upright", style: "ray", tint: color.main, light: FX_COLOR.white, draw: 0.34, tail: 0.3, delay: 0.56, life: 0.5, out: 0.12 });
    kit.shell({ shape: "wave", x: body.x, y: body.y, z: body.z, radius: r * 1.65, height: 0.6 * g, from: 0.55, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.5, delay: 0.47, life: 0.7 });

    // Vồ: giơ cao, quật xuống trước mặt chủ tướng.
    const hx = x + flip * 0.1 * g;
    const top = 2.5 * g;
    const low = 1.15 * g;
    const at = (h: number) => ({ y: y + h * UP_Y, z: z + 0.5 + h * UP_Z });
    const maul = { shape: "hammer", wide: flip * 1.1, size: 1.3 * g, tint: OAK, light: RIVET } as const;
    const back = hx - flip * 0.5 * g;
    const down = hx + flip * 0.3 * g;
    kit.glyph({ ...maul, x: back, ...at(top), angle: -flip * 0.7, spin: -flip * 1.2, delay: 0.1, life: 0.22, in: 0.14, out: 0 });
    kit.glyph({ ...maul, x: back, ...at(top), move: "fly", tx: down, ty: at(low).y, tz: at(low).z, arrive: 0.11, ease: 1.8, angle: -flip * 0.96, spin: (flip * 2.71) / 0.11, appear: "none", delay: 0.32, life: 0.11, out: 0 });
    kit.glyph({ ...maul, x: down, ...at(low), angle: flip * 1.75, appear: "none", delay: 0.43, life: 0.48, out: 0.24 });
    kit.arc({ x: hx - flip * 0.4 * g, ...at(low + 0.2 * g), nx: 0, ny: -UP_Z, nz: UP_Y, radius: 1.75 * g, from: -Math.PI / 2 - flip * 0.5, sweep: flip * 1.9, width: 0.34 * g, facing: "plane", tint: color.main, light: color.light, draw: 0.12, tail: 0.85, delay: 0.33, life: 0.36, out: 0.2 });
    const px = down + flip * 1.1 * g;
    kit.glyph({ shape: "crack", face: "ground", x: px, y: y + 0.05, z: z + 0.2, size: 0.85 * g, tint: FX_COLOR.earth, light: color.light, appear: "spread", delay: 0.42, life: 1.9, in: 0.14, out: 0.8 });
    kit.glyph({ shape: "burst", x: px, y: y + 0.35 * g, z: z + 0.5, size: 0.62 * g, tint: RIVET, light: FX_COLOR.white, glow: 1.2, delay: 0.42, life: 0.22, in: 0.04, out: 0.12, vanish: "burn" });
    for (let i = 0; i < count(8); i++) {
      const a = between(0, TAU);
      kit.solid({ shape: "rock", x: px, y: y + 0.15, z: z + 0.4, vx: Math.cos(a) * between(1, 2.8), vy: between(2.4, 4), vz: Math.sin(a) * between(1, 2.4), gravity: -9, floor: y, spin: 8, size: between(0.07, 0.13) * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay: 0.43, life: 0.9 });
    }
  },
};

export const macGia: Partial<Record<HeroId, SignatureFx>> = { mac_dien: thanCo, co_thanh_ly: tamCua, lo_dai_chuy: tuongSat };
