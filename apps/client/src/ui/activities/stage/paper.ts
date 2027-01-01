/** Đồ giấy cắt vẽ bằng canvas: màu lấy từ bảng màu chung, mảng giấy hai mặt sáng tối, đệ tử và vũ khí của từng nhánh. */
import type { BranchId, HeroId, SectId } from "@smtb/config";
import { portrait } from "../../../models/index.ts";

export type Ctx = CanvasRenderingContext2D;
export type Pair = readonly [x: number, y: number];
type Rgb = readonly [number, number, number];

// ───────────── Màu ─────────────

let root: CSSStyleDeclaration | undefined;
const colors = new Map<string, Rgb>();
/** Giá trị của một màu trong `tokens.css`. */
function token(name: string): Rgb {
  let value = colors.get(name);
  if (!value) {
    root ??= getComputedStyle(document.documentElement);
    const hex = root.getPropertyValue(`--${name}`).trim().replace("#", "");
    value = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) || 0) as unknown as Rgb;
    colors.set(name, value);
  }
  return value;
}
const css = (c: Rgb, alpha = 1) => `rgb(${c[0]} ${c[1]} ${c[2]}${alpha < 1 ? ` / ${alpha}` : ""})`;
/** Pha `share` phần màu đầu với màu sau. */
const blend = (a: string, b: string, share: number): string => css(token(a).map((v, i) => Math.round(v * share + token(b)[i]! * (1 - share))) as unknown as Rgb);
export const ink = (alpha = 1): string => css(token("ink"), alpha);
export const paint = (name: string, alpha = 1): string => css(token(name), alpha);

/** Bộ màu của một phái khi ra đòn: màu chính, mặt khuất, màu điểm, và màu giấy sáng. */
export type Palette = { main: string; dark: string; accent: string; light: string };
const accents: Record<SectId, [main: string, accent: string]> = {
  thieu_lam: ["hoe", "son"],
  vo_dang: ["vo_dang", "paper"],
  nga_mi: ["nga_mi", "dong-light"],
  hoa_son: ["cham", "cham-light"],
  cai_bang: ["cai_bang", "hoe-light"],
  duong_mon: ["duong_mon", "dong-light"],
  minh_giao: ["son", "ink"],
  mac_gia: ["mac_gia", "hoe-light"],
};
const palettes = new Map<string, Palette>();
export function paletteOf(sect: SectId | null): Palette {
  const key = sect ?? "none";
  let value = palettes.get(key);
  if (!value) {
    const [main, accent] = sect ? accents[sect] : ["neutral", "son"];
    value = { main: paint(main), dark: blend(main, "ink", 0.62), accent: paint(accent), light: blend(main, "paper", 0.36) };
    palettes.set(key, value);
  }
  return value;
}

// ───────────── Nét vẽ ─────────────

export function trace(c: Ctx, points: readonly Pair[]): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}
/** Mảng giấy: tô đặc, có viền mực nếu `line` lớn hơn 0. */
export function sheet(c: Ctx, points: readonly Pair[], fill: string, line = 0): void {
  trace(c, points);
  c.fillStyle = fill;
  c.fill();
  if (line > 0) outline(c, line);
}
export function outline(c: Ctx, width: number, color = ink()): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = "round";
  c.stroke();
}
export function disc(c: Ctx, x: number, y: number, r: number, fill: string, line = 0): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (line > 0) outline(c, line);
}

/** Lưỡi liềm giấy từ góc `a` tới `b`, dày nhất ở giữa. */
export function crescent(c: Ctx, r: number, a: number, b: number, width: number): void {
  c.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = a + ((b - a) * i) / n;
    c.lineTo(Math.cos(t) * r, Math.sin(t) * r);
  }
  for (let i = n; i >= 0; i--) {
    const t = a + ((b - a) * i) / n;
    const inner = r - Math.sin((i / n) * Math.PI) * width;
    c.lineTo(Math.cos(t) * inner, Math.sin(t) * inner);
  }
  c.closePath();
}

