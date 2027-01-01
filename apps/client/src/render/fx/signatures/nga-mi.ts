import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const TAU = Math.PI * 2;
const ICE = new Color("#58b7e6");
const ICE_LIGHT = new Color("#f2fcff");
const FROST = new Color("#bfe9f8");

/**
 * Hàn Bích Vân, Sương Giá Kiếm: gai băng chạy dọc đất theo mũi kiếm, tới đích thì cả vòng tinh thể băng dựng lên nhốt đạo địch,
 * một bông tuyết khổng lồ kết trên đất. Băng đứng lại một lúc lâu mới vỡ.
 */
const suongGiaKiem: SignatureFx = {
  impact: 0.58,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, count, between, rand, ground, calm }) {
    const hit = 0.58;
    for (const aim of aims) {
      const r = Math.max(1.05 * g, aim.radius);
      const far = Math.hypot(aim.x - x, aim.z - z);
      // Thanh kiếm phủ sương bổ chếch từ trên đầu chủ tướng, cắm giữa quân địch.
      const sword = { shape: "sword", face: "along", tint: ICE, light: ICE_LIGHT, size: (1.3 + 0.25 * power) * g } as const;
      const fromX = aim.x - dirX * 1.3 * g;
      const fromZ = aim.z - dirZ * 1.3 * g;
      kit.glyph({ ...sword, x: fromX, y: y + 3.9 * g, z: fromZ, move: "fly", tx: aim.x, ty: aim.y + 1.05 * g, tz: aim.z, arrive: 0.2, ease: 2.2, delay: hit - 0.22, life: 1.75, in: 0.08, out: 0.5 });
      kit.path({ x: fromX, y: y + 3.9 * g, z: fromZ, tx: aim.x, ty: aim.y + 0.5 * g, tz: aim.z, width: 0.3 * g, tint: ICE, light: ICE_LIGHT, draw: 0.2, ease: 2.2, tail: 0.8, thinHead: 0.1, delay: hit - 0.21, life: 0.5, out: 0.28 });
      // Gai băng chạy dọc đường tới đích, hai hàng so le.
      const run = Math.max(2, Math.round((far / g) * 2.6));
      for (let i = 0; i < run; i++) {
        const t = (i + 0.6) / (run + 0.6);
        const side = (i % 2 ? 1 : -1) * 0.24 * g;
        const px = x + (aim.x - x) * t - dirZ * side;
        const pz = z + (aim.z - z) * t + dirX * side;
        const size = (0.34 + 0.34 * t) * g;
        kit.solid({ shape: "shard", x: px, y: ground(px, pz) + size * 0.45, z: pz, vx: dirX * 0.012 - dirZ * Math.sign(side) * 0.006, vy: 0.02, vz: dirZ * 0.012 + dirX * Math.sign(side) * 0.006, size, wide: 0.55, tint: ICE, light: ICE_LIGHT, delay: 0.3 + t * (hit - 0.32), life: 0.95, in: 0.09, out: 0.4, vanish: "shrink" });
      }
      // Lồng băng: vòng tinh thể lớn nhỏ xen nhau, ngả ra ngoài.
      const spikes = 9;
      // Chừa phía chủ tướng mình đang đứng.
      const turn = Math.atan2(aim.z - z, aim.x - x);
      for (let i = 0; i < spikes; i++) {
        const a = turn + ((i - (spikes - 1) / 2) / spikes) * (TAU - 0.7) + (rand() - 0.5) * 0.2;
        const big = i % 2 === 0;
        const size = (big ? 0.92 : 0.6) * between(0.92, 1.1) * (0.35 * g + 0.65 * r);
        const px = aim.x + Math.cos(a) * r * (big ? 1 : 1.16);
        const pz = aim.z + Math.sin(a) * r * (big ? 1 : 1.16);
        kit.solid({ shape: "shard", x: px, y: ground(px, pz) + size * 0.42, z: pz, vx: Math.cos(a) * 0.01, vy: 0.022, vz: Math.sin(a) * 0.01, angle: rand() * 3, size, wide: 0.5, tint: big ? ICE : FROST, light: ICE_LIGHT, delay: hit - 0.07 + i * 0.008, life: 1.9 + rand() * 0.3, in: 0.1, out: 0.45, vanish: "shrink" });
      }
      kit.glyph({ shape: "snow", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: r * 1.55, tint: ICE, light: ICE_LIGHT, appear: "spread", angle: turn, spin: calm ? 0 : 0.05, delay: hit - 0.08, life: 2.2, in: 0.2, out: 0.8 });
      kit.shell({ shape: "wave", x: aim.x, y: aim.y, z: aim.z, radius: r * 1.9, height: 0.45 * g, tint: ICE, light: FROST, delay: hit, life: 0.6 });
      const n = count(10);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU;
        kit.glyph({ shape: i % 3 ? "snow" : "petal", face: i % 3 ? "camera" : "tumble", x: aim.x + Math.cos(a) * r, y: aim.y + between(0.3, 1.4) * g, z: aim.z + Math.sin(a) * r, vx: Math.cos(a) * 0.8, vy: between(0.1, 0.7), vz: Math.sin(a) * 0.8, gravity: -0.5, drag: 0.8, spin: between(-2, 2), size: between(0.1, 0.17) * g, tint: i % 3 ? ICE : color.main, light: ICE_LIGHT, delay: hit + rand() * 0.4, life: 1.4 });
        kit.particles.puff({ x: aim.x + Math.cos(a) * r, y: aim.y + 0.08, z: aim.z + Math.sin(a) * r, vx: Math.cos(a) * 1.1, vy: 0.25, vz: Math.sin(a) * 1.1, size: 0.08 * g, grow: 2, drag: 2, life: 0.8, tint: FROST, delay: hit + rand() * 0.25 });
      }
    }
  },
};

