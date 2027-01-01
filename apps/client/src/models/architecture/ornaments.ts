/** Đồ trang trí và vật đặc trưng của các phái: lửa, cờ, đèn lồng, bánh răng, kiếm cắm, hoa sen, hồ lô, chuông trống… */
import { ShapeUtils, Vector2 } from "three";
import { C, type Style } from "../palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";

/** Ngọn lửa giấy: ba lưỡi, chóp hơi lệch. */
export function flame(b: Sculpt, r: number, h: number, at: At = {}, tongues = 3): void {
  b.at(at, () => {
    const tongue = (x: number, z: number, k: number, paint: Paint) =>
      b.tube([[x, 0, z], [x * 1.1, h * 0.3 * k, z * 1.1], [x + r * 0.15, h * k, z]], [r * 0.74 * k, r * 0.86 * k, 0], 5, paint, false);
    tongue(0, 0, 1, C.fire);
    if (tongues > 1) tongue(r * 0.42, r * 0.4, 0.66, C.fireCore);
    if (tongues > 2) tongue(-r * 0.5, r * 0.3, 0.74, C.fireDeep);
  });
}

/** Đài lửa: trụ đá, chậu sắt và lửa. */
export function brazier(b: Sculpt, r: number, h: number, style: Style, at: At = {}, tongues = 3): void {
  b.at(at, () => {
    b.lathe([[r * 0.95, 0], [r * 0.5, h * 0.22], [r * 0.42, h * 0.62], [r, h], [r * 0.9, h]], 6, [style.stoneDark, style.stone, C.coal, C.coal]);
    flame(b, r * 0.85, r * 2.6, { y: h * 0.98 }, tongues);
  });
}

/** Cờ phướn dọc treo trên cột, lá cờ quay về +z. */
export function banner(b: Sculpt, h: number, style: Style, at: At = {}, side: 1 | -1 = 1): void {
  b.at(at, () => {
    b.tube([[0, 0, 0], [0, h, 0]], h * 0.016, 4, C.woodDark);
    const [w, x] = [h * 0.2 * side, h * 0.02 * side];
    b.tube([[-x, h * 0.95, 0], [w + x * 2, h * 0.95, 0]], h * 0.012, 3, C.woodDark, false);
    b.sheet(
      [
        [[x, h * 0.94, 0], [w + x, h * 0.94, 0]],
        [[x, h * 0.6, h * 0.03], [w + x, h * 0.6, h * 0.03]],
        [[x, h * 0.36, 0], [w + x, h * 0.36, 0]],
        [[w * 0.5 + x, h * 0.26, 0], [w * 0.5 + x, h * 0.26, 0]],
      ],
      style.banner,
    );
    const m = h * 0.05;
    const c = w * 0.5 + x;
    b.sheet([[[c, h * 0.74 + m, h * 0.034], [c + m, h * 0.74, h * 0.034]], [[c - m, h * 0.74, h * 0.034], [c, h * 0.74 - m, h * 0.034]]], style.bannerMark);
  });
}

/** Mảng phẳng nằm ngang cắt theo đường viền, chỉ có mặt trên. */
export function floor(b: Sculpt, outline: readonly P2[], y: number, paint: Paint): void {
  const shape = outline.map((p) => new Vector2(p[0], -p[1]));
  if (ShapeUtils.isClockWise(shape)) shape.reverse();
  for (const tri of ShapeUtils.triangulateShape(shape, [])) b.face(tri.map((i): P => [shape[i!]!.x, y, -shape[i!]!.y]), paint);
}

/** Đèn lồng treo bằng dây, đỉnh dây ở y = 0. */
export function hangingLamp(b: Sculpt, r: number, at: At = {}, glow: Paint = C.glow, trim: Paint = C.son): void {
  b.at(at, () => {
    if (!b.fine) return b.lathe([[r * 0.3, -r * 3.5], [r, -r * 2.3], [r * 0.3, 0]], 4, [glow, trim], {}, "none");
    b.tube([[0, 0, 0], [0, -r * 1.2, 0]], r * 0.1, 3, C.woodDark, false);
    b.lathe([[r * 0.5, -r * 3.4], [r, -r * 2.7], [r, -r * 1.9], [r * 0.5, -r * 1.2]], b.lod(6, 4), glow, {}, "none");
    b.lathe([[r * 0.56, -r * 1.3], [0, -r * 0.95]], b.lod(6, 4), trim);
    b.lathe([[0, -r * 3.6], [r * 0.56, -r * 3.35]], b.lod(6, 4), trim, {}, "none");
    if (b.fine) b.lathe([[r * 0.06, -r * 4.5], [r * 0.16, -r * 3.5]], 3, trim, {}, "none");
  });
}

