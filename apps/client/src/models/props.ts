/** Vật trên bản đồ giang hồ: mỏ, trại, trạm tiêu cục, xe tiêu, chim câu, cờ, cầu, cổng đèo, đèn đá, bẫy, tháp canh. */
import type { ResourceId } from "@smtb/config";
import { flame, gear, hangingLamp, rampart, roof, room } from "./architecture.ts";
import { bamboo } from "./nature.ts";
import { C, styles, type Style } from "./palette.ts";
import type { At, P, P2, Paint, Sculpt } from "./sculpt.ts";

/** Nhà dân gian: mái rạ, tường đất. */
const folk: Style = {
  ...styles.thieu_lam,
  roof: C.straw,
  roofAlt: "#c9a04c",
  edge: C.wood,
  ridge: C.woodDark,
  wall: C.paper2,
  wallDark: C.woodLight,
  pillar: C.wood,
  door: C.woodDark,
  window: C.woodDark,
  stone: C.stone,
  stoneDark: C.stoneDark,
  lift: 0.05,
  flare: 0.02,
  pitch: 0.55,
  horn: 0.03,
};

/** Khúc gỗ nằm ngang theo trục x, hai đầu lộ thớ vàng. */
export function log(b: Sculpt, length: number, r: number, at: At, sides = 6): void {
  b.at({ ...at, rz: Math.PI / 2 }, () => {
    b.lathe([[0, -length / 2], [r, -length / 2], [r, length / 2], [0, length / 2]], sides, [C.straw, C.wood, C.straw]);
  });
}

function crate(b: Sculpt, size: number, x: number, y: number, z: number, ry = 0, paint: Paint = C.woodLight): void {
  b.at({ x, y, z, ry }, () => {
    b.box(size, size, size, paint);
    for (const k of [0, 0.86]) b.box(size * 1.06, size * 0.14, size * 1.06, C.woodDark, { y: k * size }, { topPaint: k ? paint : C.woodDark });
  });
}

/** Bánh xe đứng, trục theo x. */
function wheel(b: Sculpt, r: number, x: number, y: number, z: number, t = 0.05): void {
  b.at({ x, y, z, rz: Math.PI / 2 }, () => {
    b.lathe([[0, -t / 2], [r, -t / 2], [r, t / 2], [0, t / 2]], 8, [C.woodLight, C.woodDark, C.woodLight]);
    b.lathe([[r * 0.28, -t], [r * 0.28, t]], 5, C.ironDark, {}, "both");
  });
}

/** Bó lúa chín, bông xòe ở ngọn. */
function sheaf(b: Sculpt, x: number, y: number, z: number, h: number): void {
  b.lathe([[h * 0.26, 0], [h * 0.11, h * 0.42], [h * 0.38, h], [0, h * 0.84]], 4, [C.straw, C.hoe, C.straw], { x, y, z, ry: b.range(0, 2) });
}

/** Nền đất mỏng gắn các món trong cụm vào nhau. */
function ground(b: Sculpt, w: number, d: number, paint: Paint, at: At = {}): void {
  b.box(w, 0.05, d, paint, at, { bevel: Math.min(w, d) * 0.3, top: 0.95 });
}

/** Xe quặng trên bốn bánh sắt. */
export function oreCart(b: Sculpt, at: At, ore: Paint, heaped = true): void {
  b.at(at, () => {
    b.box(0.3, 0.2, 0.44, C.wood, { y: 0.12 }, { top: [1.25, 1.15], topPaint: C.woodDark });
    for (const [x, z] of [[-0.17, 0.13], [0.17, 0.13], [-0.17, -0.13], [0.17, -0.13]] as const) {
      b.at({ x, y: 0.085, z, rz: Math.PI / 2 }, () => b.lathe([[0.085, -0.02], [0.085, 0.02]], 6, C.ironDark, {}, "both"));
    }
    b.rock(0.16, 0.14, ore, { y: 0.3, z: 0.06 }, { sides: 5 });
    if (heaped) b.rock(0.13, 0.1, ore, { y: 0.3, z: -0.1, x: 0.04 }, { sides: 5 });
  });
}

