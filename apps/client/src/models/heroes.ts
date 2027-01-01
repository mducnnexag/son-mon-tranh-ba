/** Chín hiệp khách, tướng sơn tặc và ma đầu. Mỗi người một dáng đọc được chỉ bằng bóng đen. */
import type { HeroId } from "@smtb/config";
import { flame } from "./architecture.ts";
import { C } from "./palette.ts";
import { arm, head, leg, saber, scarf, sword, torso, unit, type Outfit } from "./people.ts";
import { mix, type P, type P2, type Paint, type Sculpt } from "./sculpt.ts";

/** Chòm râu: khối thon từ cằm xuống. */
function beard(b: Sculpt, width: number, length: number, paint: Paint, out = 0.04): void {
  b.at({ y: 0.765, z: 0.1, sz: 0.72 }, () =>
    b.lathe([[0, -length], [width * 0.62, -length * 0.55 + 0.01], [width, -0.01], [width * 0.72, 0.035]], 6, paint, { rx: -out }),
  );
}

/** Mảnh giấy hai mặt. */
function flap(b: Sculpt, points: readonly P[], paint: Paint, back: Paint = paint): void {
  b.face(points, paint);
  b.face([...points].reverse(), back);
}

function moustache(b: Sculpt, width: number, droop: number, paint: Paint): void {
  for (const k of [-1, 1]) {
    flap(b, [[0, 0.79, 0.155], [0, 0.815, 0.15], [k * width * 0.6, 0.805, 0.14], [k * width, 0.79 - droop, 0.12], [k * width * 0.5, 0.775, 0.148]], paint);
  }
}

function topknot(b: Sculpt, hair: Paint, tie: Paint, size = 1): void {
  b.lathe([[0.05, 0.97], [0.04, 1.005], [0.065, 1.03], [0.05, 1.085], [0, 1.1]], 5, [tie, hair, hair, hair], { z: -0.03, sx: size, sz: size });
}

/** Tràng hạt vòng quanh cổ. */
function beads(b: Sculpt, rx: number, rz: number, top: number, drop: number, size: number, count: number, paint: Paint): void {
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * Math.PI * 2;
    const front = (Math.cos(a) + 1) / 2;
    b.at({ x: Math.sin(a) * rx, y: top - drop * front ** 1.5, z: Math.cos(a) * rz + front * 0.02, s: size }, () =>
      b.lathe([[0, -1], [0.95, 0], [0, 1]], 4, paint),
    );
  }
}

/** Thùng nước treo ba dây lên đầu đòn gánh. */
function bucket(b: Sculpt, x: number): void {
  b.at({ x, y: 0.2 }, () => {
    b.lathe(
      [[0, 0], [0.1, 0], [0.108, 0.05], [0.112, 0.08], [0.128, 0.19], [0.13, 0.22], [0.112, 0.22], [0.108, 0.185], [0, 0.195]],
      8,
      [C.woodDark, C.woodLight, C.ironDark, C.woodLight, C.ironDark, C.wood, C.wood, C.water],
    );
    for (const [px, pz] of [[0.1, 0.06], [-0.1, 0.06], [0, -0.115]] as const) b.tube([[px, 0.21, pz], [-x * 0.03, 0.51, -0.05]], 0.011, 3, C.straw, false);
  });
}

function nhatDau(b: Sculpt): void {
  const o: Outfit = { robe: C.hoe, trim: C.paper, belt: C.son, pants: C.paper2, shoe: C.woodDark, skin: C.skin, hair: null };
  b.at({ s: 0.63 }, () => {
    leg(b, [-0.07, 0.28, 0], [-0.11, 0, 0.1], o, { r: 0.055 });
    leg(b, [0.07, 0.28, 0], [0.11, 0, -0.08], o, { r: 0.055 });
    torso(b, o, { sides: 8, hem: [0.19, 0.19], belly: 0.155, wide: 1.02, deep: 0.9, border: C.hoeDark });
    head(b, o, { sides: 8, s: 1.14, brow: C.woodDark });
    // Má hồng và ba chấm giới trên đầu.
    for (const k of [-1, 1]) {
      const x = k * 0.066;
      b.face([[x - 0.018, 0.79, 0.158], [x + 0.018, 0.79, 0.158], [x + 0.014, 0.815, 0.162], [x - 0.014, 0.815, 0.162]], C.blossom);
    }
    for (const k of [-1, 0, 1]) b.at({ x: k * 0.035, y: 1.04, z: 0.02 }, () => b.box(0.018, 0.012, 0.018, C.sonDark));
    b.tube([[-0.64, 0.68, -0.05], [-0.3, 0.755, -0.07], [0, 0.775, -0.1], [0.3, 0.755, -0.07], [0.64, 0.68, -0.05]], [0.018, 0.026, 0.03, 0.026, 0.018], 4, C.bamboo);
    for (const k of [-1, 1]) {
      arm(b, [k * 0.14, 0.655, 0], [k * 0.27, 0.59, 0.07], [k * 0.3, 0.725, -0.02], o.robe, o.skin, { cuff: 0.06, trim: C.hoeDark });
      bucket(b, k * 0.6);
    }
  });
}

