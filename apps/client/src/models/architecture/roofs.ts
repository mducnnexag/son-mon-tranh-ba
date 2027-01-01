/** Mái nhà: ngói cong có sống, tranh dày nhiều lớp, sàn gỗ phẳng. Phái nào mái nấy, gọi chung qua `roof`. */
import { C, type Style } from "../palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";

/**
 * Mức chi tiết. `low`, `mid`, `high` là low-poly mặt phẳng, hợp với đồ vật trên bản đồ.
 * `rich` là mid-poly (sống ngói nổi, mái cong nhiều đoạn, con kìm), dành cho công trình và sơn môn.
 */
export type Detail = "low" | "mid" | "high" | "rich";

/** Bản nhìn xa tự hạ bậc chi tiết: mái lớn giữ gờ góc, mái nhỏ (`size` dưới 1,2) chỉ còn dáng cong. */
export const grade = (b: Sculpt, detail: Detail, size = 9): Detail => (b.fine ? detail : (detail === "rich" || detail === "high") && size >= 1.2 ? "mid" : "low");

type Slopes = {
  /** Góc mái, điểm gãy và điểm trên đỉnh, đi theo chiều trước → phải → sau → trái. */
  corners: readonly P2[];
  tops: readonly P2[];
  /** Mái có đầu hồi thì bốn mái chỉ chụm tới đây, ở phần `knee` của chiều cao, rồi hai mái trước sau đi thẳng lên nóc. */
  knees?: readonly P2[];
  knee?: number;
  h: number;
  lift: number;
  flare: number;
  /** Độ võng của mái: 0 là thẳng, âm là phồng ra như mái tranh. */
  sag?: number;
  /** Số mũ của đường cong diềm: nhỏ thì cả diềm uốn, lớn thì chỉ góc hất. */
  sweep?: number;
};

/** Mặt mái: cạnh `side`, vị trí ngang `u`, độ cao `v` (0 ở diềm, 1 ở nóc). */
function surface(o: Slopes): (side: number, u: number, v: number, rise?: number) => P {
  const { corners, tops, knees = tops, knee = 1, h, lift, flare, sag = 0.38, sweep = 2.4 } = o;
  const n = corners.length;
  const plan = (i: number, v: number): P2 => {
    const [a, c, t] = v <= knee ? [corners[i % n]!, knees[i % n]!, v / knee] : [knees[i % n]!, tops[i % n]!, (v - knee) / (1 - knee)];
    return [lerp(a[0], c[0], t), lerp(a[1], c[1], t)];
  };
  return (side, u, v, rise = 0) => {
    const [a, c] = [plan(side, v), plan(side + 1, v)];
    const k = Math.abs(2 * u - 1) ** sweep * Math.max(0, 1 - v / knee) ** 2;
    const grow = 1 + flare * k;
    return [lerp(a[0], c[0], u) * grow, h * (v * (1 - sag) + v * v * sag) + lift * k + rise, lerp(a[1], c[1], u) * grow];
  };
}

type Trim = { paint: Paint; alt?: Paint | undefined; edge: Paint; thick: number; /** Gờ góc mái, kết thúc bằng đầu đao dài `horn`. */ hip?: Paint | undefined; horn?: number };

const SEGMENTS = { 1: [0, 1], 2: [0, 0.5, 1], 3: [0, 0.24, 0.76, 1] } as const;

/** Diện mái low-poly. Đáy diềm ở y = -thick. */
function eaves(b: Sculpt, o: Slopes & Trim & { seg?: 1 | 2 | 3; rows?: 1 | 2 }): void {
  const { corners, paint, edge, thick, rows = 1, seg = 2, horn = 0 } = o;
  const us = SEGMENTS[seg];
  const point = surface(o);
  for (let side = 0; side < corners.length; side++) {
    for (let i = 0; i < us.length - 1; i++) {
      const [u0, u1] = [us[i]!, us[i + 1]!];
      for (let r = 0; r < rows; r++) {
        const [v0, v1] = [r / rows, (r + 1) / rows];
        const tone = o.alt && (i + side) % 2 ? o.alt : paint;
        b.face([point(side, u0, v0), point(side, u1, v0), point(side, u1, v1), point(side, u0, v1)], tone);
      }
      b.face([point(side, u0, 0, -thick), point(side, u1, 0, -thick), point(side, u1, 0), point(side, u0, 0)], edge);
      b.face([point(side, u1, 0, -thick), point(side, u0, 0, -thick), [0, -thick * 0.6, 0]], edge);
    }
    if (o.hip) hipRidge(b, point, side, corners[side]!, thick * 0.75, horn, o.hip, !b.fine && corners.length > 4 ? [0] : rows === 2 ? [1, 0.5, 0] : [1, 0], 3);
  }
}

