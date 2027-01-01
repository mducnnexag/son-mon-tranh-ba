/** Ngọn núi ba thềm làm nền cảnh sơn môn, và chỗ đặt tám công trình trên đó. */
import type { BuildingId, SectId } from "@smtb/config";
import { brazier, rampart } from "./architecture.ts";
import { guardian, sectTree } from "./buildings.ts";
import { crag, outline, pine, rock, terrace, type PeakTone } from "./nature.ts";
import { C, styles } from "./palette.ts";
import type { P, P2, Paint, Sculpt } from "./sculpt.ts";

/** Độ cao mặt ba thềm: chân núi, lưng núi, đỉnh núi. */
const LEVEL = { foot: 0.7, waist: 3.1, summit: 5.8 } as const;

/**
 * Vị trí đặt công trình, dùng chung cho ba phái. Nhìn từ +z chếch xuống trong khung dọc:
 * cổng ở chân núi, ruộng và rừng trúc hai bên, hang mỏ tựa vách, lưng núi luyện quân, đỉnh núi là điện và tháp.
 */
export const strongholdSlots: Record<BuildingId, { x: number; y: number; z: number; rotation: number }> = {
  wall: { x: 0, y: LEVEL.foot, z: 8.3, rotation: 0 },
  farm: { x: -3.35, y: LEVEL.foot, z: 4.9, rotation: 0.16 },
  lumber: { x: 3.35, y: LEVEL.foot, z: 5.3, rotation: -0.14 },
  mine: { x: 3.3, y: LEVEL.foot, z: 1.3, rotation: -0.12 },
  training: { x: -3.2, y: LEVEL.waist, z: -0.3, rotation: 0.1 },
  clinic: { x: 3.3, y: LEVEL.waist, z: -3.3, rotation: -0.16 },
  main_hall: { x: -1.15, y: LEVEL.summit, z: -8.5, rotation: 0.04 },
  library: { x: 3.35, y: LEVEL.summit, z: -8.3, rotation: -0.14 },
};

type Land = { tone: PeakTone; cliff: Paint; cliffHigh: Paint; grass: [Paint, Paint, Paint]; lip: Paint; path: Paint; stream: Paint; foam: Paint };

