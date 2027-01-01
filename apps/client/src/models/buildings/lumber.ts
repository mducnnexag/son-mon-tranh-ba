/** Trúc Lâm: lán xẻ gỗ giữa rừng. Cây, kiểu lán và đồ nghề đổi theo phái. */
import type { SectId } from "@smtb/config";
import { flame, gear, gourd, greatSword, hangingLamp, hoist, ribbon, waterWheel } from "../architecture.ts";
import { bamboo, maple, outline, pine, plum, terrace } from "../nature.ts";
import { C, type Style } from "../palette.ts";
import { log } from "../props.ts";
import { lerp, type At, type P, type Paint, type Sculpt } from "../sculpt.ts";
import { by, charred, guardian, hut, SIDES, thicket, type Build, type Size } from "./common.ts";

const groves: Record<SectId, (b: Sculpt, i: number) => void> = {
  thieu_lam: (b, i) => (i % 2 ? maple(b) : bamboo(b, 3)),
  vo_dang: (b, i) => (i % 3 === 2 ? bamboo(b, 3) : pine(b, "#47685f", "#7c9c8a")),
  nga_mi: (b, i) => (i % 3 === 1 ? plum(b) : bamboo(b, 3)),
  hoa_son: (b) => pine(b, "#335d48", "#5d8a68"),
  cai_bang: (b) => bamboo(b, 3),
  duong_mon: (b, i) => thicket(b, 3, { ry: i }, undefined, b.lod(4, 3), 3),
  minh_giao: charred,
  mac_gia: (b, i) => (i % 2 ? pine(b, "#6a6f3c", "#94904e") : bamboo(b, 3)),
};

const turf: Record<SectId, readonly [Paint, Paint]> = {
  thieu_lam: ["#cdb274", "#a87a4c"],
  vo_dang: ["#bccb9e", "#8c917a"],
  nga_mi: ["#adbd8c", "#b9a79a"],
  hoa_son: ["#b7c5bb", "#9fabb1"],
  cai_bang: ["#a2974b", "#7c6b40"],
  duong_mon: ["#736d7c", "#575263"],
  minh_giao: ["#6a5a4e", "#4f4440"],
  mac_gia: ["#827f78", "#575c60"],
};

/** Đống gỗ hoặc tre xếp hình tháp, chặn hai bên bằng cọc. */
function stack(b: Sculpt, length: number, r: number, base: number, at: At, draw: (at: At) => void): void {
  b.at(at, () => {
    for (let row = 0; row < base; row++) {
      for (let i = 0; i < base - row; i++) draw({ x: (i - (base - row - 1) / 2) * r * 2.04, y: r + row * r * 1.76, ry: Math.PI / 2 });
    }
    if (b.fine) for (const x of SIDES) for (const z of SIDES) b.box(0.035, r * 3.4, 0.035, C.woodDark, { x: x * (base * r + 0.03), z: z * length * 0.3 });
  });
}

/** Giá cưa chéo chân với thân cây đang xẻ dở. */
function sawhorse(b: Sculpt, at: At): void {
  b.at(at, () => {
    for (const k of SIDES) for (const j of SIDES) b.tube([[k * 0.3, 0, j * 0.17], [k * 0.3, 0.38, -j * 0.06]], 0.028, b.lod(4, 3), C.woodDark, false);
    log(b, 1, 0.1, { y: 0.37 }, b.lod(8, 5));
    b.plate([[-0.3, 0], [0.3, 0], [0.34, 0.1], [-0.34, 0.1]], 0.014, C.steel, { x: 0.1, y: 0.4, ry: Math.PI / 2 }, C.iron);
    for (const k of SIDES) b.box(0.05, 0.17, 0.04, C.wood, { x: 0.1, y: 0.42, z: k * 0.34 });
  });
}

/** Gốc cây cắm rìu. */
function stump(b: Sculpt, at: At, style: Style): void {
  b.at(at, () => {
    b.lathe([[0.19, 0], [0.14, 0.08], [0.13, 0.22], [0, 0.225]], b.lod(8, 5), [C.woodDark, C.wood, C.straw]);
    b.tube([[0.02, 0.24, 0], [0.26, 0.5, 0.06]], 0.018, 4, C.woodLight);
    b.plate([[-0.03, 0.05], [0.05, 0.05], [0.09, -0.09], [-0.08, -0.07]], 0.03, C.steel, { x: 0.02, y: 0.28, rz: -0.4 }, style.edge);
  });
}

