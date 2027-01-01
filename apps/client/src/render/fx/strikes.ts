import type { BranchId } from "@smtb/config";
import type { Color } from "three";
import { between, colorOf, type Ctx, many, type Unit } from "./context.ts";
import { bossBlade, bossScale } from "../map/boss-pose.ts";
import { FX_COLOR } from "./kit.ts";

/** Từ lúc bắt đầu một nhịp đánh tới lúc đòn chạm, tính bằng giây. */
export const CONTACT = 0.34;

/** Nhánh ra đòn ở nhịp này. Đạo trộn thì lần lượt từng nhánh, đạo của mình chỉ xét nhánh thật sự có quân. */
export function branchFor(branch: BranchId | "mixed", turn: number, present: readonly BranchId[] = ["guard", "ranged", "swift"]): BranchId {
  if (branch !== "mixed") return branch;
  return present[turn % present.length] ?? "guard";
}

type Lane = { ctx: Ctx; from: Unit; to: Unit; dirX: number; dirZ: number; /** Khoảng cách tới mép đích. */ reach: number; delay: number; /** Số tốp cùng ra đòn. */ squads: number };

/** Một nhịp đánh thường. Đòn chạm đích đúng `delay + CONTACT` giây sau. */
export function strike(ctx: Ctx, from: Unit, to: Unit, branch: BranchId, delay: number): void {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const far = Math.hypot(dx, dz) || 1;
  const lane: Lane = { ctx, from, to, dirX: dx / far, dirZ: dz / far, reach: Math.max(0.3, far - (to.kind === "army" ? 0.2 : to.radius * 0.95)), delay, squads: ctx.zoom === "near" ? many(ctx, from.size >= 4 ? 4 : from.size >= 2 ? 3 : 2) : 1 };
  if (from.kind === "boss") maul(lane);
  else if (from.kind === "stronghold") volley(lane, 1.3);
  else BRANCH[branch](lane);
  if (from.kind === "army" && from.hero && branch !== "ranged") parry(lane);
}

/** Chủ tướng cũng ra đòn ở tuyến trước: một nhát cọ ngang tầm người và tia lửa chỗ binh khí chạm nhau. */
function parry({ ctx, from, to, delay }: Lane): void {
  const { kit, grow: g } = ctx;
  const color = colorOf(from);
  const edge = to.kind === "army" ? 0 : to.radius;
  const dx = to.leadX - from.leadX;
  const dz = to.leadZ - from.leadZ;
  const far = Math.hypot(dx, dz) || 1;
  const reach = Math.max(0.25, far - edge);
  const at = { x: from.leadX + (dx / far) * reach * 0.62, y: from.leadY + 0.08 * g, z: from.leadZ + (dz / far) * reach * 0.62 };
  slash(ctx, at, dx / far, dz / far, from.turn % 2 ? 0.8 : -0.8, 0.44 * g, 0.07 * g, color, delay + CONTACT - 0.07);
  kit.glyph({ shape: "spark", x: at.x + (dx / far) * 0.16, y: at.y + 0.5 * g, z: at.z + (dz / far) * 0.16 + 0.1, size: 0.2 * g, angle: between(0, 1.5), tint: FX_COLOR.gold, light: FX_COLOR.white, glow: 1.2, delay: delay + CONTACT, life: 0.2, in: 0.04, out: 0.1, vanish: "shrink" });
}

/** Chỗ đứng của tốp thứ `i`, dàn ngang trước hàng quân. */
function post({ from, dirX, dirZ, squads, ctx }: Lane, i: number, back = 0): { x: number; z: number; side: number } {
  const side = squads === 1 ? 0 : ((i / (squads - 1)) * 2 - 1) * 0.72 * ctx.grow + between(-0.08, 0.08);
  return { x: from.x - dirZ * side - dirX * back, z: from.z + dirX * side - dirZ * back, side };
}