/** Mỏ thu thập. Rộng khoảng 1,8 ô. */
export function node(b: Sculpt, kind: ResourceId): void {
  if (kind === "food") {
    // Ba thửa ruộng bậc thang, chòi canh và đụn rơm.
    b.box(1.8, 0.1, 1.5, C.earth, {}, { bevel: 0.35, topPaint: "#8fae9c" });
    b.box(1.3, 0.13, 0.95, C.earth, { x: -0.16, y: 0.08, z: -0.18 }, { bevel: 0.28, topPaint: C.hoe });
    b.box(0.75, 0.13, 0.55, C.earth, { x: -0.36, y: 0.2, z: -0.28 }, { bevel: 0.18, topPaint: C.straw });
    for (const [x, z] of [[0.28, -0.42], [0.3, -0.12], [0.02, 0.16], [-0.34, 0.16], [0.08, -0.5]] as const) sheaf(b, x, 0.2, z, 0.3);
    for (const [x, z] of [[-0.6, 0.55], [-0.2, 0.58], [0.2, 0.55]] as const) b.lathe([[0.07, 0], [0, 0.2]], 4, C.leaf, { x, y: 0.1, z });
    b.lathe([[0.2, 0], [0.26, 0.2], [0.16, 0.44], [0, 0.66]], 7, [C.straw, C.hoe, C.straw], { x: 0.64, y: 0.08, z: 0.28 });
    b.at({ x: -0.36, y: 0.32, z: -0.28 }, () => {
      for (const [x, z] of [[-0.15, 0.1], [0.15, 0.1], [-0.15, -0.1], [0.15, -0.1]] as const) b.tube([[x, 0, z], [x, 0.28, z]], 0.025, 3, C.woodDark, false);
      roof(b, 0.56, 0.44, folk, { y: 0.26 }, { detail: "low" });
    });
  } else if (kind === "wood") {
    // Đống gỗ xếp, gốc cây cắm rìu và bụi trúc.
    ground(b, 1.8, 1.5, "#8d7a4c");
    b.at({ x: -0.16, y: 0.04, z: 0.14, ry: 0.18 }, () => {
      for (const [x, y] of [[-0.25, 0.125], [0, 0.125], [0.25, 0.125], [-0.125, 0.34], [0.125, 0.34], [0, 0.55]] as const) log(b, 1.05, 0.135, { x, y, ry: Math.PI / 2 }, 5);
    });
    b.at({ x: 0.58, y: 0.04, z: 0.38 }, () => {
      b.lathe([[0.2, 0], [0.15, 0.1], [0.14, 0.22], [0, 0.225]], 6, [C.woodDark, C.wood, C.straw]);
      b.tube([[0.03, 0.24, 0], [-0.24, 0.6, 0.02]], 0.026, 3, C.woodDark);
      b.plate([[-0.03, -0.08], [0.2, -0.09], [0.22, 0.13], [-0.03, 0.07]], 0.05, C.steel, { x: 0.0, y: 0.27, rz: 0.5 });
    });
    for (const [x, z, s] of [[0.5, -0.4, 1.25], [-0.5, -0.46, 1.4]] as const) b.at({ x, y: 0.04, z, s }, () => bamboo(b, 3));
  } else if (kind === "iron") {
    // Chùm trụ huyền thiết đâm lên từ nền than, đầu trụ ánh thép, xe quặng bên cạnh.
    ground(b, 1.8, 1.6, C.ironDark);
    const shard = (x: number, z: number, h: number, r: number, rz: number, rx: number) =>
      b.lathe([[r * 0.8, 0], [r, h * 0.7], [0, h]], 5, [C.iron, "#a9bfcd"], { x, y: 0.06, z, rz, rx, ry: b.range(0, 1) });
    b.rock(0.62, 0.42, C.ironDark, { x: -0.1, z: -0.2 }, { sides: 7, top: "#465564" });
    shard(-0.12, -0.3, 1.5, 0.25, 0.04, -0.06);
    shard(-0.42, -0.14, 1.06, 0.2, 0.34, 0.08);
    shard(0.2, -0.2, 1.1, 0.2, -0.32, 0.02);
    shard(0.02, 0.02, 0.8, 0.17, -0.06, 0.34);
    shard(-0.52, 0.18, 0.6, 0.14, 0.42, 0.38);
    shard(0.56, -0.42, 0.72, 0.16, -0.38, -0.2);
    oreCart(b, { x: 0.44, y: 0.04, z: 0.42, ry: 0.5, s: 0.95 }, C.ironLight);
  } else {
    // Tảng đá trắng lộ vân bạc, ba thỏi bạc lớn và hòm đầy.
    ground(b, 1.8, 1.5, "#b3a78a");
    b.rock(0.5, 1.2, "#9a9994", { x: -0.4, y: 0.02, z: -0.26 }, { sides: 6, top: "#e9e8e2" });
    b.rock(0.34, 0.6, "#a9a8a2", { x: 0.3, y: 0.02, z: -0.4 }, { sides: 5, top: "#e9e8e2" });
    for (const [x, y, z, s] of [[-0.62, 0.46, 0.08, 1.5], [-0.14, 0.72, -0.02, 1.4], [0.38, 0.36, -0.14, 1.1]] as const) {
      b.lathe([[0, -0.1], [0.12, 0], [0, 0.14]], 4, "#dfe9f1", { x, y, z, s, ry: b.range(0, 2), rx: 0.5 });
    }
    for (const [x, y, z, ry] of [[-0.44, 0.045, 0.46, 0.25], [0.02, 0.045, 0.5, -0.12], [-0.2, 0.2, 0.47, 0.05]] as const) {
      b.plate([[-0.14, 0], [0.14, 0], [0.24, 0.2], [0.11, 0.13], [-0.11, 0.13], [-0.24, 0.2]], 0.22, "#d3dde6", { x, y, z, ry }, "#eef3f6");
      b.lathe([[0.1, 0.12], [0.07, 0.19], [0, 0.21]], 5, "#eef3f6", { x, y, z });
    }
    b.at({ x: 0.58, y: 0.04, z: 0.26, ry: -0.5 }, () => {
      b.box(0.4, 0.22, 0.28, C.son, {}, { topPaint: C.silver });
      b.box(0.42, 0.05, 0.3, C.hoeDark, { y: 0.17 }, { topPaint: "#e6ecf0" });
      b.box(0.4, 0.06, 0.28, C.sonDark, { y: 0.21, z: -0.14, rx: -1.1 }, { under: true });
    });
  }
}

