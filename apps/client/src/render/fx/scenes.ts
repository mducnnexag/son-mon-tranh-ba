import type { StanceId } from "@smtb/config";
import type { Effect } from "@smtb/protocol";
import { Color } from "three";
import { HOE, INK, PAPER, RELATION_COLOR, SON } from "../common/palette.ts";
import { BIG, type Finder } from "./casts.ts";
import { between, colorOf, type Ctx, many, overBar, raised, type Unit } from "./context.ts";
import type { GlyphId } from "./glyphs.ts";
import { fall } from "./impacts.ts";
import { numberSize, weightOf } from "./intensity.ts";
import { FX_COLOR, SECT_FX } from "./kit.ts";
import { plainNumber } from "./numbers.ts";

type Of<K extends Effect["kind"]> = Extract<Effect, { kind: K }>;

const TAU = Math.PI * 2;
/** Công: kiếm. Thủ: khiên. Phá: nắm đấm. Trùng với biểu tượng ở phần chọn thế. */
const STANCE: Record<StanceId, { icon: GlyphId; seal: Color }> = {
  attack: { icon: "sword", seal: new Color("#c9442b") },
  defend: { icon: "shield", seal: new Color("#3d6fb0") },
  break: { icon: "fist", seal: new Color("#e0a32e") },
};
/** Lá tung ra phải sáng hơn rừng phía sau mới thấy được. */
const LEAF = [new Color("#9cc45c"), new Color("#d6d873"), new Color("#e0913a")] as const;

/** Nhìn từ xa chỉ còn một dấu nhỏ nảy lên. */
function speck(ctx: Ctx, shape: GlyphId, x: number, z: number, tint: Color): void {
  ctx.kit.glyph({ shape, x, y: ctx.ground(x, z) + 1, z, vy: 1.2, size: 13 * ctx.unit, tint, appear: "stamp", life: 1.6, in: 0.2, out: 0.5 });
}

/**
 * Tỷ võ: rối bóng cắt giấy trên nền vệt mực. Hai người lao vào nhau, chạm kiếm ở giữa, thế của mỗi bên đóng dấu trên đầu;
 * bên thắng dựng cờ, bên thua văng ra.
 */