const BRANCH: Record<BranchId, (lane: Lane) => void> = {
  /** Hộ Pháp nện côn: côn vung từ trên cao bổ xuống, đất dội lên và bụi chạy về phía địch. */
  guard(lane) {
    const { ctx, from, dirX, dirZ, reach, delay, squads } = lane;
    const { kit, grow: g } = ctx;
    const color = colorOf(from);
    for (let i = 0; i < squads; i++) {
      const side = post(lane, i).side * 1.15;
      // Côn bổ từ hàng đầu của mình vào hàng đầu của địch: điểm nện nằm ngay mép đích.
      const r = 0.72 * g;
      const ahead = Math.max(0.2, Math.min(reach - r, reach * 0.55));
      const at = { x: from.x + dirX * ahead - dirZ * side, z: from.z + dirZ * ahead + dirX * side };
      const y = ctx.ground(at.x, at.z);
      const late = delay + i * 0.035;
      swing(ctx, at.x, y + 0.14 * g, at.z, dirX, dirZ, r, 2.3, -0.1, 0.1 * g, FX_COLOR.ink, color.main, late + 0.14, 0.18, "ink");
      swing(ctx, at.x, y + 0.14 * g, at.z, dirX, dirZ, r * 1.1, 2.1, -0.1, 0.055 * g, color.light, FX_COLOR.white, late + 0.15, 0.17);
      kit.glyph({ shape: "spark", x: at.x + dirX * r, y: y + 0.16 * g, z: at.z + dirZ * r, size: 0.22 * g, angle: between(0, 1.5), tint: color.main, light: FX_COLOR.white, glow: 1.2, delay: late + CONTACT - 0.03, life: 0.2, in: 0.03, out: 0.12, vanish: "shrink" });
      const hx = at.x + dirX * r;
      const hz = at.z + dirZ * r;
      const hy = ctx.ground(hx, hz);
      kit.glyph({ shape: "sweep", face: "ground", x: hx + dirX * 0.2 * g, y: hy + 0.05, z: hz + dirZ * 0.2 * g, size: 0.55 * g, angle: Math.atan2(dirX, -dirZ), tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.5, appear: "wipe", delay: late + CONTACT - 0.02, life: 0.6, in: 0.12, out: 0.35 });
      for (let k = 0; k < many(ctx, 3); k++) {
        const v = between(0.8, 2.2);
        kit.particles.puff({ x: hx, y: hy + 0.06, z: hz, vx: dirX * v + between(-0.5, 0.5), vy: between(0.4, 1), vz: dirZ * v + between(-0.5, 0.5), size: between(0.09, 0.15) * g, grow: 2.3, drag: 2.6, life: 0.8, tint: FX_COLOR.dust, delay: late + CONTACT - 0.02 });
      }
      if (i === 0) kit.shell({ shape: "wave", x: from.x + dirX * (ahead + r), y: ctx.ground(from.x + dirX * (ahead + r), from.z + dirZ * (ahead + r)), z: from.z + dirZ * (ahead + r), radius: 0.78 * g, height: 0.26 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.5, delay: late + CONTACT - 0.02, life: 0.36 });
      if (i % 2 === 0) kit.solid({ shape: "rock", x: hx, y: hy + 0.05, z: hz, vx: dirX * 1.4 + between(-0.6, 0.6), vy: between(1.8, 2.6), vz: dirZ * 1.4 + between(-0.6, 0.6), gravity: -8, floor: hy, spin: 9, size: 0.07 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.3, delay: late + CONTACT, life: 0.7 });
    }
  },

  /** Khinh Công lướt qua: vệt kiếm mảnh xuyên hàng địch, hai nhát chéo ở chỗ chạm. */
  swift(lane) {
    const { ctx, from, to, dirX, dirZ, reach, delay, squads } = lane;
    const { kit, grow: g } = ctx;
    const color = colorOf(from);
    for (let i = 0; i < squads; i++) {
      const at = post(lane, i);
      const late = delay + 0.16 + i * 0.05;
      const lean = between(-0.3, 0.3);
      const ex = to.x + dirX * 0.7 * g - dirZ * (at.side * 0.5 + lean);
      const ez = to.z + dirZ * 0.7 * g + dirX * (at.side * 0.5 + lean);
      const end = to.kind === "army" ? 1 : reach / (reach + 1);
      kit.path({
        x: at.x - dirX * 0.3, y: ctx.ground(at.x, at.z) + 0.34 * g, z: at.z - dirZ * 0.3, tx: at.x + (ex - at.x) * end, ty: to.y + 0.36 * g, tz: at.z + (ez - at.z) * end,
        arch: 0.12 * g, width: 0.075 * g, tint: color.main, light: color.light, draw: 0.2, tail: 0.62, ease: 1.3, thinTail: 0.9, thinHead: 0.12, delay: late, life: 0.42, out: 0.2,
      });
      if (i < 2) {
        const tilt = (i ? 0.9 : -0.9) + between(-0.15, 0.15);
        slash(ctx, to, dirX, dirZ, tilt, 0.52 * g, 0.11 * g, color, delay + CONTACT - 0.05 + i * 0.07);
      }
    }
  },

  /** Ám Khí: mưa tiêu có đuôi, bay vồng qua đầu hàng trước rồi cắm xuống chân địch. */
  ranged(lane) {
    volley(lane, 0.42);
  },

  /** Cơ Quan: bắn đá vào quân, húc gỗ vào cổng. */
  siege(lane) {
    const { ctx, from, to, dirX, dirZ, reach, delay } = lane;
    const { kit, grow: g } = ctx;
    const color = colorOf(from);
    const ram = to.kind === "stronghold" && from.turn % 2 === 0;
    const hx = from.x + dirX * reach;
    const hz = from.z + dirZ * reach;
    const hy = ctx.ground(hx, hz);
    if (ram) {
      const y = hy + 0.6 * g;
      // Gỗ lao tới chạm cổng đúng `CONTACT`, rồi dội lùi lại.
      for (const [away, toward, start, arrive, life] of [[1.9, 0.75, CONTACT - 0.2, 0.2, 0.2], [0.75, 1.2, CONTACT, 0.3, 0.5]] as const) {
        kit.glyph({ shape: "staff", face: "along", x: hx - dirX * away * g, y, z: hz - dirZ * away * g, move: "fly", tx: hx - dirX * toward * g, ty: y, tz: hz - dirZ * toward * g, arrive, ease: away > toward ? 2.4 : 0.5, size: 0.9 * g, wide: 2.8, tint: FX_COLOR.earth, light: color.light, glow: 0.7, appear: "none", vanish: "fade", delay: delay + start, life, out: away > toward ? 0 : 0.2 });
      }
      kit.path({ x: hx - dirX * 1.6 * g, y, z: hz - dirZ * 1.6 * g, tx: hx, ty: y, tz: hz, width: 0.34 * g, style: "ink", tint: FX_COLOR.dust, light: FX_COLOR.paper, draw: 0.18, tail: 0.8, thinTail: 0.6, ease: 2, delay: delay + 0.12, life: 0.4, out: 0.2 });
      for (let i = 0; i < many(ctx, 7); i++) {
        kit.glyph({ shape: "bamboo", face: "tumble", x: hx, y, z: hz, vx: -dirX * between(0.5, 2) + between(-1.3, 1.3), vy: between(1.4, 3), vz: -dirZ * between(0.5, 2) + between(-1.3, 1.3), gravity: -6, floor: hy + 0.06, spin: between(5, 10), size: between(0.12, 0.2) * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.6, delay: delay + CONTACT, life: 1.1 });
      }
      return;
    }
    // Đá phải bay lâu hơn một cú chém nên rời máy từ đầu nhịp.
    const y = ctx.ground(from.x, from.z) + 0.5 * g;
    const flight = CONTACT + 0.04;
    const size = 0.19 * g;
    kit.glyph({ shape: "gear", x: from.x - dirX * 0.3, y: y + 0.1 * g, z: from.z - dirZ * 0.3, size: 0.3 * g, spin: -9, tint: color.main, light: color.light, delay, life: 0.5, in: 0.08, out: 0.2, vanish: "shrink" });
    kit.solid({ shape: "rock", move: "fly", x: from.x, y, z: from.z, tx: hx, ty: hy + 0.12, tz: hz, arch: (1 + reach * 0.3) * g, arrive: flight, ease: 1, spin: 9, size, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, appear: "none", vanish: "shrink", delay, life: flight + 0.05, out: 0.03 });
    kit.path({ x: from.x, y, z: from.z, tx: hx, ty: hy + 0.12, tz: hz, arch: (1 + reach * 0.3) * g, width: 0.085 * g, style: "ink", tint: FX_COLOR.dust, light: FX_COLOR.paper, draw: flight, tail: 0.8, thinTail: 0.9, ease: 1, delay, life: 0.75, out: 0.35 });
    kit.glyph({ shape: "crack", face: "ground", x: hx, y: hy + 0.05, z: hz, size: 0.75 * g, angle: between(0, 6), tint: FX_COLOR.ink, light: FX_COLOR.dust, appear: "spread", delay: delay + flight, life: 1.4, in: 0.1, out: 0.7 });
    kit.shell({ shape: "wave", x: hx, y: hy, z: hz, radius: 0.95 * g, height: 0.4 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay: delay + flight, life: 0.45 });
    for (let i = 0; i < many(ctx, 5); i++) {
      kit.solid({ shape: "rock", x: hx, y: hy + 0.1, z: hz, vx: between(-1.8, 1.8), vy: between(1.8, 3.2), vz: between(-1.8, 1.8), gravity: -9, floor: hy, spin: 9, size: between(0.05, 0.1) * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay: delay + flight, life: 0.8 });
    }
  },
};

