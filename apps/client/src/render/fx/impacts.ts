import { Color } from "three";
import { clamp } from "../common/noise.ts";
import { PAPER } from "../common/palette.ts";
import { between, colorOf, type Ctx, many, type Unit } from "./context.ts";
import { gradeOf } from "./intensity.ts";
import { FX_COLOR } from "./kit.ts";

const SCUFF = new Color("#7d7440");

/**
 * Trúng đòn: chớp nổ hình sao, giấy vụn theo màu phái bên bị đánh, đệ tử giấy văng ra rồi ngã.
 * Nhẹ thì một tia và vài mảnh vụn; nặng thì nhiều người ngã. Đánh thường chỉ nổ nhỏ và để lại vệt cỏ rạp;
 * sao nổ lớn hai lớp, đất nứt và vòng sóng dành riêng cho tuyệt kỹ.
 * (`dirX`, `dirZ`) là hướng đòn đi tới.
 */
export function impact(ctx: Ctx, victim: Unit, dirX: number, dirZ: number, weight: number, signature: boolean, delay: number): void {
  const { kit, grow: g } = ctx;
  const grade = gradeOf(signature ? weight + 0.12 : weight);
  const color = colorOf(victim);
  // Chỗ chạm: mép trước của đạo bị đánh, phía quay về đòn.
  const front = victim.kind === "army" ? (signature ? 0.1 : 0.35) : victim.radius * 0.9;
  const cx = signature ? victim.aimX : victim.x;
  const cz = signature ? victim.aimZ : victim.z;
  // Nhịp này nổ lệch về một đầu hàng quân, nhịp sau đầu kia, để hai bên không nổ chồng lên nhau.
  const side = signature ? 0 : Math.sin(victim.turn * 2.1 + 1) * 0.5 * victim.radius;
  const x = cx - dirX * front - dirZ * side;
  const z = cz - dirZ * front + dirX * side;
  const y = ctx.ground(x, z);

  if (grade === "light") {
    kit.glyph({ shape: "spark", x: x + between(-0.3, 0.3) * g, y: y + between(0.35, 0.6) * g, z: z + between(-0.3, 0.3) * g, size: between(0.2, 0.28) * g, angle: between(0, 1.5), tint: FX_COLOR.gold, light: FX_COLOR.white, glow: 1.2, delay, life: 0.24, in: 0.05, out: 0.1, vanish: "shrink" });
  } else {
    const size = signature ? 0.52 + weight * 0.55 : 0.2 + weight * 0.28;
    const angle = between(0, 6);
    kit.glyph({ shape: "burst", x, y: y + 0.5 * g, z, size: size * g, grow: 1.25, angle, tint: color.main, light: FX_COLOR.white, glow: 1.15, delay, life: signature ? 0.3 : 0.22, in: 0.05, out: 0.14, vanish: "burn" });
    if (!signature) {
      kit.glyph({ shape: "blown", face: "ground", x: x + dirX * 0.3 * g, y: ctx.ground(x, z) + 0.05, z: z + dirZ * 0.3 * g, size: (0.5 + weight * 0.5) * g, angle: Math.atan2(dirX, -dirZ), tint: SCUFF, light: FX_COLOR.dust, alpha: 0.75, appear: "wipe", delay, life: 1.3, in: 0.1, out: 0.7 });
    } else if (grade === "heavy") {
      kit.glyph({ shape: "burst", x, y: y + 0.52 * g, z, size: size * 0.62 * g, angle: angle + 0.3, tint: FX_COLOR.white, light: FX_COLOR.white, glow: 1.3, delay, life: 0.13, in: 0.02, out: 0.06, vanish: "shrink" });
      kit.glyph({ shape: "crack", face: "ground", x: cx, y: ctx.ground(cx, cz) + 0.05, z: cz, size: (0.8 + weight * 0.7) * g, angle, tint: FX_COLOR.ink, light: color.light, appear: "spread", delay, life: 1.7, in: 0.1, out: 0.9 });
      kit.shell({ shape: "wave", x, y, z, radius: (1 + weight) * g, height: 0.42 * g, tint: FX_COLOR.dust, light: PAPER, glow: 0.5, delay, life: 0.5 });
    }
  }

  const scraps = many(ctx, 2 + weight * (signature ? 26 : 13));
  for (let i = 0; i < scraps; i++) {
    const spread = between(-1, 1);
    kit.particles.bit({
      x: x + between(-0.3, 0.3) * g, y: y + between(0.2, 0.7) * g, z: z + between(-0.3, 0.3) * g,
      vx: dirX * between(0.4, 2.4) - dirZ * spread * 1.6, vy: between(1.4, 3.1), vz: dirZ * between(0.4, 2.4) + dirX * spread * 1.6,
      size: between(0.05, 0.1) * g, spin: between(4, 11), gravity: -3.4, drag: 1.3, life: between(0.9, 1.6),
      tint: i % 3 === 0 ? PAPER : i % 3 === 1 ? color.main : color.light, delay,
    });
  }
  const dust = many(ctx, 1 + weight * 7);
  for (let i = 0; i < dust; i++) {
    kit.particles.puff({ x, y: y + 0.06, z, vx: dirX * between(0.3, 1.3) + between(-0.8, 0.8), vy: between(0.2, 0.5), vz: dirZ * between(0.3, 1.3) + between(-0.8, 0.8), size: between(0.09, 0.16) * g, grow: 2.2, drag: 2, life: 0.8, tint: FX_COLOR.dust, delay });
  }
  if (ctx.zoom === "near") fall(ctx, victim, dirX, dirZ, fallen(ctx, weight, signature), delay);
}

/** Bao nhiêu đệ tử giấy ngã xuống: đòn nhẹ lúc có lúc không, đòn nặng tới sáu người. */
function fallen(ctx: Ctx, weight: number, signature: boolean): number {
  const want = weight * (signature ? 7 : 4.5) * (0.4 + 0.6 * ctx.detail);
  return clamp(Math.floor(want + Math.random()), 0, 7);
}

/** Đệ tử cắt giấy văng theo hướng đòn, lộn nhào, nằm xuống đất rồi bong dần. */
export function fall(ctx: Ctx, victim: Unit, dirX: number, dirZ: number, count: number, delay: number): void {
  const { kit, grow: g } = ctx;
  const color = colorOf(victim);
  const edge = victim.kind === "army" ? 0 : victim.radius * 0.9;
  for (let i = 0; i < count; i++) {
    const side = between(-0.9, 0.9) * g;
    const x = victim.x - dirX * (edge + between(-0.3, 0.3)) - dirZ * side;
    const z = victim.z - dirZ * (edge + between(-0.3, 0.3)) + dirX * side;
    const push = (edge > 0 ? -1 : 1) * between(0.7, 1.9);
    kit.glyph({
      shape: "doll", face: "tumble", x, y: ctx.ground(x, z) + 0.3 * g, z, vx: dirX * push + between(-0.4, 0.4), vy: between(1.8, 3), vz: dirZ * push + between(-0.4, 0.4), gravity: -6.5, drag: 0.6, floor: ctx.ground(x, z) + 0.07,
      size: 0.24 * g, angle: between(0, 6), spin: between(4, 7) * (Math.random() < 0.5 ? -1 : 1), tint: color.main, light: PAPER, delay: delay + between(0, 0.08), life: between(1.1, 1.5), in: 0.02, out: 0.6,
    });
  }
}