/** Bánh răng đứng, mặt quay về +z, tâm ở gốc. */
export function gear(b: Sculpt, r: number, depth: number, teeth: number, at: At = {}, paint: Paint = "#c9913f", hub: Paint = "#3c4a4c"): void {
  b.at(at, () => {
    const small = r < 0.2;
    const profile: readonly (readonly [number, number])[] = !b.fine ? [[0, 0.94]] : small ? [[-0.25, 0.76], [0.05, 1]] : [[-0.3, 0.82], [-0.17, 1], [0.17, 1], [0.3, 0.82]];
    const count = b.fine ? teeth : 8;
    const rim: P2[] = [];
    for (let i = 0; i < count; i++) {
      for (const [da, k] of profile) {
        const a = ((i + da) / count) * Math.PI * 2;
        rim.push([Math.sin(a) * r * k, Math.cos(a) * r * k]);
      }
    }
    b.plate(rim, depth, paint, {}, mix(paint, C.woodDark, 0.35));
    b.at({ rx: Math.PI / 2 }, () => {
      if (!small) b.lathe([[r * 0.64, depth * 0.52], [0, depth * 0.53]], b.lod(10, 6), mix(paint, C.woodDark, 0.45), {}, "none");
      b.lathe([[r * 0.27, depth * 0.5], [r * 0.2, depth * 1.1]], b.lod(6, 4), hub);
    });
    if (!b.fine || small) return;
    // Nan hoa.
    for (let i = 0; i < 3; i++) b.at({ rz: (i * Math.PI) / 3, z: depth * 0.58 }, () => b.box(r * 1.22, r * 0.13, depth * 0.24, paint, { y: -r * 0.065 }, { under: true }));
  });
}

/** Guồng nước: hai vành gỗ, nan hoa và gầu. Trục nằm theo x, tâm ở gốc. */
export function waterWheel(b: Sculpt, r: number, w: number, at: At = {}, wood: Paint = "#8b6a4c"): void {
  const n = b.lod(10, 7);
  b.at(at, () => {
    const spot = (i: number, k: number, x: number): P => [x, Math.cos((i / n) * 6.2832) * r * k, Math.sin((i / n) * 6.2832) * r * k];
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) {
        const x = (s * w) / 2;
        const ring: P[] = [spot(i, 0.84, x), spot(i + 1, 0.84, x), spot(i + 1, 1, x), spot(i, 1, x)];
        b.flap(ring, wood);
        if (b.fine && i % 2 === 0) b.tube([[x, 0, 0], spot(i, 0.9, x)], r * 0.035, 3, C.woodDark, false);
      }
      b.flap([spot(i, 0.86, -w / 2), spot(i, 0.86, w / 2), spot(i, 1.1, w / 2), spot(i, 1.1, -w / 2)], mix(wood, C.woodLight, 0.4));
      b.flap([spot(i, 0.85, -w / 2), spot(i + 1, 0.85, -w / 2), spot(i + 1, 0.85, w / 2), spot(i, 0.85, w / 2)], C.woodDark);
    }
    b.tube([[-w * 0.8, 0, 0], [w * 0.8, 0, 0]], r * 0.1, 6, "#3c4a4c");
  });
}

/** Cần cẩu gỗ: trụ, tay cẩu chếch về +x, dây và móc treo thùng. Cao khoảng `h`. */
export function hoist(b: Sculpt, h: number, style: Style, at: At = {}): void {
  b.at({ ...at, s: h * (at.s ?? 1) }, () => {
    b.box(0.3, 0.07, 0.3, style.ridge, {}, { top: 0.86 });
    b.tube([[0, 0, 0], [0, 0.74, 0]], 0.045, b.lod(5, 4), style.pillar);
    b.tube([[-0.34, 0.5, 0], [0.62, 1, 0]], 0.035, 4, style.roof);
    b.tube([[0, 0.3, 0], [0.34, 0.84, 0]], 0.022, 3, style.pillar, false);
    b.box(0.16, 0.16, 0.16, style.stoneDark, { x: -0.34, y: 0.37 }, { under: true });
    b.tube([[0.6, 0.98, 0], [0.6, 0.5, 0]], 0.01, 3, C.straw, false);
    b.box(0.17, 0.14, 0.17, C.woodLight, { x: 0.6, y: 0.38 }, { under: true });
    if (b.fine) gear(b, 0.13, 0.04, 7, { y: 0.56, z: 0.07 }, style.edge);
  });
}