/** Cung bổ trong mặt phẳng đứng chứa hướng đánh. Góc 0 là thẳng trước mặt, nửa vòng là đỉnh đầu về sau. */
export function swing(ctx: Ctx, x: number, y: number, z: number, dirX: number, dirZ: number, radius: number, from: number, to: number, width: number, tint: Color, light: Color, delay: number, draw: number, style: "blade" | "ink" = "blade"): void {
  // Trục của cung là tích có hướng của hướng đánh và trục đứng; đổi góc về hệ trục mà shader dùng.
  const nx = -dirZ;
  const nz = dirX;
  const { e1, e2 } = frameOf(nx, 0, nz);
  const local = (a: number): number => {
    const px = dirX * Math.cos(a);
    const py = Math.sin(a);
    const pz = dirZ * Math.cos(a);
    return Math.atan2(px * e2[0] + py * e2[1] + pz * e2[2], px * e1[0] + py * e1[1] + pz * e1[2]);
  };
  const start = local(from);
  let sweep = local((from + to) / 2) - start;
  while (sweep > Math.PI) sweep -= Math.PI * 2;
  while (sweep < -Math.PI) sweep += Math.PI * 2;
  ctx.kit.arc({ x, y, z, nx, ny: 0, nz, radius, from: start, sweep: sweep * 2, width, style, tint, light, draw, tail: 0.95, ease: 1.7, thinTail: 0.9, thinHead: 0.3, delay, life: draw + 0.24, out: 0.22 });
}

