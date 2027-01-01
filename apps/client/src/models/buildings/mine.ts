/** Khoáng Động: vách đá có miệng hang, đường ray và xe quặng. Dáng núi, miệng hang và mạch quặng đổi theo phái. */
import type { SectId } from "@smtb/config";
import { brazier, cloudScroll, flame, gear, gourd, greatSword, hangingLamp, lotus, roof, spire } from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { log, oreCart } from "../props.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import { by, guardian, portal, sectTree, SIDES, thicket, type Build, type Size } from "./common.ts";

type Rock = readonly [x: number, z: number, r: number, h: number];
type Vein = {
  rock: Paint;
  cap: Paint;
  ground: Paint;
  crystal: Paint;
  ore: Paint;
  mouth: "arch" | "moon" | "lotus" | "fang" | "square";
  /** Khung miệng hang và nẹp. */
  frame: (style: Style) => readonly [Paint, Paint];
  /** Xếp từ khối chính tới khối phụ; cỡ nhỏ chỉ dùng mấy khối đầu. */
  peaks: readonly Rock[];
};

const veins: Record<SectId, Vein> = {
  thieu_lam: { rock: "#b98c5e", cap: "#e2c38c", ground: "#d3bd88", crystal: "#e8c15a", ore: "#e8c15a", mouth: "arch", frame: (s) => [s.wall, s.stone], peaks: [[-0.66, -0.42, 0.66, 1.2], [0.66, -0.42, 0.64, 1.1], [0, -0.78, 0.74, 1.66], [-0.98, 0.1, 0.34, 0.6], [1.0, 0.06, 0.36, 0.66]] },
  vo_dang: { rock: "#7c8c80", cap: "#a4b191", ground: "#b0b392", crystal: "#a9d2da", ore: "#a9d2da", mouth: "moon", frame: (s) => [s.wall, s.pillar], peaks: [[-0.62, -0.38, 0.6, 0.86], [0.62, -0.5, 0.56, 1.76], [-0.04, -0.72, 0.7, 1.16], [-0.94, 0.04, 0.36, 0.5], [1.02, 0.02, 0.4, 0.54]] },
  nga_mi: { rock: "#b89d99", cap: "#e6ccc4", ground: "#e2cfbf", crystal: "#eda3b4", ore: "#eda3b4", mouth: "lotus", frame: (s) => [s.wall, s.pillar], peaks: [[-0.64, -0.42, 0.62, 1.16], [0.62, -0.44, 0.6, 1.36], [0, -0.8, 0.7, 1.56], [-1.0, 0.06, 0.34, 0.56], [1.0, 0.04, 0.34, 0.66]] },
  hoa_son: { rock: "#b7c4cb", cap: "#eef1ee", ground: "#b6c4ba", crystal: "#b9cfdd", ore: "#b9cfdd", mouth: "square", frame: (s) => [s.stone, s.pillar], peaks: [[-0.6, -0.46, 0.48, 1.6], [0.64, -0.5, 0.46, 1.36], [0.04, -0.8, 0.58, 1.96], [-1.0, -0.1, 0.34, 1.16], [1.0, -0.14, 0.34, 0.98]] },
  cai_bang: { rock: "#736840", cap: "#95904d", ground: "#9a8a4a", crystal: "#d9a25a", ore: "#d9a25a", mouth: "square", frame: (s) => [s.wall, s.pillar], peaks: [[-0.66, -0.4, 0.7, 0.96], [0.66, -0.42, 0.7, 1.1], [-0.04, -0.78, 0.8, 1.4], [1.0, 0.1, 0.34, 0.5], [-1.0, 0.08, 0.36, 0.46]] },
  duong_mon: { rock: "#4e495b", cap: "#6c6580", ground: "#716a7b", crystal: "!#b6e0a0", ore: "#8fb98a", mouth: "arch", frame: (s) => [s.stoneDark, s.edge], peaks: [[-0.66, -0.4, 0.68, 0.92], [0.64, -0.4, 0.68, 0.98], [0, -0.76, 0.84, 1.2], [-1.02, 0.1, 0.38, 0.6], [1.02, 0.08, 0.36, 0.56]] },
  minh_giao: { rock: "#4b4340", cap: "#6b5148", ground: "#665650", crystal: C.fire, ore: "#8c3a24", mouth: "fang", frame: (s) => ["#4d4340", s.edge], peaks: [[-0.62, -0.42, 0.56, 1.3], [0.62, -0.42, 0.56, 1.2], [0, -0.72, 0.9, 1.5], [-1.02, 0.02, 0.28, 0.9], [1.02, 0, 0.28, 0.84]] },
  mac_gia: { rock: "#67625f", cap: "#918b85", ground: "#87837d", crystal: "#d98f3c", ore: "#d98f3c", mouth: "square", frame: (s) => [s.pillar, s.edge], peaks: [[-0.68, -0.42, 0.66, 1.1], [0.64, -0.44, 0.64, 0.9], [-0.1, -0.8, 0.76, 1.44], [-1.0, 0.06, 0.36, 0.5], [1.02, 0.02, 0.32, 0.5]] },
};

