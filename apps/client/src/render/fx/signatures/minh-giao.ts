import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const NIGHT = new Color("#2b1c22");
const DUSK = new Color("#6a2a2c");
const CRIMSON = new Color("#e02a1a");
const ROSE = new Color("#ff6a4a");
const GLEAM = new Color("#ffc39a");
const LACQUER = new Color("#86502e");
const BRASS = new Color("#ffcf74");
const WOOD = new Color("#a8642e");
const SCORCH = new Color("#6a1710");
const ROSEWOOD = new Color("#bb432b");
const IVORY = new Color("#ffe6b4");
const ROSE_SMOKE = new Color("#e8698a");
const BLUSH = new Color("#ffd9dc");
const BLADE = new Color("#747d88");
const COIN = new Color("#e2a63a");

/** Camera luôn nhìn từ phía +z xuống, nghiêng chừng này: đi lên một đoạn trên màn hình là cao lên và lùi ra xa. */
const UP_Y = 0.74;
const UP_Z = -0.67;
const TAU = Math.PI * 2;

/** Dạ Vô Nguyệt: trăng máu hiện giữa nền đêm, lưỡi trăng quét qua địch, rồi chỉ đỏ kéo khí từ địch về trăng. */
const trangMau: SignatureFx = {
  impact: 0.6,
  play({ kit, x, y, z, dirX, dirZ, aims, healed, color, grow: g, count, between, calm }) {
    const flip = dirX < 0 ? -1 : 1;
    const up = 2.35 * g;
    const mx = x - flip * 0.45 * g;
    const my = y + up * UP_Y;
    const mz = z + up * UP_Z;
    // Một nét mực mảnh khép vành trăng khuyết thành vầng trọn.
    kit.arc({ x: mx, y: my, z: mz - 0.06, nx: 0, ny: -UP_Z, nz: UP_Y, radius: 1.4 * g, from: Math.PI / 2 - flip * 2.3, sweep: -flip * 4.4, width: 0.075 * g, style: "ink", facing: "plane", thinTail: 0.3, thinHead: 0.5, tint: NIGHT, light: DUSK, draw: 0.3, tail: 1, delay: 0.14, life: 1.1, out: 0.28 });
    const moon = { shape: "crescent", wide: flip, x: mx, y: my, z: mz, tint: CRIMSON, light: GLEAM } as const;
    kit.glyph({ ...moon, size: 1.5 * g, angle: -flip * 0.75, spin: calm ? 0 : flip * 0.25, delay: 0.18, life: 1.09, in: 0.18, out: 0.27, vanish: "burn" });
    for (const [side, up2, s, late] of [[-0.95, -0.95, 0.36, 0], [0.75, -1.1, 0.26, 0.05], [1.05, 0.55, 0.22, 0.1]] as const) {
      kit.glyph({ shape: "cloud", x: mx + side * g, y: my + up2 * g * UP_Y, z: mz + up2 * g * UP_Z + 0.1, vx: calm ? 0 : side * 0.16, size: s * g, tint: NIGHT, light: DUSK, delay: 0.24 + late, life: 1.02 - late, in: 0.2, out: 0.3 });
    }

    for (const aim of aims) {
      // Lưỡi trăng bổ xuống rồi quét ngang qua hàng quân.
      kit.glyph({ shape: "crescent", wide: -flip, x: mx, y: my, z: mz, move: "fly", tx: aim.x + dirX * 1.1 * g, ty: aim.y + 0.55 * g, tz: aim.z + dirZ * 1.1 * g + 0.3, arrive: 0.24, ease: 1.5, size: 1.05 * g, angle: flip * 1.1, spin: calm ? 0 : -flip * 4, tint: CRIMSON, light: GLEAM, appear: "none", delay: 0.4, life: 0.42, out: 0.2 });
      const from = Math.atan2(dirZ, dirX);
      const reach = Math.hypot(aim.x - x, aim.z - z);
      for (const [i, r] of [0.35, -0.05].entries()) {
        kit.arc({ x, y: y + (0.42 - i * 0.1) * g, z, radius: reach + r * g, from: from - flip * 1.5, sweep: flip * 3, width: (0.5 - i * 0.26) * g, facing: "plane", thinTail: 0.55, thinHead: 0.45, tint: i ? color.accent : CRIMSON, light: i ? CRIMSON : GLEAM, draw: 0.16, tail: 1, ease: 0.8, delay: 0.5 + i * 0.03, life: 0.62, out: 0.36 });
      }
      const n = count(9);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.3;
        const sx = aim.x + Math.cos(a) * 0.95 * g;
        const sz = aim.z + Math.sin(a) * 0.8 * g;
        const delay = 0.62 + i * 0.022;
        kit.path({ x: sx, y: aim.y + 0.35 * g, z: sz, tx: mx - flip * 0.35 * g, ty: my - 0.3 * g, tz: mz + 0.05, arch: between(0.1, 0.55) * g, sway: between(-0.35, 0.35) * g, waves: 0.8, phase: a, width: 0.042 * g, style: "ray", tint: CRIMSON, light: ROSE, draw: 0.24, tail: 1, ease: 0.8, thinTail: 0.3, thinHead: 0.2, delay, life: 1.28 - delay, out: 0.3 });
        if (i % 2 === 0) kit.glyph({ shape: "drop", x: sx, y: aim.y + 0.35 * g, z: sz, move: "fly", tx: mx + flip * 0.1 * g, ty: my, tz: mz + 0.08, arch: 0.3 * g, arrive: 0.26, ease: 1.3, size: 0.13 * g, tint: CRIMSON, light: GLEAM, delay: delay + 0.05, life: 0.28, out: 0.08, vanish: "shrink" });
      }
    }
    // Trăng no khí, sáng bừng một nhịp rồi trả quân về.
    kit.glyph({ ...moon, z: mz + 0.02, size: 1.53 * g, grow: 1.1, angle: -flip * 0.54, light: FX_COLOR.white, glow: 1.15, appear: "fade", delay: 0.86, life: 0.36, in: 0.08, out: 0.24, vanish: "fade" });
    for (const spot of healed) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.5;
        kit.path({ x: mx - flip * 0.4 * g, y: my - 0.6 * g, z: mz + 0.1, tx: spot.x + Math.cos(a) * 0.6 * g, ty: spot.y + 0.1, tz: spot.z + Math.sin(a) * 0.5 * g, sway: (i - 1) * 0.45 * g, waves: 0.7, phase: a, width: 0.11 * g, style: "silk", tint: CRIMSON, light: ROSE, draw: 0.26, tail: 0.8, ease: 1.3, delay: 0.86 + i * 0.04, life: 0.6, out: 0.28 });
      }
      kit.glyph({ shape: "enso", face: "ground", x: spot.x, y: spot.y + 0.05, z: spot.z, size: 1.7 * g, tint: CRIMSON, light: GLEAM, appear: "turn", delay: 1.02, life: 1, in: 0.25, out: 0.5 });
    }
  },
};

