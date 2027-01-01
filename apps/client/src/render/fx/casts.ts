import { type ActiveSkill, heroes, type HeroId } from "@smtb/config";
import type { Effect } from "@smtb/protocol";
import { heroes as heroText } from "@smtb/text";
import { Color } from "three";
import type { SoundName } from "../../audio/index.ts";
import { clamp } from "../common/noise.ts";
import { HOE, INK } from "../common/palette.ts";
import { ailments } from "./auras.ts";
import { between, colorOf, type Ctx, many, overBar, type Unit } from "./context.ts";
import { impact } from "./impacts.ts";
import { hitStop, numberSize, shakeOf, weightOf } from "./intensity.ts";
import { FX_COLOR } from "./kit.ts";
import { NUMBER_STYLE, type NumberStyle, plainNumber } from "./numbers.ts";
import { type Aim, type Cast, signatures } from "./signatures/index.ts";

type SignatureEffect = Extract<Effect, { kind: "signature" }>;

export const CAST_SOUND: Record<ActiveSkill["kind"], SoundName> = {
  guard: "skill_guard",
  sweep: "skill_sweep",
  frontal: "skill_frontal",
  lifesteal: "skill_lifesteal",
  reflect: "skill_reflect",
  renew: "skill_renew",
  poison: "skill_poison",
  hinder: "skill_hinder",
};

const styled = (style: NumberStyle, smear: Color): NumberStyle => ({ ...style, smear });
/** Số của đòn lớn: có nền vệt mực. */
export const BIG = {
  mine: styled(NUMBER_STYLE.mine, new Color("#fbf1d8")),
  foe: styled(NUMBER_STYLE.foe, INK),
  ally: styled(NUMBER_STYLE.ally, new Color("#fbf1d8")),
  other: styled(NUMBER_STYLE.other, INK),
  heal: NUMBER_STYLE.heal,
} satisfies Record<string, NumberStyle>;

/** Chỗ đích đứng, lấy từ bên đang giao chiến nếu biết, không thì từ bản đồ. */
export type Finder = (id: string) => Unit | null;

/** Diễn một tuyệt kỹ: lấy đà chung, hình riêng của hiệp khách, rồi mọi thứ xảy ra lúc chạm đích. */
export function cast(ctx: Ctx, effect: SignatureEffect, find: Finder): void {
  const { kit } = ctx;
  const caster = find(effect.unit);
  const hero: HeroId = effect.hero;
  const sect = heroes[hero].sect;
  const spec = signatures[hero];
  const x = caster ? caster.leadX : effect.x + 0.5;
  const z = caster ? caster.leadZ : effect.y + 0.5;
  const y = ctx.ground(x, z);
  const relation = caster?.relation ?? "foe";

  const aims: Aim[] = [];
  const victims: (Unit | null)[] = [];
  let power = 0;
  for (const hit of effect.hits) {
    const unit = find(hit.unit);
    if (!unit) continue;
    const weight = weightOf(hit.lost, unit.total);
    power = Math.max(power, weight);
    aims.push({ id: unit.id, x: unit.aimX, y: ctx.ground(unit.aimX, unit.aimZ), z: unit.aimZ, weight, radius: unit.radius });
    victims.push(unit);
  }
  const strikes = aims.length > 0;
  const yaw = caster?.yaw ?? 0;
  if (!strikes) aims.push({ id: "", x: x + Math.sin(yaw) * 1.3, y, z: z + Math.cos(yaw) * 1.3, weight: 0, radius: 1 });
  const healed: Aim[] = [];
  for (const heal of effect.healed ?? []) {
    const unit = find(heal.unit);
    if (unit) healed.push({ id: unit.id, x: unit.leadX, y: unit.leadY, z: unit.leadZ, weight: weightOf(heal.count, unit.total), radius: unit.radius });
  }
  const body: Aim = caster ? { id: caster.id, x: caster.x, y: caster.y, z: caster.z, weight: 0, radius: caster.radius } : { id: effect.unit, x, y, z, weight: 0, radius: 1 };
  const first = aims[0]!;
  const reach = Math.hypot(first.x - x, first.z - z) || 1;
  const color = colorOf({ kind: "army", sect });
  const g = ctx.grow;
  let seed = (Math.random() * 2 ** 31) | 0;
  const rand = (): number => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const shown: Cast = {
    kit, hero, sect, color, relation, x, y, z,
    dirX: (first.x - x) / reach,
    dirZ: (first.z - z) / reach,
    yaw: Math.atan2(first.x - x, first.z - z),
    body, aims, strikes, healed,
    ailments: caster ? ailments(caster) : [],
    power: clamp(Math.max(power, 0.35), 0, 1),
    grow: g,
    count: (n) => many(ctx, n),
    calm: ctx.calm,
    rand,
    between: (low, high) => low + rand() * (high - low),
    ground: ctx.ground,
    at: (seconds, run) => ctx.timeline.at(kit.now + seconds, run),
  };
  if (caster) caster.castAt = kit.now;

  if (ctx.zoom !== "far") {
    windUp(ctx, x, y, z, color, caster?.relation === "mine");
    ctx.labels.shout(heroText[hero].skill, relation === "mine" ? "mine" : relation === "foe" ? "foe" : "ally", x, y + 1.5 * g, z);
    spec.play(shown);
  } else if (relation === "mine") {
    kit.glyph({ shape: "burst", x, y: y + 1, z, size: 1.1 * g, tint: color.main, light: FX_COLOR.white, delay: 0.3, life: 0.7, vanish: "burn" });
  }
  const kind = heroes[hero].active?.kind;
  const sound = spec.sound ?? (kind && CAST_SOUND[kind]);
  if (sound) ctx.sound(sound, x, z, 0, relation === "mine" ? 1 : 0.8);

  // Lúc chạm đích: số, chớp, giấy vụn, giật lùi, dừng hình.
  const mineIn = relation === "mine" || victims.some((v) => v?.relation === "mine");
  effect.hits.filter((hit) => find(hit.unit)).forEach((hit, i) => {
    const victim = victims[i]!;
    const aim = aims[i]!;
    const delay = spec.impact + i * (spec.stagger ?? 0);
    const dx = aim.x - x;
    const dz = aim.z - z;
    const far = Math.hypot(dx, dz) || 1;
    if (ctx.zoom !== "far") impact(ctx, victim, dx / far, dz / far, aim.weight, true, delay);
    if (victim.side !== "other" || aim.weight > 0.3) {
      const style = BIG[victim.side];
      const size = numberSize(aim.weight, true) * (victim.side === "other" ? 0.72 : 1);
      ctx.numbers.show((victim.side === "mine" ? "−" : "") + plainNumber(hit.lost), victim.barX, overBar(ctx, victim, size), victim.barZ, size, style, 0.16 + aim.weight * 0.2, Math.sign(dx || 1) * 30, delay, 1.3);
    }
    shown.at(delay, () => {
      victim.recoilAt = kit.now;
      victim.recoil = clamp(0.45 + aim.weight, 0, 1);
      victim.pushX = dx / far;
      victim.pushZ = dz / far;
      if (mineIn) ctx.jolt(hitStop(aim.weight, true), shakeOf(aim.weight, true));
    });
    ctx.sound(aim.weight > 0.45 ? "hit_heavy" : "hit_light", aim.x, aim.z, delay, mineIn ? 1 : 0.7);
  });
  for (const [i, heal] of (effect.healed ?? []).filter((h) => find(h.unit)).entries()) {
    const spot = healed[i]!;
    const unit = find(heal.unit)!;
    if (relation === "foe" && unit.side === "other") continue;
    const size = numberSize(spot.weight, true) * 0.8;
    ctx.numbers.show("+" + plainNumber(heal.count), unit.barX, overBar(ctx, unit, size), unit.barZ, size, BIG.heal, 0.25, -Math.sign(first.x - x || 1) * 34, spec.impact + 0.22, 1.35);
  }
}