function giacHai(b: Sculpt): void {
  const o: Outfit = { robe: C.son, trim: C.hoe, belt: C.ink, pants: C.paper2, shoe: C.woodDark, skin: C.skinDark, hair: null };
  b.at({ s: 0.8 }, () => {
    leg(b, [-0.12, 0.3, 0], [-0.2, 0, 0.1], o, { r: 0.075 });
    leg(b, [0.12, 0.3, 0], [0.2, 0, -0.06], o, { r: 0.075 });
    torso(b, o, { sides: 8, wide: 1.55, deep: 1.05, hem: [0.17, 0.17], belly: 0.155, border: C.sonDark });
    // Vạt cà sa vắt chéo qua vai trái.
    b.sheet(
      [
        [[0.26, 0.69, -0.02], [0.13, 0.72, 0.06]],
        [[0.17, 0.53, 0.19], [0.02, 0.6, 0.18]],
        [[-0.02, 0.4, 0.19], [-0.15, 0.48, 0.17]],
        [[-0.18, 0.3, 0.15], [-0.25, 0.42, 0.09]],
      ],
      C.hoe,
      C.hoeDark,
    );
    head(b, o, { sides: 8, brow: C.ink, s: 0.96 });
    beard(b, 0.085, 0.07, C.ink);
    beads(b, 0.17, 0.14, 0.72, 0.13, 0.032, 11, C.woodDark);
    // Côn lớn bịt sắt, một đầu mòn vẹt vì hay bị phạt quét sân.
    const from: P = [-0.62, 0.2, 0.36];
    const to: P = [0.58, 1.12, 0.22];
    b.tube([from, [-0.5, 0.29, 0.345], to], [0.026, 0.046, 0.05], 6, [C.woodLight, C.wood]);
    const d = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
    const along = (t: number): P => [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t];
    for (const t of [0.2, 1.32, 1.46]) b.tube([along(t), along(t + 0.07)], 0.06, 6, C.ironDark);
    arm(b, [-0.24, 0.655, 0], [-0.4, 0.5, 0.1], along(0.43), C.sonDark, o.skin, { r: 0.075, cuff: 0.06, trim: C.hoe });
    arm(b, [0.24, 0.655, 0], [0.4, 0.57, 0.1], along(1.02), C.sonDark, o.skin, { r: 0.075, cuff: 0.06, trim: C.hoe });
  });
}

function vienDung(b: Sculpt): void {
  const o: Outfit = { robe: C.hoe, trim: C.hoe, belt: C.hoeDark, pants: C.paper, shoe: C.woodDark, skin: C.skin, hair: null };
  b.at({ s: 0.79 }, () => {
    // Áo tràng xòe tận đất: cả người là một quả núi.
    b.lathe(
      [[0.37, 0], [0.35, 0.05], [0.29, 0.24], [0.225, 0.44], [0.19, 0.6], [0.13, 0.685], [0.05, 0.72]],
      10,
      (band, side) => {
        if (band === 0) return C.hoeDark;
        if (band === 5) return C.sonDark;
        if (side === 0) return C.hoe;
        // Cà sa son kẻ ô vàng.
        return (band + side) % 3 === 0 ? C.hoe : C.son;
      },
      { sx: 1.08, sz: 0.82 },
    );
    head(b, o, { sides: 8 });
    beard(b, 0.1, 0.42, C.hairWhite, 0.12);
    moustache(b, 0.13, 0.13, C.hairWhite);
    // Mày trắng dài rủ hai bên.
    for (const k of [-1, 1]) {
      flap(b, [[k * 0.012, 0.88, 0.152], [k * 0.07, 0.885, 0.142], [k * 0.125, 0.85, 0.12], [k * 0.15, 0.87, 0.1], [k * 0.07, 0.915, 0.14], [k * 0.012, 0.9, 0.152]], C.hairWhite);
      flap(b, [[k * 0.125, 0.85, 0.12], [k * 0.165, 0.75, 0.09], [k * 0.15, 0.87, 0.1]], C.hairWhite);
    }
    beads(b, 0.2, 0.17, 0.69, 0.2, 0.03, 13, C.woodDark);
    const hand: P = [-0.36, 0.6, 0.2];
    arm(b, [-0.17, 0.645, 0], [-0.31, 0.5, 0.1], hand, C.hoe, o.skin, { r: 0.07, cuff: 0.1, trim: C.hoeDark });
    arm(b, [0.17, 0.645, 0], [0.27, 0.47, 0.12], [0.07, 0.56, 0.27], C.hoe, o.skin, { r: 0.07, cuff: 0.1, trim: C.hoeDark });
    // Tích trượng: vòng lớn có khoen.
    const [x, z] = [hand[0] - 0.01, hand[2] + 0.01];
    b.tube([[x, 0, z], [x, 1.1, z]], 0.02, 5, C.woodDark);
    b.lathe([[0.02, 1.04], [0.045, 1.07], [0.02, 1.1]], 5, C.hoe, { x, z });
    const ring: P[] = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      return [x + Math.cos(a) * 0.115, 1.215 + Math.sin(a) * 0.125, z];
    });
    b.tube(ring, 0.02, 3, C.hoe, false);
    for (const k of [-1, 1]) b.tube([[x + k * 0.085, 1.16, z], [x + k * 0.1, 1.08, z + 0.02], [x + k * 0.05, 1.12, z]], 0.012, 3, C.hoeDark);
    b.lathe([[0, 1.32], [0.025, 1.36], [0, 1.43]], 4, C.hoe, { x, z });
  });
}

