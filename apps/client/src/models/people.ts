/** Người giấy gấp: bộ khung chung, binh khí và chín loại đệ tử. Người cao 1 đơn vị, nhìn về +z, tay phải ở -x. */
import type { BranchId, SectId } from "@smtb/config";
import { C } from "./palette.ts";
import type { P, P2, Paint, Sculpt } from "./sculpt.ts";

export type Outfit = {
  robe: Paint;
  /** Tà trước, cổ áo. */
  trim: Paint;
  belt: Paint;
  pants: Paint;
  shoe: Paint;
  skin: Paint;
  /** `null` là đầu trọc. */
  hair: Paint | null;
};

type BodyOptions = {
  sides?: number;
  /** Bề ngang vai và thân so với người thường. */
  wide?: number;
  deep?: number;
  /** Vạt áo: [bán kính, độ cao]. */
  hem?: P2;
  waist?: number;
  belly?: number;
  /** Viền gấu áo. */
  border?: Paint;
  /** Số mặt phía trước mang màu `trim`. */
  front?: boolean;
};

export const SHOULDER_Y = 0.655;

/** Thân áo từ gấu tới cổ. */
export function torso(b: Sculpt, o: Outfit, options: BodyOptions = {}): void {
  const { sides = 6, wide = 1, deep = 0.78, hem = [0.175, 0.15], waist = 0.115, belly = 0, border, front = true } = options;
  const profile: P2[] = [hem];
  const tones: Paint[] = [];
  if (border) {
    profile.push([hem[0] * 0.95 + waist * 0.05, hem[1] + 0.045]);
    tones.push(border);
  }
  if (belly) {
    profile.push([belly, 0.37], [belly * 0.97, 0.43]);
    tones.push(o.robe, o.belt);
  } else {
    profile.push([waist, 0.385], [waist * 0.98, 0.435]);
    tones.push(o.robe, o.belt);
  }
  profile.push([0.15, 0.61], [0.125, 0.675], [0.05, 0.715]);
  tones.push(o.robe, o.robe, o.trim);
  const paint = (band: number, side: number): Paint => {
    const tone = tones[band]!;
    return front && side === 0 && tone === o.robe ? o.trim : tone;
  };
  b.lathe(profile, sides, paint, { sx: wide, sz: deep });
}

type HeadOptions = { sides?: number; eyes?: Paint | null; brow?: Paint; hairline?: "full" | "bald" | "none"; s?: number; y?: number; lean?: number };

/** Đầu: cằm ở y = 0,69, đỉnh ở 1. Mặt số 0 là mặt trước phẳng để đặt mắt. */
export function head(b: Sculpt, o: Outfit, options: HeadOptions = {}): void {
  const { sides = 6, eyes = C.ink, brow, s = 1, y = 0 } = options;
  const { hairline = o.hair ? "full" : "none" } = options;
  const fine = sides > 6;
  const profile: P2[] = fine
    ? [[0.06, 0.69], [0.118, 0.735], [0.15, 0.81], [0.15, 0.885], [0.122, 0.955], [0.06, 1]]
    : [[0.095, 0.695], [0.148, 0.79], [0.145, 0.9], [0.075, 1]];
  const last = profile.length - 2;
  const back = (side: number) => side > sides * 0.2 && side < sides * 0.8;
  const hair = o.hair ?? o.skin;
  b.at({ y: y + 0.69 * (1 - s), s, rx: options.lean ?? 0 }, () => {
    b.lathe(profile, sides, (band, side) => {
      if (hairline === "none") return o.skin;
      if (hairline === "bald") return band > 0 && band < last && back(side) ? hair : o.skin;
      if (band >= last) return hair;
      if (band === last - 1 && fine) return side === 0 ? o.skin : hair;
      return band > 0 && back(side) ? hair : o.skin;
    }, { sz: 0.95 });
    if (!eyes) return;
    const z = (fine ? 0.15 : 0.146) * Math.cos(Math.PI / sides) * 0.95 + 0.004;
    for (const k of [-1, 1]) {
      const x = k * (fine ? 0.034 : 0.04);
      b.face([[x - 0.013, 0.825, z], [x + 0.013, 0.825, z], [x + 0.013, 0.868, z], [x - 0.013, 0.868, z]], eyes);
      if (brow) {
        const [inner, outer] = [k * 0.012, k * 0.058];
        const q: P[] = [[inner, 0.882, z + 0.006], [outer, 0.898, z + 0.003], [outer, 0.915, z + 0.003], [inner, 0.902, z + 0.008]];
        b.face(k > 0 ? q : q.reverse(), brow);
      }
    }
  });
}