/** Lệ Hàn Giang: cổng thành hiện ra chắn trước địch, bàn tay giáp đỏ khổng lồ đẩy tới, hai cánh cổng văng làm nhiều mảnh. */
const huyetThu: SignatureFx = {
  impact: 0.56,
  play({ kit, x, y, z, dirX, dirZ, aims, color, grow: g, count, between, calm }) {
    const flip = dirX < 0 ? -1 : 1;
    const hit = 0.56;
    for (const aim of aims) {
      const at = (h: number) => ({ y: aim.y + h * UP_Y, z: aim.z + 0.35 + h * UP_Z });
      const leaf = 1.06 * g;
      const gate = at(1.02 * g);
      const gx = aim.x + dirX * 0.15;
      for (const side of [-1, 1]) {
        const door = { shape: "door", wide: -side, size: leaf, x: gx + side * 0.5 * leaf, y: gate.y, z: gate.z, tint: LACQUER, light: BRASS } as const;
        kit.glyph({ ...door, appear: "wipe", delay: 0.28, life: hit - 0.28, in: 0.1, out: 0 });
        // Cánh cổng bật khỏi bản lề, quay tít về phía sau.
        kit.glyph({ ...door, vx: dirX * 2.6 + side * 1.9, vy: 3.6, vz: dirZ * 2.6 - 1.2, gravity: -9, drag: 0.5, floor: aim.y + 0.25, spin: side * (calm ? 1.5 : 6.5), appear: "none", delay: hit, life: 0.9, out: 0.4 });
      }
      for (let i = 0; i < count(9); i++) {
        const a = between(-1.2, 1.2);
        kit.glyph({ shape: "plank", x: gx + between(-0.7, 0.7) * g, y: aim.y + between(0.3, 1.2) * g, z: gate.z + 0.3, vx: dirX * between(1.5, 4.5) + Math.sin(a) * 2.4, vy: between(2.2, 4.8), vz: dirZ * between(1, 3) + Math.cos(a) * 1.4, gravity: -9, drag: 0.5, floor: aim.y + 0.08, angle: between(0, 6), spin: between(5, 11) * (i % 2 ? 1 : -1), size: between(0.22, 0.4) * g, tint: i % 3 ? LACQUER : WOOD, light: i % 3 ? BRASS : GLEAM, appear: "none", delay: hit, life: between(0.9, 1.3), out: 0.4 });
      }

      // Bàn tay: hiện ra, thu về lấy đà, rồi đẩy thẳng tới.
      const up = 1.35 * g;
      const hand = { shape: "gauntlet", wide: flip, size: 1.12 * g, tint: CRIMSON, light: BRASS } as const;
      const by = y + up * UP_Y;
      const bz = z - dirZ * 0.1 * g + 0.3 + up * UP_Z;
      const px = x - dirX * 0.85 * g;
      const pz = bz - dirZ * 0.75 * g;
      const palm = at(1.0 * g);
      kit.glyph({ ...hand, x: x - dirX * 0.1 * g, y: by, z: bz, move: "fly", tx: px, ty: by, tz: pz, arrive: 0.26, ease: 0.5, angle: -flip * 0.12, delay: 0.14, life: 0.28, in: 0.14, out: 0 });
      for (let i = 0; i < 4; i++) {
        const h = (i - 1.5) * 0.42 * g;
        kit.path({ x: px - dirX * 0.4 * g, y: by + h * UP_Y, z: pz + h * UP_Z, tx: aim.x, ty: palm.y + h * 1.2 * UP_Y, tz: palm.z + h * 1.2 * UP_Z, width: (i % 2 ? 0.2 : 0.3) * g, tint: i % 2 ? color.accent : CRIMSON, light: i % 2 ? CRIMSON : BRASS, draw: 0.13, tail: 0.85, ease: 1.6, thinHead: 0.1, delay: 0.43, life: 0.46, out: 0.28 });
      }
      kit.glyph({ ...hand, x: px, y: by, z: pz, move: "fly", tx: aim.x, ty: palm.y, tz: palm.z + 0.3, arrive: hit - 0.42, ease: 1.9, grow: 1.5, angle: flip * 0.1, appear: "none", delay: 0.42, life: 0.5, out: 0.32, vanish: "burn" });
      // Dấu tay hằn xuống đất.
      kit.glyph({ shape: "gauntlet", face: "ground", wide: flip, x: aim.x, y: aim.y + 0.05, z: aim.z + 0.1, size: 1.75 * g, angle: flip * 0.5, tint: SCORCH, light: CRIMSON, alpha: 0.85, appear: "spread", delay: hit, life: 1.9, in: 0.1, out: 0.8, vanish: "burn" });
      kit.shell({ shape: "wave", x: aim.x, y: aim.y, z: aim.z, radius: 2.4 * g, height: 0.7 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.5, delay: hit, life: 0.6 });
    }
  },
};