function laoThiet(b: Sculpt): void {
  const o: Outfit = { robe: C.chamLight, trim: C.wood, belt: C.woodDark, pants: C.chamDark, shoe: C.ink, skin: C.skinDark, hair: C.hairGrey };
  b.at({ s: 0.74 }, () => {
    leg(b, [-0.1, 0.3, 0], [-0.16, 0, 0.04], o, { r: 0.065 });
    leg(b, [0.1, 0.3, 0], [0.16, 0, 0.04], o, { r: 0.065 });
    torso(b, o, { sides: 8, wide: 1.4, deep: 1, hem: [0.165, 0.18], belly: 0.155 });
    // Tạp dề da.
    b.sheet([[[-0.13, 0.6, 0.145], [0.13, 0.6, 0.145]], [[-0.15, 0.4, 0.165], [0.15, 0.4, 0.165]], [[-0.13, 0.13, 0.2], [0.13, 0.13, 0.2]]], C.wood, C.woodDark);
    b.face([[-0.05, 0.27, 0.19], [0.05, 0.27, 0.19], [0.05, 0.35, 0.18], [-0.05, 0.35, 0.18]], C.woodDark);
    head(b, o, { sides: 8, hairline: "bald", brow: C.hairGrey });
    b.lathe([[0.152, 0.895], [0.14, 0.93]], 8, C.son, { sz: 0.96 }, "none");
    topknot(b, C.hairGrey, C.son);
    beard(b, 0.13, 0.17, C.hairGrey, 0.1);
    moustache(b, 0.1, 0.03, C.hairWhite);
    // Búa rèn gác vai.
    const grip: P = [-0.33, 0.6, 0.21];
    const top: P = [-0.37, 1.08, -0.1];
    b.tube([[-0.325, 0.46, 0.3], top], 0.026, 5, C.woodDark);
    b.aim(top, [1, 0, 0], [0, 0.83, -0.55], () => {
      b.box(0.34, 0.19, 0.19, C.iron, { y: -0.09 }, { under: true, bevel: 0.03 });
      for (const k of [-1, 1]) b.box(0.05, 0.215, 0.215, C.ironLight, { x: k * 0.17, y: -0.1025 }, { under: true });
    });
    arm(b, [-0.22, 0.65, 0], [-0.37, 0.5, 0.05], grip, o.robe, o.skin, { r: 0.07, cuff: 0.055, trim: o.skin });
    arm(b, [0.22, 0.65, 0], [0.36, 0.49, 0.03], [0.34, 0.47, 0.26], o.robe, o.skin, { r: 0.07, cuff: 0.055, trim: o.skin });
    // Kìm kẹp thỏi sắt đang đỏ.
    for (const k of [-1, 1]) b.tube([[0.34 + k * 0.03, 0.46, 0.2], [0.33, 0.5, 0.34], [0.32 + k * 0.025, 0.54, 0.45]], 0.012, 3, C.ironDark);
    b.aim([0.32, 0.54, 0.4], [0, 0.15, 1], [0, 1, 0], () => b.box(0.17, 0.05, 0.06, C.fire, { x: 0.1, y: -0.02 }, { under: true }));
  });
}

function thamTieuLau(b: Sculpt): void {
  const o: Outfit = { robe: C.paper, trim: C.cham, belt: C.cham, pants: C.chamLight, shoe: C.chamDark, skin: C.skinPale, hair: C.hair };
  b.at({ s: 0.77 }, () => {
    leg(b, [-0.05, 0.36, -0.02], [-0.06, 0, -0.16], o, { r: 0.042 });
    leg(b, [0.05, 0.36, 0.02], [0.08, 0, 0.24], o, { r: 0.042 });
    b.at({ y: 0.34, rx: 0.16, ry: -0.3 }, () =>
      b.at({ y: -0.34 }, () => {
        torso(b, o, { sides: 8, wide: 0.86, deep: 0.74, hem: [0.15, 0.22], waist: 0.092, border: C.chamLight });
        // Vạt áo dài bay ngược gió.
        b.sheet(
          [
            [[-0.13, 0.42, 0.02], [-0.07, 0.42, -0.08], [0.05, 0.42, -0.08], [0.12, 0.42, 0.02]],
            [[-0.26, 0.26, -0.1], [-0.13, 0.28, -0.24], [0.1, 0.28, -0.26], [0.24, 0.25, -0.1]],
            [[-0.32, 0.18, -0.3], [-0.16, 0.25, -0.46], [0.12, 0.27, -0.5], [0.31, 0.16, -0.32]],
            [[-0.26, 0.2, -0.5], [-0.14, 0.33, -0.66], [0.13, 0.34, -0.72], [0.28, 0.16, -0.54]],
          ],
          C.paper,
          C.chamLight,
        );
        head(b, o, { sides: 8, brow: C.hair });
        topknot(b, C.hair, C.cham, 0.9);
        b.tube([[0, 1.05, -0.06], [0.03, 1.0, -0.24], [0.02, 0.86, -0.4], [0.06, 0.78, -0.58]], [0.045, 0.06, 0.05, 0], 5, C.hair);
        scarf(b, [[-0.04, 0.71, -0.07], [-0.14, 0.76, -0.28], [-0.1, 0.72, -0.5], [-0.2, 0.8, -0.7]], 0.075, C.cham, C.chamLight);
        const right: P = [-0.36, 0.66, 0.26];
        arm(b, [-0.13, 0.655, 0], [-0.26, 0.59, 0.1], right, o.robe, o.skin, { r: 0.045, cuff: 0.085, trim: C.chamLight });
        arm(b, [0.13, 0.655, 0], [0.25, 0.6, 0.12], [0.2, 0.72, 0.32], o.robe, o.skin, { r: 0.045, cuff: 0.085, trim: C.chamLight });
        // Kiếm mảnh và dài, chĩa chếch lên trước, chuôi buộc tua son.
        sword(b, right, [-0.62, 0.62, 0.36], 0.78, [0.7, 0.7, 0], 0.04, C.steel, C.cham);
        b.sheet([[[-0.32, 0.6, 0.22], [-0.29, 0.63, 0.22]], [[-0.32, 0.48, 0.1], [-0.28, 0.5, 0.1]], [[-0.36, 0.4, 0.02], [-0.3, 0.38, 0]]], C.son);
      }),
    );
  });
}