export function duel(ctx: Ctx, e: Of<"duel">, find: Finder): void {
  const a = find(e.a.unit);
  const b = find(e.b.unit);
  const x = a && b ? (a.leadX + b.leadX) / 2 : e.x + 0.5;
  const z = a && b ? (a.leadZ + b.leadZ) / 2 : e.y + 0.5;
  if (ctx.zoom === "far") return speck(ctx, "crossed", x, z, HOE);
  const { kit, grow: g } = ctx;
  const mine = a?.relation === "mine" || b?.relation === "mine";
  const y = raised(ctx, ctx.ground(x, z) + 1.15 * g, 24) + 0.5 * g;
  const CLASH = 0.62;
  // Trái phải trên màn hình theo đúng chỗ đứng thật.
  const aLeft = a && b ? a.leadX <= b.leadX : true;
  kit.glyph({ shape: "smear", x, y: y + 0.02, z: z - 0.1, size: 0.72 * g, wide: 1.5, tint: PAPER, light: PAPER, alpha: 0.94, appear: "fade", life: 2.3, in: 0.16, out: 0.5 });
  for (const [who, side] of [[e.a, aLeft ? -1 : 1], [e.b, aLeft ? 1 : -1]] as const) {
    const unit = find(who.unit);
    const color = colorOf(unit ?? { kind: "army", sect: null });
    const won = e.winner === who.unit;
    const lost = e.winner !== null && !won;
    const from = x + side * 1.5 * g;
    const meet = x + side * 0.42 * g;
    const look = { shape: "duelist", wide: -side, size: 0.52 * g, light: PAPER } as const;
    kit.glyph({ ...look, x: from, y, z, move: "fly", tx: meet, ty: y, tz: z, arrive: CLASH - 0.2, ease: 2.6, tint: color.main, appear: "fade", delay: 0.2, life: CLASH - 0.2, in: 0.12, out: 0.001 });
    kit.path({ x: from, y, z: z - 0.05, tx: meet, ty: y, tz: z - 0.05, width: 0.1 * g, style: "ink", tint: color.main, light: color.light, draw: 0.2, tail: 0.8, ease: 2, delay: CLASH - 0.2, life: 0.4, out: 0.2 });
    if (lost) kit.glyph({ ...look, x: meet, y, z, vx: side * 2.4, vy: 1.5, gravity: -4.4, drag: 0.8, spin: side * 5, tint: color.main, delay: CLASH, life: 0.85, appear: "none", out: 0.5 });
    else kit.glyph({ ...look, x: meet, y, z, move: "fly", tx: won ? x - side * 0.1 * g : x + side * 0.95 * g, ty: y, tz: z, arrive: won ? 0.16 : 0.3, ease: 0.5, tint: color.main, delay: CLASH, life: 1.5, appear: "none", out: 0.4 });
    // Dấu thế võ.
    const stance = STANCE[who.stance];
    const sx = x + side * 0.95 * g;
    const sy = y + 0.86 * g;
    const s = 0.2 * g;
    kit.glyph({ shape: "fullmoon", x: sx, y: sy, z, size: s * 1.25, grow: won ? 1.25 : 1, tint: stance.seal, light: stance.seal, appear: "stamp", vanish: lost ? "burn" : "erode", delay: 0.12, life: lost ? CLASH + 0.35 : 2, in: 0.16, out: 0.35 });
    kit.glyph({ shape: stance.icon, x: sx, y: sy, z: z + 0.03, size: s * 0.9, grow: won ? 1.25 : 1, tint: PAPER, light: PAPER, appear: "stamp", vanish: lost ? "burn" : "erode", delay: 0.14, life: lost ? CLASH + 0.33 : 1.98, in: 0.16, out: 0.35 });
    if (won) {
      const flagX = x + side * 0.62 * g;
      kit.glyph({ shape: "flag", face: "stand", x: flagX, y: y - 0.45 * g, z: z + 0.02, size: 0.42 * g, tint: unit ? RELATION_COLOR[unit.relation] : color.main, light: HOE, appear: "wipe", delay: CLASH + 0.18, life: 1.5, in: 0.2, out: 0.4 });
      for (let i = 0; i < many(ctx, 10); i++) kit.particles.bit({ x: flagX, y, z, vx: between(-1.3, 1.3), vy: between(1.2, 2.6), vz: between(-0.4, 0.4), size: 0.07 * g, spin: 8, gravity: -3, life: 1.3, tint: i % 2 ? HOE : color.main, delay: CLASH + 0.2 });
    }
  }
  kit.glyph({ shape: "burst", x, y, z: z + 0.04, size: 0.58 * g, tint: HOE, light: FX_COLOR.white, glow: 1.15, delay: CLASH - 0.03, life: 0.32, in: 0.05, out: 0.2, vanish: "burn" });
  kit.glyph({ shape: "crossed", x, y, z: z + 0.06, size: 0.34 * g, tint: FX_COLOR.steel, light: FX_COLOR.white, appear: "stamp", delay: CLASH - 0.03, life: 0.5, in: 0.08, out: 0.2 });
  for (let i = 0; i < many(ctx, 9); i++) {
    const t = between(0, TAU);
    kit.particles.spark(x + Math.cos(t) * 0.3 * g, y + Math.sin(t) * 0.3 * g, z + 0.1, between(0.1, 0.2) * g, HOE, 0.3, CLASH + between(0, 0.08));
  }
  ctx.sound("duel", x, z, CLASH - 0.42, mine ? 1 : 0.6);
  if (mine) ctx.timeline.at(kit.now + CLASH, () => ctx.jolt(0.07, 3));
}