/** Lều da: hai mái dốc, cửa vén. */
function tent(b: Sculpt, w: number, h: number, paint: Paint, at: { x: number; z: number; ry?: number }): void {
  b.at(at, () => {
    const x = w / 2;
    const z = w * 0.55;
    b.face([[x, 0, z], [x, 0, -z], [0, h, -z * 0.72], [0, h, z * 0.8]], paint);
    b.face([[-x, 0, -z], [-x, 0, z], [0, h, z * 0.8], [0, h, -z * 0.72]], paint);
    b.face([[x, 0, -z], [-x, 0, -z], [0, h, -z * 0.72]], C.woodDark);
    b.face([[-x, 0, z], [x, 0, z], [0, h, z * 0.8]], C.ink);
    for (const k of [-1, 1]) {
      const q: P[] = [[k * x, 0, z + 0.01], [0, h, z * 0.8 + 0.01], [k * x * 0.42, 0, z + 0.05]];
      b.face(k > 0 ? q : q.reverse(), C.woodLight);
      b.tube([[k * x * 0.2, h * 0.86, z * 0.8], [-k * x * 0.16, h * 1.2, z * 0.84]], 0.02, 3, C.woodDark);
    }
    b.tube([[0, h, z * 0.84], [0, h, -z * 0.76]], 0.025, 3, C.woodDark);
  });
}

function campfire(b: Sculpt, at: { x: number; z: number }): void {
  b.at(at, () => {
    for (const ry of [0.5, 2.1]) b.at({ ry }, () => b.tube([[0, 0.05, -0.18], [0, 0.05, 0.18]], 0.035, 3, C.woodDark));
    flame(b, 0.12, 0.38, { y: 0.03 }, 2);
  });
}

/** Hàng cọc nhọn theo cung tròn. */
function palisade(b: Sculpt, r: number, from: number, to: number, count: number, h: number): void {
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / (count - 1);
    const t = h * b.range(0.88, 1.1);
    b.lathe([[0.075, 0], [0.06, t * 0.8], [0, t]], 3, [i % 2 ? C.wood : C.woodDark, C.straw], { x: Math.sin(a) * r, z: Math.cos(a) * r, ry: a, rz: b.range(-0.06, 0.06) });
  }
}

/** Cờ sơn tặc rách. */
function rag(b: Sculpt, h: number, at: At): void {
  b.at(at, () => {
    b.tube([[0, 0, 0], [0, h, 0]], 0.022, 4, C.woodDark);
    b.sheet([[[0, h * 0.62, 0], [0, h * 0.96, 0]], [[h * 0.2, h * 0.58, 0.05], [h * 0.2, h * 0.94, 0.05]], [[h * 0.42, h * 0.7, 0], [h * 0.36, h * 0.84, 0]]], C.son, C.sonDark);
  });
}