/** Gờ chạy dọc góc mái, hết diềm thì vểnh thành đầu đao. */
function hipRidge(b: Sculpt, point: ReturnType<typeof surface>, side: number, corner: P2, r: number, horn: number, paint: Paint, stops: readonly number[], sides: number, curl = false): void {
  const path: P[] = stops.map((v) => point(side, 0, v));
  const radii = path.map((_, i) => r * (0.8 + (0.3 * i) / path.length));
  if (horn) {
    const [x, y, z] = path.at(-1)!;
    const reach = horn / Math.hypot(corner[0], corner[1]);
    const out = (k: number, up: number): P => [x + corner[0] * reach * k, y + horn * up, z + corner[1] * reach * k];
    if (curl) {
      path.push(out(0.6, 0.3), out(1, 1));
      radii.push(r * 0.85, 0);
    } else {
      path.push(out(1, 0.85));
      radii.push(0);
    }
  }
  b.tube(path, radii, sides, paint, false);
}

/** Diện mái mid-poly: từng hàng ngói là một nếp gấp chạy từ nóc xuống diềm, đầu hàng có viên ngói tròn. */
function tiles(b: Sculpt, o: Slopes & Trim & { /** Bề rộng một hàng ngói. */ tile: number; /** Mái tròn: hàng ngói xòe như nan quạt. */ fan?: boolean; rows?: number; plainBack?: boolean }): void {
  const { corners, tops, knees = tops, knee = 1, paint, alt = paint, edge, thick, tile, fan = false, rows = 2, horn = 0, plainBack = false } = o;
  const n = corners.length;
  const point = surface(o);
  const cap = mix(paint, C.paper, 0.3);
  for (let side = 0; side < n; side++) {
    const [c0, c1, k0, k1] = [corners[side]!, corners[(side + 1) % n]!, knees[side]!, knees[(side + 1) % n]!];
    const length = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
    const along = (p: P2, q: P2) => ((q[0] - p[0]) * (c1[0] - c0[0]) + (q[1] - p[1]) * (c1[1] - c0[1])) / (length * length);
    const [a0, a1] = fan ? [0, 0] : [along(c0, k0), along(k1, c1)];
    // Mái đầu hồi: hai mái bên dừng ở chỗ gãy.
    const gableSide = knee < 1 && side % 2 === 1;
    // Mái quay ra sau gần như không ai thấy: hàng ngói to gấp đôi, mái tròn thì bỏ sống ngói.
    const behind = plainBack && (c0[1] + c1[1]) / 2 < -0.72 * Math.hypot((c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2);
    const wide = behind ? tile * 2 : tile;
    const count = (part: number) => (part > 0.02 ? Math.max(1, Math.round((part * length) / wide)) : 0);
    const zones = [
      { from: 0, to: a0, n: count(a0), reach: (s: number) => (a0 ? (knee * s) / a0 : knee) },
      { from: a0, to: 1 - a1, n: count(1 - a0 - a1), reach: () => (gableSide ? knee : 1) },
      { from: 1 - a1, to: 1, n: count(a1), reach: (s: number) => (a1 ? (knee * (1 - s)) / a1 : knee) },
    ];
    for (const zone of zones) {
      const ks = zone.reach === zones[1]!.reach && knee < 1 && !gableSide ? [0, knee / 2, knee, 1] : Array.from({ length: rows + 1 }, (_, i) => i / rows);
      const at = (s: number, k: number, rise = 0): P => {
        const v = Math.min(1, Math.max(0, zone.reach(s) * k));
        const t = Math.min(1, v / knee);
        const [l, r] = [a0 * t, 1 - a1 * t];
        return point(side, r - l < 1e-5 ? 0.5 : Math.min(1, Math.max(0, (s - l) / (r - l))), v, rise);
      };
      for (let j = 0; j < zone.n; j++) {
        const [s0, s1] = [lerp(zone.from, zone.to, j / zone.n), lerp(zone.from, zone.to, (j + 1) / zone.n)];
        const sm = (s0 + s1) / 2;
        const fold = (s1 - s0) * length * 0.24;
        const rise = (i: number) => (i === ks.length - 1 ? 0 : fold);
        b.smooth(() => {
          for (let i = 0; i < ks.length - 1; i++) {
            const [lo, hi] = [ks[i]!, ks[i + 1]!];
            if (fan && behind) {
              b.face([at(s0, lo), at(s1, lo), at(s1, hi), at(s0, hi)], side % 2 ? alt : paint);
              continue;
            }
            b.face([at(s0, lo), at(sm, lo, rise(i)), at(sm, hi, rise(i + 1)), at(s0, hi)], paint);
            b.face([at(sm, lo, rise(i)), at(s1, lo), at(s1, hi), at(sm, hi, rise(i + 1))], alt);
          }
        }, 34);
        if (!(fan && behind)) b.face([at(s0, 0), at(s1, 0), at(sm, 0, fold)], cap);
        b.face([at(s0, 0, -thick), at(s1, 0, -thick), at(s1, 0), at(s0, 0)], edge);
      }
    }
    // Mặt đáy chỉ có ba điểm ngoài nên thu vào một chút, kẻo lấn ra khỏi đường cong của diềm.
    const under = (u: number): P => {
      const [x, y, z] = point(side, u, 0, -thick);
      return [x * 0.96, y, z * 0.96];
    };
    b.face([under(1), under(0.5), [0, -thick * 0.6, 0]], edge);
    b.face([under(0.5), under(0), [0, -thick * 0.6, 0]], edge);
    if (!o.hip) continue;
    const big = thick > 0.05;
    b.smooth(() => hipRidge(b, point, side, c0, thick * 0.8, horn, o.hip!, rows > 1 || knee < 1 ? [knee, knee * 0.5, 0] : [1, 0], big ? 4 : 3, true), 75);
  }
}

/** Mái tranh: từng lớp rơm dày úp lên nhau, mép dưới so le, lớp trên trùm mép lớp dưới. */
function straw(b: Sculpt, o: Slopes & { paint: Paint; alt: Paint; under: Paint; thick: number; tuft: number; layers: number }): void {
  const { corners, paint, alt, under, thick, tuft, layers } = o;
  const point = surface(o);
  const tones = [paint, mix(alt, C.woodDark, 0.12), mix(paint, "#e0c477", 0.5), alt, mix(alt, C.woodDark, 0.24)];
  const n = corners.length;
  for (let layer = 0; layer < layers; layer++) {
    const [v0, v1] = [layer / layers, (layer + 1) / layers];
    /** Mép dưới của lớp: đẩy ra ngoài và so le. Hai cạnh kề nhau dùng chung điểm góc nên không hở. */
    const rim = Array.from({ length: n }, (_, side) => {
      const [c0, c1] = [point(side, 0, v0), point(side, 1, v0)];
      const cols = Math.max(2, Math.round(Math.hypot(c1[0] - c0[0], c1[2] - c0[2]) / tuft));
      return Array.from({ length: cols }, (_, j) => {
        const p = point(side, j / cols, v0);
        const out = 1 + (thick * b.range(0.75, 1.1)) / Math.max(0.1, Math.hypot(p[0], p[2]));
        const drop = thick * (j % 2 ? b.range(0.15, 0.5) : b.range(0.55, 1.05)) * (layer ? 0.7 : 1);
        return [p[0] * out, p[1] - drop + (layer ? thick * 0.55 : 0), p[2] * out] as P;
      });
    });
    for (let side = 0; side < n; side++) {
      const low = [...rim[side]!, rim[(side + 1) % n]![0]!];
      const cols = low.length - 1;
      for (let j = 0; j < cols; j++) {
        const [u0, u1] = [j / cols, (j + 1) / cols];
        const lift = layer === layers - 1 ? 0 : thick * 0.5;
        b.face([low[j]!, low[j + 1]!, point(side, u1, v1, lift), point(side, u0, v1, lift)], b.pick(tones));
        b.face([low[j + 1]!, low[j]!, point(side, u0, v0, -thick * 0.25), point(side, u1, v0, -thick * 0.25)], under);
        if (!layer) b.face([point(side, u1, 0, -thick * 0.25), point(side, u0, 0, -thick * 0.25), [0, -thick * 0.2, 0]], under);
      }
    }
  }
}

/** Mảnh vải vá đắp lên mái: cạnh `side`, tâm (`u`, `v`). */
function patch(b: Sculpt, o: Slopes, side: number, u: number, v: number, size: P2, lift: number, paint: Paint): void {
  const point = surface(o);
  const [du, dv] = [size[0] / 2, size[1] / 2];
  b.face([point(side, u - du, v - dv, lift), point(side, u + du * 0.9, v - dv * 0.8, lift), point(side, u + du, v + dv, lift), point(side, u - du * 0.85, v + dv * 0.9, lift)], paint);
}

export const rect = (w: number, d: number): P2[] => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
export const ngon = (r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i - 0.5) * Math.PI * 2) / n;
    return [r * Math.sin(a), r * Math.cos(a)];
  });