/** Kiếm khổng lồ cắm mũi xuống đất, cao `h`, mặt lưỡi quay về +z. */
export function greatSword(b: Sculpt, h: number, style: Style, at: At = {}, steel: Paint = "#dfe4e3"): void {
  b.at({ ...at, s: h * (at.s ?? 1) }, () => {
    b.blade([0, 0.72, 0], [0, -0.04, 0], [1, 0, 0], 0.13, steel);
    b.plate([[-0.17, 0.02], [-0.13, -0.03], [0.13, -0.03], [0.17, 0.02], [0.05, 0.045], [-0.05, 0.045]], 0.07, style.ridge, { y: 0.73 });
    b.tube([[0, 0.76, 0], [0, 0.93, 0]], 0.025, 5, style.pillar, false);
    b.lathe([[0, 0], [0.045, 0.035], [0, 0.08]], 5, style.edge, { y: 0.92 });
  });
}

/** Đài sen: các lớp cánh xòe quanh tâm. `open` 0 là búp, 1 là nở phẳng. Bán kính `r`. */
export function lotus(b: Sculpt, r: number, petals: number, layers: number, open: number, at: At = {}, paint: Paint = "~#e79aa8", tip: Paint = "~#f9e0d8"): void {
  b.at(at, () => {
    for (let layer = 0; layer < layers; layer++) {
      const k = 1 - layer * 0.24;
      const lean = lerp(0.35, 1.25, Math.max(0, open - layer * 0.22));
      for (let i = 0; i < petals; i++) {
        b.at({ ry: ((i + (layer % 2) * 0.5) / petals) * Math.PI * 2, y: layer * r * 0.05 }, () => {
          const at = (t: number): readonly [number, number] => [r * k * (0.3 + 0.7 * Math.sin(lean) * t), r * k * 0.95 * Math.cos(lean * (0.55 + 0.45 * t)) * t];
          const w = (r * k * Math.PI) / petals;
          const [z1, y1] = at(0.55);
          const [z2, y2] = at(1);
          const z0 = r * k * 0.22;
          if (r < 0.3 || !b.fine) return b.flap([[0, 0, z0 * 0.5], [w * 1.05, y1, z1], [0, y2, z2], [-w * 1.05, y1, z1]], layer % 2 ? paint : mix(paint, tip, 0.45), tip);
          const keel: P[] = [[0, 0, z0], [0, y1 - r * 0.05, z1 + r * 0.05], [0, y2, z2]];
          for (const s of [-1, 1]) {
            const side: P = [s * w * 1.05, y1 + r * 0.03, z1 - r * 0.03];
            const base: P = [s * w * 0.4, 0, z0];
            const lower = s > 0 ? [keel[0]!, base, side, keel[1]!] : [keel[0]!, keel[1]!, side, base];
            const upper = s > 0 ? [keel[1]!, side, keel[2]!] : [keel[1]!, keel[2]!, side];
            b.flap(lower, paint, mix(paint, C.son, 0.12));
            b.flap(upper, mix(tip, paint, 0.35), tip);
          }
        });
      }
    }
  });
}

/** Dải lụa hai mặt uốn theo các điểm, bề rộng theo phương đứng. */
export function ribbon(b: Sculpt, line: readonly P[], width: number, paint: Paint, back: Paint = paint): void {
  const n = b.lod(4, 2);
  const points: P[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [p0, p1, p2, p3] = [line[Math.max(0, i - 1)]!, line[i]!, line[i + 1]!, line[Math.min(line.length - 1, i + 2)]!];
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const mid = (k: 0 | 1 | 2) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3);
      points.push([mid(0), mid(1), mid(2)]);
    }
  }
  points.push(line.at(-1)!);
  const half = (i: number) => (width / 2) * (i === points.length - 1 ? 0.25 : 1);
  b.sheet([points.map(([x, y, z], i): P => [x, y - half(i), z]), points.map(([x, y, z], i): P => [x, y + half(i), z])], paint, back);
}

