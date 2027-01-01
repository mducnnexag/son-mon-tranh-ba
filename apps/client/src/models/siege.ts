/** Chín cỗ máy của nhánh Cơ Quan. Cùng thước với người cao 1 đơn vị: máy ở trước mặt người đẩy, hướng về +z. */
import type { SectId } from "@smtb/config";
import { C } from "./palette.ts";
import type { P, Paint, Sculpt } from "./sculpt.ts";

type Draw = (b: Sculpt) => void;

/** Bánh xe đặc nằm dọc hai bên, tâm ở (±x, r, z). */
function wheels(b: Sculpt, x: number, z: number, r: number, paint: Paint, hub: Paint, sides = 6): void {
  for (const k of [-1, 1]) {
    b.at({ x: k * x, y: r, z, rz: (-k * Math.PI) / 2 }, () => {
      b.lathe([[r, -0.03], [r, 0.03], [r * 0.3, 0.05]], sides, [C.woodDark, paint, hub]);
      b.face(Array.from({ length: sides }, (_, i): P => [Math.sin(((i - 0.5) * 2 * Math.PI) / sides) * r, -0.03, Math.cos(((i - 0.5) * 2 * Math.PI) / sides) * r]).reverse(), paint);
    });
  }
}

/** Sàn xe và hai càng đẩy chạy ra sau. */
function bed(b: Sculpt, w: number, y: number, back: number, front: number, paint: Paint): void {
  b.box(w, 0.07, front - back, paint, { y, z: (front + back) / 2 }, { under: true });
  for (const k of [-1, 1]) b.tube([[k * w * 0.42, y + 0.04, back + 0.04], [k * 0.15, 0.46, -0.24]], 0.022, 3, paint, false);
}

const beam = (b: Sculpt, from: P, to: P, r: number, paint: Paint): void => b.tube([from, to], r, 3, paint);