/** Bờ nóc low-poly: thanh dài theo trục x, hai đầu cong vểnh. */
function ridge(b: Sculpt, length: number, size: number, y: number, curl: number, paint: Paint): void {
  const x = length / 2;
  b.plate(
    [[-x, -size * 0.5], [x, -size * 0.5], [x + curl * 0.7, size * 0.6 + curl], [x - size * 0.6, size * 0.7], [-x + size * 0.6, size * 0.7], [-x - curl * 0.7, size * 0.6 + curl]],
    size * 0.9,
    paint,
    { y },
  );
}

/** Bờ nóc mid-poly: thân hơi võng, hai con kìm cuộn đuôi, nóc giữa có búp. */
function grandRidge(b: Sculpt, length: number, size: number, y: number, curl: number, style: Style, crest: boolean): void {
  if (crest) bud(b, size * 3.2, style, { y: y + size * 0.5 });
  // Mái nhỏ: bờ nóc đơn giản là đủ.
  if (size < 0.072) return ridge(b, length, size * 1.3, y, curl, style.ridge);
  const [x, c] = [length / 2, curl];
  const half: P2[] = [
    [x, -size * 0.6], [x + c * 0.3, size * 0.1], [x + c * 0.75, size * 0.5 + c * 0.55], [x + c * 0.66, size * 0.5 + c * 1.15], [x + c * 0.28, size * 0.5 + c * 1.3],
    [x + c * 0.38, size * 0.5 + c * 0.86], [x + c * 0.02, size * 0.6 + c * 0.5], [x - c * 0.5, size * 0.72 + c * 0.12],
  ];
  b.plate([...half, ...half.toReversed().map(([px, py]): P2 => [-px, py])], size * 0.95, style.ridge, { y });
  b.box(length * 0.98, size * 0.3, size * 1.35, style.edge, { y: y - size * 0.5 });
}