function coKiemNo(b: Sculpt): void {
  const o: Outfit = { robe: C.cham, trim: C.paper2, belt: C.ink, pants: C.chamDark, shoe: C.ink, skin: C.skin, hair: C.hairGrey };
  b.at({ s: 0.77 }, () => {
    // Nan quạt bảy thanh kiếm sau lưng, chuôi hướng ra ngoài.
    [C.chamDark, C.son, C.woodDark, C.dong, C.woodDark, C.son, C.chamDark].forEach((paint, i) => {
      const a = ((i - 3) / 3) * 1.12;
      const d: P = [Math.sin(a), Math.cos(a), -0.06];
      const z = -0.13 - (i % 2) * 0.035;
      const at = (t: number): P => [d[0] * t, 0.46 + d[1] * t, z + d[2] * t];
      const reach = 0.5 + (i % 2 ? 0 : 0.06);
      b.tube([at(-0.24), at(reach)], [0.022, 0.034], 4, paint);
      b.aim(at(reach), d, [d[1], -d[0], 0], () => b.box(0.03, 0.13, 0.055, C.hoe, { y: -0.065 }, { under: true }));
      b.tube([at(reach + 0.02), at(reach + 0.15)], 0.02, 4, C.paper2);
      b.tube([at(reach + 0.14), at(reach + 0.18)], 0.03, 4, C.hoe);
    });
    leg(b, [-0.06, 0.3, 0], [-0.1, 0, 0.06], o, { r: 0.048 });
    leg(b, [0.06, 0.3, 0], [0.1, 0, -0.02], o, { r: 0.048 });
    torso(b, o, { sides: 8, wide: 0.95, deep: 0.78, hem: [0.185, 0.1], waist: 0.1, border: C.chamDark });
    b.tube([[0.15, 0.66, 0.02], [0.02, 0.54, 0.125], [-0.11, 0.4, 0.07]], 0.02, 3, C.woodDark);
    head(b, o, { sides: 8, brow: C.hairGrey });
    topknot(b, C.hairGrey, C.ink);
    for (const k of [-1, 1]) b.tube([[k * 0.13, 0.9, 0.05], [k * 0.15, 0.78, 0.07], [k * 0.13, 0.66, 0.1]], [0.02, 0.022, 0], 3, C.hairGrey);
    beard(b, 0.055, 0.15, C.hairGrey, 0.1);
    moustache(b, 0.08, 0.05, C.hairGrey);
    const right: P = [-0.26, 0.56, 0.24];
    arm(b, [-0.14, 0.655, 0], [-0.27, 0.5, 0.06], right, o.robe, o.skin, { r: 0.05, cuff: 0.08, trim: C.chamDark });
    arm(b, [0.14, 0.655, 0], [0.28, 0.5, 0.06], [0.3, 0.6, 0.22], o.robe, o.skin, { r: 0.05, cuff: 0.08, trim: C.chamDark });
    // Thanh thứ tám vừa tuốt ra.
    sword(b, right, [-0.96, 0.18, 0.2], 0.6, [0.15, 1, 0], 0.06, C.steel, C.hoe);
  });
}