/** Hai trục trong mặt phẳng của cung, giống hệt cách shader dựng. */
export function frameOf(nx: number, ny: number, nz: number): { e1: [number, number, number]; e2: [number, number, number] } {
  if (Math.abs(nz) > 0.99) return { e1: [1, 0, 0], e2: [0, -nz, ny] };
  // e1 = n × z, e2 = e1 × n.
  const l = Math.hypot(ny, nx) || 1;
  const e1: [number, number, number] = [ny / l, -nx / l, 0];
  return { e1, e2: [e1[1] * nz - e1[2] * ny, e1[2] * nx - e1[0] * nz, e1[0] * ny - e1[1] * nx] };
}

/** Nhát chém lưỡi liềm trước mặt đích, mặt phẳng nghiêng theo `tilt`, luôn quay về người xem. */
export function slash(ctx: Ctx, to: { x: number; y: number; z: number }, dirX: number, dirZ: number, tilt: number, radius: number, width: number, color: { main: Color; light: Color }, delay: number): void {
  // Camera nhìn từ phía +z xuống chừng 40 độ, nên pháp tuyến nghiêng về đó thì vệt chém hiện đủ bề rộng.
  const nx = Math.sin(tilt) * 0.25 + dirX * 0.1;
  const ny = 0.75;
  const nz = 0.66 + dirZ * 0.1;
  const l = Math.hypot(nx, ny, nz);
  ctx.kit.arc({ x: to.x - dirX * 0.1, y: to.y + 0.42 * ctx.grow, z: to.z - dirZ * 0.1, nx: nx / l, ny: ny / l, nz: nz / l, radius, from: tilt + (tilt > 0 ? -1.9 : 1.9) - Math.PI / 2, sweep: tilt > 0 ? 2.9 : -2.9, width, facing: "plane", tint: color.main, light: color.light, draw: 0.11, tail: 0.85, ease: 0.7, thinTail: 0.5, thinHead: 0.35, delay, life: 0.34, out: 0.2 });
}