/** Búp trên nóc, mỗi phái một kiểu: hoa sen, hồ lô, ngọn lửa, mũi kiếm… Cao khoảng `h`. */
export function bud(b: Sculpt, h: number, style: Style, at: At = {}): void {
  b.at({ ...at, s: h }, () => {
    if (style.sect === "minh_giao") {
      b.plate([[-0.3, 0], [0.3, 0], [0.42, 0.34], [0.24, 0.3], [0.3, 0.68], [0.1, 0.5], [0, 1.15], [-0.12, 0.52], [-0.3, 0.72], [-0.22, 0.3], [-0.42, 0.36]], 0.14, style.edge);
    } else if (style.sect === "hoa_son") {
      b.lathe([[0.2, 0], [0.14, 0.18], [0.22, 0.26], [0.05, 0.34], [0.035, 1.05], [0, 1.25]], 4, [style.ridge, style.edge, style.edge, C.steel, C.steel]);
    } else {
      const gold = style.sect === "thieu_lam" ? C.hoe : style.sect === "nga_mi" ? "#f6e3cf" : style.sect === "duong_mon" ? style.edge : style.ridge;
      b.smooth(() => b.lathe([[0.2, 0], [0.26, 0.12], [0.12, 0.26], [0.22, 0.5], [0, 1]], b.lod(6, 4), gold), 60);
    }
  });
}