/** Trại sơn tặc, rộng khoảng 1,2 / 1,7 / 2,3 ô. */
export function camp(b: Sculpt, size: 1 | 2 | 3): void {
  const dirt = "#8f7650";
  if (size === 1) {
    ground(b, 1.25, 1.2, dirt);
    tent(b, 0.74, 0.66, C.woodLight, { x: -0.1, z: -0.14, ry: 0.35 });
    campfire(b, { x: 0.3, z: 0.34 });
    crate(b, 0.17, 0.42, 0.04, -0.12, 0.4);
    rag(b, 0.95, { x: -0.48, z: 0.08 });
  } else if (size === 2) {
    ground(b, 1.85, 1.6, dirt);
    tent(b, 0.95, 0.9, C.woodLight, { x: -0.3, z: -0.2, ry: 0.4 });
    tent(b, 0.72, 0.64, C.earth, { x: 0.48, z: -0.16, ry: -0.45 });
    campfire(b, { x: 0.12, z: 0.52 });
    palisade(b, 0.8, 1.9, 4.5, 8, 0.56);
    crate(b, 0.2, -0.58, 0.04, 0.44, 0.3);
    rag(b, 1.5, { x: 0.1, z: -0.5 });
  } else {
    ground(b, 2.4, 2.2, dirt);
    palisade(b, 1.06, 0.95, 5.4, 10, 0.72);
    // Chòi canh.
    b.at({ x: 0.64, z: -0.4 }, () => {
      for (const [x, z] of [[-0.2, 0.2], [0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]] as const) b.tube([[x * 1.3, 0, z * 1.3], [x, 1.2, z], [x, 1.75, z]], 0.035, 3, C.woodDark, false);
      b.box(0.56, 0.2, 0.56, C.woodLight, { y: 1.18 }, { under: true, topPaint: C.woodDark });
      b.lathe([[0, 1.72], [0.52, 1.66], [0, 2.1]], 4, [C.woodDark, C.straw]);
    });
    tent(b, 1.2, 1.15, C.sonDark, { x: -0.28, z: -0.18, ry: 0.25 });
    campfire(b, { x: 0.3, z: 0.62 });
    b.box(0.24, 0.22, 0.24, C.woodLight, { x: -0.66, y: 0.04, z: 0.6, ry: 0.3 });
    rag(b, 2.05, { x: -0.84, z: -0.4 });
  }
}

/** Ngựa giấy, mặt về +z, cao khoảng 0,6. */
function horse(b: Sculpt, z: number): void {
  const coat = "#a8683c";
  b.at({ z }, () => {
    b.tube([[0, 0.34, -0.22], [0, 0.35, 0], [0, 0.36, 0.17]], [0.095, 0.1, 0.095], 6, coat);
    b.tube([[0, 0.37, 0.14], [0, 0.52, 0.27], [0, 0.55, 0.29]], [0.075, 0.05, 0.045], 5, coat);
    b.tube([[0, 0.57, 0.25], [0, 0.48, 0.43]], [0.05, 0.032], 5, coat);
    for (const k of [-1, 1]) {
      b.tube([[k * 0.05, 0.3, 0.15], [k * 0.055, 0, 0.17]], [0.036, 0.024], 4, coat, false);
      b.tube([[k * 0.05, 0.3, -0.18], [k * 0.055, 0, -0.2]], [0.04, 0.024], 4, coat, false);
      b.lathe([[0.02, 0], [0, 0.07]], 3, coat, { x: k * 0.03, y: 0.59, z: 0.25 });
    }
    b.tube([[0, 0.6, 0.2], [0, 0.5, 0.15], [0, 0.42, 0.06]], [0.02, 0.035, 0], 3, C.ink);
    b.tube([[0, 0.38, -0.23], [0, 0.3, -0.33], [0, 0.14, -0.34]], [0.022, 0.035, 0], 4, C.ink);
    b.box(0.22, 0.03, 0.16, C.son, { y: 0.435, z: -0.02 }, { under: true });
  });
}