/** Tia giấy tóe ra lúc đòn chạm. */
export function burst(c: Ctx, r: number, spikes: number, turn: number, depth = 0.42): void {
  c.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = turn + (i * Math.PI) / spikes;
    const d = i % 2 ? r * depth : r * (i % 4 ? 0.8 : 1);
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}

/** Mây cuộn kiểu tranh khắc gỗ: ba cụm tròn và một nét xoáy. */
export function cloud(c: Ctx, r: number, fill: string, line: string): void {
  c.beginPath();
  for (const [x, y, k] of [[-0.55, 0.12, 0.5], [0.5, 0.16, 0.46], [0, -0.18, 0.66]] as const) {
    c.moveTo(x * r + k * r, y * r);
    c.arc(x * r, y * r, k * r, 0, Math.PI * 2);
  }
  c.fillStyle = fill;
  c.fill();
  c.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = i * 0.55;
    const d = r * (0.42 - i * 0.022);
    c.lineTo(Math.cos(a) * d, -0.14 * r + Math.sin(a) * d);
  }
  c.strokeStyle = line;
  c.lineWidth = r * 0.085;
  c.lineCap = "round";
  c.stroke();
}

// ───────────── Mảnh giấy bay ─────────────

export type ScrapShape = "leaf" | "cloud" | "petal" | "needle" | "bamboo" | "dart" | "flame" | "gear" | "shard";
export const scrapOf: Record<SectId, ScrapShape> = {
  thieu_lam: "leaf",
  vo_dang: "cloud",
  nga_mi: "petal",
  hoa_son: "needle",
  cai_bang: "bamboo",
  duong_mon: "dart",
  minh_giao: "flame",
  mac_gia: "gear",
};
const scraps: Record<Exclude<ScrapShape, "cloud" | "gear">, readonly Pair[]> = {
  leaf: [[0, -1], [0.3, -0.45], [0.9, -0.5], [0.62, 0], [0.85, 0.45], [0.2, 0.42], [0, 1], [-0.2, 0.42], [-0.85, 0.45], [-0.62, 0], [-0.9, -0.5], [-0.3, -0.45]],
  petal: [[0, -1], [0.55, -0.35], [0.5, 0.4], [0, 0.9], [-0.5, 0.4], [-0.55, -0.35]],
  needle: [[0, -1.5], [0.13, 0.9], [0, 1.15], [-0.13, 0.9]],
  bamboo: [[0, -1.3], [0.34, -0.2], [0.12, 1.1], [-0.12, 1.1], [-0.34, -0.2]],
  dart: [[0, -1.2], [0.24, -0.24], [1.2, 0], [0.24, 0.24], [0, 1.2], [-0.24, 0.24], [-1.2, 0], [-0.24, -0.24]],
  flame: [[0, -1.3], [0.3, -0.5], [0.62, -0.75], [0.6, 0.25], [0.2, 0.9], [-0.3, 0.9], [-0.62, 0.2], [-0.35, -0.3]],
  shard: [[-0.2, -0.9], [0.8, -0.1], [-0.35, 0.8]],
};
/** Một mảnh giấy cỡ `r` tại gốc tọa độ, nửa phải ngả tối. */
export function scrap(c: Ctx, shape: ScrapShape, r: number, fill: string, dark: string): void {
  if (shape === "cloud") return cloud(c, r, fill, dark);
  if (shape === "gear") {
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 + 0.2;
      const d = i % 4 < 2 ? r : r * 0.72;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    return disc(c, 0, 0, r * 0.3, dark);
  }
  const points = scraps[shape];
  sheet(c, points.map(([x, y]) => [x * r, y * r] as const), fill);
  const right = points.filter(([x]) => x >= 0);
  if (right.length > 2) sheet(c, right.map(([x, y]) => [x * r, y * r] as const), dark);
}

// ───────────── Đệ tử ─────────────

