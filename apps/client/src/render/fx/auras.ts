import { STATUS } from "@smtb/protocol";
import { Color } from "three";
import { clamp } from "../common/noise.ts";
import { HOE, INK, PAPER, SON } from "../common/palette.ts";
import { colorOf, type Ctx, raised, type Unit } from "./context.ts";
import type { GlyphId } from "./glyphs.ts";
import { FX_COLOR } from "./kit.ts";

/**
 * Trạng thái bám theo đạo quân, vẽ lại mỗi khung hình nên không được cấp phát gì ở đây.
 * Mỗi trạng thái có hai phần: con dấu nhỏ xếp thành hàng trên đầu quân (đọc được dù có mấy cái cùng lúc),
 * và một hình quanh thân. Hình quanh thân chia ba tầng không đè nhau: dưới đất, ngang người, trên cao.
 */
export type Aura = { bit: number; icon: GlyphId; ink: Color; /** Có lợi cho đạo mang nó. */ good: boolean };
export const AURAS: readonly Aura[] = [
  { bit: STATUS.guard, icon: "shield", ink: HOE, good: true },
  { bit: STATUS.reflect, icon: "taiji", ink: new Color("#3f8fa8"), good: true },
  { bit: STATUS.lifesteal, icon: "drop", ink: FX_COLOR.blood, good: true },
  { bit: STATUS.morale, icon: "flag", ink: new Color("#e2572a"), good: true },
  { bit: STATUS.poison, icon: "skull", ink: new Color("#5f9e35"), good: false },
  { bit: STATUS.weaken, icon: "broken", ink: new Color("#6b7686"), good: false },
  { bit: STATUS.mute, icon: "lock", ink: new Color("#7a5fa0"), good: false },
  { bit: STATUS.hold, icon: "link", ink: new Color("#b98a5a"), good: false },
];

/** Hiệu ứng xấu đang bám trên đạo, kể cả cái vừa được giải trong nhịp này mà hình chưa kịp tan. */
export const ailments = (unit: Unit): Aura[] => AURAS.filter((aura, i) => !aura.good && ((unit.status & aura.bit) !== 0 || unit.aura[i]! > 0.3));

const GOOD_SEAL = new Color("#fdf5df");
const BAD_SEAL = new Color("#3a2f2a");
const VENOM = new Color("#b9dd6a");
const TAU = Math.PI * 2;
/** Con dấu cao chừng này điểm ảnh. */
const SEAL_PX = 9.5;
/** Từ mốc đặt thanh quân lên tới giữa con dấu, điểm ảnh: qua hết thanh rồi hở ra một chút. */
const SEAL_LIFT = 28;