/** Khung và mái che miệng hang. Lỗ hang rộng 0,6 cao 0,68, mặt trước ở z = 0,23. */
function mouth(b: Sculpt, style: Style, size: Size, vein: Vein): void {
  const { sect } = style;
  const moon = vein.mouth === "moon";
  const [frame, trim] = vein.frame(style);
  b.box(0.98, 0.94, 0.5, vein.rock, { z: -0.14 }, { top: 0.9, topPaint: vein.cap });
  b.box(0.86, 0.84, 0.02, "#1d1817", { z: 0.12 });
  portal(b, 1.0, 0.86, 0.12, vein.mouth, moon ? 0.36 : 0.31, moon ? 0.72 : 0.68, frame, trim, { z: 0.17 });
  const y = 0.85;
  switch (sect) {
    case "vo_dang":
      return void roof(b, 1.3, 0.56, style, { y, z: 0.1 }, { detail: "rich", pitch: 0.5, tile: 0.15 });
    case "minh_giao":
      roof(b, 1.2, 0.56, style, { y, z: 0.1 }, { detail: "rich", pitch: 0.9, tile: 0.17, horn: 0.34 });
      // Đôi nanh đá ôm miệng hang.
      for (const k of SIDES) b.smooth(() => b.tube([[k * 0.54, 0, 0.24], [k * 0.74, 0.5, 0.3], [k * 0.6, 1.0, 0.26]], [0.1, 0.07, 0], b.lod(6, 4), "#5a4c47", false), 70);
      return;
    case "mac_gia":
      for (const k of SIDES) b.box(0.12, 1.0, 0.16, style.pillar, { x: k * 0.52, z: 0.2 });
      b.box(1.3, 0.1, 0.2, style.edge, { y: 0.92, z: 0.2 }, { under: true });
      roof(b, 1.34, 0.6, style, { y: 1.02, z: 0.14 }, { detail: "rich" });
      gear(b, by(size, 0.2, 0.24, 0.26), 0.07, 9, { x: 0.52, y: 0.62, z: 0.31 }, style.edge, style.ridge);
      gear(b, 0.13, 0.06, 7, { x: 0.3, y: 0.86, z: 0.31 }, "#b07a35", style.ridge);
      return;
    case "cai_bang":
      for (const k of SIDES) b.tube([[k * 0.56, 0, 0.42], [k * 0.52, 0.86, 0.36]], 0.04, b.lod(6, 4), C.bamboo, false);
      roof(b, 1.34, 0.76, style, { y, z: 0.16, rz: 0.05 }, { detail: "rich", pitch: 0.5, crest: true });
      return;
    default:
      for (const k of SIDES) b.tube([[k * 0.52, 0, 0.3], [k * 0.52, y, 0.28]], 0.042, b.lod(6, 4), style.pillar, false);
      b.box(1.2, 0.07, 0.08, style.pillar, { y: y - 0.05, z: 0.28 }, { under: true });
      roof(b, 1.32, 0.66, style, { y, z: 0.12 }, { detail: "rich", tile: 0.16, pitch: sect === "hoa_son" ? 1.15 : sect === "nga_mi" ? 0.72 : style.pitch * 1.1, gable: sect !== "nga_mi" });
  }
}