/** Hình dựng sẵn để mỗi khung chỉ việc dán. Gốc ở chân giữa, đơn vị là điểm ảnh của sân khấu khi `size` bằng 1. */
export type Sprite = { image: HTMLCanvasElement; w: number; h: number; ox: number; oy: number };
const sprites = new Map<string, Sprite>();
const DETAIL = 4;
function sprite(key: string, w: number, h: number, ox: number, oy: number, draw: (c: Ctx) => void): Sprite {
  let made = sprites.get(key);
  if (!made) {
    const image = document.createElement("canvas");
    image.width = w * DETAIL;
    image.height = h * DETAIL;
    const c = image.getContext("2d")!;
    c.scale(DETAIL, DETAIL);
    c.translate(ox, oy);
    c.lineJoin = c.lineCap = "round";
    draw(c);
    sprites.set(key, (made = { image, w, h, ox, oy }));
  }
  return made;
}
export function stamp(c: Ctx, s: Sprite, size: number): void {
  c.drawImage(s.image, -s.ox * size, -s.oy * size, s.w * size, s.h * size);
}

/** Người đứng quay sang phải, chân ở gốc tọa độ, cao chừng 30 đơn vị. Mũ và khăn theo phái. */
export function bodySprite(branch: BranchId, sect: SectId | null, inner: boolean): Sprite {
  return sprite(`${branch}:${sect}:${inner}`, 40, 46, 18, 42, (c) => {
    if (branch === "siege") return cart(c, sect, inner);
    const { main, dark, accent } = paletteOf(sect);
    const robe = sect === "minh_giao" ? paint("ink") : main;
    const shade = sect === "minh_giao" ? blend("ink", "son", 0.72) : dark;
    const skin = blend("hoe", "paper", 0.3);
    // Áo hai mặt, vạt sau bay nhẹ.
    sheet(c, [[0, -23], [-9, -1], [0, 0]], robe);
    sheet(c, [[0, -23], [0, 0], [8, -1]], shade);
    sheet(c, [[-4, -12], [-12, -4], [-7, -2]], shade);
    trace(c, [[0, -23], [-4, -12], [-12, -4], [-9, -1], [0, 0], [8, -1]]);
    outline(c, 0.9);
    sheet(c, [[-4, -12.5], [4.2, -12.5], [4.8, -10], [-5, -10]], sect === "minh_giao" ? paint("son") : inner ? paint("hoe-light") : ink(0.72));
    if (inner) sheet(c, [[-9, -1], [-8, -3.5], [7, -3.5], [8, -1], [0, 0]], paint("hoe-light"));
    disc(c, 0.5, -26.5, 4.6, skin, 0.9);
    const hair = ink();
    switch (sect) {
      case "thieu_lam":
        sheet(c, [[-4.5, -22.5], [5, -22.5], [3.5, -20], [-3, -20]], paint("son"));
        break;
      case "vo_dang":
        sheet(c, [[-4.4, -27], [-3, -31], [3, -31.2], [4.8, -28.5]], hair);
        disc(c, 0, -32.6, 2, hair);
        sheet(c, [[-4, -33.2], [4.5, -32.6], [4.5, -31.8], [-4, -32.2]], paint("paper"));
        break;
      case "nga_mi":
        sheet(c, [[3.5, -30.5], [-2, -32], [-5.5, -29], [-6.5, -18], [-2.5, -21], [-3.5, -27]], hair);
        disc(c, -3.5, -30.5, 2, paint("nga_mi"), 0.6);
        break;
      case "hoa_son":
        sheet(c, [[-4.4, -27], [-3, -31], [3, -31.2], [4.8, -28.5]], hair);
        sheet(c, [[-3.5, -30], [-12, -33], [-10.5, -29.5], [-13, -27]], paint("cham-light"), 0.6);
        break;
      case "cai_bang":
        sheet(c, [[-9, -28], [1, -36], [10.5, -28.5]], paint("hoe-light"), 0.9);
        sheet(c, [[1, -36], [10.5, -28.5], [2, -28.2]], paint("food"));
        break;
      case "duong_mon":
        sheet(c, [[4.5, -30], [0, -33], [-5.5, -30], [-6, -22], [0, -21.5], [-1, -26]], shade, 0.8);
        sheet(c, [[-0.5, -26], [5, -26], [4, -22.5], [0.5, -22]], paint("ink"));
        break;
      case "minh_giao":
        sheet(c, [[4.8, -28], [2, -30], [-3, -38], [-6, -28], [-5, -22], [-2, -25]], paint("son"), 0.8);
        break;
      case "mac_gia":
        sheet(c, [[-5, -28.5], [-4.5, -32.5], [4, -32.5], [6.5, -29], [5, -28.5]], accent, 0.8);
        sheet(c, [[-5, -28.5], [5, -28.5], [5, -27], [-5, -27]], shade);
        break;
      default:
        sheet(c, [[-4.6, -27.5], [-3, -31.5], [3, -31.5], [5, -28]], hair);
        sheet(c, [[-4.8, -28.5], [5, -29], [5, -27], [-5, -26.5], [-9, -24], [-8, -27.5]], paint("son"));
    }
  });
}