function quyTieuThat(b: Sculpt): void {
  const o: Outfit = { robe: C.coal, trim: C.son, belt: C.hoeDark, pants: C.stoneDark, shoe: C.ink, skin: C.skin, hair: C.coal };
  b.at({ s: 0.62 }, () => {
    leg(b, [-0.08, 0.28, 0], [-0.15, 0, 0.14], o, { r: 0.05 });
    leg(b, [0.08, 0.28, 0], [0.13, 0, -0.1], o, { r: 0.05 });
    // Bao tải to hơn cả người, miệng buộc thừng, của cải lòi ra.
    b.at({ x: 0.03, y: 0.3, z: -0.3, rx: -0.12 }, () => {
      b.lathe(
        [[0, 0], [0.13, 0], [0.28, 0.12], [0.32, 0.3], [0.24, 0.52], [0.09, 0.62], [0.085, 0.65], [0.17, 0.78], [0.04, 0.72]],
        8,
        (band, side) => (band === 5 ? C.son : band === 7 ? C.woodDark : band < 5 && (side * 5 + band * 3) % 7 === 0 ? C.woodLight : C.paper3),
        { sz: 0.9 },
      );
      b.tube([[0.03, 0.66, 0.02], [0.14, 0.94, 0.05]], 0.03, 5, C.hoe);
      b.tube([[-0.05, 0.66, 0], [-0.15, 0.9, -0.03]], 0.035, 6, C.paper);
      b.tube([[-0.13, 0.855, -0.024], [-0.14, 0.885, -0.028]], 0.045, 6, C.son);
    });
    b.at({ y: 0.3, rx: 0.3 }, () =>
      b.at({ y: -0.3 }, () => {
        torso(b, o, { sides: 8, wide: 0.92, deep: 0.85, hem: [0.17, 0.17], waist: 0.115 });
        b.at({ y: 0.69, rx: -0.26, s: 1.16 }, () =>
          b.at({ y: -0.69 }, () => {
            head(b, o, { sides: 8, eyes: null });
            // Khăn bịt mắt đạo chích, mắt liếc và nụ cười nhe răng.
            const z = 0.137;
            b.lathe([[0.1525, 0.822], [0.1525, 0.876]], 8, C.son, { sz: 0.96 }, "none");
            for (const k of [-1, 1]) {
              const x = k * 0.032;
              b.face([[x - 0.018, 0.834, z], [x + 0.018, 0.834, z], [x + 0.018, 0.866, z], [x - 0.018, 0.866, z]], C.paper);
              b.face([[x - 0.002, 0.838, z + 0.003], [x + 0.014, 0.838, z + 0.003], [x + 0.014, 0.862, z + 0.003], [x - 0.002, 0.862, z + 0.003]], C.ink);
              // Chỏm khăn như tai mèo.
              b.at({ x: k * 0.085, y: 0.93, z: 0.01, rz: -k * 0.4 }, () => b.lathe([[0.055, 0], [0, 0.15]], 4, C.coal));
            }
            b.face([[-0.028, 0.758, 0.126], [0.028, 0.758, 0.126], [0.05, 0.79, 0.132], [-0.05, 0.79, 0.132]], C.paper);
          }),
        );
      }),
    );
    arm(b, [0.13, 0.6, 0.06], [0.25, 0.5, 0.06], [0.14, 0.68, -0.06], o.robe, o.skin, { r: 0.048, cuff: 0.05, trim: C.son });
    // Tay phải giơ cái khóa vàng vừa trộm được.
    const hand: P = [-0.34, 0.66, 0.3];
    arm(b, [-0.13, 0.6, 0.08], [-0.27, 0.47, 0.16], hand, o.robe, o.skin, { r: 0.048, cuff: 0.05, trim: C.son });
    b.at({ x: hand[0], y: hand[1] + 0.03, z: hand[2] + 0.02, ry: 0.25 }, () => {
      b.box(0.15, 0.13, 0.05, C.hoe, {}, { under: true, bevel: 0.015 });
      b.tube([[-0.045, 0.11, 0], [-0.045, 0.19, 0], [0, 0.225, 0], [0.045, 0.19, 0], [0.045, 0.11, 0]], 0.016, 4, C.hoeDark);
      b.face([[-0.012, 0.03, 0.027], [0.012, 0.03, 0.027], [0.012, 0.08, 0.027], [-0.012, 0.08, 0.027]], C.ink);
    });
  });
}

function doTamDao(b: Sculpt): void {
  const o: Outfit = { robe: C.son, trim: C.coal, belt: C.hoeDark, pants: C.coal, shoe: C.ink, skin: C.skinDark, hair: C.sonDark };
  b.at({ s: 0.8 }, () => {
    leg(b, [-0.13, 0.3, 0], [-0.23, 0, 0.08], o, { r: 0.08 });
    leg(b, [0.13, 0.3, 0], [0.23, 0, 0], o, { r: 0.08 });
    torso(b, o, { sides: 8, wide: 1.5, deep: 1.15, hem: [0.175, 0.19], belly: 0.185, border: C.sonDark });
    b.at({ y: 0.37, z: 0.195 }, () => b.box(0.11, 0.09, 0.04, C.hoe, {}, { under: true, bevel: 0.015 }));
    head(b, o, { sides: 8, brow: C.ink });
    // Đuôi khăn buộc sau gáy.
    b.sheet([[[0.02, 0.92, -0.13], [0.08, 0.9, -0.12]], [[0.1, 0.88, -0.26], [0.17, 0.84, -0.22]], [[0.13, 0.76, -0.33], [0.22, 0.75, -0.28]]], C.sonDark);
    beard(b, 0.14, 0.15, C.ink, 0.08);
    moustache(b, 0.16, -0.03, C.ink);
    // Đao thứ ba đeo chéo sau lưng, sẵn sàng lấy hàng.
    saber(b, [0.24, 0.84, -0.2], [-0.62, -0.78, 0], [-0.78, 0.62, 0], 0.72, 0.2, C.silver, C.hoe);
    b.tube([[-0.2, 0.68, 0.05], [0.02, 0.56, 0.2], [0.2, 0.42, 0.18]], 0.022, 3, C.woodDark);
    const right: P = [-0.46, 0.66, 0.22];
    const left: P = [0.46, 0.5, 0.26];
    arm(b, [-0.24, 0.655, 0], [-0.43, 0.52, 0.06], right, C.sonDark, o.skin, { r: 0.08, cuff: 0.062, trim: o.skin });
    arm(b, [0.24, 0.655, 0], [0.42, 0.51, 0.04], left, C.sonDark, o.skin, { r: 0.08, cuff: 0.062, trim: o.skin });
    saber(b, right, [-0.42, 0.9, 0.05], [0.9, 0.42, 0], 0.62, 0.21);
    saber(b, left, [0.86, 0.32, 0.4], [-0.3, 0.95, 0], 0.62, 0.21);
  });
}