/** Đầu hồi: tường tam giác, diềm gỗ và mặt thông gió. */
function gableEnds(b: Sculpt, x: number, mid: number, z: number, h: number, r: number, style: Style, rich: boolean): void {
  for (const side of [-1, 1]) {
    const k = side * x;
    // Chân tường hồi chìm dưới mái bên để không hở khe.
    const wall: P[] = [[k * 0.97, mid - r, side * z], [k * 0.97, mid - r, -side * z], [k * 0.97, h, 0]];
    b.face(wall, style.wallDark);
    b.tube([[k, mid, z], [k, h, 0], [k, mid, -z]], r, 3, style.edge, false);
    if (rich) {
      const [cy, s] = [mid + (h - mid) * 0.36, (h - mid) * 0.17];
      b.face([[k * 1.0, cy - s, 0], [k * 1.0, cy, -side * s], [k * 1.0, cy + s, 0], [k * 1.0, cy, side * s]], style.edge);
    }
  }
}

/** Mái tranh chữ nhật: nóc là bó rơm kẹp bằng đòn tre bắt chéo, vài mảnh vá. */
function thatchRoof(b: Sculpt, w: number, d: number, h: number, style: Style, detail: Detail, patches: boolean): void {
  const size = Math.min(w, d);
  const nose = Math.max(w * 0.34, w - d * 0.62);
  const slopes: Slopes = { corners: rect(w * 0.95, d * 0.95), tops: rect(nose, size * 0.06), h, lift: size * 0.02, flare: 0.02, sag: -0.22 };
  const rich = detail === "rich";
  const thick = size * 0.07;
  straw(b, { ...slopes, paint: style.roof, alt: style.roofAlt, under: style.edge, thick, tuft: rich ? Math.max(0.15, size * 0.095) : size * 0.34, layers: rich ? (size > 1.2 ? 4 : 3) : detail === "low" ? 1 : 2 });
  // Bó rơm trên nóc, hai đầu vểnh.
  const x = nose / 2;
  b.tube([[-x * 1.16, h + size * 0.07, 0], [-x * 0.6, h + size * 0.01, 0], [x * 0.6, h + size * 0.01, 0], [x * 1.16, h + size * 0.07, 0]], [size * 0.04, size * 0.07, size * 0.07, size * 0.04], rich ? 6 : 4, mix(style.roof, C.straw, 0.45));
  if (detail === "low") return;
  const clips = rich ? Math.max(2, Math.round(nose / (size * 0.26))) : 2;
  for (let i = 0; i < clips; i++) {
    const px = lerp(-x * 0.86, x * 0.86, i / (clips - 1));
    for (const k of [-1, 1]) b.tube([[px, h - size * 0.1, k * size * 0.14], [px + size * 0.02 * k, h + size * 0.17, -k * size * 0.09]], size * 0.016, 3, style.pillar, false);
  }
  if (patches) {
    patch(b, slopes, 0, 0.3, 0.36, [0.17, 0.3], thick * 1.05, "#8c5a3a");
    patch(b, slopes, 0, 0.7, 0.66, [0.15, 0.24], thick * 1.0, "#7f8a63");
    patch(b, slopes, 1, 0.45, 0.4, [0.22, 0.28], thick * 1.05, "#a5673f");
  }
}

/** Mái phẳng: sàn ván, đầu dầm thò ra, gờ bọc đồng và bốn góc đinh tán. */
function deckRoof(b: Sculpt, w: number, d: number, h: number, style: Style, detail: Detail): void {
  const t = h * 0.45;
  b.box(w, t, d, style.roofAlt, {}, { under: true, top: 0.99, topPaint: style.roof });
  if (detail === "low") return;
  const rail = Math.min(w, d) * 0.045;
  // Gờ quanh mái bọc đồng.
  for (const k of [-1, 1]) {
    b.box(w * 1.02, h * 0.55, rail, style.edge, { y: t * 0.98, z: k * (d / 2 - rail / 2) });
    b.box(rail, h * 0.55, d - rail * 2, style.edge, { y: t * 0.98, x: k * (w / 2 - rail / 2) });
  }
  if (detail !== "rich") return;
  const planks = Math.max(3, Math.round(w / 0.24));
  for (let i = 1; i < planks; i++) {
    const x = lerp(-w / 2, w / 2, i / planks);
    b.face([[x - 0.01, t + 0.006, d / 2 - rail], [x + 0.01, t + 0.006, d / 2 - rail], [x + 0.01, t + 0.006, -d / 2 + rail], [x - 0.01, t + 0.006, -d / 2 + rail]], style.pillar);
  }
  const beams = Math.max(3, Math.round(w / 0.3));
  for (let i = 0; i < beams; i++) b.box(0.07, t * 0.8, d * 1.1, style.pillar, { x: lerp(-w * 0.42, w * 0.42, i / (beams - 1)), y: -t * 0.6 }, { under: true });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(rail * 2.2, h * 0.9, rail * 2.2, style.ridge, { x: x * (w / 2 - rail * 0.6), y: t * 0.5, z: z * (d / 2 - rail * 0.6) }, { top: 0.8 });
}

