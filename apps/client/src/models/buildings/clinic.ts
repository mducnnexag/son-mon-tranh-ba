/** Dược Lư: nhà thuốc có hồ lô ngọc trên nóc, lò luyện đan trước sân. Lò, giàn phơi và vườn thuốc đổi theo phái. */
import type { SectId } from "@smtb/config";
import { cauldron, flame, gear, gourd, greatSword, hangingLamp, horn, lotus, ribbon, taiji } from "../architecture.ts";
import { outline, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import { blossom, by, guardian, hut, leanTo, sectTree, SIDES, slab, thicket, type Build, type Size } from "./common.ts";

/** Lò luyện đan ba chân, cửa lò đỏ lửa, `lid` vẽ thứ đặt trên nắp. Cao khoảng 0,85. */
function furnace(b: Sculpt, at: At, body: Paint, trim: Paint, sides: number, lid: () => void): void {
  const n = b.lod(sides, Math.min(sides, 6));
  const dark = mix(body, C.ink, 0.35);
  b.at(at, () => {
    for (const a of [0.5, 2.6, 4.7]) b.tube([[Math.sin(a) * 0.26, 0, Math.cos(a) * 0.26], [Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17]], [0.045, 0.06], b.lod(4, 3), dark, false);
    b.smooth(() => b.lathe([[0.08, 0.13], [0.23, 0.2], [0.28, 0.35], [0.22, 0.5]], n, (band, side) => (band === 1 && side === 0 ? C.fire : body), {}, "both"), 50);
    b.lathe([[0.2, 0.48], [0.25, 0.53], [0.25, 0.57], [0.16, 0.57]], n, [trim, trim, dark]);
    if (b.fine) b.lathe([[0.285, 0.33], [0.295, 0.36], [0.28, 0.39]], n, trim, {}, "none");
    b.lathe([[0.18, 0.57], [0.13, 0.68], [0.05, 0.73]], n, [body, dark]);
    for (const k of SIDES) b.tube([[k * 0.25, 0.42, 0], [k * 0.37, 0.5, 0], [k * 0.34, 0.64, 0]], [0.03, 0.03, 0.02], b.lod(4, 3), trim);
    flame(b, 0.1, 0.17, { z: 0.06 }, b.lod(2, 1));
    b.at({ y: 0.72 }, lid);
  });
}

const knob = (b: Sculpt, paint: Paint) => (): void => b.lathe([[0.04, 0], [0.07, 0.05], [0, 0.15]], b.lod(6, 4), paint);

/** Giàn phơi: hai tầng nia tre đựng lá thuốc. */
function rack(b: Sculpt, w: number, at: At, leaves: readonly [Paint, Paint], post: Paint = C.woodDark): void {
  const n = b.lod(4, 2);
  b.at(at, () => {
    for (const k of SIDES) for (const j of SIDES) b.tube([[(k * w) / 2, 0, j * 0.16], [(k * w) / 2, 0.56, j * 0.11]], 0.022, b.lod(4, 3), post, false);
    for (const [i, y] of [0.22, 0.48].entries()) {
      b.box(w * 1.06, 0.035, 0.34, C.bamboo, { y }, { under: true });
      for (let j = 0; j < n; j++) b.lathe([[0.1, 0], [0.08, 0.04], [0, 0.075]], b.lod(6, 4), leaves[(i + j) % 2]!, { x: lerp(-w * 0.38, w * 0.38, j / (n - 1)), y: y + 0.03, sz: 1.2, ry: j });
    }
  });
}

/** Luống thuốc thẳng hàng. */
function herbs(b: Sculpt, at: At, cols: number, rows: number, draw: (i: number) => void): void {
  b.at(at, () => {
    b.box(cols * 0.19 + 0.06, 0.04, rows * 0.2 + 0.04, "#7f6144", {}, { topPaint: "#8f6f4d" });
    for (let i = 0; i < cols * rows; i++) b.at({ x: ((i % cols) - (cols - 1) / 2) * 0.19, y: 0.035, z: (Math.floor(i / cols) - (rows - 1) / 2) * 0.2, ry: i }, () => draw(i));
  });
}

const sprout = (b: Sculpt, bloom: Paint) => (i: number): void => b.lathe([[0.045, 0], [0.09, 0.09], [0, 0.2]], b.lod(5, 4), [C.leafDark, i % 2 ? C.leaf : bloom]);

/** Chum sành bịt vải. */
function jar(b: Sculpt, at: At, skin: Paint, lid: Paint): void {
  b.at(at, () => b.lathe([[0.09, 0], [0.16, 0.13], [0.14, 0.27], [0.08, 0.32], [0.11, 0.35], [0, 0.4]], b.lod(8, 5), [skin, skin, skin, lid, lid]));
}

const grounds: Record<SectId, { top: Paint; rim: Paint; side: Paint }> = {
  thieu_lam: { top: "#cdb98a", rim: "#cfc2a2", side: "#a3957a" },
  vo_dang: { top: "#cdc9a4", rim: "#dbd3b8", side: "#8c917a" },
  nga_mi: { top: "#f1e3d6", rim: "#ecdbd1", side: "#b9939a" },
  hoa_son: { top: "#b7c5bb", rim: "#d3dadb", side: "#9fabb1" },
  cai_bang: { top: "#8f9544", rim: "#7c8340", side: "#7c6b40" },
  duong_mon: { top: "#857b86", rim: "#77708a", side: "#5f5866" },
  minh_giao: { top: "#736058", rim: "#9a3322", side: "#4f4440" },
  mac_gia: { top: "#888a8c", rim: "#6f7275", side: "#575c60" },
};

/** Sân và vườn riêng của từng phái. `s` là hệ số cỡ. */
function garden(b: Sculpt, style: Style, size: Size, s: number): void {
  const y = 0.09;
  const oven: At = { x: 0.68 * s, y, z: 0.46 * s, s: by(size, 0.95, 1.15, 1.36) };
  const front: At = { x: -0.62 * s, y, z: 0.72 * s, ry: 0.14 };
  const back: At = { x: 0.9 * s, y, z: -0.4 * s, ry: -0.5 };
  const wide = by(size, 0.66, 0.8, 0.94);
  switch (style.sect) {
    case "thieu_lam":
      furnace(b, oven, "#c98f2c", style.ridge, 9, knob(b, C.hoe));
      rack(b, wide, front, [C.leaf, C.dongLight]);
      if (size > 1) rack(b, wide, back, [C.leaf, C.hoe]);
      if (size === 3) herbs(b, { x: 0.12, y, z: 1.22 }, 5, 2, sprout(b, C.hoe));
      return;
    case "vo_dang":
      furnace(b, oven, "#6f8f8a", "#3b4448", 8, () => {
        b.at({ y: 0.13, rx: Math.PI / 2 }, () => {
          b.lathe([[0.15, -0.04], [0.15, -0.002]], b.lod(12, 7), "#3b4448", {}, "both");
          taiji(b, 0.13, {});
        });
      });
      rack(b, wide, front, [C.leaf, "#9fc0a4"], style.pillar);
      if (size > 1) sectTree(b, style, { x: 1.0 * s, y, z: -0.4 * s, s: by(size, 0, 0.8, 1) });
      if (size === 3) herbs(b, { x: 0.12, y, z: 1.2 }, 5, 2, sprout(b, "#cfe0df"));
      return;
    case "nga_mi":
      // Ao sen nhỏ bên lò, lụa nhuộm phơi trên sào.
      furnace(b, oven, "#c77f8f", "#f3dccf", 8, knob(b, C.hoe));
      b.lathe([[0.36 * s, 0.02], [0, 0.025]], b.lod(12, 7), "#8fc0bd", { x: 0.08 * s, y, z: 0.94 * s, sz: 0.6 }, "none");
      lotus(b, 0.15, b.lod(7, 5), 2, 0.75, { x: 0, y: y + 0.02, z: 0.94 * s });
      lotus(b, 0.1, b.lod(6, 5), 1, 0.6, { x: 0.24 * s, y: y + 0.02, z: 0.9 * s });
      b.at({ ...front, x: -0.78 * s, z: 0.56 * s }, () => {
        for (const k of SIDES) b.tube([[k * wide * 0.56, 0, 0], [k * wide * 0.54, 0.8, 0]], 0.022, b.lod(5, 3), style.pillar, false);
        b.tube([[-wide * 0.66, 0.78, 0], [wide * 0.66, 0.78, 0]], 0.018, 4, style.pillar);
        for (const [i, paint] of ["~#fffaf2", "~#f3b9c0", "~#fffaf2"].entries()) {
          const x = (i - 1) * wide * 0.36;
          ribbon(b, [[x - 0.12, 0.58, 0.02], [x, 0.56, 0.06], [x + 0.12, 0.58, 0.02]], 0.38, paint, paint);
        }
      });
      if (size > 1) sectTree(b, style, { x: 0.98 * s, y, z: -0.36 * s, s: by(size, 0, 0.85, 1.05) });
      return;
    case "hoa_son":
      furnace(b, oven, "#5f7488", "#2f4a6d", 6, knob(b, C.steel));
      rack(b, wide, front, [C.leaf, "#9ec4b2"], style.pillar);
      b.rock(0.34 * s, by(size, 0.5, 0.8, 1.1), "#b2bfc7", { x: 0.96 * s, y: 0.04, z: -0.46 * s }, { sides: b.lod(8, 5), top: "#b0c3b4" });
      sectTree(b, style, { x: 0.96 * s, y: by(size, 0.42, 0.7, 0.98), z: -0.46 * s, s: 0.56 * s });
      if (size > 1) greatSword(b, by(size, 0, 0.9, 1.2), style, { x: -1.08 * s, y: 0.06, z: 0.34 * s, rz: 0.1 });
      if (size === 3) herbs(b, { x: 0.12, y, z: 1.2 }, 5, 2, sprout(b, "#c9dbe6"));
      return;
    case "cai_bang":
      // Chái tranh phơi lá, chum rượu thuốc, hồ lô cao bằng người.
      cauldron(b, by(size, 0.24, 0.3, 0.36), { x: 0.64 * s, y, z: 0.5 * s }, "#7f9a52");
      gourd(b, by(size, 0.62, 0.84, 1.24), { x: -0.88 * s, y, z: 0.5 * s, rz: 0.06 });
      if (size > 1) rack(b, wide, { x: -0.14 * s, y, z: 0.94 * s, ry: 0.06 }, [C.leaf, C.bamboo], C.bamboo);
      if (size === 3) sectTree(b, style, { x: -0.96 * s, y, z: -0.3 * s, s: 1.55 });
      if (size > 1) leanTo(b, style, 0.66, 0.8, 0.46, { x: 0.52 * s, y, z: -0.34 * s });
      for (const [x, z] of ([[1.0, 0.14], [1.08, 0.36], [0.9, 0.0]] as const).slice(0, size)) jar(b, { x: x * s, y, z: z * s, s: by(size, 0.8, 0.9, 1) }, "#8c5a3a", C.son);
      return;
    case "duong_mon":
      // Vạc độc sủi xanh và dãy chum ủ.
      cauldron(b, by(size, 0.24, 0.3, 0.36), { x: 0.66 * s, y, z: 0.46 * s }, style.window, "#4a4352", false);
      for (const [x, z] of ([[-0.98, 0.5], [-0.76, 0.62], [-0.54, 0.7], [-0.92, 0.78]] as const).slice(0, size + 1)) jar(b, { x: x * s, y, z: z * s, s: by(size, 0.9, 1, 1.1) }, "#5d5468", "#7fa06a");
      thicket(b, 4, { x: 0.94 * s, y: 0.07, z: -0.42 * s, s: by(size, 0.9, 1.1, 1.3) });
      if (size > 1) guardian(b, style, by(size, 0, 0.82, 0.95), { x: 0.1, y, z: 0.84 * s });
      if (size === 3) herbs(b, { x: -0.1, y, z: 1.3 }, 4, 1, (i) => {
        b.tube([[0, 0, 0], [0.01, 0.16, 0]], 0.012, 3, C.leafDark, false);
        b.lathe([[0.02, 0.12], [0.07, 0.2], [0, 0.28]], 5, i % 2 ? "#a77fc0" : style.window);
      });
      return;
    case "minh_giao":
      furnace(b, oven, "#57423c", style.edge, 5, () => flame(b, 0.1, 0.4, {}, b.lod(3, 1)));
      for (const k of SIDES) horn(b, (0.68 + k * 0.38) * s, 0.46 * s, y, by(size, 0.5, 0.66, 0.84), 0.06, "#4d4340", style.edge);
      for (const [x, z] of ([[-0.84, 0.5], [-0.62, 0.7], [-0.84, 0.82]] as const).slice(0, size)) jar(b, { x: x * s, y, z: z * s, s: by(size, 0.9, 1, 1.1) }, "#5d3a30", style.edge);
      if (size > 1) guardian(b, style, by(size, 0, 0.84, 1), { x: 0.94 * s, y, z: -0.4 * s });
      if (size === 3) herbs(b, { x: 0.02, y, z: 1.24 }, 5, 1, (i) => b.lathe([[0.04, 0], [0.08, 0.08], [0, 0.26]], 4, i % 2 ? C.fireDeep : C.sonDark));
      return;
    default: {
      // Nồi chưng cất bằng đồng: bầu tròn, ống cong sang thùng hứng.
      const coil: readonly P[] = [[0, 0.78, 0], [-0.12, 0.88, 0], [-0.34, 0.78, 0.02], [-0.5, 0.6, 0.04], [-0.5, 0.28, 0.04]];
      b.at(oven, () => {
        b.lathe([[0.28, 0], [0.26, 0.2]], b.lod(9, 6), (_, side) => (side === 0 ? C.fire : style.stoneDark));
        b.smooth(() => b.lathe([[0.2, 0.19], [0.29, 0.34], [0.26, 0.5], [0.1, 0.62], [0.07, 0.8]], b.lod(10, 6), "#c27e3c"), 60);
        b.lathe([[0.3, 0.33], [0.3, 0.38]], b.lod(10, 6), style.edge, {}, "none");
        b.smooth(() => b.tube(coil, 0.035, b.lod(6, 4), "#b07a35"), 50);
        b.lathe([[0.13, 0], [0.15, 0.16], [0.13, 0.3]], b.lod(8, 5), [C.wood, style.roof], { x: -0.5, z: 0.04 });
        gear(b, 0.13, 0.05, 7, { x: 0.2, y: 0.36, z: 0.24, ry: 0.7 }, style.edge, style.ridge);
      });
      rack(b, wide, front, [C.leaf, C.hoe], style.pillar);
      if (size > 1) b.at({ x: 0.96 * s, y, z: -0.42 * s }, () => {
        b.lathe([[0.24, 0], [0.26, 0.56], [0.18, 0.66]], b.lod(9, 6), [style.edge, style.ridge]);
        for (const h of b.fine ? [0.12, 0.4] : []) b.lathe([[0.265, h], [0.265, h + 0.05]], 9, style.ridge, {}, "none");
      });
      if (size === 3) herbs(b, { x: 0.1, y, z: 1.24 }, 5, 1, sprout(b, C.hoe));
    }
  }
}

function house(b: Sculpt, style: Style, size: Size): void {
  const { sect } = style;
  const s = by(size, 0.94, 1.14, 1.36);
  const [w, d] = [by(size, 2.3, 2.82, 3.5), by(size, 2.1, 2.58, 3.2)];
  const { top, rim, side } = grounds[sect];
  if (sect === "nga_mi") {
    slab(b, blossom(w * 0.5, 8, b.lod(5, 3), 0.1), 0, 0.09, side, style.roof);
    slab(b, blossom(w * 0.5 - 0.11, 8, b.lod(5, 3), 0.1), 0.08, 0.1, rim, top);
  } else if (sect === "vo_dang") b.lathe([[w * 0.53, 0], [w * 0.52, 0.09], [w * 0.49, 0.09], [w * 0.49, 0.1]], 8, [side, style.pillar, top], { sz: d / w });
  else if (sect === "minh_giao") b.lathe([[w * 0.56, 0], [w * 0.55, 0.05], [w * 0.54, 0.05], [w * 0.54, 0.1]], 5, [side, rim, top, top], { sz: d / w });
  else {
    const square = sect === "mac_gia" || sect === "duong_mon" || sect === "thieu_lam" ? 6 : 2.7;
    terrace(b, outline(b, w, d, b.lod(16, 10), square, square > 3 ? 0.01 : 0.04), 0, 0.1, { spread: 0.04, cliff: side, lip: rim, top, bands: 1, rough: 0 });
  }
  const h = 0.56 * s;
  const at = { x: -0.2 * s, y: 0.09, z: -0.4 * s };
  const crown = hut(b, style, 1.04 * s, 0.74 * s, h, at, { tiers: size === 3 && sect !== "cai_bang" ? 2 : 1 });
  // Hồ lô ngọc trên nóc: dấu hiệu chung của nhà thuốc, ở mái tròn thì thay cho búp nóc.
  const sink = sect === "vo_dang" || sect === "nga_mi" ? 0.19 * s : 0.02;
  gourd(b, by(size, 0.42, 0.5, 0.58), { x: at.x, y: at.y + crown - sink, z: at.z }, "#5f9a72", C.hoe);
  if (sect === "duong_mon") for (const k of SIDES) hangingLamp(b, 0.07 * s, { x: at.x + k * 0.56 * s, y: at.y + h, z: at.z + 0.52 * s }, style.window, style.edge);
  garden(b, style, size, s);
  const stones: readonly P2[] = [[-0.12, 0.28], [-0.02, 0.46], [-0.08, 0.64]];
  for (const [x, z] of stones.slice(0, sect === "nga_mi" || sect === "duong_mon" ? 2 : 3)) b.lathe([[0.13, 0.008], [0, 0.014]], 6, style.stone, { x: x * s, y: 0.1, z: z * s, sx: 1.3 }, "none");
}

/** Khuôn nhỏ gọn hơn ruộng và rừng, để bóng nhìn xa không lẫn. */
export const clinic: Build = (b, style, size) => b.at({ s: 0.88 }, () => house(b, style, size));