/** Trăng khuyết đỏ nằm trong quầng trăng tối, mặt hướng +z. */
function bloodMoon(b: Sculpt, r: number): void {
  const disc = Array.from({ length: 14 }, (_, i): P2 => [Math.sin((i / 14) * Math.PI * 2) * r, Math.cos((i / 14) * Math.PI * 2) * r]);
  b.plate(disc, 0.03, "#7a1d15", {}, C.son);
  // Lưỡi liềm mở về phía trên bên phải.
  const middle = Math.PI * 1.25;
  const rim = (t: number, k: number, shift: number): P2 => {
    const a = middle + (t - 0.5) * 4.2;
    return [Math.cos(a) * r * k - Math.cos(middle) * shift, Math.sin(a) * r * k - Math.sin(middle) * shift];
  };
  const outer = Array.from({ length: 10 }, (_, i) => rim(i / 9, 0.93, 0));
  const inner = Array.from({ length: 6 }, (_, i) => rim((6.5 - i) / 8, 0.72, r * 0.25));
  b.plate([...outer, ...inner], 0.02, "!#e2452b", { z: 0.022 });
}

function daVoNguyet(b: Sculpt): void {
  const o: Outfit = { robe: C.ink, trim: C.sonDark, belt: C.silver, pants: C.ink, shoe: C.ink, skin: C.skinPale, hair: C.ink };
  b.at({ s: 0.8 }, () => {
    b.at({ y: 0.97, z: -0.27 }, () => bloodMoon(b, 0.42));
    leg(b, [-0.06, 0.3, 0], [-0.08, 0, 0.05], o, { r: 0.05 });
    leg(b, [0.06, 0.3, 0], [0.09, 0, 0], o, { r: 0.05 });
    torso(b, o, { sides: 8, wide: 1, deep: 0.78, hem: [0.17, 0.06], waist: 0.098, border: C.son });
    // Áo choàng mở trước, lót son, gấu xẻ nhọn.
    const columns = 9;
    const row = (r: number, y: (i: number) => number, sx = 1): P[] =>
      Array.from({ length: columns }, (_, i) => {
        const a = (0.24 + (i / (columns - 1)) * 1.52) * Math.PI;
        return [Math.sin(a) * r * sx, y(i), Math.cos(a) * r * 0.82 - 0.02];
      });
    b.sheet([row(0.38, (i) => (i % 2 ? 0 : 0.1), 1.12), row(0.26, () => 0.38, 1.1), row(0.215, () => 0.63, 1.1), row(0.165, () => 0.72, 1.05)], C.ink, C.son);
    // Cổ áo dựng cao.
    b.sheet([row(0.13, () => 0.69), row(0.21, (i) => (i === 0 || i === columns - 1 ? 0.78 : 0.89))], C.ink, C.son);
    head(b, o, { sides: 8, eyes: C.sonDark, brow: C.ink });
    // Tóc dài, mũ bạc.
    b.sheet(
      [
        [[-0.12, 0.56, 0.05], [-0.06, 0.5, -0.19], [0.06, 0.5, -0.19], [0.12, 0.56, 0.05]],
        [[-0.155, 0.7, 0.01], [-0.07, 0.68, -0.18], [0.07, 0.68, -0.18], [0.155, 0.7, 0.01]],
        [[-0.14, 0.9, -0.02], [-0.06, 0.92, -0.15], [0.06, 0.92, -0.15], [0.14, 0.9, -0.02]],
      ],
      C.ink,
    );
    b.lathe([[0.07, 0.985], [0.085, 1.03], [0.05, 1.03]], 6, C.silver, { z: -0.01 });
    flap(b, [[-0.03, 1.02, 0.06], [0.03, 1.02, 0.06], [0, 1.14, 0.05]], C.silver);
    const right: P = [-0.36, 0.64, 0.26];
    arm(b, [-0.15, 0.655, 0.02], [-0.28, 0.54, 0.12], right, C.coal, o.skin, { r: 0.05, cuff: 0.085, trim: C.son });
    flame(b, 0.07, 0.24, { x: right[0] - 0.01, y: right[1] + 0.02, z: right[2] + 0.02 }, 2);
    arm(b, [0.15, 0.655, 0.02], [0.27, 0.5, 0.12], [0.16, 0.5, 0.26], C.coal, o.skin, { r: 0.05, cuff: 0.085, trim: C.son });
  });
}

export const heroBuilders: Record<HeroId, (b: Sculpt) => void> = {
  nhat_dau: nhatDau,
  giac_hai: giacHai,
  vien_dung: vienDung,
  lao_thiet: laoThiet,
  tham_tieu_lau: thamTieuLau,
  co_kiem_no: coKiemNo,
  quy_tieu_that: quyTieuThat,
  do_tam_dao: doTamDao,
  da_vo_nguyet: daVoNguyet,
};