/** Đồ nghề riêng của phái, đặt ở góc phải phía trước. */
function trade(b: Sculpt, style: Style, size: Size, s: number): void {
  const at: At = { x: 0.78 * s, y: 0.08, z: 0.52 * s };
  switch (style.sect) {
    case "thieu_lam":
      sawhorse(b, { ...at, ry: -0.35, s: by(size, 0.9, 1.05, 1.2) });
      if (size === 3) guardian(b, style, 0.8, { x: -1.3, y: 0.08, z: 0.94 });
      return;
    case "vo_dang":
      sawhorse(b, { ...at, ry: -0.35, s: by(size, 0.86, 1, 1.1) });
      if (size > 1) guardian(b, style, by(size, 0, 0.8, 0.92), { x: -0.86 * s, y: 0.08, z: 0.6 * s });
      return;
    case "nga_mi":
      // Sào tre phơi lụa.
      b.at({ ...at, ry: -0.3, s: by(size, 0.86, 1, 1.12) }, () => {
        for (const k of SIDES) b.tube([[k * 0.44, 0, 0], [k * 0.42, 0.78, 0]], 0.022, 4, C.bamboo, false);
        b.tube([[-0.54, 0.76, 0], [0.54, 0.76, 0]], 0.018, 4, C.bambooDark);
        for (const [i, paint] of ["~#fffaf2", "~#f3b9c0", "~#fffaf2"].entries()) {
          const x = -0.3 + i * 0.3;
          ribbon(b, [[x - 0.1, 0.6, 0.02], [x, 0.58, 0.05], [x + 0.1, 0.6, 0.02]], 0.34, paint, paint);
        }
      });
      return;
    case "hoa_son":
      stump(b, { ...at, s: by(size, 1, 1.2, 1.3) }, style);
      if (size > 1) greatSword(b, by(size, 0, 1, 1.35), style, { x: -0.86 * s, y: 0.06, z: 0.62 * s, rz: 0.1 });
      return;
    case "cai_bang": {
      // Bè tre dựng nghiêng đan dở và chồng rổ.
      const canes = b.lod(7, 4);
      b.at({ ...at, ry: -0.4, rx: -0.3, s: by(size, 0.9, 1.05, 1.2) }, () => {
        for (let i = 0; i < canes; i++) {
          const x = lerp(-0.36, 0.36, i / (canes - 1));
          b.tube([[x, 0, 0], [x, 0.8 + (i % 2) * 0.06, 0]], b.lod(0.045, 0.07), b.lod(5, 4), i % 2 ? C.bamboo : C.bambooDark);
        }
        for (const y of [0.18, 0.6]) b.box(0.8, 0.04, 0.12, C.straw, { y }, { under: true });
      });
      for (let i = 0; i < size; i++) b.lathe([[0.1, 0], [0.16, 0.12], [0.14, 0.12], [0.08, 0.03]], b.lod(8, 5), [C.woodLight, C.straw], { x: 0.34 * s, y: 0.08 + i * 0.07, z: 0.92 * s });
      if (size > 1) gourd(b, 0.36, { x: 0.6 * s, y: 0.08, z: 1.0 * s });
      return;
    }
    case "duong_mon":
      // Giá phơi ống tiêu tre.
      b.at({ ...at, ry: -0.4, s: by(size, 0.9, 1.05, 1.15) }, () => {
        for (const k of SIDES) b.box(0.05, 0.62, 0.16, style.pillar, { x: k * 0.38 });
        for (const y of [0.22, 0.44, 0.6]) b.tube([[-0.5, y, 0.05], [0.5, y + 0.02, 0.05]], 0.042, b.lod(6, 4), y > 0.5 ? C.bamboo : y > 0.3 ? "#7f8f5a" : C.bambooDark);
        hangingLamp(b, 0.07, { x: 0.38, y: 0.66, z: 0.14 }, style.window, style.edge);
      });
      if (size > 1) guardian(b, style, by(size, 0, 0.8, 0.95), { x: -0.8 * s, y: 0.08, z: 0.64 * s });
      return;
    case "minh_giao":
      // Lò đốt than: mô đất nứt ánh lửa.
      b.at({ ...at, s: by(size, 1, 1.2, 1.4) }, () => {
        b.lathe([[0.36, 0], [0.34, 0.16], [0.22, 0.36], [0.1, 0.44], [0.07, 0.44]], b.lod(9, 6), (band, side) => (side === 0 && band < 1 ? C.fire : band < 3 ? "#5b4a42" : C.fireDeep));
        flame(b, 0.1, 0.32, { y: 0.4 }, b.lod(3, 1));
      });
      if (size > 1) guardian(b, style, by(size, 0, 0.8, 0.95), { x: -0.8 * s, y: 0.08, z: 0.64 * s });
      return;
    default:
      // Lưỡi cưa đĩa chạy bằng guồng.
      b.at({ ...at, ry: -0.25, s: by(size, 0.95, 1.15, 1.3) }, () => {
        b.box(0.96, 0.07, 0.34, style.roof, { y: 0.24 }, { under: true });
        for (const x of SIDES) for (const z of SIDES) b.box(0.06, 0.26, 0.06, style.pillar, { x: x * 0.42, z: z * 0.13 });
        gear(b, 0.24, 0.02, 12, { x: 0.04, y: 0.34 }, C.steel, style.ridge);
        log(b, 0.52, 0.085, { x: -0.3, y: 0.39, z: -0.1 }, b.lod(7, 5));
        gear(b, 0.13, 0.05, 7, { x: 0.36, y: 0.16, z: 0.2 }, style.edge, style.ridge);
      });
      if (size === 3) hoist(b, 1.2, style, { x: -1.2, y: 0.08, z: 0.84, ry: 0.5 });
  }
}