/** Tay áo từ vai qua khuỷu tới bàn tay. */
export function arm(
  b: Sculpt,
  shoulder: P,
  elbow: P | null,
  hand: P,
  sleeve: Paint,
  skin: Paint,
  options: { sides?: number; r?: number; cuff?: number; trim?: Paint } = {},
): void {
  const { sides = 4, r = 0.05, cuff = 0.055, trim = sleeve } = options;
  const from = elbow ?? shoulder;
  const at = (t: number): P => [from[0] + (hand[0] - from[0]) * t, from[1] + (hand[1] - from[1]) * t, from[2] + (hand[2] - from[2]) * t];
  const wrist = at(0.8);
  if (elbow) {
    b.tube([shoulder, elbow, at(0.62), wrist, at(0.81), at(1.14)], [r, r * 0.95, (r + cuff) / 2, cuff, r * 0.62, r * 0.66], sides, [sleeve, sleeve, trim, trim, skin]);
  } else {
    b.tube([shoulder, wrist, at(1.1)], [r, cuff, r * 0.62], sides, [sleeve, skin]);
  }
}

export function leg(b: Sculpt, hip: P, foot: P, o: Outfit, options: { r?: number; sides?: number; toe?: number } = {}): void {
  const { r = 0.05, sides = 4, toe = 0.07 } = options;
  const ankle: P = [foot[0], foot[1] + 0.05, foot[2] - 0.01];
  b.tube([hip, ankle], [r, r * 0.78], sides, o.pants, false);
  b.at({ x: foot[0], y: foot[1], z: foot[2] + toe * 0.3 }, () => b.box(r * 1.7, 0.06, toe * 2, o.shoe, {}, { top: [0.8, 0.62] }));
}

// ───────────── Binh khí ─────────────

const add = (a: P, d: P, k: number): P => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
export function unit(d: P): P {
  const l = Math.hypot(...d);
  return [d[0] / l, d[1] / l, d[2] / l];
}

export function staff(b: Sculpt, from: P, to: P, r: number, paint: Paint, caps: Paint | null, sides = 5): void {
  b.tube([from, to], r, sides, paint);
  if (!caps) return;
  const d = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  for (const t of [0, length - r * 5]) b.tube([add(from, d, t - r * 0.2), add(from, d, t + r * 5)], r * 1.35, sides, caps);
}

/** Kiếm thẳng. `side` là hướng bản lưỡi. */
export function sword(b: Sculpt, hand: P, dir: P, length: number, side: P, width = 0.05, steel: Paint = C.steel, hilt: Paint = C.hoe): void {
  const d = unit(dir);
  b.tube([add(hand, d, -0.1), add(hand, d, 0.05)], width * 0.3, 4, C.woodDark);
  b.aim(add(hand, d, 0.05), d, side, () => b.box(width * 0.5, width * 2.4, width * 0.7, hilt, { y: -width * 1.2 }, { under: true }));
  b.blade(add(hand, d, 0.06), add(hand, d, 0.06 + length), side, width, steel);
}