/** Hồ lô cao `h`. */
export function gourd(b: Sculpt, h: number, at: At = {}, skin: Paint = "#c98a3c", sash: Paint = C.son): void {
  const scale = h * (at.s ?? 1);
  b.at({ ...at, s: scale }, () => {
    if (!b.fine) return b.lathe([[0.16, 0], [0.31, 0.22], [0.13, 0.52], [0.19, 0.7], [0, 1]], 5, [skin, skin, sash, skin], {}, "none");
    // Quả nhỏ dùng ít mặt hơn.
    const [n, small] = scale < 0.35 ? [6, true] : [9, false];
    b.smooth(() => b.lathe(small ? [[0.18, 0], [0.31, 0.2], [0.13, 0.5]] : [[0.14, 0], [0.27, 0.1], [0.31, 0.24], [0.25, 0.4], [0.13, 0.5]], n, skin, {}, "none"), 70);
    b.lathe([[0.14, 0.485], [0.16, 0.52], [0.13, 0.555]], n, sash, {}, "none");
    b.smooth(() => b.lathe(small ? [[0.12, 0.55], [0.19, 0.7], [0.05, 0.9]] : [[0.12, 0.55], [0.19, 0.65], [0.17, 0.76], [0.07, 0.87], [0.05, 0.9]], n, skin), 70);
    b.lathe([[0.06, 0.89], [0.045, 1]], small ? 3 : 5, C.woodDark);
  });
}

/** Vạc lớn ba chân trên bếp lửa, cháo hoặc thuốc sôi bên trong. Miệng rộng `r`. */
export function cauldron(b: Sculpt, r: number, at: At = {}, soup: Paint = C.paper, body: Paint = C.coal, fire = true): void {
  b.at({ ...at, s: r * (at.s ?? 1) }, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.5;
      b.tube([[Math.sin(a) * 0.86, 0, Math.cos(a) * 0.86], [Math.sin(a) * 0.72, 0.6, Math.cos(a) * 0.72]], 0.1, 4, body, false);
    }
    const n = r < 0.24 ? b.lod(8, 5) : b.lod(11, 6);
    b.smooth(() => b.lathe([[0.3, 0.36], [0.78, 0.5], [1, 0.86], [0.96, 1.2]], n, body, {}, "none"), 60);
    b.lathe([[1.0, 1.14], [1.12, 1.26], [0.9, 1.3], [0.88, 1.14]], n, mix(body, C.ironLight, 0.35), {}, "none");
    b.lathe([[0.9, 1.17], [0, 1.18]], n, soup);
    if (!b.fine) return fire ? flame(b, 0.34, 0.62, { y: -0.02, z: 0.3 }, 1) : undefined;
    for (const [x, z, k] of [[0.3, 0.2, 0.22], [-0.35, 0.05, 0.18], [0.05, -0.4, 0.15]] as const) b.lathe([[k, 1.175], [0, 1.27]], 6, mix(soup, C.paper, 0.45), { x, z });
    for (const s of [-1, 1]) b.tube([[s, 1, 0.2], [s * 1.22, 1.08, 0.2], [s * 1.22, 1.08, -0.2], [s, 1, -0.2]], 0.06, 3, body, false);
    if (fire) flame(b, 0.34, 0.62, { y: -0.02, z: 0.3 });
  });
}

/** Chuông đồng treo, đỉnh ở y = 0, cao `h`. */
export function bell(b: Sculpt, h: number, at: At = {}, bronze: Paint = "#8f8a4a"): void {
  b.at({ ...at, s: h * (at.s ?? 1) }, () => {
    b.smooth(() => b.lathe([[0.4, -1], [0.37, -0.86], [0.3, -0.6], [0.28, -0.3], [0.2, -0.12], [0, -0.08]], b.lod(10, 6), bronze), 50);
    b.lathe([[0.415, -0.98], [0.415, -0.88]], b.lod(10, 6), C.hoe, {}, "none");
    b.lathe([[0.3, -0.52], [0.3, -0.44]], b.lod(10, 6), C.hoe, {}, "none");
    b.tube([[-0.09, -0.1, 0], [-0.07, 0, 0], [0.07, 0, 0], [0.09, -0.1, 0]], 0.03, 3, C.hoeDark, false);
  });
}