/** Đánh úp: lá rừng tung lên, ba vệt mực lao ra, dấu chấm than đóng xuống đầu kẻ bị úp. */
export function ambush(ctx: Ctx, e: Of<"ambush">, find: Finder): void {
  const from = find(e.unit);
  const to = find(e.target);
  const x = from?.aimX ?? e.x + 0.5;
  const z = from?.aimZ ?? e.y + 0.5;
  const tx = to?.aimX ?? x + 1;
  const tz = to?.aimZ ?? z;
  if (ctx.zoom === "far") return speck(ctx, "exclaim", tx, tz, SON);
  const { kit, grow: g } = ctx;
  const y = ctx.ground(x, z);
  const ty = ctx.ground(tx, tz);
  const far = Math.hypot(tx - x, tz - z) || 1;
  const dx = (tx - x) / far;
  const dz = (tz - z) / far;
  kit.glyph({ shape: "splat", face: "ground", x, y: y + 0.05, z, size: 1.3 * g, tint: new Color("#35533a"), light: LEAF[1], appear: "spread", life: 1.3, in: 0.12, out: 0.7 });
  for (let i = 0; i < many(ctx, 26); i++) {
    const a = between(0, TAU);
    const v = between(0.6, 2.6);
    kit.glyph({ shape: i % 3 === 2 ? "maple" : "bamboo", face: "tumble", x: x + Math.cos(a) * 0.4, y: y + between(0.1, 0.6) * g, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * v + dx * 1.6, vy: between(1.6, 3.6), vz: Math.sin(a) * v + dz * 1.6, gravity: -3, drag: 1.3, spin: between(3, 8), size: between(0.14, 0.24) * g, tint: LEAF[i % 3]!, light: PAPER, glow: 0.5, delay: between(0, 0.1), life: between(1.1, 1.7) });
  }
  for (const side of [-1, 0, 1]) {
    kit.path({ x: x - dz * side * 0.5 * g, y: y + 0.6 * g, z: z + dx * side * 0.5 * g, tx: tx + dx * 0.3 - dz * side * 0.3, ty: ty + 0.6 * g, tz: tz + dz * 0.3 + dx * side * 0.3, arch: 0.3 * g, width: 0.24 * g, style: "ink", tint: INK, light: LEAF[0], draw: 0.2, tail: 0.75, ease: 1.5, thinHead: 0.12, delay: 0.1 + Math.abs(side) * 0.05, life: 0.62, out: 0.3 });
  }
  const bx = to?.barX ?? tx;
  const bz = to?.barZ ?? tz;
  const top = to ? raised(ctx, to.barY, 18) + 0.5 * g : ty + 1.6 * g;
  kit.glyph({ shape: "burst", x: bx, y: top, z: bz, size: 0.62 * g, tint: SON, light: HOE, delay: 0.34, life: 1, in: 0.1, out: 0.3, vanish: "shrink" });
  kit.glyph({ shape: "exclaim", x: bx, y: top + 0.02, z: bz + 0.05, size: 0.52 * g, tint: PAPER, light: PAPER, appear: "stamp", delay: 0.36, life: 1.25, in: 0.14, out: 0.3 });
  if (to) fall(ctx, to, dx, dz, many(ctx, 4), 0.38);
  ctx.sound("ambush", x, z, 0);
  if (from?.relation === "mine" || to?.relation === "mine") ctx.timeline.at(kit.now + 0.38, () => ctx.jolt(0.06, 5));
}