export type RoofOptions = {
  detail?: Detail;
  /** Mái hai tầng dốc có đầu hồi (nhà chính). Không thì bốn mái chụm về bờ nóc. */
  gable?: boolean;
  pitch?: number;
  horn?: number;
  /** Búp giữa nóc, chỉ có ở mức `rich`. */
  crest?: boolean;
  /** Bề rộng một hàng ngói, chỉ dùng ở mức `rich`. */
  tile?: number;
};

/**
 * Mái chữ nhật rộng `w` theo x, sâu `d` theo z, mép dưới ở y = 0 của `at`. Trả về chiều cao mái.
 * Cái Bang lợp tranh, Mặc Gia dựng sàn phẳng, các phái khác lợp ngói.
 */
export function roof(b: Sculpt, w: number, d: number, style: Style, at: At, options: RoofOptions = {}): number {
  const { gable = false, pitch = style.pitch, horn = style.horn, crest = false } = options;
  const size = Math.min(w, d);
  const detail = grade(b, options.detail ?? "mid", size);
  if (style.sect === "mac_gia") {
    const h = size * 0.13;
    b.at(at, () => deckRoof(b, w, d, h, style, detail));
    return h;
  }
  if (style.sect === "cai_bang") {
    const h = d * pitch;
    b.at(at, () => thatchRoof(b, w, d, h, style, detail, crest));
    return h;
  }
  const h = d * pitch;
  const low = detail === "low";
  const rich = detail === "rich";
  const trim = { lift: size * style.lift, flare: style.flare, paint: style.roof, alt: style.roofAlt, edge: style.edge, thick: Math.max(0.018, size * 0.035), hip: low ? undefined : style.edge, horn: size * horn } as const;
  const tile = options.tile ?? Math.max(0.13, size * 0.1);
  b.at(at, () => {
    if (!gable) {
      const nose = Math.max(0.02, w - d * 0.92);
      const slopes = { ...trim, corners: rect(w, d), tops: rect(nose, 0), h };
      if (rich) {
        tiles(b, { ...slopes, sag: 0.46, tile, plainBack: true });
        grandRidge(b, Math.max(nose, size * 0.12), size * 0.06, h + size * 0.02, size * horn * 0.75, style, crest);
      } else {
        eaves(b, { ...slopes, seg: detail === "high" ? 3 : 2, rows: detail === "high" ? 2 : 1 });
        ridge(b, nose, size * 0.07, h, size * horn * 0.8, style.ridge);
      }
      return;
    }
    const [iw, id] = [w * 0.72, d * 0.5];
    if (rich) {
      const [knee, sag] = [0.5, 0.4];
      tiles(b, { ...trim, corners: rect(w, d), knees: rect(iw, id), tops: rect(iw, 0), knee, h, sag, tile, plainBack: true });
      gableEnds(b, iw / 2, h * knee * (1 - sag + sag * knee), id / 2, h, size * 0.02, style, true);
      grandRidge(b, iw, size * 0.062, h + size * 0.02, size * horn * 0.8, style, crest);
      return;
    }
    const mid = h * 0.42;
    eaves(b, { ...trim, corners: rect(w, d), tops: rect(iw, id), h: mid, seg: detail === "high" ? 3 : 2 });
    const [x, z] = [iw / 2, id / 2];
    b.face([[-x, mid, z], [x, mid, z], [x, h, 0], [-x, h, 0]], style.roof);
    b.face([[x, mid, -z], [-x, mid, -z], [-x, h, 0], [x, h, 0]], style.roof);
    if (low) {
      b.face([[x, mid, z], [x, mid, -z], [x, h, 0]], style.wallDark);
      b.face([[-x, mid, -z], [-x, mid, z], [-x, h, 0]], style.wallDark);
    } else gableEnds(b, x, mid, z, h, size * 0.022, style, false);
    ridge(b, iw, size * 0.075, h, size * horn * 0.9, style.ridge);
  });
  return h;
}