/** Trống da nằm ngang trên giá, mặt trống quay về +z. Cao khoảng `h`. */
export function drum(b: Sculpt, h: number, at: At = {}, skin: Paint = C.son): void {
  b.at({ ...at, s: h * (at.s ?? 1) }, () => {
    for (const k of [-1, 1]) b.tube([[k * 0.34, 0, 0.18], [k * 0.3, 0.52, 0], [k * 0.34, 0, -0.18]], 0.04, 3, C.woodDark);
    const n = b.lod(12, 8);
    b.at({ y: 0.66, rx: Math.PI / 2 }, () => {
      b.smooth(() => b.lathe([[0.27, -0.2], [0.34, -0.07], [0.34, 0.07], [0.27, 0.2]], n, skin, {}, "none"), 60);
      b.lathe([[0, -0.21], [0.28, -0.21], [0.285, -0.16]], n, [C.paper, C.hoe], {}, "none");
      b.lathe([[0.285, 0.16], [0.28, 0.21], [0, 0.21]], n, [C.hoe, C.paper], {}, "none");
    });
  });
}

/** Hạc đứng một chân. Cao khoảng `h`, mỏ hướng về +x. */
export function heron(b: Sculpt, h: number, at: At = {}): void {
  b.at({ ...at, s: h * (at.s ?? 1) }, () => {
    b.tube([[0, 0, 0], [0, 0.4, 0]], 0.014, 3, C.ink, false);
    b.smooth(() => b.tube([[-0.24, 0.42, 0], [-0.1, 0.46, 0], [0.06, 0.52, 0], [0.14, 0.6, 0]], [0, 0.1, 0.1, 0.04], b.lod(5, 4), C.paper, false), 80);
    b.smooth(() => b.tube([[0.12, 0.57, 0], [0.2, 0.7, 0], [0.13, 0.84, 0], [0.17, 0.94, 0]], [0.045, 0.026, 0.022, 0.034], 4, C.paper), 80);
    b.lathe([[0.03, 0], [0, 0.03]], 5, C.son, { x: 0.165, y: 0.95 });
    b.tube([[0.18, 0.93, 0], [0.33, 0.9, 0]], [0.014, 0], 3, C.hoeDark, false);
    b.flap([[-0.3, 0.36, 0], [-0.14, 0.38, 0.06], [-0.08, 0.5, 0.05]], C.ink);
    b.flap([[-0.3, 0.36, 0], [-0.08, 0.5, -0.05], [-0.14, 0.38, -0.06]], C.ink);
  });
}

/** Cuộn mây đá, mặt quay về +z. Rộng khoảng `w`. */
export function cloudScroll(b: Sculpt, w: number, at: At = {}, paint: Paint = "#e8ebe4", shade: Paint = "#a9bcbd"): void {
  b.at({ ...at, s: w * (at.s ?? 1) }, () => {
    if (!b.fine) {
      b.plate([[-0.45, 0.06], [-0.4, 0.26], [-0.18, 0.32], [0.02, 0.48], [0.26, 0.34], [0.46, 0.2], [0.46, 0.06]], 0.16, paint, {}, shade);
      return b.box(0.96, 0.1, 0.24, shade);
    }
    const lump = (x: number, y: number, r: number, depth: number, z: number) => {
      b.at({ x, y, z, rx: Math.PI / 2 }, () => {
        b.lathe([[0, -depth / 2], [r, -depth / 2], [r, depth / 2], [0, depth / 2]], 8, [shade, shade, paint], {}, "none");
        b.lathe([[r * 0.5, depth * 0.53], [0, depth * 0.54]], 6, shade, { x: r * 0.18, z: -r * 0.12 });
      });
    };
    lump(-0.26, 0.15, 0.17, 0.16, 0);
    lump(0.04, 0.24, 0.24, 0.2, 0.01);
    lump(0.32, 0.13, 0.15, 0.15, 0.03);
    b.box(0.96, 0.1, 0.24, shade, {}, { bevel: 0.05, topPaint: paint });
  });
}