/** Lấy đà 0,3 giây: nét cọ khép vòng dưới chân, vàng lá và hơi khí hút vào người. */
function windUp(ctx: Ctx, x: number, y: number, z: number, color: { main: Color; light: Color }, mine: boolean): void {
  const { kit, grow: g } = ctx;
  kit.glyph({ shape: "enso", face: "ground", x, y: y + 0.05, z, size: 1.5 * g, tint: color.main, light: color.light, appear: "turn", life: 0.58, in: 0.22, out: 0.24, angle: between(0, 6) });
  kit.shell({ shape: "vortex", x, y, z, radius: 0.72 * g, height: 1.5 * g, from: 1.7, growFor: 0.32, twist: 2, spin: -9, tint: color.main, light: color.light, life: 0.42, in: 0.14, out: 0.14 });
  kit.glyph({ shape: "spark", x, y: y + 0.75 * g, z, size: 0.62 * g, tint: color.main, light: FX_COLOR.white, glow: 1.3, delay: 0.25, life: 0.2, in: 0.06, out: 0.12, vanish: "shrink" });
  const n = many(ctx, mine ? 12 : 8);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + between(-0.2, 0.2);
    const r = between(0.9, 1.35) * g;
    const h = between(0.1, 1.2) * g;
    kit.glyph({ shape: i % 3 ? "gold" : "spark", x: x + Math.cos(a) * r, y: y + h, z: z + Math.sin(a) * r, move: "fly", tx: x, ty: y + 0.6 * g, tz: z, arrive: 0.26, ease: 2, size: between(0.06, 0.1) * g, spin: 6, tint: i % 3 ? HOE : color.main, light: color.light, delay: between(0, 0.05), life: 0.29, out: 0.05, vanish: "shrink" });
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    kit.arc({ x, y: y + 0.08, z, radius: 1.15 * g, radiusEnd: 0.22 * g, from: a, sweep: 2.6, rise: 0.95 * g, width: 0.06 * g, tint: color.main, light: color.light, draw: 0.3, tail: 0.6, ease: 1.4, life: 0.36, out: 0.1 });
  }
}