/** Mái chữ A dốc đứng, đầu hồi quay về +z. Rộng `w` theo x, dài `d` theo z, mép dưới ở y = 0 của `at`. */
export function steepGable(b: Sculpt, w: number, d: number, h: number, style: Style, at: At, options: { detail?: Detail; sag?: number; wall?: Paint; horn?: number } = {}): number {
  const { sag = 0.35, wall = style.wall, horn = style.horn } = options;
  const rich = grade(b, options.detail ?? "rich") === "rich";
  b.at(at, () => {
    const rows = rich ? [0, 0.45, 1] : [0, 1];
    const cols = rich ? Math.max(2, Math.round(d / 0.16)) : 1;
    const thick = w * 0.045;
    const y = (t: number) => h * (t * (1 - sag) + t * t * sag);
    for (const s of [-1, 1]) {
      const at = (z: number, t: number, rise = 0): P => [s * (w / 2) * (1 - t), y(t) + rise, z];
      const turn = (points: P[]) => (s > 0 ? points : points.reverse());
      for (let j = 0; j < cols; j++) {
        const [z0, z1] = [lerp(d / 2, -d / 2, j / cols), lerp(d / 2, -d / 2, (j + 1) / cols)];
        const zm = (z0 + z1) / 2;
        b.smooth(() => {
          for (let i = 0; i < rows.length - 1; i++) {
            const [t0, t1] = [rows[i]!, rows[i + 1]!];
            const [r0, r1] = rich ? [0.035, i === rows.length - 2 ? 0 : 0.035] : [0, 0];
            b.face(turn([at(z0, t0), at(zm, t0, r0), at(zm, t1, r1), at(z0, t1)]), style.roof);
            b.face(turn([at(zm, t0, r0), at(z1, t0), at(z1, t1), at(zm, t1, r1)]), rich ? style.roofAlt : style.roof);
          }
        }, 34);
        b.face(turn([at(z0, 0, -thick), at(z1, 0, -thick), at(z1, 0), ...(rich ? [at(zm, 0, 0.035)] : []), at(z0, 0)]), style.edge);
      }
      // Diềm đầu hồi và tường tam giác lùi vào trong.
      for (const e of [-1, 1]) {
        b.tube(rows.map((t): P => [s * (w / 2) * (1 - t), y(t), (e * d) / 2]), w * 0.03, 4, style.edge, false);
      }
    }
    for (const e of [-1, 1]) {
      const z = e * (d / 2 - Math.min(0.1, d * 0.12));
      for (let i = 0; i < rows.length - 1; i++) {
        const [[x0, y0], [x1, y1]] = [rows[i]!, rows[i + 1]!].map((t): P2 => [(w / 2) * (1 - t) * 0.97, y(t)]) as [P2, P2];
        const strip: P[] = [[-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]];
        b.face(e > 0 ? strip : strip.reverse(), wall);
      }
    }
    b.box(w * 0.07, w * 0.07, d * 1.06, style.ridge, { y: h - w * 0.02 }, { under: true });
    if (horn) for (const e of [-1, 1]) b.tube([[0, h, e * d * 0.5], [0, h + w * horn * 0.35, e * (d * 0.5 + w * horn * 0.6)], [0, h + w * horn * 1.3, e * (d * 0.5 + w * horn * 0.7)]], [w * 0.045, w * 0.035, 0], 4, style.ridge, false);
  });
  return h;
}