/** Xe tiêu: ngựa kéo xe hai bánh chở hòm niêm phong, cắm cờ tiêu. Dài khoảng 1,5 theo z, cao 0,98. */
export function cart(b: Sculpt): void {
  b.at({ z: -0.34 }, () => {
    b.box(0.46, 0.06, 0.66, C.wood, { y: 0.2 }, { under: true });
    for (const k of [-1, 1]) {
      wheel(b, 0.19, k * 0.27, 0.19, 0);
      b.box(0.03, 0.1, 0.66, C.woodDark, { x: k * 0.23, y: 0.25 });
      b.tube([[k * 0.17, 0.24, 0.3], [k * 0.11, 0.34, 0.86]], 0.02, 4, C.woodDark);
    }
    crate(b, 0.27, -0.06, 0.26, -0.13, 0.1, C.son);
    crate(b, 0.2, 0.05, 0.26, 0.17, -0.2, C.woodLight);
    b.tube([[0.14, 0.24, -0.28], [0.14, 0.98, -0.28]], 0.018, 4, C.woodDark);
    b.sheet([[[0.14, 0.68, -0.28], [0.14, 0.96, -0.28]], [[-0.1, 0.66, -0.35], [-0.1, 0.94, -0.35]], [[-0.3, 0.81, -0.3], [-0.3, 0.81, -0.3]]], C.hoe, C.hoeDark);
  });
  horse(b, 0.44);
}

/** Chim câu giấy đang bay, sải cánh 0,85, bụng sát y = 0. */
export function pigeon(b: Sculpt): void {
  b.at({ y: 0.09 }, () => {
    b.tube([[0, 0, -0.16], [0, 0, 0.02], [0, 0.05, 0.16], [0, 0.09, 0.22]], [0.03, 0.085, 0.06, 0.05], 5, C.paper);
    b.lathe([[0.02, 0], [0, 0.07]], 3, C.hoe, { y: 0.085, z: 0.21, rx: Math.PI / 2 });
    b.sheet([[[-0.03, 0.02, -0.14], [0.03, 0.02, -0.14]], [[-0.12, 0.05, -0.34], [0.12, 0.05, -0.34]]], C.paper2);
    for (const k of [-1, 1]) {
      b.sheet(
        [
          [[k * 0.05, 0.05, 0.1], [k * 0.05, 0.05, -0.08]],
          [[k * 0.22, 0.17, 0.12], [k * 0.2, 0.15, -0.1]],
          [[k * 0.42, 0.23, 0], [k * 0.4, 0.22, -0.12]],
        ],
        C.paper,
        C.paper3,
      );
    }
    // Ống thư buộc chân.
    b.tube([[-0.05, -0.07, -0.02], [0.05, -0.07, -0.02]], 0.022, 5, C.son);
  });
}

/** Cờ cắm chỗ đóng quân. Vải màu giấy để cảnh nhân màu phe lên trên. Cao 1,25. */
export function flag(b: Sculpt): void {
  b.lathe([[0.09, 0], [0.05, 0.06]], 5, C.stone);
  b.tube([[0, 0, 0], [0, 1.16, 0]], 0.018, 4, C.woodDark);
  b.lathe([[0, 1.13], [0.035, 1.17], [0, 1.25]], 4, C.hoe);
  b.sheet(
    [
      [[0.015, 0.72, 0], [0.015, 1.1, 0]],
      [[0.2, 0.69, 0.06], [0.2, 1.08, 0.06]],
      [[0.38, 0.75, 0.01], [0.38, 1.05, 0.01]],
      [[0.55, 0.9, 0.06], [0.55, 0.9, 0.06]],
    ],
    "#fbf6ea",
  );
}