/** Đao bản rộng, sống thẳng lưỡi cong. `up` là phía sống đao. */
export function saber(b: Sculpt, hand: P, dir: P, up: P, length: number, width: number, steel: Paint = C.steel, hilt: Paint = C.hoe): void {
  const d = unit(dir);
  b.tube([add(hand, d, -0.1), add(hand, d, 0.05)], width * 0.16, 4, C.woodDark);
  b.aim(add(hand, d, 0.05), d, up, () => {
    b.plate(
      [[0, -width * 0.24], [length * 0.45, -width * 0.42], [length * 0.78, -width * 0.52], [length, width * 0.34], [length * 0.72, width * 0.14], [0, width * 0.24]],
      width * 0.14,
      steel,
    );
    b.box(0.03, width * 0.8, width * 0.4, hilt, { y: -width * 0.4 }, { under: true });
  });
}

export function crossbow(b: Sculpt, hand: P, dir: P, span: number, wood: Paint, metal: Paint): void {
  b.aim(hand, dir, [0, 1, 0], () => {
    b.box(span * 0.95, 0.04, 0.045, wood, { x: span * 0.18, y: -0.01 }, { under: true });
    const x = span * 0.55;
    b.tube([[x - span * 0.22, 0.02, span * 0.52], [x, 0.03, 0], [x - span * 0.22, 0.02, -span * 0.52]], [0.012, 0.026, 0.012], 3, metal);
    b.blade([x - 0.02, 0.045, 0], [x + span * 0.28, 0.045, 0], [0, 0, 1], 0.05, C.steel);
  });
}

/** Ba phi tiêu xòe như nan quạt từ bàn tay. */
export function darts(b: Sculpt, hand: P, out: P, length: number, paint: Paint): void {
  for (const k of [-0.45, 0, 0.45]) {
    const d = unit([out[0] + k, out[1], out[2]]);
    const mid = add(hand, d, length * 0.62);
    const tip = add(hand, d, length);
    const [w, t] = [length * 0.16, length * 0.06];
    b.face([hand, [mid[0] + w, mid[1], mid[2] + t], tip, [mid[0] - w, mid[1], mid[2] + t]], paint);
    b.face([[mid[0] - w, mid[1], mid[2] - t], tip, [mid[0] + w, mid[1], mid[2] - t], hand], paint);
  }
}

/** Dải khăn bay về phía sau, hai mặt. */
export function scarf(b: Sculpt, path: readonly P[], width: number, paint: Paint, back: Paint = paint): void {
  b.sheet(
    path.map(([x, y, z], i) => {
      const w = width * (i === path.length - 1 ? 0.55 : 1);
      return [[x, y - w / 2, z], [x, y + w / 2, z]];
    }),
    paint,
    back,
  );
}

/** Nón rộng vành. */
export function hat(b: Sculpt, r: number, h: number, y: number, paint: Paint, under: Paint, sides = 8): void {
  b.lathe([[0, y + 0.02], [r, y]], sides, under, {}, "none");
  b.lathe([[r, y], [0, y + h]], sides, paint);
}

// ───────────── Đệ tử ─────────────

const outfits: Record<SectId | "bandit", Outfit> = {
  thieu_lam: { robe: C.hoe, trim: C.son, belt: C.sonDark, pants: C.paper2, shoe: C.woodDark, skin: C.skin, hair: null },
  hoa_son: { robe: C.paper, trim: C.cham, belt: C.cham, pants: C.chamDark, shoe: C.ink, skin: C.skinPale, hair: C.hair },
  minh_giao: { robe: C.coal, trim: C.son, belt: C.son, pants: C.sonDark, shoe: C.ink, skin: C.skin, hair: C.sonDark },
  bandit: { robe: C.earth, trim: C.woodLight, belt: C.woodDark, pants: C.stoneDark, shoe: C.woodDark, skin: C.skinDark, hair: C.hair },
};