/** Xe gỗ của nhánh Cơ Quan, chưa có cần bắn. */
function cart(c: Ctx, sect: SectId | null, inner: boolean): void {
  const wood = blend("hoe-dark", "paper", 0.72);
  sheet(c, [[-15, -9], [13, -9], [15, -14], [-13, -14]], wood, 0.9);
  sheet(c, [[-15, -9], [13, -9], [12, -6], [-14, -6]], paint("hoe-dark"), 0.9);
  sheet(c, [[-5, -13], [0, -28], [3, -28], [8, -13], [4, -13], [1.5, -23], [-1, -13]], wood, 0.9);
  sheet(c, [[-14, -14], [-14, -31], [-5, -28], [-14, -24]], sect ? paletteOf(sect).main : paint("son"), 0.8);
  for (const x of [-8.5, 8]) {
    disc(c, x, -5.5, 5.5, inner ? paint("hoe") : paint("paper-3"), 1.3);
    disc(c, x, -5.5, 1.6, ink());
  }
}

/** Vũ khí cầm tay, gốc ở bàn tay, mũi hướng sang phải. */
export function weaponSprite(branch: BranchId, sect: SectId | null, inner: boolean): Sprite {
  return sprite(`w:${branch}:${inner}:${branch === "guard" ? sect : ""}`, 40, 26, 9, 13, (c) => {
    switch (branch) {
      case "guard": {
        const { light, dark } = paletteOf(sect);
        sheet(c, [[-8, -1], [20, -1.4], [20, 1], [-8, 1]], paint("hoe-dark"), 0.7);
        sheet(c, [[0, -9], [7, -7], [7, 4], [1, 9], [-4, 3], [-4, -7]], light, 1);
        sheet(c, [[1, -8.7], [7, -7], [7, 4], [1, 9]], dark);
        disc(c, 1.5, -0.5, 2, inner ? paint("hoe-light") : paint("paper"), 0.6);
        break;
      }
      case "swift":
        sheet(c, [[2, -1.3], [24, -1], [27, 0.4], [2, 1.7]], paint("paper"), 0.9);
        sheet(c, [[2, 0.3], [27, 0.4], [2, 1.7]], paint("iron", 0.55));
        sheet(c, [[1, -4], [3, -4], [3, 4], [1, 4]], inner ? paint("hoe") : paint("hoe-dark"), 0.7);
        sheet(c, [[-5, -1], [1, -1], [1, 1.3], [-5, 1.3]], paint("son-dark"), 0.7);
        break;
      case "ranged":
        sheet(c, [[-4, -1.4], [14, -1.4], [14, 1.4], [-4, 1.4]], paint("hoe-dark"), 0.8);
        c.beginPath();
        c.moveTo(9, -9);
        c.quadraticCurveTo(17, 0, 9, 9);
        outline(c, 2.3, inner ? paint("hoe-dark") : ink());
        c.beginPath();
        c.moveTo(9, -9);
        c.lineTo(3, 0);
        c.lineTo(9, 9);
        outline(c, 0.7);
        break;
      case "siege":
        sheet(c, [[-4, -1.4], [22, -1.8], [22, 1.4], [-4, 1.8]], paint("hoe-dark"), 0.9);
        sheet(c, [[20, -5], [29, -5], [27, 2], [21, 2]], paint("iron"), 0.9);
        break;
    }
  });
}