/** Bẫy sập: nắp đất bật tung, chông mọc quanh đạo quân, răng kẹp khép vào. */
export function trap(ctx: Ctx, e: Of<"trap">, find: Finder): void {
  const unit = find(e.unit);
  const x = unit?.aimX ?? e.x + 0.5;
  const z = unit?.aimZ ?? e.y + 0.5;
  const y = ctx.ground(x, z);
  if (ctx.zoom === "far") speck(ctx, "web", x, z, SON);
  else {
    const { kit, grow: g } = ctx;
    const SNAP = 0.24;
    kit.glyph({ shape: "web", face: "ground", x, y: y + 0.05, z, size: 1.35 * g, tint: SON, light: HOE, appear: "spread", life: 1.9, in: SNAP, out: 0.6 });
    kit.glyph({ shape: "crack", face: "ground", x, y: y + 0.06, z, size: 1.5 * g, tint: INK, light: FX_COLOR.earth, appear: "spread", delay: SNAP - 0.05, life: 1.9, in: 0.1, out: 0.8 });
    const spikes = many(ctx, 14);
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * TAU;
      const r = (i % 2 ? 1.5 : 0.95) * g;
      const sx = x + Math.cos(a) * r;
      const sz = z + Math.sin(a) * r;
      kit.solid({ shape: "shard", face: "up", x: sx, y: ctx.ground(sx, sz) + 0.1 * g, z: sz, size: between(0.55, 0.8) * g, wide: 0.42, tint: new Color("#a5763f"), light: PAPER, glow: 0.5, delay: SNAP - 0.04 + (i % 2) * 0.05, life: 1.5, in: 0.09, out: 0.4, vanish: "shrink" });
    }
    for (let i = 0; i < many(ctx, 12); i++) {
      const a = between(0, TAU);
      const v = between(1, 2.6);
      kit.particles.puff({ x: x + Math.cos(a) * 0.5, y: y + 0.05, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * v, vy: between(0.6, 1.4), vz: Math.sin(a) * v, size: between(0.12, 0.2) * g, grow: 2.2, drag: 2.2, life: 1, tint: FX_COLOR.dust, delay: SNAP });
      if (i % 2) kit.solid({ shape: "rock", x, y: y + 0.1, z, vx: Math.cos(a) * v, vy: between(2.2, 4), vz: Math.sin(a) * v, gravity: -9, floor: y, spin: 9, size: between(0.06, 0.12) * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay: SNAP, life: 1 });
    }
    if (unit) fall(ctx, unit, 0, 0, many(ctx, 5), SNAP);
    if (unit?.relation === "mine") ctx.timeline.at(kit.now + SNAP, () => ctx.jolt(0.07, 6));
  }
  ctx.sound("trap", x, z, 0.1);
  const side = unit?.side ?? "other";
  const weight = unit ? weightOf(e.lost, unit.total) : 0.4;
  const size = numberSize(weight, true);
  ctx.numbers.show((side === "mine" ? "−" : "") + plainNumber(e.lost), unit?.barX ?? x, unit ? overBar(ctx, unit, size) : y + 1.5 * ctx.grow, unit?.barZ ?? z, size, BIG[side], 0.16 + weight * 0.2, 0, 0.28, 1.3);
}