/** Chùm tinh thể mọc chĩa ra từ vách. */
function crystals(b: Sculpt, paint: Paint, at: At, count: number): void {
  const light = paint.startsWith("!") ? paint : undefined;
  b.at(at, () => {
    for (let i = 0; i < b.lod(count, 1); i++) {
      b.at({ rz: (i - (count - 1) / 2) * 0.62, rx: 0.34 + (i % 2) * 0.16 }, () => b.lathe([[0.05, -0.04], [0.065, 0.16 - i * 0.02], [0, 0.3 - (i % 2) * 0.08]], b.lod(5, 4), light ?? [paint, mix(paint, C.paper, 0.45)]));
    }
  });
}

/** Tháp trục kéo quặng bằng gỗ hoặc tre. */
function winch(b: Sculpt, style: Style, at: At): void {
  const post = style.sect === "cai_bang" ? C.bamboo : style.pillar;
  b.at(at, () => {
    for (const x of SIDES) for (const z of SIDES) b.tube([[x * 0.24, 0, z * 0.24], [x * 0.11, 0.96, z * 0.11]], 0.032, b.lod(5, 3), post, false);
    if (b.fine) for (let i = 0; i < 4; i++) b.at({ ry: (i * Math.PI) / 2 }, () => b.tube([[-0.18, 0.26, 0.18], [0.15, 0.56, 0.155]], 0.016, 3, post, false));
    if (style.sect === "mac_gia") roof(b, 0.6, 0.6, style, { y: 0.94 }, { detail: "rich" });
    else spire(b, 0.36, style.sect === "vo_dang" ? 10 : style.sect === "nga_mi" ? 6 : 4, style.sect === "hoa_son" ? 0.42 : 0.24, style, { y: 0.94 }, { detail: "rich", tile: 0.16, finial: 0.12 });
    log(b, 0.34, 0.06, { y: 0.7 }, b.lod(7, 5));
    b.tube([[0, 0.66, 0], [0, 0.18, 0]], 0.012, 3, C.straw, false);
    b.lathe([[0.08, 0.04], [0.11, 0.2]], b.lod(7, 5), C.wood, {}, "both");
  });
}

/** Chi tiết riêng của từng phái quanh miệng hang. */
function extras(b: Sculpt, style: Style, size: Size): void {
  switch (style.sect) {
    case "thieu_lam":
      if (size > 1) for (const k of SIDES) guardian(b, style, 0.66, { x: k * 0.62, y: 0.04, z: 0.5 });
      return;
    case "vo_dang":
      cloudScroll(b, 0.5, { x: -0.86, y: 0.04, z: 0.5, ry: 0.4 });
      if (size > 1) cloudScroll(b, 0.46, { x: 0.94, y: 0.04, z: 0.42, ry: -0.3 });
      if (size === 3) sectTree(b, style, { x: -0.54, y: 0.8, z: -0.34, s: 0.5 });
      return;
    case "nga_mi":
      lotus(b, 0.22, b.lod(8, 5), 2, 0.8, { x: -0.84, y: 0.04, z: 0.5 });
      if (size > 1) sectTree(b, style, { x: 1.0, y: 0.03, z: 0.34, s: 0.7 });
      return;
    case "hoa_son":
      // Đe rèn kiếm và kiếm mới đúc.
      b.at({ x: -0.82, y: 0.04, z: 0.5 }, () => {
        b.lathe([[0.14, 0], [0.12, 0.18]], b.lod(7, 5), C.wood);
        b.box(0.26, 0.05, 0.12, C.iron, { y: 0.18 }, { top: 0.8 });
        b.box(0.34, 0.07, 0.14, C.ironLight, { y: 0.23 });
      });
      if (size > 1) for (const [x, z, h] of [[-1.02, 0.3, 0.7], [0.94, 0.36, 0.86]] as const) greatSword(b, h, style, { x, y: 0.02, z, rz: x * 0.1 });
      if (size === 3) sectTree(b, style, { x: 0.66, y: 1.2, z: -0.4, s: 0.5 });
      return;
    case "cai_bang":
      // Giàn giáo tre bám vách.
      for (const x of [0.62, 1.02]) b.tube([[x, 0.02, 0.2], [x, 1.2, 0.04]], 0.03, b.lod(5, 4), C.bamboo, false);
      for (const y of [0.52, 0.94]) b.box(0.56, 0.04, 0.26, C.woodLight, { x: 0.82, y, z: 0.12 - y * 0.1 }, { under: true });
      if (size > 1) gourd(b, 0.4, { x: -0.9, y: 0.04, z: 0.42 });
      return;
    case "duong_mon":
      thicket(b, 3, { x: -0.98, y: 0.02, z: 0.36, s: 0.72 });
      for (const k of SIDES) hangingLamp(b, 0.06, { x: k * 0.42, y: 0.82, z: 0.38 }, style.window, style.edge);
      return;
    case "minh_giao":
      // Miệng núi lửa và dòng dung nham.
      flame(b, 0.24, by(size, 0.5, 0.66, 0.8), { y: by(size, 1.24, 1.38, 1.48), z: -0.72 }, b.lod(3, 2));
      b.lathe([[0.3, 0.045], [0, 0.055]], b.lod(8, 5), C.fireDeep, { x: 0.86, z: 0.5, sz: 0.7 }, "none");
      if (size > 1) brazier(b, 0.12, 0.3, style, { x: -0.84, y: 0.04, z: 0.42 }, b.lod(3, 2));
      return;
    default:
      // Ống đồng dẫn hơi lên vách.
      if (size > 1) b.smooth(() => b.tube([[-0.9, 0.02, 0.44], [-0.9, 0.62, 0.4], [-0.8, 0.84, 0.2], [-0.74, 0.84, -0.1]], 0.05, b.lod(6, 4), "#b07a35", false), 50);
  }
}