/** Loạt tiêu hoặc tên. `lift` là độ cao chỗ bắn. */
function volley(lane: Lane, lift: number): void {
  const { ctx, from, to, dirX, dirZ, delay, squads } = lane;
  const { kit, grow: g } = ctx;
  const color = colorOf(from);
  const shape = from.kind === "stronghold" ? "arrow" : from.sect === "duong_mon" ? "shuriken" : from.sect === "minh_giao" ? "flame" : "dart";
  const shots = ctx.zoom === "near" ? many(ctx, squads * 2 + 1) : many(ctx, 3);
  const spread = to.kind === "army" ? 0.7 : to.radius * 0.7;
  for (let i = 0; i < shots; i++) {
    const side = ((i + 0.5) / shots - 0.5) * 1.7 * g + between(-0.1, 0.1);
    const sx = from.x - dirX * 0.25 - dirZ * side;
    const sz = from.z - dirZ * 0.25 + dirX * side;
    const sy = ctx.ground(sx, sz) + lift * g;
    const back = to.kind === "army" ? between(-0.25, 0.55) : -to.radius * 0.9;
    const tx = to.x + dirX * back - dirZ * (side * 0.5 + between(-0.3, 0.3) * spread);
    const tz = to.z + dirZ * back + dirX * (side * 0.5 + between(-0.3, 0.3) * spread);
    const ty = ctx.ground(tx, tz) + (to.kind === "army" ? 0.1 : between(0.3, 1));
    const late = delay + between(0, 0.08);
    const arrive = CONTACT - 0.08 + between(0, 0.06);
    const arch = between(0.45, 0.75) * g;
    kit.glyph({ shape, face: "along", move: "fly", x: sx, y: sy, z: sz, tx, ty, tz, arch, arrive, ease: 1, size: (shape === "arrow" ? 0.26 : 0.17) * g, tint: color.main, light: color.light, appear: "none", delay: late + 0.06, life: arrive + between(0.45, 0.8), out: 0.35 });
    kit.path({ x: sx, y: sy, z: sz, tx, ty, tz, arch, width: 0.05 * g, style: shape === "flame" ? "fire" : "blade", tint: color.main, light: color.light, draw: arrive, tail: 0.5, ease: 1, thinTail: 1, thinHead: 0.05, delay: late + 0.06, life: arrive + 0.16, out: 0.12 });
  }
}

/**
 * Ma đầu bổ đao. Cảnh cho lưỡi đao chạm đất đúng lúc tin của máy chủ tới, nên `delay` ở đây âm và mọi thứ nổ ra từ chỗ lưỡi đao.
 * Nhịp chẵn: kiếm khí đỏ chạy từ lưỡi đao tới địch. Nhịp lẻ: cả vòng đất quanh nó dậy lên.
 */