/** Tháp đổ hoặc bẫy bị phá: đá gỗ văng, cột bụi cuộn lên. */
export function structureDown(ctx: Ctx, e: Of<"structure_down">): void {
  const x = e.x + 0.5;
  const z = e.y + 0.5;
  const y = ctx.ground(x, z);
  ctx.sound("collapse", x, z, 0);
  if (ctx.zoom === "far") return speck(ctx, "broken", x, z, INK);
  const { kit, grow: g } = ctx;
  const tall = e.structure === "tower" ? 1 : 0.4;
  kit.glyph({ shape: "crack", face: "ground", x, y: y + 0.05, z, size: 1.9 * g, tint: INK, light: FX_COLOR.earth, appear: "spread", life: 2.6, in: 0.15, out: 1 });
  for (const delay of [0, 0.16]) kit.shell({ shape: "wave", x, y, z, radius: (1.7 + delay * 5) * g, height: 0.7 * g, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.4, delay, life: 0.75 });
  for (let i = 0; i < many(ctx, 20); i++) {
    const a = between(0, TAU);
    const v = between(0.6, 2.4);
    const h = between(0.3, 2) * tall * g;
    const late = between(0, 0.28);
    if (i % 2) kit.solid({ shape: "rock", x: x + Math.cos(a) * 0.3, y: y + h, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * v, vy: between(0.6, 2.6), vz: Math.sin(a) * v, gravity: -9, floor: y + 0.04, spin: 7, size: between(0.09, 0.2) * g, tint: new Color("#9c8b74"), light: PAPER, glow: 0.3, delay: late, life: 1.6 });
    else kit.solid({ shape: "pillar", face: "tumble", x: x + Math.cos(a) * 0.3, y: y + h, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * v, vy: between(0.8, 3), vz: Math.sin(a) * v, gravity: -8, floor: y + 0.05, spin: 6, size: between(0.35, 0.6) * g, wide: 0.13, tint: FX_COLOR.earth, light: FX_COLOR.dust, glow: 0.3, delay: late, life: 1.6 });
    kit.particles.puff({ x: x + Math.cos(a) * 0.4, y: y + h * 0.5, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * v * 0.8, vy: between(0.5, 1.5), vz: Math.sin(a) * v * 0.8, size: between(0.1, 0.19) * g, grow: 2, drag: 1.6, life: 1.4, tint: FX_COLOR.dust, delay: late });
  }
  kit.glyph({ shape: "flag", x, y: y + 1.4 * tall * g, z, vx: 0.9, vy: 1.6, gravity: -3.4, floor: y + 0.2, spin: 1.7, size: 0.36 * g, tint: SON, light: HOE, delay: 0.05, life: 1.7, out: 0.5 });
}

/** Nga Mi chữa giúp một sơn môn: đài sen nở quanh chân núi, hương thuốc và cánh hoa bốc lên, số người khỏi bệnh hiện trên mái. */
export function aid(ctx: Ctx, e: Of<"aid">): void {
  const x = e.x + 0.5;
  const z = e.y + 0.5;
  const y = ctx.ground(x, z);
  const { main, light, accent } = SECT_FX.nga_mi;
  ctx.sound("skill_renew", x, z, 0);
  if (ctx.zoom === "far") return speck(ctx, "lotus", x, z, main);
  const { kit, grow: g } = ctx;
  kit.glyph({ shape: "mandala", face: "ground", x, y: y + 0.06, z, size: 2.9 * g, tint: main, light, appear: "spread", spin: ctx.calm ? 0 : 0.4, life: 2.8, in: 0.35, out: 1 });
  kit.shell({ shape: "lotus", x, y: y + 0.03, z, radius: 2.5 * g, height: 1.1 * g, tint: main, light, delay: 0.12, life: 2.4, in: 0.4, out: 0.8, spin: ctx.calm ? 0 : 0.35 });
  for (const delay of [0.3, 0.75]) kit.shell({ shape: "wave", x, y, z, radius: 2.7 * g, height: 0.5 * g, tint: accent, light, alpha: 0.8, delay, life: 0.9 });
  for (let i = 0; i < many(ctx, 30); i++) {
    const a = between(0, TAU);
    const r = between(1.1, 2.2) * g;
    kit.glyph({ shape: i % 4 ? "petal" : "lotus", face: "tumble", x: x + Math.cos(a) * r, y: y + between(0.1, 0.6) * g, z: z + Math.sin(a) * r, vx: -Math.sin(a) * 0.7, vy: between(1, 2.1), vz: Math.cos(a) * 0.7, drag: 0.6, spin: between(2, 5), size: between(0.12, 0.2) * g, tint: i % 3 ? main : accent, light, delay: 0.3 + between(0, 0.9), life: between(1.4, 2) });
    if (i % 3 === 0) kit.particles.puff({ x: x + Math.cos(a) * r, y: y + 0.1, z: z + Math.sin(a) * r, vx: 0, vy: between(0.5, 1), vz: 0, size: between(0.12, 0.2) * g, grow: 2, drag: 0.8, life: 1.6, tint: light, delay: 0.2 + between(0, 0.8) });
  }
  const size = numberSize(0.7, true);
  ctx.numbers.show("+" + plainNumber(e.count), x, y + 3 * g, z, size, BIG.heal, 0.55, 0, 0.3, 1.8);
}

