/** Người giấy gấp: bộ khung chung, binh khí và đệ tử của chín phe. Người cao 1 đơn vị, nhìn về +z, tay phải ở -x. */
import type { BranchId, SectId } from "@smtb/config";
import { C } from "./palette.ts";
import type { At, P, P2, Paint, Sculpt } from "./sculpt.ts";
import { machine } from "./siege.ts";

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
  /** Mặt trước mang màu `trim`. */
  front?: boolean;
  /** Màu mảng lưng. */
  back?: Paint | undefined;
  /** Ít vòng hơn, dành cho đệ tử. */
  lean?: boolean;
};

const SHOULDER_Y = 0.655;
const TAU = Math.PI * 2;

/** Thân áo từ gấu tới cổ. */
export function torso(b: Sculpt, o: Outfit, options: BodyOptions = {}): void {
  const { sides = 6, wide = 1, deep = 0.78, hem = [0.175, 0.15], waist = 0.115, belly = 0, border, front = true, back, lean = false } = options;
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
  if (lean) {
    profile.push([0.15, 0.635], [0.05, 0.715]);
    tones.push(o.robe, o.trim);
  } else {
    profile.push([0.15, 0.61], [0.125, 0.675], [0.05, 0.715]);
    tones.push(o.robe, o.robe, o.trim);
  }
  const paint = (band: number, side: number): Paint => {
    const tone = tones[band]!;
    if (tone !== o.robe) return tone;
    if (back && side === sides / 2) return back;
    return front && side === 0 ? o.trim : tone;
  };
  b.lathe(profile, sides, paint, { sx: wide, sz: deep });
}

type HeadOptions = {
  sides?: number;
  eyes?: Paint | null;
  brow?: Paint;
  /** Mày xếch (1) hay hiền (-1). */
  mood?: number;
  hairline?: "full" | "bald" | "none";
  /** Băng trán. */
  band?: Paint;
  /** Đỉnh đầu khuất dưới nón. */
  covered?: boolean;
  /** Khăn che nửa mặt dưới. */
  mask?: Paint;
  s?: number;
};