/** Đầu lĩnh sơn tặc: áo lông, chột mắt, vác chùy gai. */
export function banditChief(b: Sculpt): void {
  const o: Outfit = { robe: C.earth, trim: C.woodLight, belt: C.woodDark, pants: C.stoneDark, shoe: C.woodDark, skin: C.skinDark, hair: C.hair };
  b.at({ s: 0.8 }, () => {
    leg(b, [-0.12, 0.3, 0], [-0.19, 0, 0.1], o, { r: 0.07 });
    leg(b, [0.12, 0.3, 0], [0.2, 0, -0.04], o, { r: 0.07 });
    torso(b, o, { sides: 8, wide: 1.45, deep: 1.05, hem: [0.18, 0.17], belly: 0.15 });
    // Vai lông thú tua tủa.
    const around = (r: (i: number) => number, y: (i: number) => number): P[] =>
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return [Math.sin(a) * r(i), y(i), Math.cos(a) * r(i) * 0.68];
      });
    b.sheet([around((i) => (i % 2 ? 0.34 : 0.27), (i) => (i % 2 ? 0.55 : 0.63)), around(() => 0.13, () => 0.735)], C.woodDark, C.wood);
    head(b, o, { sides: 8, brow: C.ink });
    b.face([[0.008, 0.815, 0.148], [0.062, 0.815, 0.146], [0.062, 0.88, 0.146], [0.008, 0.88, 0.148]], C.ink);
    b.lathe([[0.153, 0.9], [0.145, 0.935]], 8, C.sonDark, { sz: 0.96 }, "none");
    topknot(b, C.hair, C.sonDark, 1.4);
    beard(b, 0.14, 0.2, C.hair, 0.05);
    arm(b, [-0.23, 0.655, 0], [-0.4, 0.5, 0.02], [-0.42, 0.58, 0.2], o.robe, o.skin, { r: 0.075, cuff: 0.06, trim: o.skin });
    arm(b, [0.23, 0.655, 0], [0.38, 0.5, 0.02], [0.24, 0.4, 0.2], o.robe, o.skin, { r: 0.075, cuff: 0.06, trim: o.skin });
    b.tube([[-0.38, 0.42, 0.25], [-0.5, 0.84, 0.11], [-0.6, 1.2, -0.02]], [0.028, 0.045, 0.105], 6, C.wood);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.3;
      const t = 0.86 + i * 0.055;
      const [x, z] = [-0.6 + (1.2 - t) * 0.27, -0.02 + (1.2 - t) * 0.36];
      b.tube([[x + Math.sin(a) * 0.05, t, z + Math.cos(a) * 0.05], [x + Math.sin(a) * 0.16, t + 0.03, z + Math.cos(a) * 0.16]], [0.025, 0], 3, C.ironLight);
    }
  });
}