/** Mở trận: hai binh khí bắt chéo đóng dấu xuống giữa trận, bụi dạt ra. */
export function battleStart(ctx: Ctx, e: Of<"battle_start">): void {
  const x = e.x + 0.5;
  const z = e.y + 0.5;
  const y = ctx.ground(x, z);
  ctx.sound("horn", x, z, 0, 0.8);
  if (ctx.zoom === "far") return speck(ctx, "crossed", x, z, HOE);
  const { kit, grow: g } = ctx;
  kit.glyph({ shape: "fullmoon", x, y: y + 1.5 * g, z, size: 0.5 * g, tint: SON, light: SON, appear: "stamp", life: 1.15, in: 0.16, out: 0.35 });
  kit.glyph({ shape: "crossed", x, y: y + 1.5 * g, z: z + 0.05, size: 0.4 * g, tint: PAPER, light: PAPER, appear: "stamp", delay: 0.04, life: 1.1, in: 0.16, out: 0.35 });
  kit.shell({ shape: "wave", x, y, z, radius: 1.7 * g, height: 0.35 * g, tint: FX_COLOR.dust, light: PAPER, glow: 0.5, delay: 0.14, life: 0.55 });
}

/** Thắng trận: cờ bên thắng cắm xuống giữa vòng nắng, vàng lá rơi. Chỉ vẽ lớn cho trận của mình. */
export function victory(ctx: Ctx, winner: Unit, mine: boolean): void {
  const { aimX: x, aimZ: z } = winner;
  const y = ctx.ground(x, z);
  const tint = RELATION_COLOR[winner.relation];
  if (ctx.zoom === "far") return speck(ctx, "flag", x, z, tint);
  const { kit } = ctx;
  const g = ctx.grow * (mine ? 1 : 0.72);
  kit.glyph({ shape: "sun", face: "ground", x, y: y + 0.05, z, size: 2 * g, tint: HOE, light: PAPER, appear: "spread", spin: ctx.calm ? 0 : 0.35, life: 2.6, in: 0.3, out: 0.9 });
  kit.glyph({ shape: "flag", face: "stand", x, y, z: z - 0.1, size: 0.85 * g, tint, light: HOE, appear: "wipe", life: 2.6, in: 0.22, out: 0.6 });
  kit.shell({ shape: "wave", x, y, z, radius: 1.9 * g, height: 0.45 * g, tint: HOE, light: PAPER, delay: 0.16, life: 0.6 });
  for (let i = 0; i < many(ctx, mine ? 30 : 12); i++) {
    const a = between(0, TAU);
    const v = between(0.4, 1.9);
    kit.glyph({ shape: i % 4 ? "gold" : "plum", face: "tumble", x, y: y + 0.8 * g, z, vx: Math.cos(a) * v, vy: between(2, 4), vz: Math.sin(a) * v, gravity: -2.6, drag: 1, spin: between(3, 8), size: between(0.07, 0.12) * g, tint: i % 4 ? HOE : tint, light: PAPER, delay: 0.2 + between(0, 0.25), life: between(1.5, 2.2) });
  }
}