/** Khiên lớn trước ngực trái, mỗi phe một dáng. */
function shield(b: Sculpt, who: SectId | "bandit"): void {
  b.at({ x: 0.17, y: 0.4, z: 0.25, ry: 0.2 }, () => {
    const d = 0.05;
    if (who === "thieu_lam") {
      b.lathe([[0.25, -d], [0.23, 0], [0.08, d * 0.5], [0, d * 1.6]], 6, [C.hoeDark, C.son, C.hoe], { rx: Math.PI / 2 });
    } else if (who === "hoa_son") {
      b.plate([[-0.17, 0.2], [0, 0.3], [0.17, 0.2], [0.15, -0.18], [0, -0.32], [-0.15, -0.18]], d, C.paper, {}, C.cham);
      b.face([[0, -0.2, d * 0.6], [0.08, 0, d * 0.6], [0, 0.2, d * 0.6], [-0.08, 0, d * 0.6]], C.cham);
    } else if (who === "minh_giao") {
      b.plate([[-0.22, 0.24], [0, 0.12], [0.22, 0.24], [0.16, -0.12], [0, -0.34], [-0.16, -0.12]], d, C.son, {}, C.ink);
      b.face([[0, -0.2, d * 0.6], [0.09, 0.02, d * 0.6], [0, 0.07, d * 0.6], [-0.09, 0.02, d * 0.6]], C.ink);
    } else {
      b.plate([[-0.19, 0.17], [-0.05, 0.24], [0.16, 0.2], [0.21, -0.03], [0.14, -0.22], [-0.12, -0.24], [-0.2, -0.04]], d, C.wood, {}, C.woodDark);
      b.face([[-0.2, 0.02, d * 0.6], [0.2, -0.05, d * 0.6], [0.2, 0.03, d * 0.6], [-0.19, 0.1, d * 0.6]], C.ironDark);
    }
  });
}

function headgear(b: Sculpt, who: SectId | "bandit", branch: BranchId): void {
  if (branch === "ranged") return;
  if (who === "hoa_son") {
    b.lathe([[0.055, 0.98], [0.05, 1.05], [0, 1.08]], 4, [C.cham, C.hair, C.hair], { z: -0.02 });
  } else if (who === "minh_giao") {
    // Mào lửa trên khăn trùm.
    b.face([[0.03, 0.97, 0.05], [0, 1.16, -0.08], [-0.03, 0.97, 0.05]], C.son);
    b.face([[0.03, 0.97, 0.05], [0, 0.95, -0.12], [0, 1.16, -0.08]], C.son);
    b.face([[0, 0.95, -0.12], [-0.03, 0.97, 0.05], [0, 1.16, -0.08]], C.son);
  } else if (who === "bandit") {
    b.face([[-0.02, 0.9, -0.13], [0.03, 0.88, -0.14], [0.12, 0.8, -0.24]], C.sonDark);
    b.face([[0.12, 0.8, -0.24], [0.03, 0.88, -0.14], [-0.02, 0.9, -0.13]], C.sonDark);
  } else {
    // Băng trán.
    b.lathe([[0.15, 0.885], [0.15, 0.925]], 6, C.son, { sz: 0.95 }, "none");
  }
}