const machines: Record<SectId | "bandit", Draw> = {
  /** Xe chuông phá cổng: chuông đồng treo dưới mái ngói vàng, thúc đầu gỗ bịt đồng. */
  thieu_lam: (b) => {
    wheels(b, 0.25, 0.12, 0.19, C.son, C.hoe);
    bed(b, 0.4, 0.2, -0.12, 0.42, C.sonDark);
    for (const z of [-0.06, 0.34]) for (const k of [-1, 1]) beam(b, [k * 0.17, 0.25, z], [k * 0.15, 0.78, z], 0.03, C.son);
    for (const k of [-1, 1]) {
      b.at({ sx: k }, () => {
        b.flap([[0, 1, 0.52], [0.34, 0.74, 0.52], [0.34, 0.74, -0.24], [0, 1, -0.24]], C.hoe, C.hoeDark);
        b.flap([[0, 1, 0.52], [0, 0.78, 0.5], [0.3, 0.74, 0.52]], C.son);
      });
    }
    b.lathe([[0.15, 0.36], [0.13, 0.44], [0.12, 0.62], [0, 0.72]], 6, [C.hoeDark, C.hoe, C.hoe], { z: 0.14 }, "both");
    b.tube([[0, 0.42, -0.12], [0, 0.42, 0.56], [0, 0.42, 0.72]], [0.07, 0.07, 0.11], 5, [C.wood, C.hoe]);
  },

  /** Thang mây: thang dài ngả tới trước, che bằng tấm chắn hình mây. */
  vo_dang: (b) => {
    wheels(b, 0.23, 0.04, 0.16, "#6f97a3", C.ink);
    bed(b, 0.36, 0.16, -0.16, 0.34, C.ink);
    for (const k of [-1, 1]) b.tube([[k * 0.16, 0.22, -0.2], [k * 0.14, 1.5, 0.62]], 0.034, 3, C.ink);
    for (let i = 0; i < 6; i++) {
      const t = 0.16 + i * 0.15;
      b.at({ y: 0.24 + 1.28 * t, z: -0.2 + 0.82 * t, rx: -0.6 }, () => b.flap([[-0.14, -0.03, 0], [0.14, -0.03, 0], [0.14, 0.03, 0], [-0.14, 0.03, 0]], i === 5 ? C.ink : C.paper2));
    }
    for (const k of [-1, 1]) beam(b, [k * 0.14, 0.2, 0.3], [k * 0.15, 0.94, 0.26], 0.024, C.ink);
    b.plate([[-0.3, 0.12], [0.3, 0.12], [0.36, 0.28], [0.24, 0.42], [0.14, 0.38], [0.04, 0.56], [-0.12, 0.54], [-0.2, 0.4], [-0.35, 0.34]], 0.04, C.paper, { y: 0.06, z: 0.4 }, C.ink);
    b.face([[-0.24, 0.27, 0.43], [0.26, 0.27, 0.43], [0.22, 0.34, 0.43], [-0.2, 0.34, 0.43]], "#6f97a3");
  },

  /** Máy bắn hoa sen: cần bắn mang đóa sen, đá nằm giữa nhụy. */
  nga_mi: (b) => {
    wheels(b, 0.24, 0.1, 0.18, "#e39aa6", C.paper);
    bed(b, 0.38, 0.18, -0.14, 0.42, "#8f4560");
    for (const k of [-1, 1]) {
      b.flap([[k * 0.15, 0.22, 0.34], [k * 0.15, 0.22, -0.1], [k * 0.11, 0.72, 0.07], [k * 0.11, 0.72, 0.17]], C.paper, C.blossomLight);
    }
    b.tube([[0, 0.3, 0.36], [0, 0.66, 0.12], [0, 1.02, -0.1]], [0.05, 0.036, 0.03], 4, "#8f4560");
    b.at({ y: 1.02, z: -0.1, rx: -0.45 }, () => {
      for (let i = 0; i < 6; i++) b.at({ ry: (i * Math.PI) / 3 }, () => b.flap([[0, 0, 0.02], [0.11, 0.1, 0.15], [0, 0.27, 0.27], [-0.11, 0.1, 0.15]], i % 2 ? "#c97b8c" : C.blossomLight, "#e39aa6"));
      b.lathe([[0.09, 0.04], [0.11, 0.13], [0, 0.22]], 5, C.hoe);
    });
    b.flap([[0.1, 0.7, 0.12], [0.24, 0.66, 0.02], [0.42, 0.78, -0.12], [0.24, 0.78, 0]], C.paper, C.blossomLight);
  },

  /** Nỏ kiếm: giàn nỏ lớn, tên là một thanh cự kiếm. */
  hoa_son: (b) => {
    wheels(b, 0.24, 0.0, 0.18, C.paper, C.cham);
    bed(b, 0.38, 0.18, -0.18, 0.34, C.chamDark);
    b.box(0.16, 0.3, 0.16, C.cham, { y: 0.24, z: 0.02 }, { top: 0.7 });
    b.at({ y: 0.55, z: 0.02, rx: -0.42 }, () => {
      b.box(0.1, 0.07, 0.62, C.chamLight, { y: -0.04 });
      b.tube([[-0.46, 0.05, -0.1], [-0.28, 0.05, 0.2], [0, 0.05, 0.3], [0.28, 0.05, 0.2], [0.46, 0.05, -0.1]], [0.016, 0.03, 0.045, 0.03, 0.016], 3, C.cham);
      for (const k of [-1, 1]) b.flap([[k * 0.45, 0.06, -0.1], [k * 0.45, 0.085, -0.1], [0, 0.085, -0.3], [0, 0.06, -0.3]], C.paper);
      b.blade([0, 0.09, -0.12], [0, 0.09, 0.95], [1, 0, 0], 0.19, C.steel);
      b.box(0.22, 0.05, 0.05, C.hoe, { y: 0.065, z: -0.13 });
      b.tube([[0, 0.09, -0.16], [0, 0.09, -0.34]], 0.03, 3, C.chamDark);
    });
  },

  /** Cần ném tre: sào tre buộc dây, đầu này nồi cháo, đầu kia bao đá. */
  cai_bang: (b) => {
    wheels(b, 0.25, 0.1, 0.18, C.woodLight, C.bambooDark);
    bed(b, 0.4, 0.17, -0.14, 0.4, C.bambooDark);
    for (const k of [-1, 1]) {
      beam(b, [k * 0.19, 0.2, 0.38], [-k * 0.03, 0.96, 0.12], 0.032, C.bamboo);
      beam(b, [k * 0.19, 0.2, -0.1], [-k * 0.03, 0.96, 0.12], 0.032, C.bamboo);
    }
    b.lathe([[0.07, 0.8], [0.07, 0.9]], 5, C.straw, { z: 0.12 }, "none");
    b.tube([[0, 1.3, -0.5], [0, 1, 0], [0, 0.7, 0.5]], [0.026, 0.034, 0.045], 4, [C.bamboo, C.bambooDark]);
    // Nồi cháo làm gầu ném.
    b.lathe([[0.07, -0.12], [0.16, 0], [0.13, 0.08], [0.15, 0.11]], 6, [C.ironDark, C.ironDark, C.ironLight], { y: 1.36, z: -0.5 });
    b.lathe([[0, 0.36], [0.14, 0.5], [0.04, 0.72]], 5, [C.earth, C.straw], { z: 0.5 });
  },

  /** Xe ống tiêu: hòm thấp kín, mặt trước là ba hàng miệng ống. */
  duong_mon: (b) => {
    wheels(b, 0.28, 0.06, 0.16, "#332b45", "#a58fc0");
    bed(b, 0.44, 0.15, -0.16, 0.4, "#332b45");
    b.at({ y: 0.24, z: 0.12, rx: -0.3 }, () => {
      b.box(0.46, 0.36, 0.44, "#584a70", {}, { topPaint: "#332b45" });
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 4; i++) {
          const [x, y] = [-0.165 + i * 0.11, 0.07 + row * 0.11];
          b.at({ x, y, z: 0.22 }, () => b.tube([[0, 0, -0.02], [0, 0, 0.14]], 0.05, 3, row === 1 ? C.silver : "#a58fc0", false));
          b.at({ x, y, z: 0.36 }, () => b.face([[0, -0.05, 0], [0.0433, 0.025, 0], [-0.0433, 0.025, 0]], C.ink));
        }
      }
      b.flap([[-0.28, 0.4, 0.3], [0.28, 0.4, 0.3], [0.28, 0.5, -0.26], [-0.28, 0.5, -0.26]], "#a58fc0", "#332b45");
    });
  },

  /** Xe đài lửa: mũi sắt nhọn, lò lửa cháy trên giàn. */
  minh_giao: (b) => {
    wheels(b, 0.25, 0.06, 0.2, C.son, C.ink);
    bed(b, 0.38, 0.2, -0.14, 0.38, C.coal);
    for (const k of [-1, 0, 1]) b.tube([[k * 0.13, 0.26, 0.34], [k * 0.2, 0.34 + (k ? 0 : 0.1), 0.76 + (k ? 0 : 0.1)]], [0.065, 0], 4, k ? C.ink : C.son, false);
    for (const k of [-1, 1]) for (const z of [-0.04, 0.22]) beam(b, [k * 0.15, 0.26, z], [k * 0.1, 0.68, 0.09], 0.03, C.ink);
    b.lathe([[0.1, 0.62], [0.24, 0.84], [0.19, 0.84]], 6, [C.coal, C.son], { z: 0.09 }, "top");
    for (const k of [-1, 1]) b.tube([[k * 0.2, 0.78, 0.09], [k * 0.34, 0.9, 0.09], [k * 0.32, 1.1, 0.09]], [0.05, 0.04, 0], 3, C.son, false);
    b.at({ y: 0.82, z: 0.09 }, () => {
      b.lathe([[0.15, 0], [0.13, 0.16], [0, 0.46]], 5, [C.fireDeep, C.fire], { rz: 0.1 });
      b.lathe([[0.1, 0.02], [0.09, 0.1], [0, 0.34]], 4, C.fireCore, { x: 0.05, z: 0.08, rz: -0.12 });
      b.lathe([[0.08, 0.02], [0, 0.3]], 4, C.fire, { x: -0.1, z: 0.04, rz: 0.25 });
    });
  },

  /** Mộc nhân xa: nửa người gỗ gắn trên xe, tay búa tay chắn, bánh răng sau lưng. */
  mac_gia: (b) => {
    wheels(b, 0.26, 0.1, 0.19, C.woodLight, C.hoe);
    bed(b, 0.4, 0.2, -0.12, 0.38, C.woodDark);
    b.at({ z: 0.12 }, () => {
      b.box(0.3, 0.42, 0.24, C.wood, { y: 0.27 }, { top: 1.25 });
      b.face([[-0.08, 0.4, 0.145], [0.08, 0.4, 0.145], [0.08, 0.56, 0.155], [-0.08, 0.56, 0.155]], C.hoe);
      b.box(0.44, 0.1, 0.26, C.ironDark, { y: 0.69 });
      b.box(0.22, 0.24, 0.2, C.woodLight, { y: 0.79 }, { top: 0.85 });
      for (const k of [-1, 1]) b.face([[k * 0.05 - 0.025, 0.88, 0.105], [k * 0.05 + 0.025, 0.88, 0.105], [k * 0.05 + 0.025, 0.93, 0.102], [k * 0.05 - 0.025, 0.93, 0.102]], C.fireCore);
      b.lathe([[0.15, 1.02], [0.02, 1.16]], 4, C.hoe);
      // Tay búa giơ cao, tay kia vươn ra che.
      b.tube([[-0.22, 0.74, 0], [-0.4, 0.66, 0.1], [-0.38, 1, 0.24]], [0.07, 0.055, 0.045], 4, [C.wood, C.woodLight]);
      b.box(0.17, 0.17, 0.34, C.iron, { x: -0.38, y: 1, z: 0.26 }, { topPaint: C.ironLight });
      b.tube([[0.22, 0.74, 0], [0.38, 0.58, 0.12], [0.28, 0.5, 0.42]], [0.07, 0.055, 0.06], 4, [C.wood, C.woodLight]);
      // Chìa vặn dây cót sau lưng.
      b.tube([[0, 0.545, -0.12], [0, 0.545, -0.24]], 0.03, 3, C.hoeDark, false);
      for (const k of [-1, 1]) b.at({ y: 0.545, z: -0.22, sx: k }, () => b.flap([[0, 0, 0], [0.17, -0.09, 0], [0.17, 0.09, 0]], C.hoe));
    });
  },

  /** Xe húc: thân cây vót nhọn đóng đinh, buộc thừng trên hai giá gỗ. */
  bandit: (b) => {
    wheels(b, 0.24, 0.02, 0.2, C.wood, C.ironDark);
    bed(b, 0.36, 0.2, -0.16, 0.3, C.woodDark);
    for (const z of [-0.1, 0.24]) b.box(0.3, 0.14, 0.07, C.earth, { y: 0.27, z }, { top: [0.7, 1] });
    b.tube([[0, 0.54, -0.3], [0, 0.54, 0.5], [0, 0.54, 0.94]], [0.15, 0.16, 0], 6, [C.wood, C.woodLight]);
    for (const z of [-0.1, 0.24, 0.48]) b.tube([[0, 0.54, z - 0.03], [0, 0.54, z + 0.03]], 0.175, 6, z > 0.4 ? C.ironDark : C.straw);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.5;
      const at = (r: number, z: number): P => [Math.sin(a) * r, 0.54 + Math.cos(a) * r, z];
      b.tube([at(0.12, 0.38), at(0.3, 0.42)], [0.04, 0], 3, C.ironLight, false);
    }
  },
};

export function machine(b: Sculpt, who: SectId | "bandit"): void {
  machines[who](b);
}
