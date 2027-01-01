/** Không khí riêng của từng ngọn núi: màu đất, dáng núi sau lưng, cây cối và vật trang trí. Giữ low-poly. */
import type { SectId } from "@smtb/config";
import { heron, hoist, lotus, taiji, waterWheel } from "../architecture.ts";
import { blossom, charred, clothesline, portal, sectTree, SIDES, slab, thicket } from "../buildings/common.ts";
import { bamboo, crag, maple, outline, pine, terrace, type PeakTone } from "../nature.ts";
import { C, styles } from "../palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";

/** Độ cao mặt ba thềm: chân núi, lưng núi, đỉnh núi. */
export const LEVEL = { foot: 0.7, waist: 3.1, summit: 5.8 } as const;
const { foot, waist, summit } = LEVEL;

/** Màu đất trời của một ngọn núi. */
export type Land = { tone: PeakTone; cliff: Paint; cliffHigh: Paint; grass: [Paint, Paint, Paint]; lip: Paint; path: Paint; stream: Paint; foam: Paint };

export const lands: Record<SectId, Land> = {
  thieu_lam: {
    tone: { low: "#7f8a4c", high: "#b09a72", cap: "#ead9ad" },
    cliff: "#b79a6e",
    cliffHigh: "#c4a877",
    grass: ["#a3a457", "#aeab5f", "#b9b168"],
    lip: "#8a9148",
    path: "#dccba0",
    stream: "#7fa9a6",
    foam: "#dfe9dc",
  },
  vo_dang: {
    tone: { low: "#64807c", high: "#93a5a8", cap: "#eceee6" },
    cliff: "#93a0a2",
    cliffHigh: "#a8b3b2",
    grass: ["#8aa48c", "#96ae98", "#a5b9a4"],
    lip: "#67897c",
    path: "#d6d6ca",
    stream: "#86b0ba",
    foam: "#f0f4f0",
  },
  nga_mi: {
    tone: { low: "#8a9c78", high: "#cfae9f", cap: "#f6dcd6" },
    cliff: "#c3ac9c",
    cliffHigh: "#d2bcab",
    grass: ["#a6bb7e", "#b1c48a", "#bfce9b"],
    lip: "#88a468",
    path: "#eadaca",
    stream: "#93c0c2",
    foam: "#f8efe8",
  },
  cai_bang: {
    tone: { low: "#868c48", high: "#a59a58", cap: "#c9b876" },
    cliff: "#a98a5c",
    cliffHigh: "#b89d6a",
    grass: ["#a5a350", "#b0ac5c", "#bcb36a"],
    lip: "#858a42",
    path: "#d0b886",
    stream: "#7ea39a",
    foam: "#dfe6d3",
  },
  duong_mon: {
    tone: { low: "#41584c", high: "#6a6778", cap: "#8f86a2" },
    cliff: "#676174",
    cliffHigh: "#777087",
    grass: ["#587257", "#607a60", "#6b856b"],
    lip: "#3f5f46",
    path: "#aea6b2",
    stream: "#6fa08e",
    foam: "#cfe6d2",
  },
  mac_gia: {
    tone: { low: "#8a7350", high: "#a98660", cap: "#cfae78" },
    cliff: "#a07a56",
    cliffHigh: "#b18b62",
    grass: ["#a89a5e", "#b2a268", "#bcab74"],
    lip: "#8a7f48",
    path: "#cfb68a",
    stream: "#7ba3ac",
    foam: "#e4ebe4",
  },
  hoa_son: {
    tone: { low: "#66805f", high: "#9aa6a8", cap: "#f2efe4" },
    cliff: "#95a0a2",
    cliffHigh: "#a9b3b3",
    grass: ["#86a070", "#8ea67a", "#9db08a"],
    lip: "#68895f",
    path: "#d8d6c6",
    stream: "#7ea6bb",
    foam: "#eef4f3",
  },
  minh_giao: {
    tone: { low: "#4f4843", high: "#695a54", cap: "#9b4a36" },
    cliff: "#5d504b",
    cliffHigh: "#6d5d56",
    grass: ["#857a58", "#7d7056", "#776858"],
    lip: "#6a6044",
    path: "#a8978a",
    stream: "!#e8662a",
    foam: "!#ffc24d",
  },
};