/** Ma đầu: mặt nạ quỷ, bờm trắng, giáp vảy, cờ lệnh sau lưng kiểu tuồng, đứng trên đài đá nứt lửa. */
export function boss(b: Sculpt): void {
  b.rock(0.98, 0.3, C.coal, {}, { sides: 11, top: C.stoneDark });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    b.at({ x: Math.sin(a) * 0.96, z: Math.cos(a) * 0.96, ry: a }, () => {
      if (i % 2) b.rock(0.2, 0.3, C.coal, {}, { sides: 5 });
      else flame(b, 0.16, 0.46, {}, 2);
    });
  }
  const o: Outfit = { robe: C.ink, trim: C.sonDark, belt: C.hoe, pants: C.coal, shoe: C.ink, skin: C.son, hair: C.hairWhite };
  b.at({ y: 0.27, s: 1.55 }, () => {
    // Bốn lá cờ lệnh xòe sau lưng.
    for (const [i, a] of [-0.85, -0.34, 0.34, 0.85].entries()) {
      const d: P = [Math.sin(a), Math.cos(a), -0.12];
      const at = (t: number, x = 0, y = 0): P => [d[0] * t + x, 0.5 + d[1] * t + y, -0.17 + d[2] * t];
      b.tube([at(0), at(0.88)], 0.014, 3, C.hoeDark);
      flap(b, [at(0.44), at(0.66, Math.sign(a) * 0.24, 0.02), at(0.85)], i % 2 ? C.son : C.hoe, C.sonDark);
    }
    leg(b, [-0.13, 0.32, 0], [-0.22, 0, 0.1], o, { r: 0.085, sides: 5 });
    leg(b, [0.13, 0.32, 0], [0.22, 0, 0], o, { r: 0.085, sides: 5 });
    torso(b, o, { sides: 8, wide: 1.6, deep: 1.1, hem: [0.16, 0.24], waist: 0.13 });
    // Giáp vảy ba lớp quanh hông.
    for (const [i, paint] of [C.sonDark, C.coal, C.sonDark].entries()) {
      const [r, y] = [0.3 - i * 0.045, 0.2 + i * 0.09];
      b.lathe([[r, y], [r * 0.82, y + 0.12]], 10, (_, side) => (side % 2 ? paint : mix(paint, C.hoe, 0.22)), { sx: 1.05, sz: 0.85 }, "none");
    }
    // Hộ tâm kính và vai giáp có gai.
    b.at({ y: 0.4, z: 0.16 }, () => b.lathe([[0.08, 0], [0.06, 0.03], [0, 0.05]], 6, C.hoe, { rx: Math.PI / 2 }));
    b.at({ y: 0.56, z: 0.12, rx: Math.PI / 2 - 0.15 }, () => b.lathe([[0.1, 0], [0.075, 0.05], [0, 0.065]], 8, [C.hoeDark, C.hoe]));
    for (const k of [-1, 1]) {
      b.at({ x: k * 0.27, y: 0.63, rz: -k * 0.4 }, () => {
        b.lathe([[0.17, -0.04], [0.15, 0.06], [0.06, 0.13], [0, 0.14]], 7, [C.hoeDark, C.sonDark, C.coal], {}, "both");
        b.tube([[k * 0.08, 0.08, 0], [k * 0.2, 0.2, 0], [k * 0.2, 0.36, 0]], [0.045, 0.03, 0], 4, C.paper2);
      });
    }
    // Áo choàng rách.
    const tatter = (r: number, y: (i: number) => number): P[] =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (0.55 + (i / 8) * 0.9) * Math.PI;
        return [Math.sin(a) * r * 1.15, y(i), Math.cos(a) * r - 0.03];
      });
    b.sheet([tatter(0.46, (i) => (i % 2 ? 0.02 : 0.16)), tatter(0.33, () => 0.4), tatter(0.2, () => 0.69)], C.sonDark, C.son);
    // Mặt nạ quỷ.
    b.at({ y: 0.69 * -0.12, s: 1.12 }, () => {
      head(b, o, { sides: 8, eyes: null });
      for (const k of [-1, 1]) {
        const eye: P[] = [[k * 0.014, 0.832, 0.143], [k * 0.062, 0.845, 0.143], [k * 0.07, 0.882, 0.14], [k * 0.014, 0.855, 0.146]];
        b.face(k > 0 ? eye : eye.reverse(), C.fireCore);
        flap(b, [[k * 0.005, 0.862, 0.152], [k * 0.08, 0.9, 0.145], [k * 0.095, 0.945, 0.14], [k * 0.005, 0.888, 0.155]], C.ink);
        // Nanh và sừng.
        b.tube([[k * 0.045, 0.755, 0.13], [k * 0.06, 0.775, 0.16], [k * 0.055, 0.82, 0.165]], [0.014, 0.014, 0], 3, C.paper);
        b.tube([[k * 0.09, 0.93, 0.05], [k * 0.22, 1.0, 0.07], [k * 0.27, 1.14, 0.06], [k * 0.22, 1.28, 0.04]], [0.045, 0.042, 0.028, 0], 5, [C.coal, C.coal, C.hoe]);
      }
      b.face([[-0.045, 0.752, 0.137], [0.045, 0.752, 0.137], [0.055, 0.785, 0.145], [-0.055, 0.785, 0.145]], C.ink);
      b.lathe([[0.03, 0], [0, 0.05]], 4, C.sonDark, { y: 0.81, z: 0.13, rx: 0.9 });
      beard(b, 0.1, 0.22, C.hairWhite, 0.1);
    });
    // Bờm trắng xõa.
    for (const [x, z, drop] of [[-0.17, 0.02, 0.5], [-0.12, -0.12, 0.38], [0, -0.17, 0.34], [0.12, -0.12, 0.38], [0.17, 0.02, 0.5]] as const) {
      b.tube([[x * 0.55, 0.98, z * 0.6], [x * 1.2, 0.84, z * 1.2], [x * 1.45, drop, z * 1.5]], [0.06, 0.065, 0], 4, C.hairWhite);
    }
    // Yển nguyệt đao và cầu lửa.
    const right: P = [-0.5, 0.58, 0.2];
    arm(b, [-0.28, 0.66, 0], [-0.47, 0.52, 0.02], right, C.coal, C.skinDark, { sides: 5, r: 0.085, cuff: 0.075, trim: C.hoeDark });
    b.tube([[-0.47, 0, 0.27], [-0.54, 1.0, 0.14]], 0.022, 5, C.woodDark);
    b.aim([-0.54, 1.0, 0.14], [-0.065, 1, -0.12], [-1, 0, 0], () => {
      b.plate([[0, -0.05], [0.16, -0.06], [0.42, -0.13], [0.6, -0.04], [0.46, 0.1], [0.26, 0.17], [0.3, 0.27], [0.1, 0.16], [0, 0.05]], 0.03, C.steel, {}, C.silver);
      b.box(0.06, 0.13, 0.07, C.hoe, { y: -0.065 }, { under: true });
    });
    arm(b, [0.28, 0.66, 0], [0.48, 0.54, 0.05], [0.52, 0.66, 0.22], C.coal, C.skinDark, { sides: 5, r: 0.085, cuff: 0.075, trim: C.hoeDark });
    flame(b, 0.14, 0.44, { x: 0.53, y: 0.66, z: 0.24 });
  });
}

/** Khung ảnh chân dung: tâm ngắm theo chiều cao, nửa bề cao khung và góc quay người, theo đơn vị model. */
export const portraitFrames: Record<HeroId, { y: number; half: number; turn: number; x?: number }> = {
  nhat_dau: { y: 0.5, half: 0.24, turn: 0.35 },
  giac_hai: { y: 0.64, half: 0.3, turn: 0.35 },
  vien_dung: { y: 0.66, half: 0.3, turn: 0.35 },
  lao_thiet: { y: 0.6, half: 0.28, turn: 0.35 },
  tham_tieu_lau: { y: 0.66, half: 0.27, turn: 0.35 },
  co_kiem_no: { y: 0.66, half: 0.3, turn: 0.35 },
  quy_tieu_that: { y: 0.52, half: 0.26, turn: 0.35 },
  do_tam_dao: { y: 0.66, half: 0.3, turn: 0.35 },
  da_vo_nguyet: { y: 0.68, half: 0.29, turn: 0.35 },
};