/** Đầu: cằm ở y = 0,69, đỉnh ở 1. Mặt số 0 là mặt trước phẳng để đặt mắt. */
export function head(b: Sculpt, o: Outfit, options: HeadOptions = {}): void {
  const { sides = 6, eyes = C.ink, brow, mood = 1, band: headband, covered = false, mask, s = 1 } = options;
  const { hairline = o.hair ? "full" : "none" } = options;
  const fine = sides > 6;
  const profile: P2[] = fine
    ? [[0.06, 0.69], [0.118, 0.735], [0.15, 0.81], [0.15, 0.885], [0.122, 0.955], [0.06, 1]]
    : [[0.095, 0.695], [0.148, 0.79], [0.145, 0.9], [0.075, 1]];
  if (headband) {
    if (fine) profile.splice(4, 0, [0.144, 0.915]);
    else profile.splice(3, 0, [0.135, 0.935]);
  }
  if (covered) profile.pop();
  const last = fine ? 4 : 2;
  const back = (side: number) => side > sides * 0.2 && side < sides * 0.8;
  const hair = o.hair ?? o.skin;
  b.at({ y: 0.69 * (1 - s), s }, () => {
    // Nhận sáng như khối tròn, nếu không cằm và má dưới tối hẳn.
    b.dome([0, 0.74, 0], 0.75, () => b.lathe(profile, sides, (ring, side) => {
      if (mask && ring === 0) return mask;
      // Vòng băng trán chen vào giữa, các vòng trên nó lùi một bậc.
      const at = fine ? 3 : 2;
      if (headband && ring === at) return headband;
      const band = headband && ring > at ? ring - 1 : ring;
      if (hairline === "none") return o.skin;
      if (hairline === "bald") return band > 0 && band < last && back(side) ? hair : o.skin;
      if (band >= last) return hair;
      if (band === last - 1 && fine) return side === 0 ? o.skin : hair;
      return band > 0 && back(side) ? hair : o.skin;
    }, { sz: 0.95 }, covered ? "none" : "top"));
    if (!eyes) return;
    const z = (fine ? 0.15 : 0.146) * Math.cos(Math.PI / sides) * 0.95 + 0.004;
    for (const k of [-1, 1]) {
      const [x, w] = [k * (fine ? 0.034 : 0.041), fine ? 0.014 : 0.017];
      b.face([[x - w, 0.812, z], [x + w, 0.812, z], [x + w, 0.872, z], [x - w, 0.872, z]], eyes);
      if (brow) {
        const [inner, outer] = [k * 0.012, k * 0.058];
        const tilt = mood * 0.008;
        const q: P[] = [[inner, 0.89 - tilt, z + 0.006], [outer, 0.89 + tilt, z + 0.003], [outer, 0.907 + tilt, z + 0.003], [inner, 0.91 - tilt, z + 0.008]];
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
  if (sides > 3) {
    b.box(r * 1.7, 0.06, toe * 2, o.shoe, { x: foot[0], y: foot[1], z: foot[2] + toe * 0.3 }, { top: [0.8, 0.62] });
    return;
  }
  // Giày gấp bốn mặt.
  const [w, back, front] = [r * 0.95, foot[2] - toe * 0.8, foot[2] + toe * 1.4];
  const top: P = [foot[0], 0.085, foot[2] - toe * 0.25];
  const base: P[] = [[foot[0] - w, 0, front], [foot[0] + w, 0, front], [foot[0] + w, 0, back], [foot[0] - w, 0, back]];
  base.forEach((p, i) => b.face([p, base[(i + 1) % 4]!, top], o.shoe));
}

// ───────────── Binh khí ─────────────

const add = (a: P, d: P, k: number): P => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
export function unit(d: P): P {
  const l = Math.hypot(...d);
  return [d[0] / l, d[1] / l, d[2] / l];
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

function crossbow(b: Sculpt, hand: P, dir: P, span: number, wood: Paint, metal: Paint): void {
  b.aim(hand, dir, [0, 1, 0], () => {
    b.box(span * 0.95, 0.04, 0.045, wood, { x: span * 0.18, y: -0.01 }, { under: true });
    const x = span * 0.55;
    b.tube([[x - span * 0.22, 0.02, span * 0.52], [x, 0.03, 0], [x - span * 0.22, 0.02, -span * 0.52]], [0.012, 0.026, 0.012], 3, metal);
    b.tube([[x - 0.06, 0.045, 0], [x + span * 0.3, 0.045, 0]], [0.026, 0], 3, C.steel);
  });
}

/** Ba phi tiêu xòe như nan quạt từ bàn tay. */
function darts(b: Sculpt, hand: P, out: P, length: number, paint: Paint): void {
  for (const k of [-0.45, 0, 0.45]) {
    const d = unit([out[0] + k, out[1], out[2]]);
    const mid = add(hand, d, length * 0.62);
    const tip = add(hand, d, length);
    const w = length * 0.16;
    b.flap([hand, [mid[0] + w, mid[1], mid[2]], tip, [mid[0] - w, mid[1], mid[2]]], paint);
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
function hat(b: Sculpt, r: number, h: number, y: number, paint: Paint | readonly Paint[], under: Paint, sides = 8): void {
  b.lathe([[0, y + 0.02], [r, y], [0, y + h]], sides, (band, side) => (band === 0 ? under : typeof paint === "string" ? paint : paint[side % paint.length]!));
}

// ───────────── Đệ tử ─────────────

export type Force = SectId | "bandit";

const outfits: Record<Force, Outfit> = {
  thieu_lam: { robe: C.hoe, trim: C.son, belt: C.sonDark, pants: C.paper2, shoe: C.woodDark, skin: C.skin, hair: null },
  vo_dang: { robe: "#e6eae4", trim: "#6f97a3", belt: C.ink, pants: "#6f97a3", shoe: C.ink, skin: C.skinPale, hair: C.hair },
  nga_mi: { robe: "#e39aa6", trim: C.paper, belt: "#8f4560", pants: C.paper, shoe: "#8f4560", skin: C.skinPale, hair: C.hair },
  hoa_son: { robe: C.paper, trim: C.cham, belt: C.cham, pants: C.chamDark, shoe: C.ink, skin: C.skinPale, hair: C.hair },
  cai_bang: { robe: C.bambooDark, trim: C.straw, belt: C.earth, pants: C.earth, shoe: C.straw, skin: C.skinDark, hair: C.hair },
  duong_mon: { robe: "#584a70", trim: "#a58fc0", belt: C.ink, pants: "#332b45", shoe: C.ink, skin: C.skinPale, hair: C.hair },
  minh_giao: { robe: C.coal, trim: C.son, belt: C.son, pants: C.sonDark, shoe: C.ink, skin: C.skin, hair: C.sonDark },
  mac_gia: { robe: "#a5673f", trim: "#e0b56a", belt: C.ironDark, pants: C.woodDark, shoe: C.ink, skin: C.skin, hair: C.hair },
  bandit: { robe: C.earth, trim: C.woodLight, belt: C.woodDark, pants: C.stoneDark, shoe: C.woodDark, skin: C.skinDark, hair: C.hair },
};

/** Các phái mặc áo dài chấm đất, che kín chân. */
const gowned: ReadonlySet<Force> = new Set<Force>(["vo_dang", "nga_mi"]);
/** Các phe có đồ nghề nhiều mặt, nên tay áo chỉ ba cạnh. */
const slim: ReadonlySet<Force> = new Set<Force>(["vo_dang", "nga_mi", "hoa_son", "cai_bang", "duong_mon", "mac_gia"]);
/** Màu mảng lưng, nơi khác với áo. */
const backs: Partial<Record<Force, Paint>> = { minh_giao: C.son, thieu_lam: C.sonDark, mac_gia: C.ironDark, duong_mon: "#332b45" };
const tails: Record<Force, Paint> = {
  thieu_lam: C.son,
  vo_dang: C.ink,
  nga_mi: C.paper,
  hoa_son: C.chamLight,
  cai_bang: C.straw,
  duong_mon: "#a58fc0",
  minh_giao: C.son,
  mac_gia: C.hoe,
  bandit: C.sonDark,
};

/** Bánh răng phẳng tám răng trên mặt phẳng xy, tâm ở gốc. */
function gear(b: Sculpt, r: number, paint: Paint, hub: Paint): void {
  for (let i = 0; i < 4; i++) {
    b.at({ rz: (i * Math.PI) / 4, z: i * 0.002 }, () => b.flap([[-r * 0.2, -r, 0], [r * 0.2, -r, 0], [r * 0.2, r, 0], [-r * 0.2, r, 0]], paint));
  }
  const disc = (sides: number, k: number, z: number): P[] => Array.from({ length: sides }, (_, i) => [Math.cos(((i + 0.5) * TAU) / sides) * k, Math.sin(((i + 0.5) * TAU) / sides) * k, z]);
  b.flap(disc(8, r * 0.78, 0.007), paint);
  b.face(disc(4, r * 0.42, 0.012), hub);
}

/** Khiên lớn trước ngực trái, mỗi phe một dáng. */
function shield(b: Sculpt, who: Force): void {
  b.at({ x: 0.17, y: 0.4, z: 0.25, ry: 0.2 }, () => {
    const d = 0.05;
    const diamond = (x: number, y: number, w: number, h: number, paint: Paint): void =>
      b.face([[x, y - h, d * 0.6], [x + w, y, d * 0.6], [x, y + h, d * 0.6], [x - w, y, d * 0.6]], paint);
    if (who === "thieu_lam") {
      b.lathe([[0, -d * 0.7], [0.25, -d * 0.5], [0.1, d * 0.5], [0, d * 1.7]], 6, [C.hoeDark, C.hoe, C.son], { rx: Math.PI / 2 });
    } else if (who === "vo_dang") {
      // Khiên tròn âm dương: nửa giấy nửa mực, mỗi nửa một chấm màu kia.
      const r = 0.26;
      const arc = (from: number): P[] => Array.from({ length: 6 }, (_, i) => [Math.cos(from + (i * Math.PI) / 5) * r, Math.sin(from + (i * Math.PI) / 5) * r, d / 2]);
      b.lathe([[0, -d], [r, -d * 0.2], [r, d / 2]], 10, [C.stoneDark, C.ink], { rx: Math.PI / 2 }, "none");
      b.face(arc(-TAU / 5), C.paper);
      b.face(arc(TAU * 0.3), C.ink);
      diamond(0.12, 0.06, 0.05, 0.05, C.ink);
      diamond(-0.12, -0.06, 0.05, 0.05, C.paper);
    } else if (who === "nga_mi") {
      // Ba cánh sen xòe.
      const petal = (at: At, paint: Paint): void => b.at(at, () => b.flap([[0, -0.1, 0], [0.11, 0.1, 0.02], [0, 0.34, -0.02], [-0.11, 0.1, 0.02]], paint, "#8f4560"));
      petal({ y: -0.1, rz: 0.85 }, "#c97b8c");
      petal({ y: -0.1, rz: -0.85 }, "#c97b8c");
      petal({ y: -0.1, z: 0.03, s: 1.12 }, C.blossomLight);
      petal({ y: -0.13, z: 0.055, s: 0.5 }, "#c97b8c");
    } else if (who === "hoa_son") {
      b.plate([[-0.17, 0.2], [0, 0.3], [0.17, 0.2], [0.15, -0.18], [0, -0.32], [-0.15, -0.18]], d, C.paper, {}, C.cham);
      diamond(0, 0, 0.08, 0.2, C.cham);
    } else if (who === "cai_bang") {
      // Vung nồi đan bằng nan tre.
      b.lathe([[0, -0.01], [0.28, -0.03], [0, 0.1]], 6, (band, side) => (band === 0 ? C.bambooDark : side % 2 ? C.straw : C.woodLight), { rx: Math.PI / 2, y: -0.03 });
    } else if (who === "duong_mon") {
      // Thuẫn cao và hẹp, đầu thuẫn giấu ba ống tiêu.
      b.plate([[-0.13, 0.26], [0.13, 0.26], [0.15, -0.2], [0, -0.38], [-0.15, -0.2]], d, "#332b45", {}, "#a58fc0");
      for (const x of [-0.085, 0, 0.085]) b.lathe([[0.036, 0.2], [0.036, 0.38]], 3, C.silver, { x, z: -0.02 });
      diamond(0, -0.04, 0.07, 0.2, "#a58fc0");
    } else if (who === "minh_giao") {
      b.plate([[-0.22, 0.24], [0, 0.12], [0.22, 0.24], [0.16, -0.12], [0, -0.34], [-0.16, -0.12]], d, C.coal, {}, C.son);
      b.face([[0, -0.2, d * 0.6], [0.09, 0.02, d * 0.6], [0, 0.09, d * 0.6], [-0.1, 0.02, d * 0.6]], C.son);
    } else if (who === "mac_gia") {
      gear(b, 0.29, C.woodLight, C.hoe);
    } else {
      b.plate([[-0.19, 0.17], [-0.05, 0.24], [0.16, 0.2], [0.21, -0.03], [0.14, -0.22], [-0.12, -0.24], [-0.2, -0.04]], d, C.wood, {}, C.woodDark);
      b.face([[-0.2, 0.02, d * 0.6], [0.2, -0.05, d * 0.6], [0.2, 0.03, d * 0.6], [-0.19, 0.1, d * 0.6]], C.ironDark);
    }
  });
}

/** Binh khí cán dài dựng bên tay phải của Hộ Pháp. */
function pole(b: Sculpt, who: Force): void {
  const [x, z] = [-0.35, 0.14];
  const shaft = (top: number, paint: Paint, r = 0.033): void => b.tube([[x, 0, z], [x, top, z]], r, 3, paint, "end");
  if (who === "vo_dang") {
    // Phất trần cán dài, chòm lông trắng rủ về sau.
    shaft(1.12, C.ink, 0.028);
    b.tube([[x, 1.08, z], [x - 0.09, 1.2, z - 0.06], [x - 0.2, 1.02, z - 0.12], [x - 0.22, 0.72, z - 0.14]], [0.04, 0.075, 0.08, 0], 3, C.paper, false);
  } else if (who === "nga_mi") {
    shaft(1.05, "#8f4560", 0.026);
    b.blade([x, 1.05, z], [x, 1.34, z], [1, 0, 0], 0.085, C.steel);
    b.flap([[x, 1.04, z], [x - 0.05, 0.96, z - 0.02], [x - 0.24, 0.86, z - 0.08], [x - 0.16, 1, z - 0.06]], C.son);
  } else if (who === "cai_bang") {
    // Trúc trượng còn nguyên đốt và chùm lá.
    b.tube([[x, 0, z], [x, 0.45, z], [x, 0.9, z], [x, 1.36, z]], [0.04, 0.036, 0.036, 0.032], 3, [C.bamboo, C.bambooDark, C.bamboo], "end");
    b.flap([[x, 1.22, z], [x - 0.12, 1.37, z], [x - 0.28, 1.3, z]], C.leaf);
    b.flap([[x, 1.28, z], [x + 0.24, 1.4, z], [x + 0.09, 1.43, z]], C.leaf);
  } else if (who === "duong_mon") {
    shaft(1.25, C.ink, 0.028);
    b.flap([[x, 0.92, z], [x - 0.17, 0.98, z], [x - 0.2, 1.24, z], [x - 0.09, 1.1, z]], C.silver);
    b.flap([[x, 0.92, z], [x - 0.09, 1.1, z], [x, 1.14, z]], C.silver);
  } else if (who === "mac_gia") {
    shaft(1.12, C.woodDark);
    b.box(0.3, 0.16, 0.15, C.iron, { x: x - 0.02, y: 0.98, z }, { under: true, topPaint: C.ironLight });
  } else if (who === "hoa_son") {
    // Cự kiếm cắm xuống đất.
    b.blade([x, 0.92, z], [x, 0, z], [1, 0, 0], 0.13, C.steel);
    b.flap([[x - 0.14, 0.9, z + 0.03], [x + 0.14, 0.9, z + 0.03], [x + 0.14, 0.95, z + 0.03], [x - 0.14, 0.95, z + 0.03]], C.hoe);
    b.tube([[x, 0.9, z], [x, 1.18, z]], 0.032, 3, C.cham, "end");
  } else {
    shaft(1.2, who === "minh_giao" ? C.ink : C.wood);
  }
}

/** Mũ và búi tóc. */
function headgear(b: Sculpt, who: Force): void {
  if (who === "vo_dang") {
    // Mũ đạo sĩ cao, chóp bằng.
    b.lathe([[0.1, 0.94], [0.125, 1.17]], 4, C.ink, { sz: 0.8 });
  } else if (who === "nga_mi") {
    // Hai búi tóc hai bên.
    for (const k of [-1, 1]) b.lathe([[0.04, -0.06], [0.07, 0.02], [0, 0.09]], 4, C.hair, { x: k * 0.13, y: 0.99, rz: -k * 0.7 });
  } else if (who === "hoa_son") {
    b.lathe([[0.06, 0.98], [0, 1.1]], 4, C.cham, { z: -0.02 });
  } else if (who === "cai_bang") {
    // Tóc bù xù.
    for (const [x, z, tx, tz] of [[0, 0.02, -0.04, 0.14], [-0.06, -0.06, -0.19, -0.05], [0.06, -0.06, 0.17, -0.12]] as const) {
      b.tube([[x, 0.95, z], [tx, 1.12, tz]], [0.06, 0], 3, C.hair, false);
    }
  } else if (who === "duong_mon") {
    // Mũ trùm nhọn ngả về sau, hở mặt trước cho thấy mắt trên khăn che.
    const ring = (r: number, y: number, edge = r): P[] =>
      Array.from({ length: 6 }, (_, i) => [Math.sin(((i - 0.5) * TAU) / 6) * (i < 2 ? edge : r), y, Math.cos(((i - 0.5) * TAU) / 6) * (i < 2 ? edge : r)]);
    // Hai mép trước của tấm phủ gáy chui vào má để không hở mặt trong.
    const [low, high, rim] = [ring(0.14, 0.71, 0.09), ring(0.178, 0.89, 0.135), ring(0.178, 0.89)];
    for (let i = 0; i < 6; i++) {
      const n = (i + 1) % 6;
      if (i > 0) b.face([low[i]!, low[n]!, high[n]!, high[i]!], "#584a70");
      b.face([rim[i]!, rim[n]!, [0, 1.17, -0.05]], "#584a70");
    }
  } else if (who === "minh_giao") {
    // Mào lửa trên khăn trùm.
    b.face([[0.03, 0.97, 0.05], [0, 1.16, -0.08], [-0.03, 0.97, 0.05]], C.son);
    b.face([[0.03, 0.97, 0.05], [0, 0.95, -0.12], [0, 1.16, -0.08]], C.son);
    b.face([[0, 0.95, -0.12], [-0.03, 0.97, 0.05], [0, 1.16, -0.08]], C.son);
  } else if (who === "mac_gia") {
    // Mũ gỗ vành ngắn, chóp bằng.
    b.lathe([[0.21, 0.9], [0.13, 0.95], [0.12, 1.05]], 5, [C.hoe, C.woodDark]);
  } else if (who === "bandit") {
    b.flap([[-0.02, 0.9, -0.13], [0.03, 0.88, -0.14], [0.12, 0.8, -0.24]], C.sonDark);
  }
}

/** Khăn che mặt của Đường Môn. */
const shroud: Paint = "#332b45";

/** Đầu trần đeo băng trán, hoặc đỉnh đầu khuất dưới mũ. */
const crowned = (who: Force): HeadOptions => (who === "thieu_lam" ? { band: C.son } : who === "duong_mon" ? { covered: true, mask: shroud } : { covered: who === "mac_gia" });

/** Hộ Pháp: thân bè, khiên lớn trước ngực, binh khí cán dài dựng bên vai. */
function guard(b: Sculpt, who: Force, o: Outfit): void {
  const gown = gowned.has(who);
  const sides = slim.has(who) ? 3 : 4;
  if (!gown) for (const k of [-1, 1]) leg(b, [k * 0.1, 0.3, 0], [k * 0.13, 0, 0.02], o, { sides: 3, r: 0.06 });
  torso(b, o, { wide: gown ? 1.3 : 1.5, deep: 0.95, hem: gown ? [0.2, 0] : [0.145, 0.16], waist: 0.12, front: who !== "hoa_son", back: backs[who], lean: true });
  head(b, o, crowned(who));
  headgear(b, who);
  // Áo tơi rơm.
  if (who === "cai_bang") b.lathe([[0.27, 0.47], [0.07, 0.72]], 6, (_, side) => (side % 2 ? C.straw : C.woodLight), { sz: 0.8 }, "none");
  arm(b, [-0.2, SHOULDER_Y, 0], null, [-0.33, 0.47, 0.13], o.robe, o.skin, { sides, r: 0.07, cuff: gown ? 0.085 : 0.055 });
  arm(b, [0.2, SHOULDER_Y, 0], null, [0.23, 0.42, 0.2], o.robe, o.skin, { sides, r: 0.07, cuff: 0.055 });
  pole(b, who);
  shield(b, who);
}

/** Hai tay của Kiếm Khách đặt ở đâu để cầm binh khí của phe mình: [phải, trái]. */
const grips: Partial<Record<Force, readonly [P, P]>> = {
  vo_dang: [[-0.24, 0.94, -0.02], [0.14, 0.66, 0.34]],
  nga_mi: [[-0.3, 0.74, 0.1], [0.3, 0.6, 0.12]],
  duong_mon: [[-0.25, 0.52, 0.2], [0.24, 0.52, 0.22]],
  mac_gia: [[-0.26, 0.66, 0.2], [0.24, 0.52, 0.22]],
};

/** Binh khí của Kiếm Khách, mỗi phe một thế vung. */
function drawn(b: Sculpt, who: Force, right: P, left: P): void {
  if (who === "vo_dang") {
    // Một thanh kiếm dài giơ quá đầu, bao kiếm sau lưng.
    b.blade(right, [-0.5, 1.5, -0.22], [0.9, 0.3, 0.3], 0.075, C.steel);
    b.tube([[-0.16, 0.36, -0.13], [0.16, 0.74, -0.14]], 0.028, 3, C.ink);
  } else if (who === "nga_mi") {
    // Đôi quạt và dải lụa vòng sau lưng.
    for (const [hand, k] of [[right, -1], [left, 1]] as const) {
      const at = (a: number, r: number): P => [hand[0] + k * Math.cos(a) * r, hand[1] + Math.sin(a) * r, hand[2] + 0.02];
      const rim = [at(-0.7, 0.24), at(-0.05, 0.28), at(0.6, 0.28), at(1.25, 0.26), at(1.8, 0.22)];
      b.flap([hand, ...(k > 0 ? rim : rim.reverse())], "#c97b8c", C.blossomLight);
    }
    scarf(b, [right, [-0.42, 0.95, -0.28], [0, 1.2, -0.46], [0.42, 0.9, -0.34], [0.62, 0.4, -0.2]], 0.14, C.paper, "#e39aa6");
  } else if (who === "hoa_son") {
    b.blade(right, [-0.62, 1.22, 0.02], [0.8, 0.6, 0], 0.07, C.steel);
    b.blade(left, [0.72, 0.28, 0.5], [0.3, 1, 0], 0.07, C.steel);
  } else if (who === "cai_bang") {
    // Gậy trúc dài vung ngang bằng hai tay, hồ lô sau lưng.
    const d = unit([left[0] - right[0], left[1] - right[1], left[2] - right[2]]);
    b.tube([add(right, d, -0.5), add(right, d, -0.1), add(left, d, 0.05), add(left, d, 0.4)], 0.032, 3, [C.bamboo, C.bambooDark, C.bamboo]);
    b.lathe([[0, -0.1], [0.09, 0], [0.035, 0.1], [0, 0.18]], 4, [C.hoe, C.hoe, C.son], { x: 0.03, y: 0.45, z: -0.16, rz: 0.3 });
  } else if (who === "duong_mon") {
    // Hai móc câu cầm ngược, lưỡi quặp dọc cẳng tay.
    for (const [hand, k] of [[right, -1], [left, 1]] as const) {
      b.tube([add(hand, [k * 0.2, -0.3, 1], 0.12), hand, add(hand, [k * 0.75, 0.25, -0.5], 0.3), add(hand, [k * 0.7, 0.75, -0.75], 0.48)], [0.02, 0.04, 0.045, 0], 3, C.silver, false);
    }
  } else if (who === "mac_gia") {
    // Hai bánh cưa quay trên cán ngắn, hòm đồ nghề sau lưng.
    for (const [hand, turn] of [[right, -0.5], [left, 0.5]] as const) {
      b.at({ x: hand[0] * 1.3, y: hand[1] + 0.05, z: hand[2] + 0.07, ry: turn }, () => {
        for (let i = 0; i < 3; i++) b.at({ rz: (i * Math.PI) / 6, z: i * 0.006 }, () => b.flap([[-0.14, -0.14, 0], [0.14, -0.14, 0], [0.14, 0.14, 0], [-0.14, 0.14, 0]], C.ironLight));
        b.face([[-0.05, 0, 0.03], [0, -0.05, 0.03], [0.05, 0, 0.03], [0, 0.05, 0.03]], C.hoe);
      });
    }
    b.box(0.2, 0.22, 0.12, C.wood, { y: 0.44, z: -0.15 }, { topPaint: C.hoe });
  } else {
    const steel = who === "minh_giao" ? C.silver : who === "bandit" ? C.stone : C.steel;
    const blade = (hand: P, dir: P, up: P) => b.aim(hand, dir, up, () => b.plate([[0, -0.03], [0.34, -0.085], [0.52, 0.06], [0, 0.03]], 0.025, steel));
    blade(right, [-0.55, 0.85, -0.15], [0.85, 0.55, 0]);
    blade(left, [0.75, -0.3, 0.5], [0.2, 1, 0]);
  }
}

/** Kiếm Khách: chạy chúi người, chân xoạc rộng, binh khí vung chéo. */
function swift(b: Sculpt, who: Force, o: Outfit): void {
  const sides = slim.has(who) ? 3 : 4;
  leg(b, [-0.06, 0.32, 0.03], [-0.2, 0, 0.14], o, { sides: 3 });
  leg(b, [0.06, 0.32, -0.02], [0.19, 0, -0.15], o, { sides: 3 });
  b.at({ y: 0.3, rx: who === "duong_mon" ? 0.42 : 0.24, ry: -0.12 }, () =>
    b.at({ y: -0.3 }, () => {
      torso(b, o, { wide: 0.86, deep: 0.72, hem: gowned.has(who) ? [0.2, 0.13] : [0.16, 0.2], waist: 0.095, back: backs[who], lean: true });
      head(b, o, crowned(who));
      headgear(b, who);
      const [right, left] = grips[who] ?? [[-0.25, 0.7, 0.16], [0.24, 0.52, 0.22]];
      arm(b, [-0.13, SHOULDER_Y, 0], null, right, o.robe, o.skin, { sides, r: 0.04, cuff: 0.05 });
      arm(b, [0.13, SHOULDER_Y, 0], null, left, o.robe, o.skin, { sides, r: 0.04, cuff: 0.05 });
      drawn(b, who, right, left);
      if (who === "nga_mi") return;
      const tail = (x: number, y: number): void => scarf(b, [[0.02, 0.71, -0.06], [x, y, -0.3], [x * 0.6, y + 0.1, -0.56]], 0.1, tails[who]);
      tail(0.16, 0.74);
      if (who === "duong_mon") tail(-0.18, 0.8);
    }),
  );
}

/** Nón của Ám Khí, mỗi phe một kiểu. */
function wideHat(b: Sculpt, who: Force): void {
  if (who === "vo_dang") {
    b.lathe([[0.1, 0.9], [0.33, 0.95], [0.1, 1], [0.06, 1.13]], 8, (band, side) => (band !== 1 ? C.ink : side % 2 ? "#5f8794" : "#a9c4c9"));
  } else if (who === "nga_mi") {
    // Nón rủ màn the quanh vai, hở phía trước.
    hat(b, 0.29, 0.17, 0.93, [C.paper, "#e39aa6"], "#c97b8c");
    const rim = (i: number, r: number, y: number): P => [Math.sin(((i + 0.5) * Math.PI) / 4) * r, y, Math.cos(((i + 0.5) * Math.PI) / 4) * r];
    for (let i = 0; i < 7; i++) b.flap([rim(i, 0.3, 0.6), rim(i + 1, 0.3, 0.6), rim(i + 1, 0.27, 0.935), rim(i, 0.27, 0.935)], i % 2 ? C.blossomLight : "#e39aa6", "#c97b8c");
  } else if (who === "cai_bang") {
    // Nón lá rách, vành nham nhở.
    const rim = (i: number): P => {
      const r = [0.4, 0.3, 0.37, 0.27, 0.36][i % 5]!;
      return [Math.sin((i * Math.PI) / 5) * r, 0.9 - (i % 2) * 0.03, Math.cos((i * Math.PI) / 5) * r];
    };
    for (let i = 0; i < 10; i++) b.flap([rim(i), rim((i + 1) % 10), [0, 1.1, 0]], i % 4 ? "#a78f52" : C.bambooDark, C.woodDark);
  } else if (who === "mac_gia") {
    // Nón gỗ vuông.
    b.lathe([[0.1, 0.92], [0.36, 0.92], [0.34, 0.97], [0.1, 1.07]], 4, [C.woodDark, C.hoe, "#8b6a4c"]);
  } else if (who === "duong_mon") {
    headgear(b, who);
  } else {
    hat(b, 0.32, 0.17, 0.915, who === "thieu_lam" ? C.straw : who === "hoa_son" ? C.paper : who === "minh_giao" ? [C.coal, C.son] : C.woodLight, who === "minh_giao" ? C.son : C.woodDark);
  }
}

/** Ám Khí: nón rộng vành, đứng yên một chỗ mà ném hoặc bắn. */
function ranged(b: Sculpt, who: Force, o: Outfit): void {
  const gown = gowned.has(who);
  const sides = slim.has(who) ? 3 : 4;
  const bow = who === "minh_giao" || who === "bandit" || who === "mac_gia";
  const pipe = who === "duong_mon";
  if (!gown) {
    leg(b, [-0.07, 0.3, 0], [-0.11, 0, -0.06], o, { sides: 3 });
    leg(b, [0.07, 0.3, 0], [0.11, 0, 0.08], o, { sides: 3 });
  }
  torso(b, o, { wide: 0.95, hem: gown ? [0.21, 0] : [0.185, 0.14], waist: 0.11, back: backs[who], lean: true });
  head(b, o, { covered: true });
  wideHat(b, who);
  const right: P = bow ? [-0.14, 0.6, 0.3] : pipe ? [-0.06, 0.74, 0.3] : [-0.3, 0.8, 0.2];
  const left: P = bow ? [0.06, 0.57, 0.3] : pipe ? [0.05, 0.76, 0.5] : [0.24, 0.46, 0.16];
  arm(b, [-0.15, SHOULDER_Y, 0], null, right, o.robe, o.skin, { sides, r: 0.045, cuff: 0.06 });
  arm(b, [0.15, SHOULDER_Y, 0], null, left, o.robe, o.skin, { sides, r: 0.045, cuff: 0.06 });
  /** Ba món nhỏ kẹp giữa các ngón tay, xòe như nan quạt. */
  const fan = (spread: number, points: readonly P[], paint: Paint, back: Paint): void => {
    for (const k of [-1, 0, 1]) b.at({ x: right[0], y: right[1] + 0.02, z: right[2] + 0.02, rz: 0.2 - k * spread }, () => b.flap(points, paint, back));
  };
  if (bow) {
    crossbow(b, [-0.06, 0.6, 0.3], [0, 0.05, 1], 0.42, C.wood, who === "bandit" ? C.woodDark : who === "mac_gia" ? C.hoeDark : C.son);
    // Hộp tên của nỏ liên châu.
    if (who === "mac_gia") b.box(0.1, 0.14, 0.2, C.hoe, { x: -0.06, y: 0.64, z: 0.34 });
  } else if (who === "vo_dang") {
    fan(0.5, [[0, 0, 0], [0.045, 0.3, 0], [0, 0.42, 0], [-0.045, 0.3, 0]], C.steel, C.silver);
  } else if (who === "nga_mi") {
    fan(0.8, [[0, 0, 0], [0.08, 0.13, 0.03], [0, 0.26, 0], [-0.08, 0.13, 0.03]], "#c97b8c", C.blossomLight);
  } else if (who === "cai_bang") {
    // Dây ném đá quay trên đầu.
    b.tube([right, [-0.5, 1.02, 0.1], [-0.46, 1.24, -0.06]], 0.014, 3, C.straw, false);
    b.lathe([[0, -0.1], [0.11, 0], [0, 0.1]], 5, C.stoneDark, { x: -0.45, y: 1.29, z: -0.08 });
  } else if (pipe) {
    // Ống tiêu dài kề miệng, áo choàng xòe như cánh dơi.
    b.tube([[0, 0.775, 0.12], [0, 0.82, 0.92]], [0.026, 0.034], 4, C.bamboo);
    for (const k of [-1, 1]) {
      b.at({ sx: k }, () => {
        b.flap([[0, 0.7, -0.05], [0.02, 0.2, -0.3], [0.2, 0.3, -0.24], [0.14, 0.7, -0.05]], "#a58fc0", "#332b45");
        b.flap([[0.14, 0.7, -0.05], [0.2, 0.3, -0.24], [0.36, 0.2, -0.14], [0.2, 0.62, -0.02]], "#a58fc0", "#332b45");
      });
    }
  } else {
    darts(b, [right[0], right[1] + 0.03, right[2] + 0.02], [-0.15, 0.9, 0.25], 0.26, who === "hoa_son" ? C.chamLight : C.ironDark);
  }
}

/** Cơ Quan: một người đẩy cỗ máy. Người ít mặt phẳng hơn, dành tam giác cho máy. */
function siege(b: Sculpt, who: Force, o: Outfit): void {
  const back = -0.44;
  const hair = o.hair ?? o.skin;
  b.at({ z: back }, () => {
    leg(b, [-0.06, 0.32, 0], [-0.1, 0, 0.12], o, { sides: 3 });
    leg(b, [0.06, 0.32, -0.02], [0.1, 0, -0.14], o, { sides: 3 });
    b.at({ y: 0.3, rx: 0.3 }, () =>
      b.at({ y: -0.3 }, () => {
        b.lathe([[0.15, 0.2], [0.1, 0.42], [0.145, 0.62], [0.05, 0.71]], 5, (band, side) => (band === 2 || side === 0 ? o.trim : o.robe), {}, "none");
        const jaw = who === "duong_mon" ? shroud : o.skin;
        b.dome([0, 0.74, 0], 0.75, () =>
          b.lathe([[0.085, 0.7], [0.14, 0.8], [0.13, 0.91], [0.06, 1]], 5, (band, side) => (band === 0 ? jaw : band === 2 || side > 0 ? hair : o.skin)),
        );
        for (const x of [-0.04, 0.04]) b.face([[x - 0.017, 0.815, 0.117], [x + 0.017, 0.815, 0.117], [x + 0.017, 0.875, 0.112], [x - 0.017, 0.875, 0.112]], C.ink);
        headgear(b, who);
      }),
    );
  });
  // Hai tay vịn càng xe.
  for (const k of [-1, 1]) b.tube([[k * 0.13, 0.63, back + 0.1], [k * 0.15, 0.47, back + 0.3]], [0.045, 0.05], 3, o.robe);
  machine(b, who);
}

export function troop(b: Sculpt, who: Force, branch: BranchId): void {
  const o = who === "bandit" ? { ...outfits.bandit, hair: C.sonDark } : outfits[who];
  const draw = { guard, swift, ranged, siege }[branch];
  b.at({ s: 0.55 }, () => draw(b, who, o));
}