// ───────────── Binh khí của tuyệt kỹ đánh thẳng ─────────────

export type Missile = "sword" | "blossom" | "sabre" | "staff" | "arrow" | "needles" | "palm" | "bolt";
/** Vẽ một món dài `r`, mũi hướng sang phải, tâm ở gốc tọa độ. */
export function missile(c: Ctx, kind: Missile, r: number, { main, dark, accent, light }: Palette): void {
  const at = (points: readonly Pair[]) => points.map(([x, y]) => [x * r, y * r] as const);
  const line = Math.max(1, r * 0.022);
  switch (kind) {
    case "sword":
    case "blossom":
      sheet(c, at([[-0.24, -0.055], [0.36, -0.06], [0.52, 0], [0.36, 0.06], [-0.24, 0.055]]), paint("paper"), line);
      sheet(c, at([[-0.24, 0], [0.52, 0], [0.36, 0.06], [-0.24, 0.055]]), light);
      sheet(c, at([[-0.27, -0.13], [-0.22, -0.13], [-0.19, 0], [-0.22, 0.13], [-0.27, 0.13], [-0.25, 0]]), main, line);
      sheet(c, at([[-0.48, -0.03], [-0.26, -0.035], [-0.26, 0.035], [-0.48, 0.03]]), dark, line);
      if (kind === "blossom") for (const x of [-0.04, 0.16, 0.32]) { c.save(); c.translate(x * r, (x - 0.14) * r * 0.25); c.rotate(x * 9); scrap(c, "petal", r * 0.06, main, dark); c.restore(); }
      break;
    case "sabre":
      sheet(c, at([[-0.24, -0.03], [0.2, -0.09], [0.52, -0.16], [0.38, 0.06], [0.1, 0.1], [-0.24, 0.05]]), paint("paper"), line);
      sheet(c, at([[-0.24, 0.01], [0.2, 0.01], [0.52, -0.16], [0.38, 0.06], [0.1, 0.1], [-0.24, 0.05]]), light);
      sheet(c, at([[-0.28, -0.1], [-0.22, -0.1], [-0.22, 0.1], [-0.28, 0.1]]), main, line);
      sheet(c, at([[-0.5, -0.03], [-0.27, -0.035], [-0.27, 0.035], [-0.5, 0.05]]), dark, line);
      break;
    case "staff":
      sheet(c, at([[-0.5, -0.045], [0.5, -0.04], [0.5, 0.04], [-0.5, 0.045]]), main, line);
      sheet(c, at([[-0.5, 0], [0.5, 0], [0.5, 0.04], [-0.5, 0.045]]), dark);
      for (const x of [-0.26, 0, 0.26]) sheet(c, at([[x - 0.015, -0.055], [x + 0.015, -0.055], [x + 0.015, 0.055], [x - 0.015, 0.055]]), accent, line * 0.7);
      disc(c, -0.3 * r, 0.14 * r, 0.085 * r, accent, line);
      disc(c, -0.3 * r, 0.02 * r, 0.05 * r, accent, line);
      break;
    case "arrow":
      sheet(c, at([[-0.48, -0.018], [0.34, -0.018], [0.34, 0.018], [-0.48, 0.018]]), paint("hoe-dark"), line * 0.7);
      sheet(c, at([[0.3, -0.09], [0.54, 0], [0.3, 0.09], [0.36, 0]]), paint("paper"), line);
      sheet(c, at([[-0.34, 0], [-0.44, -0.1], [-0.58, -0.1], [-0.48, 0], [-0.58, 0.1], [-0.44, 0.1]]), main, line);
      break;
    case "needles":
      for (const [x, y] of [[0.06, -0.15], [-0.08, -0.05], [0.1, 0.05], [-0.04, 0.15]] as const) sheet(c, at([[x - 0.3, y - 0.012], [x + 0.26, y], [x - 0.3, y + 0.012]]), x > 0 ? accent : light, line * 0.7);
      break;
    case "palm":
      sheet(c, at([[-0.34, -0.16], [-0.06, -0.24], [0.02, -0.36], [0.1, -0.35], [0.08, -0.22], [0.34, -0.28], [0.36, -0.2], [0.14, -0.12], [0.42, -0.11], [0.43, -0.02], [0.14, 0], [0.4, 0.07], [0.37, 0.15], [0.1, 0.1], [0.26, 0.22], [0.2, 0.29], [-0.02, 0.2], [-0.2, 0.24], [-0.36, 0.12]]), main, line * 1.3);
      sheet(c, at([[-0.34, -0.02], [0.02, -0.04], [0.02, 0.1], [-0.2, 0.24], [-0.36, 0.12]]), dark);
      break;
    case "bolt":
      sheet(c, at([[-0.46, -0.05], [0.28, -0.05], [0.28, 0.05], [-0.46, 0.05]]), paint("hoe-dark"), line);
      sheet(c, at([[0.24, -0.13], [0.34, -0.13], [0.54, 0], [0.34, 0.13], [0.24, 0.13]]), paint("iron"), line);
      for (const x of [-0.3, -0.02]) { c.save(); c.translate(x * r, 0); scrap(c, "gear", r * 0.12, main, dark); c.restore(); }
      break;
  }
}