/** Hình âm dương nằm trên mặt đất, bán kính `r`. Cao dần vài phần nghìn để không chồng mặt. */
export function taiji(b: Sculpt, r: number, at: At = {}, light: Paint = C.paper, dark: Paint = "#33393b", turn = 0.5): void {
  b.at({ ...at, ry: turn }, () => {
    const n = b.lod(12, 7);
    const arc = (cx: number, cz: number, radius: number, from: number, to: number, steps: number): P2[] =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = lerp(from, to, i / steps);
        return [cx + Math.sin(a) * radius, cz + Math.cos(a) * radius];
      });
    b.lathe([[r, 0.008], [0, 0.0081]], n * 2, light);
    const m = Math.round(n * 0.6);
    floor(b, [...arc(0, 0, r, 0, Math.PI, n), ...arc(0, -r / 2, r / 2, Math.PI, 2 * Math.PI, m).slice(1, -1), ...arc(0, r / 2, r / 2, Math.PI, 0, m).slice(0, -1)], 0.016, dark);
    b.lathe([[r * 0.13, 0.024], [0, 0.0241]], 8, dark, { z: r / 2 });
    b.lathe([[r * 0.13, 0.024], [0, 0.0241]], 8, light, { z: -r / 2 });
  });
}

/** Lư hương ba chân bằng đồng. Cao khoảng 0,85. */
export function censer(b: Sculpt, s: number, at: At = {}, bronze: Paint = C.hoe, n = s > 0.8 ? 9 : 7): void {
  const dark = mix(bronze, C.woodDark, 0.45);
  b.at({ ...at, s }, () => {
    if (!b.fine) {
      b.lathe([[0.17, 0], [0.1, 0.13], [0.26, 0.36], [0.2, 0.52]], 5, [dark, bronze, bronze]);
      return b.lathe([[0.2, 0.52], [0, 0.84]], 5, bronze);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      b.tube([[Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], [Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.15]], [0.045, 0.06], 4, dark, false);
    }
    b.smooth(() => b.lathe([[0.1, 0.13], [0.24, 0.22], [0.26, 0.36], [0.19, 0.48]], n, bronze, {}, "both"), 60);
    b.lathe([[0.18, 0.47], [0.25, 0.51], [0.25, 0.55], [0.17, 0.55]], n, dark);
    b.lathe([[0.16, 0.55], [0.14, 0.64], [0.05, 0.72], [0, 0.84]], n, [dark, bronze, bronze], {}, "top");
    for (const k of [-1, 1]) b.tube([[k * 0.22, 0.44, 0], [k * 0.34, 0.5, 0], [k * 0.32, 0.64, 0]], [0.03, 0.03, 0.02], 4, dark);
  });
}

/** Sừng đá cong vươn lên, gốc ở (x, z), ngả vào tâm. */
export function horn(b: Sculpt, x: number, z: number, y: number, h: number, r: number, paint: Paint, tip: Paint): void {
  const at = (k: number, t: number): P => [x * k, y + h * t, z * k];
  b.smooth(() => b.tube([at(1, 0), at(1.12, 0.3), at(1.12, 0.62)], [r, r * 0.8, r * 0.5], b.lod(6, 4), paint, false), 70);
  b.smooth(() => b.tube([at(1.12, 0.62), at(1.02, 0.86), at(0.9, 1)], [r * 0.5, r * 0.25, 0], b.lod(6, 4), tip, false), 70);
}

/** Hỗn thiên nghi: ba vòng đồng lồng nhau quanh một quả cầu. */
export function armillary(b: Sculpt, r: number, style: Style, at: At): void {
  b.at(at, () => {
    b.lathe([[r * 0.7, 0], [r * 0.3, r * 0.2], [r * 0.16, r * 0.5]], b.lod(8, 5), style.ridge);
    b.at({ y: r * 1.4 }, () => {
      b.smooth(() => b.lathe([[0, -r * 0.3], [r * 0.26, -r * 0.15], [r * 0.26, r * 0.15], [0, r * 0.3]], b.lod(7, 5), style.window), 70);
      const rings: readonly At[] = b.fine ? [{ rx: Math.PI / 2 }, { rz: 1.1 }, { rx: 1.2, rz: -0.9 }] : [{ rx: Math.PI / 2 }, { rz: 1.1 }];
      for (const [i, turn] of rings.entries()) {
        const k = r * (1 - i * 0.07);
        b.at(turn, () => b.lathe([[k, -r * 0.08], [k, r * 0.08], [k * 0.86, r * 0.08], [k * 0.86, -r * 0.08], [k, -r * 0.08]], b.lod(12, 8), style.edge, {}, "none"));
      }
    });
  });
}