/** Bảy ngọn núi sau lưng: x, z, bán kính chân, độ cao, số nếp. */
const BACKS: readonly (readonly [x: number, z: number, r: number, h: number, folds: number])[] = [
  [-4.6, -12.4, 2.5, 11.2, 6], [-1.2, -14, 2.8, 9.4, 6], [3.2, -13.6, 2.9, 12.6, 6], [5.9, -11.2, 1.7, 7.6, 5], [-6.5, -9.4, 1.5, 6.6, 5], [6.6, -7, 1.1, 4.6, 4], [-6.6, -4.4, 1.0, 4.2, 4],
];

/** Dải mây giấy cắt: hai lớp cuộn chồng nhau, ngả mặt về phía camera nhìn chếch xuống. */
function cloud(b: Sculpt, w: number, at: At, light: Paint, shade: Paint): void {
  const puff = (k: number): P2[] => {
    const bumps: readonly P2[] = [[-0.5, 0.03], [-0.47, 0.12], [-0.36, 0.17], [-0.27, 0.15], [-0.22, 0.27], [-0.08, 0.34], [0.05, 0.29], [0.1, 0.19], [0.22, 0.22], [0.33, 0.15], [0.36, 0.08], [0.5, 0.05], [0.46, 0], [-0.44, 0]];
    return bumps.map(([x, y]) => [x * w * k, y * w * k]);
  };
  b.at({ rx: -0.5, ...at }, () => {
    b.plate(puff(1), w * 0.03, light, {}, shade);
    b.plate(puff(0.6).map(([x, y]): P2 => [x + w * 0.16, y - w * 0.03]), w * 0.03, mix(light, shade, 0.5), { z: w * 0.035 }, shade);
  });
}

/** Tấm vải dài rủ xuống theo các điểm, bề rộng nằm ngang. */
function drape(b: Sculpt, rows: readonly P[], w: number, paint: Paint, back: Paint = paint): void {
  b.sheet(rows.map(([x, y, z], i): P[] => SIDES.map((k): P => [x + (k * w * (1 + (i % 2) * 0.14)) / 2, y, z])), paint, back);
}

/** Cây rơm: đống rơm bó quanh cọc. */
function haystack(b: Sculpt, s: number, at: At): void {
  b.at({ ...at, s }, () => {
    b.lathe([[0.46, 0], [0.56, 0.3], [0.4, 0.74], [0.12, 1.06]], 7, [C.straw, "#d2ac54", "#bd9443"]);
    b.tube([[0, 0.9, 0], [0.02, 1.28, 0]], 0.03, 4, C.woodDark, false);
  });
}

/** Thang tre dựa vách. */
function ladder(b: Sculpt, h: number, lean: number, at: At): void {
  b.at(at, () => {
    for (const k of SIDES) b.tube([[k * 0.22, 0, lean], [k * 0.18, h, 0]], 0.04, 4, C.bamboo, false);
    for (let i = 1; i < h / 0.36; i++) b.tube([[-0.22, i * 0.36, lean * (1 - (i * 0.36) / h)], [0.22, i * 0.36, lean * (1 - (i * 0.36) / h)]], 0.028, 3, C.bambooDark, false);
  });
}

/** Bánh răng lớn gắn trên vách, ít mặt hơn bản dùng cho công trình. */
function cog(b: Sculpt, r: number, teeth: number, at: At, paint: Paint): void {
  const rim = Array.from({ length: teeth * 3 }, (_, i): P2 => {
    const a = ((Math.floor(i / 3) + [-0.3, -0.16, 0.14][i % 3]!) / teeth) * Math.PI * 2;
    const k = r * (i % 3 ? 1 : 0.83);
    return [Math.sin(a) * k, Math.cos(a) * k];
  });
  b.at({ rx: -0.16, ...at }, () => {
    b.plate(rim, 0.5, paint, { z: -0.2 }, mix(paint, C.woodDark, 0.35));
    b.at({ z: 0.05, rx: Math.PI / 2 }, () => {
      b.lathe([[r * 0.62, 0.006], [0, 0.012]], 8, mix(paint, C.woodDark, 0.45), {}, "none");
      b.lathe([[r * 0.26, 0], [r * 0.2, 0.12]], 6, "#3c4a4c");
    });
    for (let i = 0; i < 3; i++) b.at({ rz: (i * Math.PI) / 3, z: 0.07 }, () => b.box(r * 1.24, r * 0.13, 0.05, paint, { y: -r * 0.065 }));
  });
}

/** Khóm trúc ít lá cho rừng trên núi. */
const canes = (b: Sculpt, at: At = {}): void => thicket(b, 3, at, undefined, 3);