// ───────────── Chữ và chân dung ─────────────

/** Con số bằng phông tiêu đề, viền dày cho rõ trên mọi nền. Căn giữa gốc tọa độ. */
export function label(c: Ctx, text: string, px: number, fill: string, edge: string): void {
  root ??= getComputedStyle(document.documentElement);
  c.font = `${Math.round(px)}px ${root.getPropertyValue("--display")}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.strokeStyle = edge;
  c.lineWidth = px * 0.24;
  c.strokeText(text, 0, 0);
  c.fillStyle = fill;
  c.fillText(text, 0, 0);
}

/** Bản in một màu của hình có sẵn, dùng cho chớp trắng lúc trúng đòn và viền giấy quanh chân dung. */
function tinted(source: CanvasImageSource, w: number, h: number, color: string): HTMLCanvasElement {
  const image = document.createElement("canvas");
  image.width = w;
  image.height = h;
  const c = image.getContext("2d")!;
  c.drawImage(source, 0, 0, w, h);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  return image;
}
const whites = new Map<Sprite, Sprite>();
export function whiteOf(s: Sprite): Sprite {
  let made = whites.get(s);
  if (!made) whites.set(s, (made = { ...s, image: tinted(s.image, s.image.width, s.image.height, paint("paper")) }));
  return made;
}

const cutouts = new Map<HeroId, Sprite | null>();
/**
 * Chân dung cắt rời như miếng giấy dán: viền giấy dày, nét mực ngoài cùng. Cao 100 đơn vị, chân ở gốc tọa độ.
 * Chưa chụp xong thì trả về `null`, khung sau vẽ tiếp.
 */
export function cutout(hero: HeroId): Sprite | null {
  const known = cutouts.get(hero);
  if (known !== undefined) return known;
  cutouts.set(hero, null);
  void portrait(hero, 256).then(async (url) => {
    const photo = new Image();
    photo.src = url;
    await photo.decode();
    if (photo.width < 8) return;
    const [w, pad] = [256, 12];
    const image = document.createElement("canvas");
    image.width = image.height = w + pad * 2;
    const c = image.getContext("2d")!;
    for (const [color, r] of [["ink", 9], ["paper", 6]] as const) {
      const shape = tinted(photo, w, w, paint(color));
      for (let i = 0; i < 20; i++) c.drawImage(shape, pad + Math.cos((i * Math.PI) / 10) * r, pad + Math.sin((i * Math.PI) / 10) * r);
    }
    c.drawImage(photo, pad, pad, w, w);
    const side = 100;
    cutouts.set(hero, { image, w: side, h: side, ox: side / 2, oy: side });
  }, () => {});
  return null;
}