/** Cầu gỗ vồng, dài 3 theo z, rộng 1. */
export function bridge(b: Sculpt): void {
  const n = 7;
  const y = (t: number) => 0.08 + Math.sin(t * Math.PI) * 0.34;
  const z = (t: number) => (t - 0.5) * 3;
  const q = (t: number, x: number, drop: number): P => [x, y(t) - drop, z(t)];
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [i / n, (i + 1) / n];
    b.face([q(t1, -0.46, 0), q(t1, 0.46, 0), q(t0, 0.46, 0), q(t0, -0.46, 0)], i % 2 ? C.woodLight : C.wood);
    b.face([q(t0, -0.46, 0.08), q(t0, 0.46, 0.08), q(t1, 0.46, 0.08), q(t1, -0.46, 0.08)], C.woodDark);
    b.face([q(t0, 0.46, 0.08), q(t0, 0.46, 0), q(t1, 0.46, 0), q(t1, 0.46, 0.08)], C.woodDark);
    b.face([q(t1, -0.46, 0.08), q(t1, -0.46, 0), q(t0, -0.46, 0), q(t0, -0.46, 0.08)], C.woodDark);
  }
  b.face([q(1, 0.46, 0.08), q(1, 0.46, 0), q(1, -0.46, 0), q(1, -0.46, 0.08)], C.woodDark);
  b.face([q(0, -0.46, 0.08), q(0, -0.46, 0), q(0, 0.46, 0), q(0, 0.46, 0.08)], C.woodDark);
  for (const k of [-1, 1]) {
    const rail: P[] = [];
    for (const t of [0.03, 0.27, 0.5, 0.73, 0.97]) {
      b.box(0.07, 0.34, 0.07, C.son, { x: k * 0.45, y: y(t) - 0.06, z: z(t) });
      b.lathe([[0.05, 0], [0, 0.07]], 4, C.hoe, { x: k * 0.45, y: y(t) + 0.28, z: z(t) });
      rail.push([k * 0.45, y(t) + 0.2, z(t)]);
    }
    b.tube(rail, 0.025, 4, C.son);
    for (const end of [-1, 1]) b.box(0.24, 0.18, 0.26, C.stone, { x: k * 0.45, z: end * 1.42 }, { top: 0.85 });
    b.box(0.86, 0.34, 0.1, C.woodDark, { z: k * 0.5 });
  }
}

/** Cổng đèo: hai trụ đá xây, vọng lâu bắc ngang, lối đi dọc theo z. Rộng 3, cao 2,2. */
export function passGate(b: Sculpt): void {
  const style: Style = {
    ...styles.hoa_son,
    roof: "#5b5f58",
    roofAlt: "#4f534d",
    edge: C.paper2,
    ridge: C.coal,
    wall: C.paper2,
    wallDark: C.stone,
    pillar: C.sonDark,
    door: C.woodDark,
    window: C.hoe,
    stone: C.stone,
    stoneDark: C.stoneDark,
  };
  for (const k of [-1, 1]) {
    b.box(0.95, 1.1, 0.8, C.stoneDark, { x: k }, { top: [0.86, 0.84], bevel: 0.06 });
    b.box(0.99, 0.16, 0.84, C.stone, { x: k }, { top: 0.98, bevel: 0.06 });
    for (const y of [0.42, 0.72]) b.box(0.3, 0.12, 0.05, C.stone, { x: k * (0.9 + (y - 0.42) * 0.6), y, z: 0.37 - y * 0.05 });
  }
  const arch: P2[] = [[-0.66, 0.6], [-0.42, 0.84], [0, 0.94], [0.42, 0.84], [0.66, 0.6], [0.66, 1.1], [-0.66, 1.1]];
  b.plate(arch, 0.62, C.stone, {}, C.stoneDark);
  b.box(2.7, 0.12, 0.8, C.stone, { y: 1.08 }, { under: true });
  for (const x of [-1.2, -0.8, -0.4, 0.4, 0.8, 1.2]) b.box(0.2, 0.13, 0.1, C.stoneDark, { x, y: 1.2, z: 0.35 });
  room(b, 1.5, 0.42, 0.5, style, { y: 1.2 }, { columns: 4, porch: 0.06 });
  roof(b, 2.05, 0.98, style, { y: 1.6 }, { gable: true, detail: "high" });
}

/** Đèn lồng giấy đỏ treo trên cột gỗ, cao 0,95. */
export function lantern(b: Sculpt): void {
  b.lathe([[0.12, 0], [0.1, 0.07], [0, 0.08]], 6, [C.stoneDark, C.stone], { x: -0.1 });
  b.tube([[-0.1, 0.05, 0], [-0.1, 0.94, 0]], [0.036, 0.028], 5, C.woodDark);
  b.tube([[-0.17, 0.84, 0], [0.14, 0.88, 0]], 0.022, 4, C.woodDark);
  b.tube([[-0.1, 0.66, 0], [0.02, 0.86, 0]], 0.016, 3, C.woodDark);
  b.at({ x: 0.1, y: 0.4 }, () => {
    b.tube([[0, 0.36, 0], [0, 0.48, 0]], 0.01, 3, C.straw);
    b.lathe([[0, 0.02], [0.06, 0.02], [0.06, 0.05], [0.135, 0.12], [0.145, 0.22], [0.06, 0.33], [0.06, 0.37], [0, 0.38]], 7, [C.hoeDark, C.hoe, "!#d8452a", "!#f0743a", "!#d8452a", C.hoe, C.hoeDark]);
    b.tube([[0, 0.04, 0], [0, -0.1, 0]], [0.016, 0.03], 4, C.hoe);
  });
}