export const lumber: Build = (b, style, size) => {
  const { sect } = style;
  const s = by(size, 0.86, 1.05, 1.23);
  const [w, d] = [by(size, 2.1, 2.56, 3.02), by(size, 1.9, 2.34, 2.8)];
  const [grass, soil] = turf[sect];
  terrace(b, outline(b, w, d, 14, sect === "mac_gia" ? 6 : 2.6, sect === "mac_gia" ? 0.01 : 0.05), 0, 0.09, { spread: 0.05, cliff: soil, lip: grass, top: grass, bands: 1, rough: 0 });
  // Hàng cây sau thấp hơn để không che miệng hang ngay phía sau trong cảnh sơn môn.
  const grove: readonly (readonly [number, number, number])[] = [
    [0.92, -0.56, 1.3], [-0.98, -0.52, 1.36], [0.34, -0.96, 1.08], [-0.42, -0.98, 1.12], [1.16, -0.08, 1.06], [-1.18, 0.06, 1.1], [0.74, -0.94, 1.0], [-0.84, -0.86, 1.1],
  ];
  for (const [i, [x, z, h]] of grove.slice(0, by(size, 4, 6, 8)).entries()) b.at({ x: x * s, y: 0.08, z: z * s, s: h * s * (sect === "hoa_son" ? 1.02 : 0.88), ry: i }, () => groves[sect](b, i));
  b.at({ x: -0.24 * s, y: 0.08, z: -0.16 * s, ry: 0.1 }, () => {
    hut(b, style, 1.1 * s, 0.82 * s, 0.6 * s, {}, { open: true, tiers: size === 3 && sect !== "cai_bang" && sect !== "minh_giao" ? 2 : 1 });
    const cane = sect === "cai_bang" || sect === "duong_mon";
    const r = by(size, 0.085, 0.1, 0.1);
    stack(b, 0.8 * s, r, by(size, 3, 3, 4), { y: 0.05, z: 0.12 * s }, (at) =>
      cane
        ? b.at(at, () => b.tube([[-0.42 * s, 0, 0], [0.42 * s, 0, 0]], r * 0.94, b.lod(7, 5), at.y! > r * 2 ? C.bamboo : C.bambooDark))
        : log(b, 0.84 * s, r, at, b.lod(8, 4)));
  });
  if (sect === "mac_gia") {
    const r = 0.44 * s;
    b.at({ x: -0.96 * s, y: 0.08, z: 0.1 * s }, () => {
      b.box(0.5 * s, 0.03, 1.1 * s, style.stoneDark, {}, { topPaint: "#7fa9a8" });
      for (const k of SIDES) b.tube([[k * 0.17, 0, 0.2], [k * 0.17, r, 0], [k * 0.17, 0, -0.2]], 0.03, b.lod(4, 3), style.pillar, false);
      waterWheel(b, r, 0.22, { y: r * 1.02 });
    });
  }
  trade(b, style, size, s);
  // Khúc gỗ cưa rời trước sân.
  const scraps: readonly P[] = [[-0.5, 0.7, 0.3], [-0.2, 0.92, 1.2], [0.24, 0.7, -0.3]];
  for (const [x, z, ry] of b.fine ? scraps.slice(0, size) : []) b.at({ x: x * s, y: 0.085, z: z * s, ry, s: 0.9 }, () => {
    b.lathe([[0.1, 0], [0.1, 0.15]], 7, C.wood);
    b.lathe([[0.085, 0.155], [0, 0.156]], 7, C.straw, {}, "none");
  });
};