/** Hồng Yên: tỳ bà khổng lồ gảy một khúc, dây đàn bay ra quấn lấy địch, khói hồng xoáy tròn làm nó quên mất định tung chiêu gì. */
const khucMeHon: SignatureFx = {
  impact: 0.58,
  play({ kit, x, y, z, dirX, dirZ, aims, grow: g, count, between, calm }) {
    const flip = dirX < 0 ? -1 : 1;
    const up = 1.95 * g;
    // Địch ở phía xa thì dạt đàn sang bên để khỏi che mất nó.
    const px = x - flip * (0.45 + 1.15 * Math.max(0, -dirZ)) * g;
    const py = y + up * UP_Y;
    const pz = z + up * UP_Z;
    for (const aim of aims) {
      const w = Math.max(aim.radius * 0.8, g * 0.92);
      kit.glyph({ shape: "swirl", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 2.2 * w, tint: ROSE_SMOKE, light: BLUSH, appear: "spread", spin: flip * (calm ? 0.5 : 2.6), delay: 0.5, life: 1.9, in: 0.3, out: 0.7 });
      // Khói hồng bò theo tiếng đàn.
      for (let i = 0; i < 2; i++) {
        kit.path({ x: px + flip * 0.4 * g, y: py - 0.3 * g, z: pz + 0.3, tx: aim.x + flip * 0.8 * w, ty: aim.y + 0.5 * g, tz: aim.z + (i ? 0.5 : -0.5) * w, arch: (0.7 - i * 0.5) * g, sway: (i ? -1 : 1) * 0.45 * g, waves: 0.9, phase: i * 2, width: (0.26 - i * 0.06) * g, style: "ink", tint: ROSE_SMOKE, light: BLUSH, draw: 0.22, tail: 0.85, ease: 0.9, delay: 0.4 + i * 0.04, life: 0.8, out: 0.4 });
      }
    }
    // Sóng âm dội ra từ mặt đàn.
    for (let i = 0; i < 2; i++) kit.glyph({ shape: "ripple", x: px, y: py - 0.35 * g, z: pz - 0.1, size: (1.2 + i * 0.45) * g, grow: 1.45, angle: i * 2, tint: ROSE_SMOKE, light: BLUSH, appear: "spread", delay: 0.42 + i * 0.07, life: 0.55, in: 0.14, out: 0.3 });
    // Đàn: hiện ra, ngả một nhịp lúc gảy, rồi ngân.
    const lute = { shape: "pipa", x: px, y: py, z: pz, size: 1.32 * g, wide: flip, tint: ROSEWOOD, light: IVORY } as const;
    kit.glyph({ ...lute, angle: -flip * 0.1, delay: 0.14, life: 0.24, in: 0.15, out: 0 });
    kit.glyph({ ...lute, angle: -flip * 0.1, spin: flip * 4.2, appear: "none", delay: 0.38, life: 0.1, out: 0 });
    kit.glyph({ ...lute, angle: flip * 0.32, spin: calm ? 0 : -flip * 0.14, appear: "none", delay: 0.48, life: 1.35, out: 0.45 });
    for (const aim of aims) {
      const w = Math.max(aim.radius * 0.8, g * 0.92);
      // Bốn dây đàn căng thẳng từ mặt đàn tới phía xa của đạo địch, rồi mỗi dây quấn hơn một vòng.
      for (let i = 0; i < 4; i++) {
        const h = (0.16 + i * 0.27) * g;
        const r = (1.5 - Math.abs(i - 1.2) * 0.12) * w;
        const a = Math.PI / 2 - flip * (0.35 + i * 0.75);
        kit.path({ x: px + flip * (0.12 + i * 0.1) * g, y: py - (0.1 + i * 0.08) * g, z: pz + 0.2, tx: aim.x + Math.cos(a) * r, ty: aim.y + h, tz: aim.z + Math.sin(a) * r, arch: 0.15 * g, sway: (i % 2 ? 1 : -1) * 0.06 * g, waves: 4, width: 0.055 * g, style: "ray", tint: i % 2 ? CRIMSON : BRASS, light: IVORY, thinTail: 0.05, thinHead: 0.05, draw: 0.13, tail: 1, ease: 1.2, delay: 0.43 + i * 0.02, life: 1.2 - i * 0.02, out: 0.35 });
        kit.arc({ x: aim.x, y: aim.y + h, z: aim.z, radius: r, radiusEnd: r * 0.84, from: a, sweep: flip * (i % 2 ? 1 : -1) * TAU * 1.6, rise: 0.06 * g, width: 0.06 * g, tint: i % 2 ? CRIMSON : BRASS, light: IVORY, thinTail: 0.05, thinHead: 0.1, draw: 0.26, tail: 1, ease: 0.9, delay: 0.55 + i * 0.03, life: 1.5, out: 0.45 });
      }
      // Vòng mê trên đầu và bướm lượn.
      const mind = 1.95 * g;
      kit.glyph({ shape: "swirl", x: aim.x, y: aim.y + mind * UP_Y, z: aim.z + mind * UP_Z, size: 0.7 * g, tint: ROSE_SMOKE, light: BLUSH, spin: flip * (calm ? 0.8 : 5), delay: 0.6, life: 1.4, in: 0.18, out: 0.5 });
      for (let i = 0; i < count(5); i++) {
        kit.glyph({ shape: i % 2 ? "plum" : "butterfly", x: aim.x, y: aim.y + between(0.5, 1) * g, z: aim.z, move: "orbit", radius: 1.1 * w, radiusEnd: between(1.5, 2) * w, speed: flip * (calm ? 0.6 : between(1.6, 2.6)), rise: between(0.3, 0.9) * g, angle: i * 1.3, size: between(0.17, 0.24) * g, tint: ROSE_SMOKE, light: IVORY, delay: 0.6 + i * 0.05, life: 1.6, out: 0.5 });
      }
    }
  },
};