type Scenery = {
  /** Núi sau lưng; mặc định là ngọn nhọn xếp nếp. */
  peak?: (b: Sculpt, r: number, h: number, i: number, land: Land) => void;
  tree: (b: Sculpt, i: number) => void;
  /** Vật trang trí đặt ở chỗ trống giữa các công trình và trên vách. */
  extras?: (b: Sculpt, land: Land) => void;
};

const mixed = (sect: SectId) => (b: Sculpt, i: number): void => (i % 3 === 1 ? pine(b) : sectTree(b, styles[sect], {}));

const sceneries: Record<SectId, Scenery> = {
  thieu_lam: { tree: mixed("thieu_lam"), extras: (b) => pond(b, 0.9, false) },
  hoa_son: { tree: mixed("hoa_son") },
  minh_giao: { tree: (b, i) => (i % 3 ? charred(b) : maple(b)) },

  // Cột đá tròn trong mây, hạc, hình âm dương tạc trên vách.
  vo_dang: {
    peak: (b, r, h, i, { tone }) => {
      b.rock(r, h * 0.5, tone.low, {}, { sides: 7, top: tone.high });
      b.rock(r * 0.66, h * 0.98, tone.high, { x: r * 0.1 }, { sides: 7, top: tone.cap });
      if (i < 3) b.rock(r * 0.4, h * 0.7, tone.high, { x: (i % 2 ? -1 : 1) * r * 0.66, z: r * 0.2 }, { sides: 6, top: tone.cap });
    },
    tree: (b, i) => (i % 3 ? pine(b, "#4a6f66", "#7fa294") : pine(b, "#58786a", "#93b0a0")),
    extras: (b) => {
      const [light, shade] = ["~#f4f3ea", "#c3d2d2"] as const;
      for (const [x, y, z, w] of [[-4.5, 6.9, -10.75, 3.4], [0.7, 7.2, -12.5, 3.2], [4.2, 8.3, -11.9, 3.6], [-5.9, 4.2, -8.3, 2.4], [5.9, 4.7, -9.9, 2.6]] as const) cloud(b, w, { x, y, z }, light, shade);
      b.at({ x: -3.5, y: 2.16, z: 2.94, rx: Math.PI / 2 - 0.24 }, () => {
        b.lathe([[0.74, -0.5], [0.74, -0.002]], 16, "#6f7f82");
        taiji(b, 0.64, {});
      });
      heron(b, 0.8, { x: -4.3, y: waist, z: -3.3, ry: 0.4 });
      heron(b, 0.66, { x: -4.9, y: waist, z: -2.1, ry: 2.4 });
      heron(b, 0.8, { x: 2.1, y: summit, z: -6.25, ry: -0.5 });
    },
  },

  // Núi hình búp sen, ao sen, lụa thả từ đỉnh xuống lưng núi.
  nga_mi: {
    peak: (b, r, h, i, { tone }) => {
      const bud = (k: number, tall: number, at: At) => b.at({ ...at, ry: (at.ry ?? 0) + b.range(0, 1) }, () => b.lathe([[r * k * 0.8, 0], [r * k, tall * 0.34], [r * k * 0.8, tall * 0.62], [r * k * 0.36, tall * 0.86], [r * 0.05, tall]], 7, [tone.low, tone.high, mix(tone.high, tone.cap, 0.5), tone.cap]));
      bud(0.86, h * 0.94, {});
      if (i < 3) for (const k of SIDES) bud(0.5, h * 0.66, { x: k * r * 0.5, y: r * 0.06, z: r * 0.34, rz: -k * 0.13 });
    },
    tree: (b, i) => (i % 4 === 1 ? bamboo(b, 3) : sectTree(b, styles.nga_mi, {})),
    extras: (b) => {
      pond(b, 1.05, true);
      for (const [x, w, paint, drop] of [[1.75, 0.5, "~#fffaf2", 2.5], [2.5, 0.42, "~#f3b9c0", 2.1], [4.7, 0.5, "~#fffaf2", 2.4], [-2.9, 0.44, "~#f3b9c0", 2.2], [-2.2, 0.5, "~#fffaf2", 2.5]] as const) {
        drape(b, [[x, summit + 0.05, -6.1], [x, summit + 0.07, -5.5], [x + 0.03, summit - 0.3, -5.12], [x - 0.04, summit - drop * 0.6, -4.86], [x + 0.05, summit - drop, -4.62]], w, paint);
      }
      // Cánh hoa rụng thành vòng trên lối đi.
      for (const [x, y, z] of [[-0.9, foot, 6.3], [1.0, foot, 5.9], [-0.85, waist, -1.9], [1.0, waist, -3.4], [0.9, summit, -6.9]] as const) {
        for (let i = 0; i < 4; i++) b.lathe([[0.075, 0.012], [0, 0.03]], 4, i % 2 ? "~#f3b9c0" : "~#fbe3dc", { x: x + b.range(-0.35, 0.35), y, z: z + b.range(-0.35, 0.35), sx: 1.6, ry: i }, "none");
      }
    },
  },

  // Đồi đất thấp, cây rơm, thang tre, dây phơi áo vá và chòi tranh.
  cai_bang: {
    peak: (b, r, h, i, { tone }) => {
      b.rock(r * 1.16, h * 0.7, tone.low, {}, { sides: 8, top: tone.high });
      b.rock(r * 0.84, h * 0.84, tone.high, { x: r * 0.3, z: r * 0.1 }, { sides: 7, top: tone.cap });
      if (i < 4) b.at({ x: -r * 0.3, y: h * 0.62, z: r * 0.34, s: 2 }, () => bamboo(b, 3));
    },
    tree: (b, i) => (i % 5 === 1 ? pine(b, "#7c7f3a", "#a5a34c") : bamboo(b, i % 3 ? 2 : 3)),
    extras: (b) => {
      const style = styles.cai_bang;
      for (const [x, y, z, s] of [[-2.05, foot, 2.95, 0.9], [-5.3, foot, 1.9, 1.15], [5.5, waist, -5.0, 1.0], [-3.5, summit, -6.5, 0.9]] as const) haystack(b, s, { x, y: y - 0.02, z });
      ladder(b, 2.9, 0.95, { x: -2.3, y: waist - 0.02, z: -5.5 });
      ladder(b, 2.6, 0.95, { x: 4.6, y: waist - 0.02, z: -5.75 });
      const pole = (x: number, y: number, z: number, h: number) => b.tube([[x, y - 0.03, z], [x, y + h, z]], 0.045, 5, C.bamboo, false);
      for (const x of [-3.5, -1.35]) pole(x, waist, -4.3, 1.5);
      clothesline(b, [-3.5, waist + 1.45, -4.3], [-1.35, waist + 1.45, -4.3], [style.banner, "#8fa3a0", C.sonDark, "#c9b27a"]);
    },
  },

  // Cột đá tím mảnh, trúc rậm, cửa hầm và khe sáng xanh, sương tím.
  duong_mon: {
    peak: (b, r, h, i, { tone }) => {
      b.rock(r * 0.66, h * 0.94, tone.high, {}, { sides: 6, top: tone.cap });
      b.rock(r * 0.52, h * 0.72, tone.high, { x: r * 0.66, z: r * 0.24 }, { sides: 5, top: tone.low });
      b.rock(r * 0.56, h * 0.56, tone.low, { x: -r * 0.62, z: r * 0.3 }, { sides: 5, top: tone.low });
      if (i < 3) {
        canes(b, { x: r * 0.6, y: h * 0.66, z: r * 0.26, s: 1.7 });
        canes(b, { x: -r * 0.56, y: h * 0.5, z: r * 0.34, s: 1.9 });
      }
    },
    tree: (b, i) => (i % 5 === 3 ? pine(b, "#37543f", "#557359") : canes(b)),
    extras: (b) => {
      const style = styles.duong_mon;
      b.at({ x: -2.45, y: waist - 0.02, z: -4.72 }, () => {
        b.box(1.3, 1.5, 0.8, style.stoneDark, { z: -0.55 }, { top: 0.86 });
        b.box(0.9, 1.1, 0.02, style.window, { z: -0.16 });
        portal(b, 1.2, 1.3, 0.16, "arch", 0.36, 0.98, style.stone, style.edge, { z: -0.1 });
        for (const k of [-0.24, 0, 0.24]) b.box(0.05, 0.98, 0.04, style.pillar, { x: k, z: -0.1 });
      });
      // Khe sáng lộ trên vách: bên trong núi có người.
      for (const [x, y, z] of [[1.9, 4.5, -5.0], [2.35, 4.75, -5.06], [-3.0, 2.3, 2.86], [-2.55, 2.1, 2.8], [-3.5, 2.05, 2.96]] as const) b.at({ x, y, z, rx: -0.22 }, () => {
        b.box(0.26, 0.44, 0.34, style.pillar, { z: -0.12 }, { under: true });
        b.box(0.12, 0.3, 0.36, style.window, { y: 0.07, z: -0.115 });
      });
      for (const [x, y, z, w] of [[-4.4, 6.3, -10.8, 3.2], [3.6, 6.9, -11.7, 3.6], [6.2, 3.3, -6.1, 2.2]] as const) cloud(b, w, { x, y, z }, "~#b9b0c6", "#8c8399");
      for (const [x, y, z, s] of [[-5.3, foot, 1.9, 1.5], [-2.2, foot, 3.0, 1.1], [5.5, foot, 0.5, 1.4], [-4.6, waist, -4.3, 1.4], [-3.6, summit, -7.7, 1.3]] as const) canes(b, { x, y: y - 0.02, z, s });
    },
  },

  // Núi bàn, bánh răng gắn vào vách, guồng nước dưới thác, cần cẩu.
  mac_gia: {
    peak: (b, r, h, i, { tone }) => {
      const mesa = (k: number, y0: number, y1: number, cliff: Paint) => terrace(b, outline(b, r * k, r * k * 0.9, 8, 4, 0.06), y0, y1, { spread: r * 0.2, cliff, lip: tone.cap, top: tone.cap, bands: k > 1.5 ? 2 : 1, rough: 0.2 });
      mesa(1.7, 0, h * 0.5, tone.low);
      mesa(1.2, h * 0.5 - 0.05, h * 0.8, tone.high);
      if (i < 3) b.box(r * 0.5, 0.16, r * 0.4, C.woodDark, { y: h * 0.8 - 0.01 }, { topPaint: C.wood });
      if (i === 0) hoist(b, 2.4, styles.mac_gia, { y: h * 0.8 + 0.14, ry: 0.3 });
    },
    tree: (b, i) => (i % 3 ? pine(b, "#6d7340", "#98934e") : sectTree(b, styles.mac_gia, {})),
    extras: (b) => {
      const style = styles.mac_gia;
      cog(b, 0.84, 11, { x: -3.75, y: 2.05, z: 3.02 }, "#c9913f");
      cog(b, 0.5, 8, { x: -2.48, y: 1.72, z: 2.94 }, "#a8763a");
      cog(b, 0.74, 10, { x: -2.5, y: 4.72, z: -4.86 }, "#c9913f");
      cog(b, 0.44, 7, { x: -1.6, y: 4.08, z: -4.7 }, "#a8763a");
      b.at({ x: -4.45, y: waist, z: -4.2 }, () => {
        for (const k of SIDES) for (const j of SIDES) b.tube([[k * 0.56, -0.02, j * 0.5], [k * 0.56, 1.06, 0]], 0.06, 4, style.pillar, false);
        waterWheel(b, 0.98, 0.7, { y: 1.06 });
      });
      hoist(b, 2.1, style, { x: 5.35, y: waist, z: -5.0, ry: -2.6 });
    },
  },
};