/** Trạm tiêu cục: nhà hai tầng mái lục, hòm hàng, cờ tiêu lớn. Rộng khoảng 2,2. */
export function post(b: Sculpt): void {
  const style: Style = {
    ...folk,
    roof: "#4f7a63",
    roofAlt: "#436b56",
    edge: C.hoe,
    ridge: C.dongDark,
    lift: 0.12,
    horn: 0.1,
    pillar: C.sonDark,
    window: C.hoe,
  };
  b.box(2.1, 0.07, 1.7, C.stoneDark, {}, { bevel: 0.2, topPaint: C.stone });
  b.at({ x: -0.2, y: 0.07, z: -0.25 }, () => {
    room(b, 1.15, 0.5, 0.66, style, {}, { columns: 4, porch: 0.1, sideWindows: true });
    const skirt = roof(b, 1.6, 1.15, style, { y: 0.5 }, { pitch: 0.25 });
    room(b, 0.8, 0.5, 0.46, style, { y: 0.55 }, { door: false });
    roof(b, 1.2, 0.86, style, { y: 0.5 + skirt * 0.55 + 0.38 }, { gable: true });
  });
  b.tube([[0.78, 0, 0.5], [0.78, 1.95, 0.5]], 0.03, 5, C.woodDark);
  b.sheet([[[0.78, 1.28, 0.5], [0.78, 1.9, 0.5]], [[0.46, 1.24, 0.58], [0.46, 1.84, 0.58]], [[0.12, 1.56, 0.5], [0.12, 1.56, 0.5]]], C.hoe, C.hoeDark);
  crate(b, 0.24, -0.75, 0.07, 0.48, 0.3);
  crate(b, 0.18, -0.5, 0.07, 0.56, 0.8, C.son);
  crate(b, 0.17, -0.72, 0.31, 0.46, 0.5, C.wood);
  wheel(b, 0.19, 0.62, 0.26, 0.12);
  rampart(b, [0.98, 0.7], [0.98, -0.7], 0.24, 0.08, folk);
}

/** Hố chông: miệng hố đắp đất, chông tre nhô lên, nắp phên phủ lá kéo hé, trục quay giữ nắp ở phía sau. Gọn trong một ô. */
export function trap(b: Sculpt): void {
  // Bờ đất quanh miệng hố, trong lòng tối.
  const ring = (r: number, y: number): P[] => Array.from({ length: 8 }, (_, i) => [Math.sin((i / 8) * Math.PI * 2) * r * b.range(0.94, 1.06), y, Math.cos((i / 8) * Math.PI * 2) * r * 0.9]);
  const [outer, crest, inner] = [ring(0.46, 0), ring(0.38, 0.09), ring(0.31, 0.02)];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    b.face([outer[i]!, outer[j]!, crest[j]!, crest[i]!], i % 2 ? C.earth : C.wood);
    b.face([crest[i]!, crest[j]!, inner[j]!, inner[i]!], C.woodDark);
  }
  b.face(inner, C.ink);
  for (const [x, z, h, lean] of [[-0.16, 0.1, 0.36, -0.1], [0.02, 0.17, 0.3, 0.05], [0.17, 0.08, 0.38, 0.12], [-0.05, 0.0, 0.4, 0], [0.1, -0.06, 0.3, 0.08]] as const) {
    b.tube([[x, 0.01, z], [x + lean * 0.7, h * 0.72, z + 0.02], [x + lean, h, z + 0.03]], [0.032, 0.03, 0], 4, [C.bamboo, C.paper], false);
  }

  // Phên tre phủ lá, mép sau gác lên trục quay.
  b.at({ y: 0.1, z: -0.04, rx: 0.42 }, () => {
    for (const x of [-0.24, 0, 0.24]) b.tube([[x, 0, 0.1], [x, 0, -0.34]], 0.016, 3, C.bambooDark);
    for (const z of [0.02, -0.26]) b.tube([[-0.3, 0.02, z], [0.3, 0.02, z]], 0.016, 3, C.bamboo);
    for (let i = 0; i < 9; i++) {
      const [x, z, turn] = [-0.22 + (i % 3) * 0.22 + b.range(-0.04, 0.04), -0.02 - Math.floor(i / 3) * 0.13, b.range(0, 6)];
      b.at({ x, y: 0.05 + (i % 2) * 0.02, z, ry: turn, rx: 0.15 }, () => b.flap([[0, 0, 0.16], [0.09, 0.02, 0], [0, 0, -0.16], [-0.09, 0.02, 0]], b.pick([C.leaf, C.leafDark, C.bamboo, "#b98a3c"]), C.leafDark));
    }
  });

  // Hai cọc chạc đỡ trục quay, dây căng kéo phên, bánh răng có chốt sơn đỏ.
  for (const k of [-1, 1]) b.tube([[k * 0.32, 0, -0.38], [k * 0.3, 0.5, -0.34]], [0.04, 0.03], 4, C.wood);
  log(b, 0.74, 0.038, { y: 0.42, z: -0.35 }, 5);
  for (const k of [-0.18, 0.18]) b.tube([[k, 0.4, -0.33], [k * 1.2, 0.27, -0.28]], 0.012, 3, C.straw, false);
  gear(b, 0.13, 0.04, 6, { x: 0.4, y: 0.42, z: -0.35, ry: Math.PI / 2 }, C.hoe, C.ironDark);
  b.tube([[-0.4, 0.42, -0.35], [-0.4, 0.58, -0.3]], 0.02, 3, C.son);
  b.flap([[-0.4, 0.58, -0.3], [-0.4, 0.46, -0.3], [-0.24, 0.5, -0.27]], C.son);
}