/** Đồ Tam Đao: đao thứ nhất chào hỏi, đao thứ hai hỏi giá, đao thứ ba lấy hàng. Ba đao bổ xuống theo ba hướng, tiền văng ra rồi bay cả về tay hắn. */
const baDao: SignatureFx = {
  impact: 0.68,
  play({ kit, x, y, z, dirX, aims, grow: g, count, between, calm }) {
    const flip = dirX < 0 ? -1 : 1;
    for (const aim of aims) {
      const at = (side: number, h: number, near = 0) => ({ x: aim.x + side, y: aim.y + h * UP_Y, z: aim.z + 0.3 + near + h * UP_Z });
      // [lúc chạm, cỡ, nghiêng: cán ngả về phía nào, lệch chân]
      const cuts = [[0.38, 1.02, -0.78, -0.4], [0.53, 1.14, 0.78, 0.45], [0.68, 1.72, 0.07, 0.24]] as const;
      for (const [i, [hit, scale, tilt, foot]] of cuts.entries()) {
        const size = scale * g;
        const heavy = i === 2;
        const lean = flip * tilt;
        /** Mũi chúc xuống: cán ngả sang `lean` nên mũi quay 180 độ cộng chừng ấy. */
        const stuck = Math.PI + lean;
        const near = i * 0.12;
        const rest = at(flip * foot * g + Math.sin(lean) * size * 0.72, Math.cos(lean) * size * 0.78, near);
        const high = at(flip * foot * g + Math.sin(lean) * (size * 0.72 + 1.5 * g), Math.cos(lean) * size * 0.78 + (heavy ? 1.5 : 1.25) * g, near);
        const blade = { shape: "ringsaber", size, wide: i === 1 ? -flip : flip, tint: BLADE, light: IVORY } as const;
        const swing = (i === 1 ? 1 : -1) * flip * (calm ? 0.25 : 0.85);
        const fall = heavy ? 0.1 : 0.08;
        const raise = heavy ? 0.24 : 0.14;
        kit.glyph({ ...blade, ...high, angle: stuck + swing, delay: hit - fall - raise, life: raise, in: raise * 0.7, out: 0 });
        kit.glyph({ ...blade, ...high, move: "fly", tx: rest.x, ty: rest.y, tz: rest.z, arrive: fall, ease: 1.9, angle: stuck + swing, spin: -swing / fall, appear: "none", delay: hit - fall, life: fall, out: 0 });
        kit.glyph({ ...blade, ...rest, angle: stuck, appear: "none", delay: hit, life: heavy ? 0.56 : 0.47, out: 0.27 });

        // Vệt chém: một nét đỏ dày, nhát thứ ba thêm nét sáng ở giữa.
        const top = at(flip * foot * g + Math.sin(lean) * 3 * g, Math.cos(lean) * (heavy ? 3.1 : 2.6) * g, -0.1);
        const end = at(flip * foot * g - Math.sin(lean) * 0.5 * g, 0.02, -0.1);
        for (const [w, tint, light] of heavy ? [[0.62, CRIMSON, BRASS], [0.24, BRASS, FX_COLOR.white]] as const : [[0.34, CRIMSON, ROSE]] as const) {
          kit.path({ ...top, tx: end.x, ty: end.y, tz: end.z, sway: swing * 0.35 * g, waves: 0.5, width: w * g, tint, light, draw: fall + 0.01, ease: 1.5, tail: 0.95, thinTail: 0.75, thinHead: 0.1, delay: hit - fall, life: heavy ? 0.5 : 0.36, out: 0.24 });
        }
        for (let k = 0; k < count(heavy ? 7 : 3); k++) {
          const a = between(-1.3, 1.3);
          kit.glyph({ shape: "spark", face: "along", ...at(flip * foot * g, 0.15 * g, 0.2), vx: Math.sin(a) * between(2, 4), vy: between(1.6, 3.6), vz: Math.cos(a) * between(0.4, 1.8), gravity: -8, size: between(0.13, 0.22) * g, wide: 0.45, tint: BRASS, light: FX_COLOR.white, delay: hit, life: between(0.3, 0.5), out: 0.14, vanish: "shrink" });
        }
      }
      kit.glyph({ shape: "crack", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z + 0.3, size: 1.05 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, appear: "spread", delay: 0.68, life: 1.5, in: 0.12, out: 0.7 });
      kit.shell({ shape: "wave", x: aim.x, y: aim.y, z: aim.z + 0.2, radius: 2.2 * g, height: 0.6 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.5, delay: 0.68, life: 0.55 });

      // Lấy hàng: tiền văng lên khỏi đám quân rồi nối nhau bay về.
      const n = Math.max(5, count(12));
      for (let i = 0; i < n; i++) {
        const sx = aim.x + between(-0.9, 0.9) * g;
        const sz = aim.z + between(-0.4, 0.5) * g;
        const delay = 0.7 + i * 0.03;
        kit.glyph({ shape: "coin", x: sx, y: aim.y + 0.3 * g, z: sz, move: "fly", tx: x + between(-0.15, 0.15) * g, ty: y + 0.85 * g, tz: z + 0.25, arch: between(1.1, 2) * g, arrive: 0.5, ease: 1.1, size: between(0.15, 0.22) * g, spin: calm ? 0 : between(-5, 5), tint: COIN, light: IVORY, delay, life: 0.53, in: 0.06, out: 0.06, vanish: "shrink" });
      }
    }
  },
};

export const minhGiao: Partial<Record<HeroId, SignatureFx>> = { da_vo_nguyet: trangMau, le_han_giang: huyetThu, hong_yen: khucMeHon, do_tam_dao: baDao };