/** Đạo tan: cờ gãy đổ xuống, áo giấy bị gió cuốn đi, quạ bay lên. */
export function routed(ctx: Ctx, loser: Unit): void {
  const { aimX: x, aimZ: z } = loser;
  const y = ctx.ground(x, z);
  if (ctx.zoom === "far") return;
  const { kit, grow: g } = ctx;
  const color = colorOf(loser);
  kit.glyph({ shape: "splat", face: "ground", x, y: y + 0.045, z, size: 1.5 * g, tint: new Color("#4a4038"), light: FX_COLOR.dust, alpha: 0.8, appear: "spread", life: 2.8, in: 0.3, out: 1.2 });
  kit.glyph({ shape: "flag", face: "stand", x, y, z, angle: 0, spin: 1.1, size: 0.6 * g, tint: RELATION_COLOR[loser.relation], light: PAPER, life: 1.5, in: 0.08, out: 0.6, vanish: "burn" });
  for (let i = 0; i < many(ctx, 22); i++) {
    const a = between(0, TAU);
    kit.glyph({ shape: i % 3 ? "scrap" : "doll", face: "tumble", x: x + Math.cos(a) * between(0, 0.8), y: y + between(0.1, 0.5) * g, z: z + Math.sin(a) * between(0, 0.8), vx: 1.3 + between(-0.5, 0.9), vy: between(0.5, 1.7), vz: -0.5 + between(-0.5, 0.5), gravity: -0.5, drag: 0.3, spin: between(2, 6), size: between(0.08, 0.2) * g, tint: i % 2 ? color.main : color.light, light: PAPER, delay: between(0, 0.35), life: between(1.4, 2.3), out: 0.8 });
  }
  for (let i = 0; i < 3; i++) kit.glyph({ shape: "crow", x: x + between(-0.5, 0.5), y: y + 0.5 * g, z, vx: between(-1.4, 1.4), vy: between(1.1, 1.8), vz: -0.5, size: between(0.14, 0.2) * g, tint: INK, light: FX_COLOR.steel, delay: 0.25 + i * 0.12, life: 1.6, out: 0.5 });
}

/** Ma đầu ngã: ba vòng chấn động, mặt nạ vỡ, khói đen bốc lên rồi vàng lá đổ xuống như mưa. */
export function bossDown(ctx: Ctx, e: Of<"boss_down">): void {
  const x = e.x + 0.5;
  const z = e.y + 0.5;
  const y = ctx.ground(x, z);
  ctx.sound("boss_down", x, z, 0);
  ctx.labels.shout("Ma Đầu đã bại", "mine", x, y + 2.4, z);
  if (ctx.zoom === "far") return speck(ctx, "skull", x, z, SON);
  const { kit } = ctx;
  const g = Math.max(1, ctx.grow);
  kit.glyph({ shape: "burst", x, y: y + 1.3 * g, z, size: 1.55 * g, tint: SON, light: HOE, glow: 1, life: 0.36, in: 0.07, out: 0.22, vanish: "burn" });
  kit.glyph({ shape: "crack", face: "ground", x, y: y + 0.05, z, size: 2.5 * g, tint: INK, light: FX_COLOR.earth, appear: "spread", life: 3, in: 0.2, out: 1.2 });
  for (let i = 0; i < 3; i++) kit.shell({ shape: "wave", x, y, z, radius: (2.4 + i * 0.9) * g, height: (1 - i * 0.2) * g, tint: i ? FX_COLOR.earth : SON, light: HOE, glow: 0.8, delay: i * 0.2, life: 0.9 });
  kit.shell({ shape: "column", x, y, z, radius: 1.1 * g, height: 4 * g, tint: INK, light: SON, delay: 0.1, life: 1.6, in: 0.3, out: 0.8 });
  kit.glyph({ shape: "skull", x, y: y + 1.6 * g, z: z + 0.1, vy: 0.9, size: 0.7 * g, tint: INK, light: PAPER, appear: "stamp", delay: 0.3, life: 1.7, in: 0.2, out: 0.8, vanish: "burn" });
  for (let i = 0; i < many(ctx, 46); i++) {
    const a = between(0, TAU);
    const r = between(0, 2.6) * g;
    kit.glyph({ shape: i % 5 ? "gold" : "plum", face: "tumble", x: x + Math.cos(a) * r, y: y + between(3, 5) * g, z: z + Math.sin(a) * r, vy: -between(0.8, 1.4), vx: between(-0.3, 0.3), drag: 0.05, floor: y + 0.05, spin: between(2, 6), size: between(0.08, 0.15) * g, tint: i % 5 ? HOE : SON, light: PAPER, delay: 0.7 + between(0, 0.9), life: 3, out: 0.6 });
  }
  ctx.timeline.at(kit.now + 0.05, () => ctx.jolt(0.08, 8));
}