/** Tháp canh gỗ: bốn cột choãi giằng chéo, sàn có lan can, mái ván, đèn sáng và cờ hiệu. Nóc cao 1,6 ô. */
export function tower(b: Sculpt): void {
  const at = (x: number, z: number, t: number): P => [x * (0.34 - 0.14 * t), t * 0.98, z * (0.34 - 0.14 * t)];
  const corners: readonly P2[] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4]!;
    b.rock(0.085, 0.09, C.stone, { x: x * 0.34, z: z * 0.34 }, { sides: 5 });
    b.tube([at(x, z, 0), at(x, z, 1)], [0.045, 0.036], 4, C.wood);
    b.tube([at(x, z, 0.12), at(nx, nz, 0.52)], 0.018, 3, C.woodLight, false);
    b.tube([at(nx, nz, 0.52), at(x, z, 0.92)], 0.018, 3, C.woodLight, false);
  });

  // Sàn canh và lan can ván.
  b.box(0.62, 0.06, 0.62, C.woodDark, { y: 0.97 }, { topPaint: C.woodLight });
  for (let i = 0; i < 4; i++) {
    b.at({ y: 1.03, ry: (i * Math.PI) / 2 }, () => {
      b.box(0.6, 0.13, 0.03, i % 2 ? C.wood : "#96693f", { z: 0.285 });
      b.box(0.64, 0.03, 0.05, C.woodDark, { y: 0.13, z: 0.285 });
      b.tube([[0.28, 0, 0.28], [0.25, 0.34, 0.25]], 0.022, 3, C.wood, false);
    });
  }

  // Mái ván bốn mặt, hai đèn lồng treo ngoài diềm cho thấy có người canh.
  b.lathe([[0.3, 1.34], [0.5, 1.32], [0.5, 1.35], [0.27, 1.5], [0.05, 1.62]], 4, [C.woodDark, C.hoe, "#8b6a4c", "#a07c58"]);
  for (const k of [-1, 1]) hangingLamp(b, 0.075, { x: k * 0.36, y: 1.33, z: 0.36 });

  // Cờ hiệu trên nóc.
  b.tube([[0, 1.58, 0], [0, 1.92, 0]], 0.016, 3, C.woodDark);
  b.sheet([[[0, 1.9, 0], [0, 1.68, 0]], [[0.18, 1.88, -0.05], [0.18, 1.68, -0.05]], [[0.36, 1.84, 0.01], [0.36, 1.74, 0.01]]], C.son, C.sonDark);

  // Thang dựng mặt trước.
  for (const k of [-1, 1]) b.tube([[k * 0.08, 0, 0.5], [k * 0.07, 1.06, 0.3]], 0.018, 3, C.woodLight, false);
  for (let i = 1; i < 5; i++) b.at({ y: i * 0.2, z: 0.5 - i * 0.038 }, () => b.flap([[-0.08, -0.016, 0.004], [0.08, -0.016, 0.004], [0.08, 0.016, 0.004], [-0.08, 0.016, 0.004]], C.paper3));
}