function maul({ ctx, from, to, delay }: Lane): void {
  const { kit } = ctx;
  const color = colorOf(from);
  const hit = delay + CONTACT;
  const scale = bossScale(ctx.distance);
  const tip = bossBlade();
  const [cos, sin] = [Math.cos(from.yaw), Math.sin(from.yaw)];
  const x = from.x + (tip.x * cos + tip.z * sin) * scale;
  const z = from.z + (tip.z * cos - tip.x * sin) * scale;
  const y = ctx.ground(x, z);
  const reach = Math.hypot(x - from.x, z - from.z) || 1;
  swing(ctx, from.x, from.y + 0.5 * scale, from.z, (x - from.x) / reach, (z - from.z) / reach, reach * 1.02, 1.9, -0.35, 0.3, color.main, color.light, hit - 0.16, 0.16, "ink");
  kit.glyph({ shape: "burst", x, y: y + 0.35, z, size: 0.78, angle: between(0, 6), tint: color.main, light: FX_COLOR.white, glow: 1.1, delay: hit, life: 0.28, in: 0.04, out: 0.16, vanish: "burn" });
  kit.glyph({ shape: "crack", face: "ground", x, y: y + 0.05, z, size: 2.1, angle: between(0, 6), tint: FX_COLOR.ink, light: color.main, appear: "spread", delay: hit, life: 2.4, in: 0.08, out: 1 });
  for (let i = 0; i < many(ctx, 8); i++) {
    const a = between(0, Math.PI * 2);
    const v = between(1, 2.8);
    kit.particles.puff({ x, y: y + 0.06, z, vx: Math.cos(a) * v, vy: between(0.4, 1.1), vz: Math.sin(a) * v, size: between(0.1, 0.17), grow: 2, drag: 2.4, life: 0.9, tint: FX_COLOR.dust, delay: hit });
    if (i % 2) kit.solid({ shape: "rock", x, y: y + 0.08, z, vx: Math.cos(a) * v, vy: between(2.2, 3.6), vz: Math.sin(a) * v, gravity: -9, floor: y, spin: 9, size: between(0.07, 0.13), tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.3, delay: hit, life: 0.9 });
  }
  if (from.turn % 2 === 0) {
    kit.shell({ shape: "wave", x, y, z, radius: 1.3, height: 0.5, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay: hit, life: 0.5 });
    kit.glyph({ shape: "claw", x: to.x, y: to.y + 0.6, z: to.z, size: 0.85, angle: x < to.x ? 0.6 : -0.6, tint: color.main, light: color.light, appear: "wipe", vanish: "burn", delay: hit + 0.04, life: 0.55, in: 0.1, out: 0.3 });
    kit.path({ x, y: y + 0.12, z, tx: to.x, ty: to.y + 0.12, tz: to.z, width: 0.3, style: "fire", tint: color.main, light: color.light, draw: 0.16, tail: 0.9, ease: 0.8, delay: hit, life: 0.5, out: 0.25 });
    return;
  }
  kit.shell({ shape: "wave", x: from.x, y: from.y, z: from.z, radius: 3, height: 0.8, from: 0.5, tint: FX_COLOR.earth, light: color.light, glow: 0.6, delay: hit, life: 0.65 });
  for (let i = 0; i < many(ctx, 11); i++) {
    const a = between(0, Math.PI * 2);
    const r = between(1.5, 2.5);
    kit.solid({ shape: "shard", face: "up", x: from.x + Math.cos(a) * r, y: from.y - 0.1, z: from.z + Math.sin(a) * r, size: between(0.3, 0.55), wide: 0.5, tint: FX_COLOR.earth, light: color.light, glow: 0.5, delay: hit + r * 0.05, life: 0.9, in: 0.1, out: 0.35, vanish: "shrink" });
  }
}