/** Hướng lên của màn hình, tính trong cảnh: dùng để xếp cánh hoa thành vòng tròn quay mặt về người xem. */
const UP_Y = 0.62;
const UP_Z = -0.79;
const PEACH = new Color("#f0618a");

/**
 * Liễu Như Sương, Phi Hoa Kiếm: cánh hoa bay tới trước, xoắn quanh đường đi của mũi kiếm;
 * kiếm xuyên qua thì một đóa đào năm cánh khổng lồ nở bung ngay chỗ trúng, rồi từng cánh rụng bay.
 */
const phiHoaKiem: SignatureFx = {
  impact: 0.56,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, count, between, calm }) {
    const hit = 0.56;
    const aim = aims[0]!;
    const h = aim.y + 0.8 * g;
    const sx = x - dirX * 0.9 * g;
    const sz = z - dirZ * 0.9 * g;
    // Hoa tới trước: một dòng cánh đào nối đuôi nhau trên dải lụa, không tản ra.
    const ride = { x: sx, y: y + 0.55 * g, z: sz, tx: aim.x, ty: h - 0.1 * g, tz: aim.z, arch: 0.75 * g } as const;
    kit.path({ ...ride, width: 0.12 * g, style: "silk", tint: color.main, light: color.light, draw: 0.24, tail: 0.9, thinTail: 0.5, delay: 0.24, life: 0.4, out: 0.12 });
    const n = count(9);
    for (let i = 0; i < n; i++) {
      // So le hai bên dải lụa, cánh sau nhỏ dần, hở nhau ra cho rõ từng cánh.
      const sideways = (i % 2 ? 1 : -1) * 0.12 * g;
      kit.glyph({ shape: "peach", face: "tumble", ...ride, y: ride.y + sideways, ty: ride.ty + sideways, move: "fly", arrive: 0.19, size: (0.29 - 0.009 * i) * g, spin: 3, angle: i * 0.9, tint: i % 2 ? PEACH : color.main, light: color.light, delay: 0.23 + i * 0.023, life: 0.21, in: 0.05, out: 0.03, vanish: "shrink" });
    }
    // Kiếm tới sau.
    const blade = (1.15 + 0.25 * power) * g;
    const from = { x: sx - dirX * 0.9 * g, y: y + 1.5 * g, z: sz - dirZ * 0.9 * g } as const;
    kit.glyph({ shape: "sword", face: "along", ...from, move: "fly", tx: aim.x + dirX * 0.75 * g, ty: h - 0.12 * g, tz: aim.z + dirZ * 0.75 * g, arrive: 0.15, ease: 1.7, size: blade, wide: 0.85, tint: color.main, light: FX_COLOR.white, delay: hit - 0.13, life: 1.0, in: 0.04, out: 0.4 });
    kit.path({ ...from, tx: aim.x + dirX * 1.3 * g, ty: h - 0.14 * g, tz: aim.z + dirZ * 1.3 * g, width: 0.2 * g, tint: color.main, light: FX_COLOR.white, draw: 0.15, ease: 1.7, tail: 0.9, thinHead: 0.1, delay: hit - 0.13, life: 0.5, out: 0.28 });
    // Đóa đào nở ở chỗ kiếm xuyên qua, rồi năm cánh rời ra.
    const petal = (0.62 + 0.2 * power) * g;
    // Đánh ngược lên trên màn hình thì hoa nhích lên, kẻo đè chủ tướng mình đứng ngay bên dưới.
    const fz = aim.z - Math.max(0, -dirZ) * 0.7 * g;
    const tilt = dirX >= 0 ? 0.3 : -0.3;
    const open = 0.34;
    for (let i = 0; i < 5; i++) {
      const a = tilt + (i / 5) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const [ox, oy, oz] = [s * petal * 0.9, c * petal * 0.9 * UP_Y, c * petal * 0.9 * UP_Z];
      const look = { shape: "peach", angle: a, size: petal, tint: PEACH, light: color.light } as const;
      kit.glyph({ ...look, x: aim.x + ox * 0.2, y: h + oy * 0.2, z: fz + oz * 0.2, move: "fly", tx: aim.x + ox, ty: h + oy, tz: fz + oz, arrive: 0.13, ease: 0.6, delay: hit - 0.085 + i * 0.01, life: open - i * 0.01, in: 0.13, out: 0.001 });
      kit.glyph({ ...look, x: aim.x + ox, y: h + oy, z: fz + oz, vx: s * 3.4 * g, vy: (1.5 + c * 1.9) * g, vz: -c * 1.5 * g, gravity: -3, drag: 1.4, spin: (i % 2 ? 1 : -1) * (calm ? 0.3 : 1.5), grow: 0.7, appear: "none", delay: hit - 0.085 + open - 0.012, life: 0.62, out: 0.42 });
    }
    kit.glyph({ shape: "sun", x: aim.x, y: h, z: fz + 0.02, size: 0.46 * g, tint: FX_COLOR.gold, light: color.light, appear: "spread", angle: tilt, delay: hit + 0.03, life: 0.3, in: 0.08, out: 0.12 });
    kit.glyph({ shape: "mandala", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.9 * g, tint: PEACH, light: color.light, appear: "spread", spin: calm ? 0 : 0.3, delay: hit + 0.04, life: 1.5, in: 0.2, out: 0.8, alpha: 0.9 });
    const torn = count(12);
    for (let i = 0; i < torn; i++) {
      const a = (i / torn) * TAU;
      kit.glyph({ shape: "peach", face: "tumble", x: aim.x, y: h, z: aim.z, vx: (Math.cos(a) * between(1.4, 3) + dirX) * g, vy: between(0.6, 2.4), vz: (Math.sin(a) * between(1.4, 3) + dirZ) * g, gravity: -1.8, drag: 1.5, floor: aim.y + 0.06, size: between(0.1, 0.17) * g, spin: between(4, 8), tint: i % 2 ? PEACH : color.main, light: color.light, delay: hit, life: between(1.1, 1.7), out: 0.5 });
    }
  },
};