/** Ao sen cạnh ruộng. */
function pond(b: Sculpt, r: number, rich: boolean): void {
  const [x, z] = [-4.9, 1.75];
  if (rich) slab(b, blossom(r, 7, 2, 0.1, [x, z]).map(([px, pz]): P2 => [px, lerp(z, pz, 0.66)]), foot - 0.02, foot + 0.05, "#d3c2b2", "#93c0c2");
  else b.lathe([[r, 0.03], [0, 0.035]], 9, C.water, { x, y: foot, z, sz: 0.6 });
  const y = foot + (rich ? 0.05 : 0.035);
  for (const [dx, dz] of [[-0.3, 0.05], [0.2, 0.15], [0, -0.15]] as const) b.lathe([[0.15, 0], [0, 0.05]], 6, C.leaf, { x: x + dx, y, z: z + dz });
  if (rich) {
    lotus(b, 0.34, 7, 2, 0.7, { x: x + 0.34, y, z: z + 0.2 });
    lotus(b, 0.2, 6, 1, 0.5, { x: x - 0.46, y, z: z - 0.14 });
  } else b.lathe([[0.03, 0], [0.09, 0.07], [0, 0.16]], 5, C.blossom, { x, y: foot + 0.05, z: z - 0.12 });
}

/** Núi sau lưng làm phông, hai ngọn cao kẹp Chính Điện. */
export function backdrop(b: Sculpt, sect: SectId): void {
  const { peak } = sceneries[sect];
  for (const [i, [x, z, r, h, folds]] of BACKS.entries()) {
    if (peak) b.at({ x, z }, () => peak(b, r, h, i, lands[sect]));
    else crag(b, r, h, folds, lands[sect].tone, { x, z });
  }
}

export const tree = (b: Sculpt, sect: SectId, i: number): void => sceneries[sect].tree(b, i);
export const extras = (b: Sculpt, sect: SectId): void => sceneries[sect].extras?.(b, lands[sect]);