/** Mái lửng chạy quanh một tầng nhà: ngoài `w` × `d`, trong `nw` × `nd`. Trả về chiều cao. */
export function skirt(b: Sculpt, w: number, d: number, nw: number, nd: number, style: Style, at: At, options: RoofOptions = {}): number {
  const { pitch = style.pitch, horn = style.horn * 0.8 } = options;
  const size = Math.min(w, d);
  const detail = grade(b, options.detail ?? "mid", size);
  if (style.sect === "mac_gia") {
    const h = size * 0.1;
    b.at(at, () => deckRoof(b, w, d, h, style, detail));
    return h * 0.45;
  }
  const h = (d - nd) * 0.5 * pitch;
  b.at(at, () => {
    if (style.sect === "cai_bang") {
      const rich = detail === "rich";
      straw(b, { corners: rect(w * 0.95, d * 0.95), tops: rect(nw, nd), h, lift: 0, flare: 0, sag: -0.1, paint: style.roof, alt: style.roofAlt, under: style.edge, thick: size * 0.07, tuft: rich ? size * 0.15 : size * 0.36, layers: rich ? 2 : 1 });
      return;
    }
    const slopes = {
      corners: rect(w, d), tops: rect(nw, nd), h, lift: size * style.lift * 0.8, flare: style.flare, paint: style.roof, alt: style.roofAlt, edge: style.edge,
      thick: size * 0.035, hip: detail === "low" ? undefined : style.edge, horn: size * horn,
    };
    if (detail === "rich") tiles(b, { ...slopes, sag: 0.3, tile: options.tile ?? Math.max(0.13, size * 0.1), rows: d - nd > 1 ? 2 : 1, plainBack: true });
    else eaves(b, { ...slopes, seg: detail === "high" ? 3 : 2 });
  });
  return h;
}

/** Mái chóp n cạnh cho tháp và đình, đỉnh có búp. Từ 10 cạnh trở lên là mái tròn. Trả về chiều cao tới hết búp. */
export function spire(
  b: Sculpt,
  r: number,
  sides: number,
  h: number,
  style: Style,
  at: At,
  options: { detail?: Detail; top?: number; finial?: number; horn?: number; tile?: number; lift?: number; sag?: number } = {},
): number {
  const { top = 0, finial = 0, horn = style.horn } = options;
  const detail = grade(b, options.detail ?? "mid", r * 2);
  const rich = detail === "rich";
  const round = sides >= 10;
  b.at(at, () => {
    if (style.sect === "cai_bang") {
      const edge = 2 * r * Math.sin(Math.PI / sides);
      straw(b, {
        corners: ngon(r * 0.95, sides), tops: ngon(top || r * 0.05, sides), h, lift: 0, flare: 0, sag: top ? -0.1 : -0.25, paint: style.roof, alt: style.roofAlt, under: style.edge,
        thick: r * 0.14, tuft: rich ? Math.min(edge / 2, r * 0.3) : edge, layers: rich ? (top ? 2 : 3) : 1,
      });
      if (!top) b.tube([[0, h - r * 0.12, 0], [0, h + r * 0.1, 0], [0, h + r * 0.26, 0]], [r * 0.14, r * 0.07, r * 0.13], 5, style.pillar);
    } else if (style.sect === "mac_gia") {
      const t = Math.min(h, r * 0.16);
      b.lathe([[r * 0.96, 0], [r, t * 0.4], [r, t], [r * 0.88, t], [r * 0.86, t * 0.6]], sides, [style.roofAlt, style.edge, style.edge, style.ridge], {}, "both");
      if (!top && h > t) b.lathe([[r * 0.6, t * 0.5], [r * 0.16, h]], sides, [style.roof]);
    } else {
      const slopes = {
        corners: ngon(r, sides), tops: ngon(top, sides), h, lift: round ? 0 : r * 2 * (options.lift ?? style.lift) * 0.8, flare: round ? 0 : style.flare * 1.3, sag: options.sag ?? (rich ? 0.5 : 0.38),
        paint: style.roof, alt: style.roofAlt, edge: style.edge, thick: Math.max(0.016, r * 0.07), hip: detail === "low" || round ? undefined : style.edge, horn: r * 1.6 * horn,
      };
      if (rich) tiles(b, { ...slopes, tile: options.tile ?? Math.max(0.12, r * 0.24), fan: round, rows: top > 0.06 ? 1 : round ? 3 : 2, plainBack: true });
      else eaves(b, { ...slopes, seg: detail === "low" || round || (!b.fine && sides > 4) ? 1 : 2, rows: detail === "high" ? 2 : 1 });
    }
    if (finial) {
      if (rich) bud(b, finial, style, { y: h - finial * 0.08 });
      else if (!b.fine) b.lathe([[finial * 0.2, h - finial * 0.1], [finial * 0.22, h + finial * 0.4], [0, h + finial]], 4, style.ridge);
      else {
        const f = finial;
        b.lathe([[f * 0.2, h - f * 0.1], [f * 0.26, h + f * 0.2], [f * 0.1, h + f * 0.36], [f * 0.2, h + f * 0.52], [0, h + f]], 5, style.ridge);
      }
    }
  });
  return h + finial;
}