/**
 * Loan Ngọc Dao, Loan Vũ Hồi Xuân: đài sen lớn nở ôm trọn hàng quân, hai dải lụa quấn lên, chim loan vút ra khỏi nhụy
 * rồi bay tới từng đạo được hồi quân; chim đáp xuống đâu thì sen nở và cánh hoa bốc lên ở đó.
 */
const loanVuHoiXuan: SignatureFx = {
  impact: 0.66,
  play({ kit, body, color, healed, power, grow: g, count, between, rand, calm }) {
    const { x, y, z } = body;
    const r = body.radius * 1.15;
    const rise = 0.4;
    const leave = 0.64;
    const land = 0.9;
    const wing = (1.15 + 0.2 * power) * g;
    kit.glyph({ shape: "mandala", face: "ground", x, y: y + 0.05, z, size: r * 1.6, tint: color.main, light: color.light, appear: "spread", spin: calm ? 0.1 : 0.5, delay: 0.26, life: 2, in: 0.3, out: 0.8 });
    kit.shell({ shape: "lotus", x, y: y + 0.02, z, radius: r, height: 0.95 * g, tint: color.main, light: color.light, delay: 0.24, life: 1.9, in: 0.28, out: 0.6, spin: calm ? 0.1 : 0.5 });
    for (const [i, tint] of [PEACH, color.accent].entries()) {
      kit.arc({ x, y: y + 0.25 * g, z, radius: r, radiusEnd: 0.45 * g, from: i * Math.PI, sweep: TAU * 1.5, rise: 2.1 * g, width: 0.2 * g, style: "silk", tint, light: color.light, draw: 0.55, tail: 0.6, ease: 0.8, delay: 0.27, life: 1.25, out: 0.4 });
    }
    // Chim loan vươn lên khỏi đài sen, đầu quay về phía đạo quân ở xa nhất được hồi.
    const high = y + 1.95 * g;
    const far = healed.find((heal) => heal.id !== body.id);
    const turn = far && far.x < x ? -1 : 1;
    const bird = { shape: "luan", face: "camera", tint: PEACH, light: color.light } as const;
    kit.glyph({ ...bird, wide: turn, angle: -0.35 * turn, spin: (0.35 * turn) / (leave - rise), x, y: y + 0.6 * g, z, move: "fly", tx: x, ty: high, tz: z, arrive: leave - rise, ease: 0.6, size: wing, delay: rise, life: leave - rise + 0.02, in: 0.14, out: 0.001 });
    for (const heal of healed) {
      const own = heal.id === body.id;
      const spot = own ? body : heal;
      if (own) {
        // Quân mình ở ngay dưới: chim lượn trên đầu rồi tan thành cánh hoa rơi xuống.
        kit.glyph({ ...bird, wide: turn, x, y: high, z, vx: turn * 0.5, vy: 0.3, size: wing, grow: 1.08, appear: "none", vanish: "burn", delay: leave, life: land - leave + 0.5, out: 0.4 });
        const n = count(10);
        for (let i = 0; i < n; i++) kit.glyph({ shape: "peach", face: "tumble", x: x + between(-0.9, 0.9) * wing, y: high + between(-0.4, 0.5) * g, z: z + between(-0.2, 0.2), vx: between(-0.7, 0.7), vy: between(0, 0.6), vz: between(-0.5, 0.7), gravity: -1.6, drag: 0.6, floor: y + 0.06, spin: between(3, 7), size: between(0.14, 0.22) * g, tint: i % 2 ? PEACH : color.main, light: color.light, delay: land + between(0, 0.3), life: 1.5, out: 0.4 });
      } else {
        const side = heal.x < x ? -1 : 1;
        const dive = Math.max(-0.5, Math.min(0.5, Math.atan2((spot.z - z) * 0.61 + 0.5 * g, Math.abs(spot.x - x)) * 0.6));
        kit.glyph({ ...bird, wide: side, angle: dive * side, x, y: high, z, move: "fly", tx: spot.x, ty: spot.y + 1.3 * g, tz: spot.z + 0.1, arch: 0.9 * g, arrive: land - leave, ease: 1.2, size: wing * 0.95, grow: 0.9, appear: "none", vanish: "burn", delay: leave, life: land - leave + 0.5, out: 0.38 });
        kit.path({ x, y: high, z, tx: spot.x, ty: spot.y + 0.7 * g, tz: spot.z + 0.1, arch: 1.1 * g, sway: 0.16 * g, waves: 2, width: 0.17 * g, style: "silk", tint: color.accent, light: color.light, draw: land - leave, ease: 1.2, tail: 0.75, delay: leave, life: 0.8, out: 0.4 });
      }
      const ring = Math.max(1 * g, spot.radius);
      kit.glyph({ shape: "mandala", face: "ground", x: spot.x, y: spot.y + 0.05, z: spot.z, size: ring * 1.5, tint: color.accent, light: color.light, appear: "spread", spin: calm ? 0.1 : 0.5, delay: land - 0.04, life: 1.5, in: 0.22, out: 0.7 });
      kit.glyph({ shape: "lotus", face: "stand", x: spot.x, y: spot.y + 0.1, z: spot.z + 0.3, size: 0.72 * g, tint: color.main, light: color.light, delay: land, life: 1.2, in: 0.2, out: 0.5 });
      kit.shell({ shape: "column", x: spot.x, y: spot.y, z: spot.z, radius: ring, height: 1.5 * g, tint: color.accent, light: color.light, delay: land, life: 1.1, in: 0.18, out: 0.5, alpha: 0.85 });
      const n = count(Math.max(6, 16 - healed.length * 2));
      for (let i = 0; i < n; i++) {
        kit.glyph({ shape: i % 3 ? "petal" : "peach", face: "tumble", x: spot.x + between(-1, 1) * ring, y: spot.y + between(0.1, 0.6) * g, z: spot.z + between(-0.9, 0.9) * ring, vx: between(-0.4, 0.4), vy: between(1.1, 2.2), vz: between(-0.4, 0.4), drag: 0.7, spin: between(2, 5), size: between(0.12, 0.19) * g, tint: i % 3 ? color.main : color.accent, light: color.light, delay: land + rand() * 0.45, life: 1.2, out: 0.45 });
      }
    }
  },
};

export const ngaMi: Partial<Record<HeroId, SignatureFx>> = { lieu_nhu_suong: phiHoaKiem, han_bich_van: suongGiaKiem, loan_ngoc_dao: loanVuHoiXuan };