export function drawAuras(ctx: Ctx, unit: Unit, time: number, dt: number): void {
  const { aura } = unit;
  const ease = 1 - Math.exp(-dt * 7);
  let shown = 0;
  for (let i = 0; i < AURAS.length; i++) {
    const want = unit.status & AURAS[i]!.bit ? 1 : 0;
    aura[i]! += (want - aura[i]!) * ease;
    if (aura[i]! > 0.03) shown++;
  }
  if (shown === 0 || ctx.zoom === "far") return;
  const { kit, grow: g } = ctx;
  // Bám theo chủ tướng, người đứng thoáng nhất trong trận. Công trình và ma đầu thì ôm cả chân đế.
  const r = unit.kind === "army" ? 0.74 * g : unit.radius;
  const x = unit.leadX;
  const y = unit.leadY;
  const z = unit.leadZ;
  const wave = ctx.calm ? 0 : Math.sin(time * 3);

  // Hàng con dấu nằm ngay trên thanh quân.
  const s = SEAL_PX * ctx.unit;
  const { barX, barZ } = unit;
  const top = raised(ctx, unit.barY, SEAL_LIFT);
  let k = 0;
  for (let i = 0; i < AURAS.length; i++) {
    const level = aura[i]!;
    if (level <= 0.03) continue;
    const a = AURAS[i]!;
    const px = barX + (k - (shown - 1) / 2) * s * 2.25;
    const pop = s * (1 + (1 - level) * 0.9);
    kit.liveGlyph("fullmoon", px, top, barZ, pop, a.good ? GOOD_SEAL : BAD_SEAL, a.good ? GOOD_SEAL : BAD_SEAL, level, 0, 0);
    kit.liveGlyph(a.icon, px, top + s * 0.02, barZ + 0.02, pop * 0.72, a.good ? a.ink : lighter(a.ink), PAPER, level, 0, 0);
    k++;
  }

  const guard = aura[0]!;
  if (guard > 0.03) kit.liveShell("dome", x, y, z, r * 1.22 * (0.8 + 0.2 * guard), 1.12 * g, time * 0.15, HOE, PAPER, guard * 0.62);

  const reflect = aura[1]!;
  if (reflect > 0.03) kit.liveGlyph("taiji", x, y + 0.05, z, r * 1.12 * reflect, colorOf(unit).main, PAPER, 0.85 * reflect, -time * (ctx.calm ? 0.3 : 0.9), 2);

  const steal = aura[2]!;
  if (steal > 0.03) {
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.55 + i * 0.25) % 1;
      const a = i * 1.7 + time * 0.9;
      const d = r * (1.25 - 0.85 * t);
      kit.liveGlyph("drop", x + Math.cos(a) * d, y + (0.15 + t * 0.75) * g, z + Math.sin(a) * d, 0.13 * g * Math.sin(t * Math.PI), FX_COLOR.blood, FX_COLOR.ember, steal, 0, 0);
    }
  }

  const morale = aura[3]!;
  if (morale > 0.03) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      const lick = 0.2 + 0.035 * Math.sin(time * 11 + i * 2.1);
      kit.liveGlyph("flame", x + Math.cos(a) * r * 1.02, y + 0.02, z + Math.sin(a) * r * 1.02, lick * g * morale, SON, HOE, 0.95 * morale, 0.06 * wave, 5);
    }
  }

  const poison = aura[4]!;
  if (poison > 0.03) {
    if (reflect < 0.5) kit.liveGlyph("splat", x, y + 0.045, z, r * 1.15 * poison, FX_COLOR.poison, FX_COLOR.poison, 0.5 * poison, 0.4, 2);
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.6 + i * 0.29) % 1;
      const a = i * 2.4;
      kit.liveGlyph("cloud", x + Math.cos(a) * r * 0.75, y + (0.1 + t * 0.95) * g, z + Math.sin(a) * r * 0.75, (0.13 + 0.12 * t) * g, FX_COLOR.poison, VENOM, poison * Math.min(1, (1 - t) * 2.5) * Math.min(1, t * 6), 0.3 * Math.sin(time * 2 + i), 0);
    }
  }

  const weak = aura[5]!;
  if (weak > 0.03) {
    for (let i = 0; i < 3; i++) {
      // Lá rụng chậm quanh đạo: sức xuống dần.
      const t = (time * 0.4 + i / 3) % 1;
      const a = i * 2.1 + 0.8;
      kit.liveGlyph("feather", x + Math.cos(a) * r * 0.9 + Math.sin(t * 9 + i) * 0.1, y + (1.15 - t) * g, z + Math.sin(a) * r * 0.9, 0.18 * g, AURAS[5]!.ink, PAPER, weak * Math.min(1, t * 5, (1 - t) * 4), Math.sin(t * 9 + i) * 0.7 + Math.PI, 0);
    }
  }

  const mute = aura[6]!;
  if (mute > 0.03) {
    for (let i = 0; i < 2; i++) {
      const a = (i / 2) * TAU + (ctx.calm ? 0 : time * 0.5);
      kit.liveGlyph("talisman", x + Math.cos(a) * r * 1.05, y + (0.32 + 0.05 * Math.sin(time * 2.4 + i * 3)) * g, z + Math.sin(a) * r * 1.05, 0.2 * g * mute, HOE, PAPER, mute, 0.1 * Math.sin(time * 2 + i), 5);
    }
  }

  const hold = aura[7]!;
  if (hold > 0.03) {
    kit.liveArc("chain", x, y + 0.14 * g, z, r * 1.12, 0, TAU, 0, 0.085 * g, AURAS[7]!.ink, FX_COLOR.steel, hold);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      kit.liveGlyph("needle", x + Math.cos(a) * r * 1.12, y + 0.16 * g, z + Math.sin(a) * r * 1.12, 0.17 * g * hold, INK, FX_COLOR.steel, hold, Math.PI, 0);
    }
  }
}

const LIGHTER = new Map<Color, Color>();
/** Bản sáng của một màu để vẽ trên nền dấu tối, làm một lần rồi giữ. */
function lighter(color: Color): Color {
  let found = LIGHTER.get(color);
  if (!found) LIGHTER.set(color, (found = color.clone().lerp(PAPER, 0.35)));
  return found;
}

/** Từ mức nộ này trở lên thì bắt đầu dồn lực. */
export const CHARGE_FROM = 78;
export const chargeOf = (unit: Unit): number => (unit.hero ? clamp((unit.rage - CHARGE_FROM) / (97 - CHARGE_FROM), 0, 1) : 0);

/** Nộ sắp đầy: hơi khí cuộn lên quanh chủ tướng, vàng lá hút vào, vòng mực dưới chân khép dần. */
export function drawCharge(ctx: Ctx, unit: Unit, time: number, charge: number): void {
  if (charge <= 0 || ctx.zoom === "far") return;
  const { kit, grow: g } = ctx;
  const { main, light } = colorOf(unit);
  const x = unit.leadX;
  const y = unit.leadY;
  const z = unit.leadZ;
  const spin = ctx.calm ? 1.2 : 3.2 + charge * 2.5;
  kit.liveGlyph("enso", x, y + 0.055, z, (0.5 + 0.18 * charge) * g, main, light, 0.45 + 0.5 * charge, time * spin * 0.4, 2);
  const rings = charge > 0.55 ? 3 : 2;
  kit.liveShell("vortex", x, y, z, (0.58 - 0.06 * charge) * g, 1.15 * g, -time * spin, main, light, 0.35 + 0.5 * charge);
  for (let i = 0; i < rings; i++) {
    const t = (time * 0.9 + i / rings) % 1;
    const a = time * spin + i * 2.1;
    kit.liveArc("blade", x, y + (0.05 + t * 0.9) * g, z, (0.46 - 0.16 * t) * g, a, 3.4, 0.16 * g, 0.07 * g * charge, main, light, Math.min(1, t * 5, (1 - t) * 4));
  }
  for (let i = 0; i < 4; i++) {
    const t = (time * 1.3 + i * 0.25) % 1;
    const a = i * 1.9 + Math.floor(time * 1.3 + i * 0.25) * 2.4;
    const d = (1 - t * t) * 0.85 * g;
    kit.liveGlyph("gold", x + Math.cos(a) * d, y + (0.15 + 0.55 * t) * g, z + Math.sin(a) * d, 0.095 * g * charge * Math.min(1, t * 6), HOE, light, 1, time * 5 + i, 0);
  }
}