const lands: Record<SectId, Land> = {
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

/** Lối đi lát đá: dải nối các điểm, nhô khỏi mặt thềm một chút. */
function path(b: Sculpt, points: readonly P2[], w: number, y: number, paint: Paint): void {
  for (let i = 0; i < points.length - 1; i++) {
    const [p, q] = [points[i]!, points[i + 1]!];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const ry = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const slabs = Math.max(1, Math.round(length / 0.62));
    b.at({ x: p[0], y, z: p[1], ry }, () => {
      for (let s = 0; s < slabs; s++) {
        const step = length / slabs;
        b.box(w * b.range(0.86, 1.04), 0.035, step * 0.9, paint, { x: b.range(-0.04, 0.04), z: step * (s + 0.5) });
      }
    });
  }
}

/** Bậc đá lớn giữa hai thềm, có lan can hai bên. */
function flight(b: Sculpt, sect: SectId, x: number, z: number, y0: number, y1: number, run: number): void {
  const style = styles[sect];
  const h = y1 - y0;
  const w = 1.5;
  b.stairs(w, h, run, 12, style.stone, { x, y: y0, z });
  for (const k of [-1, 1]) {
    const side: P2[] = [[0, 0], [run + 0.12, 0], [run + 0.12, 0.3], [0.1, h + 0.3], [0, h + 0.3]];
    b.plate(side, 0.16, style.stoneDark, { x: x + k * (w / 2 + 0.07), y: y0, z, ry: -Math.PI / 2 }, style.stone);
    for (const [pz, py] of [[run + 0.1, 0.28], [0.06, h + 0.28]] as const) {
      b.lathe([[0.13, 0], [0.13, 0.18], [0.06, 0.24], [0.11, 0.33], [0, 0.44]], 6, [style.stoneDark, style.stone, style.ridge, style.ridge], { x: x + k * (w / 2 + 0.07), y: y0 + py, z: z + pz });
    }
  }
}

/** Dòng nước (hoặc dung nham) đổ từ thềm trên xuống, chảy tới mép trước. */
function cascade(b: Sculpt, land: Land, rows: readonly P[], w: number): void {
  const edge = (p: P, k: number, grow: number): P => [p[0] + (k * w * grow) / 2, p[1], p[2]];
  for (let i = 0; i < rows.length - 1; i++) {
    const [p, q] = [rows[i]!, rows[i + 1]!];
    const falling = p[1] - q[1] > 0.4;
    const [g0, g1] = [1 + b.range(-0.1, 0.15), 1 + b.range(-0.1, 0.15)];
    b.face([edge(q, -1, g1), edge(q, 1, g1), edge(p, 1, g0), edge(p, -1, g0)], land.stream);
    const lift = (r: P): P => [r[0], r[1] + 0.015, r[2] + 0.02];
    if (falling) {
      // Vệt bọt trắng dọc thác.
      for (const k of [-0.28, 0.2]) {
        const [a, c] = [lift(p), lift(q)];
        b.face([[c[0] + k * w - 0.05, c[1], c[2]], [c[0] + k * w + 0.07, c[1], c[2]], [a[0] + k * w + 0.03, a[1], a[2]], [a[0] + k * w - 0.03, a[1], a[2]]], land.foam);
      }
      b.lathe([[w * 0.62, 0], [w * 0.5, 0.05], [0, 0.06]], 8, land.foam, { x: q[0], y: q[1] - 0.01, z: q[2] + 0.08 });
    }
  }
}

export function mountain(b: Sculpt, sect: SectId): void {
  const land = lands[sect];
  const style = styles[sect];
  const common = { cliff: land.cliff, lip: land.lip, rough: 0.28 } as const;

  // Ba thềm chồng nhau, thềm trên lùi dần về sau.
  terrace(b, outline(b, 12.4, 20, 30, 3.2, 0.025, [0, 0.2]), 0, LEVEL.foot, { ...common, spread: 0.55, top: land.grass[0], bands: 2 });
  const waist: P2[] = [
    [-5.7, 0.6], [-5.2, 2.1], [-3.6, 2.5], [-1.9, 2.2], [-1.15, 1.0], [-0.9, -0.4], [0.9, -0.4], [1.25, -0.9], [2.6, -1.1], [4.4, -0.9], [5.5, -1.5],
    [6.0, -3.6], [5.9, -6], [5.6, -9], [4.2, -11], [1.4, -11.5], [-1.6, -11.4], [-4.2, -11], [-5.6, -8.8], [-6.0, -5.6], [-6.0, -2.2],
  ];
  terrace(b, waist, LEVEL.foot - 0.05, LEVEL.waist, { ...common, spread: 0.62, top: land.grass[1], bands: 3 });
  const summit: P2[] = [
    [-5.2, -7.4], [-4.5, -5.8], [-2.9, -5.5], [-1.0, -5.9], [1.0, -5.9], [2.5, -5.7], [4.6, -5.9], [5.3, -7.2], [5.4, -9.4], [4.6, -11], [2, -11.5], [-1.2, -11.5], [-4, -11.2], [-5.3, -9.6],
  ];
  terrace(b, summit, LEVEL.waist - 0.05, LEVEL.summit, { ...common, cliff: land.cliffHigh, spread: 0.6, top: land.grass[2], bands: 3 });

  // Núi sau lưng làm phông, hai ngọn cao kẹp Chính Điện.
  const backs: readonly (readonly [number, number, number, number, number])[] = [
    [-4.6, -12.4, 2.5, 11.2, 6], [-1.2, -14, 2.8, 9.4, 6], [3.2, -13.6, 2.9, 12.6, 6], [5.9, -11.2, 1.7, 7.6, 5], [-6.5, -9.4, 1.5, 6.6, 5], [6.6, -7, 1.1, 4.6, 4], [-6.6, -4.4, 1.0, 4.2, 4],
  ];
  for (const [x, z, r, h, folds] of backs) crag(b, r, h, folds, land.tone, { x, z });

  // Lối đi và bậc đá.
  path(b, [[0, 7.5], [0, 5.2], [-0.25, 3.6], [0, 2.5]], 1.15, LEVEL.foot, land.path);
  path(b, [[-0.2, 5.0], [-1.35, 5.0]], 0.7, LEVEL.foot, land.path);
  path(b, [[0.2, 4.4], [1.4, 4.5]], 0.7, LEVEL.foot, land.path);
  path(b, [[0.25, 3.0], [1.9, 2.9]], 0.7, LEVEL.foot, land.path);
  flight(b, sect, 0, -0.38, LEVEL.foot, LEVEL.waist, 2.7);
  path(b, [[0, -0.5], [0, -2.9]], 1.15, LEVEL.waist, land.path);
  path(b, [[-0.3, -1.2], [-1.2, -1.2]], 0.7, LEVEL.waist, land.path);
  path(b, [[0.3, -2.6], [1.4, -2.8]], 0.7, LEVEL.waist, land.path);
  flight(b, sect, 0, -5.88, LEVEL.waist, LEVEL.summit, 2.8);
  path(b, [[0, -6.0], [-0.5, -6.7]], 1.15, LEVEL.summit, land.path);
  path(b, [[0.3, -6.3], [2.5, -6.9]], 0.7, LEVEL.summit, land.path);

  // Dòng chảy bên trái: đỉnh → lưng → chân → mép núi.
  const s = LEVEL.summit;
  const m = LEVEL.waist;
  const f = LEVEL.foot;
  cascade(
    b,
    land,
    [[-4.4, s + 0.03, -7.3], [-4.35, s + 0.03, -5.78], [-4.35, s - 0.35, -5.45], [-4.55, m + 0.04, -4.72], [-5.0, m + 0.03, -3.3], [-5.45, m + 0.03, -2.3]],
    0.72,
  );
  if (sect === "minh_giao") {
    for (const [x, z, h] of [[-5.3, 8.3, 0.7], [5.3, 8.4, 0.7], [-1.9, -5.0, 0.8], [1.9, -5.0, 0.8]] as const) brazier(b, 0.26, h, style, { x, y: z < 0 ? m : f, z });
  } else {
    for (const [x, z] of [[-5.3, 8.3], [5.3, 8.4], [-1.8, -5.0], [1.8, -5.0]] as const) guardian(b, style, 1.15, { x, y: z < 0 ? m : f, z });
  }

  // Tường núi nối hai bên cổng, ôm theo mép trước.
  for (const k of [-1, 1]) {
    rampart(b, k < 0 ? [-3.9, 8.0] : [1.95, 8.3], k < 0 ? [-1.95, 8.3] : [3.9, 8.0], 0.62, 0.3, style, f);
    rampart(b, k < 0 ? [-5.5, 7.1] : [3.9, 8.0], k < 0 ? [-3.9, 8.0] : [5.5, 7.1], 0.56, 0.28, style, f);
  }

  // Cây cối quanh mép thềm, chừa chỗ công trình.
  const grove: readonly (readonly [number, number, number, number])[] = [
    [-5.6, f, 2.9, 1.5], [-5.5, f, 6.3, 1.25], [5.7, f, 3.2, 1.45], [5.6, f, 6.6, 1.2], [-1.5, f, 7.0, 0.95], [1.6, f, 7.1, 0.9], [5.5, f, -0.3, 1.3],
    [-5.4, m, -4.0, 1.5], [-3.3, m, -4.2, 1.35], [-1.7, m, -3.4, 1.05], [5.5, m, -5.1, 1.5], [1.4, m, -1.5, 0.95], [5.4, m, -1.9, 1.15], [-5.4, m, 0.9, 1.0],
    [-3.6, s, -6.6, 1.2], [1.35, s, -7.2, 0.95], [5.0, s, -7.1, 1.05], [-4.6, s, -9.8, 1.5], [1.3, s, -10.6, 1.6], [4.9, s, -10.2, 1.45],
  ];
  grove.forEach(([x, y, z, scale], i) => {
    b.at({ x: x + b.range(-0.1, 0.1), y: y - 0.02, z: z + b.range(-0.1, 0.1), s: scale, ry: b.range(0, 6) }, () => {
      if (i % 3 === 1 && sect !== "minh_giao") pine(b);
      else sectTree(b, style, {});
    });
  });
  const stones: readonly (readonly [number, number, number, 1 | 2 | 3])[] = [
    [-2.1, f, 2.9, 2], [-5.8, f, 4.6, 1], [1.5, f, 1.1, 2], [5.8, f, 4.9, 2], [-1.6, f, 8.9, 1], [2.3, f, 9.0, 1], [-4.5, f, 9.1, 2], [4.6, f, 9.0, 3],
    [-1.5, m, 0.4, 1], [1.6, m, -5.0, 2], [-5.5, m, -1.5, 2], [5.6, m, -4.1, 1], [-2.7, s, -6.1, 1], [2.1, s, -6.2, 1],
  ];
  for (const [x, y, z, kind] of stones) b.at({ x, y: y - 0.03, z, s: 1.3, ry: b.range(0, 6) }, () => rock(b, kind));
  // Đá tảng quanh chân núi.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const r = b.range(0.4, 0.85);
    b.rock(r, r * b.range(0.9, 1.5), land.cliff, { x: Math.sin(a) * 6.7, z: 0.2 + Math.cos(a) * 10.6 }, { sides: 6, top: i % 3 ? land.cliffHigh : land.lip });
  }
  if (sect === "thieu_lam") {
    // Ao sen cạnh ruộng.
    b.lathe([[0.9, 0.03], [0, 0.035]], 9, C.water, { x: -4.9, y: f, z: 1.75, sz: 0.6 });
    for (const [x, z] of [[-5.2, 1.8], [-4.7, 1.9], [-4.9, 1.6]] as const) b.lathe([[0.15, 0], [0, 0.05]], 6, C.leaf, { x, y: f + 0.035, z });
    b.lathe([[0.03, 0], [0.09, 0.07], [0, 0.16]], 5, C.blossom, { x: -4.9, y: f + 0.05, z: 1.63 });
  }
}