export function troop(b: Sculpt, who: SectId | "bandit", branch: BranchId): void {
  const o = outfits[who];
  const cloth: Outfit = who === "bandit" ? { ...o, hair: C.sonDark } : o;
  b.at({ s: 0.55 }, () => {
    if (branch === "guard") {
      leg(b, [-0.1, 0.3, 0], [-0.13, 0, 0.02], o, { sides: 3, r: 0.06 });
      leg(b, [0.1, 0.3, 0], [0.13, 0, 0.02], o, { sides: 3, r: 0.06 });
      torso(b, cloth, { wide: 1.5, deep: 0.95, hem: [0.145, 0.16], waist: 0.12 });
      head(b, cloth);
      headgear(b, who, branch);
      arm(b, [-0.2, SHOULDER_Y, 0], null, [-0.33, 0.47, 0.13], o.robe, o.skin, { r: 0.07, cuff: 0.055 });
      arm(b, [0.2, SHOULDER_Y, 0], null, [0.23, 0.42, 0.2], o.robe, o.skin, { r: 0.07, cuff: 0.055 });
      const paint = who === "minh_giao" ? C.ink : who === "hoa_son" ? C.chamDark : C.wood;
      b.tube([[-0.35, 0.0, 0.14], [-0.35, 1.2, 0.14]], 0.03, 4, paint);
      shield(b, who);
    } else if (branch === "swift") {
      leg(b, [-0.06, 0.32, -0.02], [-0.12, 0, -0.2], o, { sides: 3 });
      leg(b, [0.06, 0.32, 0.03], [0.1, 0, 0.18], o, { sides: 3 });
      b.at({ y: 0.3, rx: 0.24, ry: -0.12 }, () =>
        b.at({ y: -0.3 }, () => {
          torso(b, cloth, { wide: 0.86, deep: 0.72, hem: [0.16, 0.2], waist: 0.095 });
          head(b, cloth);
          headgear(b, who, branch);
          // Hai lưỡi vung chéo thành chữ X.
          const right: P = [-0.25, 0.7, 0.16];
          const left: P = [0.24, 0.52, 0.22];
          arm(b, [-0.13, SHOULDER_Y, 0], null, right, o.robe, o.skin, { r: 0.04, cuff: 0.05 });
          arm(b, [0.13, SHOULDER_Y, 0], null, left, o.robe, o.skin, { r: 0.04, cuff: 0.05 });
          if (who === "hoa_son") {
            b.blade(right, [-0.62, 1.22, 0.02], [0.8, 0.6, 0], 0.07, C.steel);
            b.blade(left, [0.72, 0.28, 0.5], [0.3, 1, 0], 0.07, C.steel);
          } else {
            const steel = who === "minh_giao" ? C.silver : who === "bandit" ? C.stone : C.steel;
            const blade = (hand: P, dir: P, up: P) => b.aim(hand, dir, up, () => b.plate([[0, -0.03], [0.34, -0.085], [0.52, 0.06], [0, 0.03]], 0.025, steel));
            blade(right, [-0.55, 0.85, -0.15], [0.85, 0.55, 0]);
            blade(left, [0.75, -0.3, 0.5], [0.2, 1, 0]);
          }
          const tail = who === "thieu_lam" ? C.son : who === "hoa_son" ? C.chamLight : who === "minh_giao" ? C.son : C.sonDark;
          scarf(b, [[0.02, 0.71, -0.06], [0.16, 0.74, -0.3], [0.1, 0.84, -0.56]], 0.1, tail);
        }),
      );
    } else {
      leg(b, [-0.07, 0.3, 0], [-0.11, 0, -0.06], o, { sides: 3 });
      leg(b, [0.07, 0.3, 0], [0.11, 0, 0.08], o, { sides: 3 });
      torso(b, cloth, { wide: 0.95, hem: [0.185, 0.14], waist: 0.11 });
      head(b, { ...cloth, hair: cloth.hair }, {});
      const straw = who === "thieu_lam" ? C.straw : who === "hoa_son" ? C.paper : who === "minh_giao" ? C.ink : C.woodLight;
      hat(b, 0.32, 0.17, 0.915, straw, who === "minh_giao" ? C.son : C.woodDark, 8);
      const bow = who === "minh_giao" || who === "bandit";
      const hand: P = bow ? [-0.14, 0.6, 0.3] : [-0.3, 0.8, 0.2];
      arm(b, [-0.15, SHOULDER_Y, 0], null, hand, o.robe, o.skin, { r: 0.045, cuff: 0.06 });
      arm(b, [0.15, SHOULDER_Y, 0], null, bow ? [0.06, 0.57, 0.3] : [0.24, 0.46, 0.16], o.robe, o.skin, { r: 0.045, cuff: 0.06 });
      if (bow) crossbow(b, [-0.06, 0.6, 0.3], [0, 0.05, 1], 0.42, C.wood, who === "bandit" ? C.woodDark : C.son);
      else darts(b, [hand[0], hand[1] + 0.03, hand[2] + 0.02], [-0.15, 0.9, 0.25], 0.26, who === "hoa_son" ? C.chamLight : C.ironDark);
    }
  });
}
