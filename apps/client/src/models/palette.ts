/** Màu của thế giới giấy gấp. Cùng họ với `ui/kit/tokens.css`. */
import type { SectId } from "@smtb/config";

export const C = {
  ink: "#2a2320",
  coal: "#3b3532",
  paper: "#f6edd8",
  paper2: "#eaddbf",
  paper3: "#d8c59c",
  straw: "#d8b45f",
  son: "#b8402a",
  sonDark: "#8c2d1d",
  cham: "#2f4a6d",
  chamLight: "#5f7fa6",
  chamDark: "#20344e",
  hoe: "#e0a32e",
  hoeDark: "#a8701a",
  dong: "#3f7358",
  dongLight: "#6c9a76",
  dongDark: "#2b5440",
  wood: "#8a5f3c",
  woodDark: "#5e3f2a",
  woodLight: "#b98d5c",
  bamboo: "#8fa04a",
  bambooDark: "#6a7c35",
  stone: "#b3a78f",
  stoneLight: "#cdc2a8",
  stoneDark: "#857b6b",
  earth: "#9a7550",
  grass: "#93a05a",
  grassDark: "#6f8348",
  leaf: "#567a4a",
  leafDark: "#3c5f43",
  water: "#6f9ba3",
  iron: "#54687c",
  ironLight: "#8fa3b3",
  ironDark: "#35424f",
  steel: "#d5dadb",
  silver: "#c9ced3",
  skin: "#e3b184",
  skinDark: "#c98f63",
  skinPale: "#f0d3b4",
  hair: "#2b2422",
  hairGrey: "#a7a097",
  hairWhite: "#ece6d8",
  blossom: "#e9b3a6",
  blossomLight: "#f6dccf",
  // Dấu "!" ở đầu: màu tự sáng, không tô đậm nhạt theo hướng mặt.
  fire: "!#ef7a24",
  fireCore: "!#ffd060",
  fireDeep: "!#cf3d1d",
  glow: "!#ffc862",
} as const;

/** Vật liệu và dáng mái theo phái. Khối dùng chung, chỉ đổi bảng này. */
export type Style = {
  sect: SectId;
  roof: string;
  roofAlt: string;
  /** Diềm mái và bờ nóc. */
  edge: string;
  ridge: string;
  wall: string;
  wallDark: string;
  pillar: string;
  door: string;
  window: string;
  stone: string;
  stoneDark: string;
  banner: string;
  bannerMark: string;
  /** Độ hất của đầu đao và độ vươn ra ở góc, theo bề rộng mái. */
  lift: number;
  flare: number;
  /** Độ dốc mái: chiều cao trên bề sâu. */
  pitch: number;
  horn: number;
};

export const styles: Record<SectId, Style> = {
  thieu_lam: {
    sect: "thieu_lam",
    roof: "#e3a52f",
    roofAlt: "#d49322",
    edge: "#9c5f16",
    ridge: "#b8402a",
    wall: "#bd4a31",
    wallDark: "#96341f",
    pillar: "#7a2617",
    door: "#5b1e13",
    window: "#f2d79a",
    stone: "#cfc2a2",
    stoneDark: "#a3957a",
    banner: "#e0a32e",
    bannerMark: "#b8402a",
    lift: 0.1,
    flare: 0.05,
    pitch: 0.42,
    horn: 0.1,
  },
  hoa_son: {
    sect: "hoa_son",
    roof: "#35547c",
    roofAlt: "#2b466a",
    edge: "#e9e2d0",
    ridge: "#20344e",
    wall: "#f4ecd9",
    wallDark: "#d9cfba",
    pillar: "#3d5a80",
    door: "#2a4362",
    window: "#8fb0c9",
    stone: "#c3c6c0",
    stoneDark: "#949b9c",
    banner: "#2f4a6d",
    bannerMark: "#f6edd8",
    lift: 0.16,
    flare: 0.06,
    pitch: 0.62,
    horn: 0.14,
  },
  minh_giao: {
    sect: "minh_giao",
    roof: "#37302f",
    roofAlt: "#2a2424",
    edge: "#c2452c",
    ridge: "#c2452c",
    wall: "#6a5751",
    wallDark: "#4a3c39",
    pillar: "#a83a26",
    door: "#241d1d",
    window: "!#f5a53c",
    stone: "#7c7068",
    stoneDark: "#574d48",
    banner: "#b8402a",
    bannerMark: "#2a2320",
    lift: 0.2,
    flare: 0.1,
    pitch: 0.52,
    horn: 0.24,
  },
};