export const mine: Build = (b, style, size) => {
  const vein = veins[style.sect];
  const s = by(size, 0.9, 1.13, 1.36);
  b.at({ s, z: s * 0.06 }, () => {
    terrace(b, outline(b, 2.45, 2.2, b.lod(13, 9), style.sect === "mac_gia" ? 6 : 2.8, 0.04), 0, 0.05, { spread: 0.04, cliff: vein.rock, lip: vein.cap, top: vein.ground, bands: 1, rough: 0 });
    for (const [x, z, r, h] of vein.peaks.slice(0, size + 2)) b.rock(r, h * by(size, 0.9, 1, 1.06), vein.rock, { x, z: z * 0.86, sz: 0.8 }, { sides: b.lod(9, 6), top: vein.cap });
    mouth(b, style, size, vein);
    // Đường ray chạy ra ngoài.
    const ties = b.lod(size + 3, 3);
    for (let i = 0; i < ties; i++) b.box(0.44, 0.03, 0.07, C.woodDark, { y: 0.045, z: lerp(0.3, 1.02, i / (ties - 1)) });
    for (const k of SIDES) b.box(0.035, 0.055, 0.82, C.ironLight, { x: k * 0.14, y: 0.045, z: 0.66 });
    oreCart(b, { z: 0.72, y: 0.085, s: 0.85 }, vein.ore, size > 1);
    // Tinh thể lộ trên vách và đống quặng.
    const glints: readonly P[] = [[-0.62, 0.62, 0.16], [0.68, 0.5, 0.18], [-1.0, 0.3, 0.3], [0.98, 0.42, 0.26]];
    for (const [i, [x, y, z]] of glints.slice(0, size + 1).entries()) crystals(b, vein.crystal, { x, y, z, rz: -x * 0.5, s: 1.15 + i * 0.08 }, i % 2 ? 2 : 3);
    const heap: readonly P2[] = [[0.6, 0.7], [0.82, 0.58], [0.68, 0.52]];
    for (const [i, [x, z]] of heap.slice(0, size).entries()) b.rock(0.17 - i * 0.02, 0.2, vein.ore, { x, y: 0.03, z }, { sides: 6, top: style.sect === "minh_giao" ? C.fireDeep : mix(vein.ore, C.paper, 0.35) });
    if (size === 3 || (size === 2 && style.sect === "mac_gia")) winch(b, style, { x: -0.66, y: 0.04, z: 0.72, s: 0.76 });
    extras(b, style, size);
  });
};
