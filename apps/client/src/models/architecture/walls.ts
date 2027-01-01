/** Thân nhà: nền đá, cột, cửa bức bàn, song cửa, lan can, tường rào, cổng, và các khối ghép sẵn (điện, tháp). */
import { C, type Style } from "../palette.ts";
import { lerp, mix, type At, type P, type P2, type Paint, type Sculpt } from "../sculpt.ts";
import { grade, roof, skirt, spire, type Detail } from "./roofs.ts";

/** Cột có chân đá và đầu cột loe. */
export function column(b: Sculpt, r: number, h: number, style: Style, at: At, detail: Detail = "rich"): void {
  b.at(at, () => {
    if (grade(b, detail) !== "rich") return b.lathe([[r, 0], [r * 0.9, h]], 5, style.pillar, {}, "none");
    b.box(r * 3.1, r * 1.1, r * 3.1, style.stone, {}, { top: 0.72 });
    b.smooth(() => b.lathe([[r, r], [r * 0.88, h - r * 1.4]], 6, style.pillar, {}, "none"));
    b.box(r * 1.9, r * 1.5, r * 1.9, style.edge, { y: h - r * 1.5 }, { top: 1.9, under: false });
  });
}

/** Mảng phẳng dán lên mặt tường z = `z`. */
export function panel(b: Sculpt, x: number, y: number, w: number, h: number, z: number, paint: Paint): void {
  b.face([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], paint);
}

/** Cửa bức bàn: nhiều cánh, nửa trên song thưa, nửa dưới ván đặc. */
export function doorway(b: Sculpt, x: number, w: number, h: number, z: number, leaves: number, style: Style): void {
  panel(b, x, 0, w, h, z + 0.006, style.pillar);
  const lw = (w * 0.94) / leaves;
  const pane = style.window.startsWith("!") ? style.window : mix(style.window, style.door, 0.12);
  for (let i = 0; i < leaves; i++) {
    const cx = x - w * 0.47 + lw * (i + 0.5);
    panel(b, cx, h * 0.03, lw * 0.86, h * 0.9, z + 0.012, style.door);
    panel(b, cx, h * 0.46, lw * 0.6, h * 0.4, z + 0.018, pane);
    panel(b, cx, h * 0.64, lw * 0.6, h * 0.035, z + 0.024, style.door);
    panel(b, cx, h * 0.12, lw * 0.5, h * 0.24, z + 0.018, mix(style.door, style.pillar, 0.6));
  }
}

/** Cửa sổ có song. Đường Môn chỉ khoét khe ngang, Minh Giáo khoét vòm nhọn, Võ Đang khoét bát giác. */
export function lattice(b: Sculpt, x: number, y: number, w: number, h: number, z: number, style: Style, rich = true): void {
  if (!rich) return panel(b, x, y, w, h, z + 0.006, style.window);
  const shape = (k: number, dz: number, paint: Paint): void => {
    const [hx, hy, cy] = [(w / 2) * k, (h / 2) * k, y + h / 2];
    if (style.sect === "minh_giao") b.face([[x - hx * 0.8, cy - hy, dz], [x + hx * 0.8, cy - hy, dz], [x + hx * 0.8, cy + hy * 0.2, dz], [x, cy + hy * 1.25, dz], [x - hx * 0.8, cy + hy * 0.2, dz]], paint);
    else if (style.sect === "vo_dang") b.face(Array.from({ length: 8 }, (_, i): P => [x + Math.min(hx, hy) * Math.sin(((i - 0.5) * Math.PI) / 4) * 1.08, cy - Math.min(hx, hy) * Math.cos(((i - 0.5) * Math.PI) / 4) * 1.08, dz]), paint);
    else if (style.sect === "duong_mon") panel(b, x, cy - hy * 0.3, hx * 2, hy * 0.9, dz, paint);
    else panel(b, x, cy - hy, hx * 2, hy * 2, dz, paint);
  };
  shape(1.16, z + 0.006, style.pillar);
  shape(0.94, z + 0.012, style.window);
  const bars = style.sect === "vo_dang" ? 1 : style.sect === "duong_mon" ? 3 : 2;
  const low = style.sect === "duong_mon" ? y + h * 0.37 : y + h * 0.04;
  for (let i = 1; i <= bars; i++) panel(b, x + w * (i / (bars + 1) - 0.5), low, w * 0.05, style.sect === "duong_mon" ? h * 0.4 : h * 0.92, z + 0.018, style.pillar);
  if (style.sect !== "duong_mon") panel(b, x, y + h * 0.46, w * 0.92, h * 0.07, z + 0.02, style.pillar);
}

export type RoomOptions = { columns?: number; door?: boolean; windows?: boolean; porch?: number; sideWindows?: boolean; detail?: Detail };

/** Thân nhà chữ nhật có cột, cửa và hàng cửa sổ ở mặt trước. */
export function room(b: Sculpt, w: number, h: number, d: number, style: Style, at: At, options: RoomOptions = {}): void {
  const { columns = 0, door = true, windows = true, porch = 0, sideWindows = false } = options;
  const detail = grade(b, options.detail ?? "mid");
  b.at(at, () => {
    b.box(w, h, d, style.wall);
    const span = columns ? w + (porch ? porch * 0.9 : 0) : w;
    const bays = Math.max(1, columns - 1);
    if (detail === "rich") {
      const z = d / 2;
      // Chân tường và xà ngang ôm bốn mặt.
      b.box(w * 1.02, h * 0.13, d * 1.02, style.stoneDark);
      b.box(w * 1.025, h * 0.1, d * 1.025, style.pillar, { y: h * 0.84 });
      const r = Math.min(0.055, h * 0.085);
      for (let i = 0; i < columns; i++) column(b, r, h, style, { x: -span / 2 + (span * i) / bays, z: z + porch });
      if (columns && porch) b.box(span + r * 4, h * 0.1, r * 1.5, style.edge, { y: h * 0.86, z: z + porch });
      const cells = Math.max(3, bays);
      const bay = w / cells;
      for (let i = 0; i < cells; i++) {
        const x = -w / 2 + bay * (i + 0.5);
        const middle = i === (cells - 1) / 2 || (cells % 2 === 0 && (i === cells / 2 || i === cells / 2 - 1));
        if (middle && door) doorway(b, x, bay * 0.86, h * 0.8, z * 1.02, bay > 0.5 ? 4 : 2, style);
        else if (windows) lattice(b, x, h * 0.32, bay * 0.56, h * 0.42, z, style);
      }
      if (sideWindows) for (const s of [-1, 1]) b.at({ ry: (s * Math.PI) / 2 }, () => lattice(b, -s * d * 0.06, h * 0.32, d * 0.34, h * 0.42, w / 2, style));
      return;
    }
    const z = d / 2 + 0.004;
    const r = Math.min(0.06, h * 0.07);
    for (let i = 0; i < columns; i++) column(b, r, h, style, { x: -span / 2 + (span * i) / bays, z: d / 2 + porch }, "mid");
    const dw = Math.min(w * 0.3, h * 0.75);
    if (door) panel(b, 0, 0, dw, h * 0.74, z, style.door);
    if (windows) for (const s of [-1, 1]) panel(b, (s * (w + dw)) / 4, h * 0.34, (w - dw) * 0.3, h * 0.38, z, style.window);
    if (sideWindows) for (const s of [-1, 1]) b.at({ ry: (s * Math.PI) / 2 }, () => panel(b, 0, h * 0.34, d * 0.36, h * 0.38, w / 2 + 0.004, style.window));
  });
}

/** Bậc đá có má hai bên, đi xuống về phía +z. */
export function steps(b: Sculpt, w: number, h: number, run: number, style: Style, at: At = {}, detail: Detail = "rich"): void {
  const rich = grade(b, detail) === "rich";
  const count = Math.max(2, Math.round(h / (rich ? 0.065 : 0.1)));
  b.at(at, () => {
    b.stairs(w, h, run, count, style.stone);
    if (!rich) return;
    const t = Math.min(0.09, w * 0.12);
    for (const k of [-1, 1]) b.plate([[0, 0], [run + 0.03, 0], [run + 0.03, h * 0.22], [run * 0.86, h * 0.3], [0, h + 0.05]], t, style.stoneDark, { x: k * (w / 2 + t / 2), ry: -Math.PI / 2 }, style.stone);
  });
}

/** Nền đá có bậc thang ở mặt trước. Mức `rich` có gờ trên và chân đế. */
export function plinth(b: Sculpt, w: number, h: number, d: number, style: Style, at: At = {}, stairs = 0, detail: Detail = "mid"): void {
  const rich = grade(b, detail) === "rich";
  b.at(at, () => {
    if (rich) {
      b.box(w, h * 0.3, d, style.stoneDark, {}, { top: [1 - 0.05 / w, 1 - 0.05 / d], topPaint: style.stone });
      b.box(w - 0.1, h * 0.74, d - 0.1, style.stoneDark, {});
      b.box(w, h * 0.26, d, style.stone, { y: h * 0.74 });
    } else b.box(w, h, d, style.stoneDark, {}, { top: [1 - h * 0.12, 1 - h * 0.12], topPaint: style.stone });
    if (!stairs) return;
    if (rich) steps(b, stairs, h, h * 1.15, style, { z: d / 2 - 0.01 });
    else b.stairs(stairs, h, h * 1.1, Math.max(2, Math.round(h / 0.07)), style.stone, { z: d / 2 - h * 0.06 });
  });
}

/** Lan can đá chạy theo đường gấp khúc trên mặt phẳng xz: trụ có búp, tay vịn và lan dưới. Chỉ dựng ở bản gần. */
export function balustrade(b: Sculpt, line: readonly P2[], h: number, style: Style, y: number, gap = 0.42, paint: Paint = style.stone, rail: Paint = paint): void {
  if (!b.fine) return;
  const post = (x: number, z: number) => {
    b.box(h * 0.26, h, h * 0.26, paint, { x, y, z });
    b.lathe([[h * 0.19, 0], [0, h * 0.4]], 4, style.edge, { x, y: y + h, z });
  };
  line.forEach(([x, z], i) => {
    const next = line[i + 1];
    post(x, z);
    if (!next) return;
    const length = Math.hypot(next[0] - x, next[1] - z);
    const bays = Math.max(1, Math.round(length / gap));
    b.at({ x, y, z, ry: -Math.atan2(next[1] - z, next[0] - x) }, () => {
      const t = h * 0.07;
      // Thanh dưới vát nhọn lên trên nên không cần nắp mà vẫn kín khi nhìn từ trên xuống.
      for (const [y0, y1, top] of [[h * 0.72, h * 0.9, t], [h * 0.14, h * 0.56, 0]] as const) {
        b.face([[0, y0, t], [length, y0, t], [length, y1, top], [0, y1, top]], rail);
        b.face([[length, y0, -t], [0, y0, -t], [0, y1, -top], [length, y1, -top]], rail);
      }
      b.face([[0, h * 0.9, t], [length, h * 0.9, t], [length, h * 0.9, -t], [0, h * 0.9, -t]], rail);
    });
    for (let k = 1; k < bays; k++) post(lerp(x, next[0], k / bays), lerp(z, next[1], k / bays));
  });
}

/** Điện có nền, cột, một hoặc nhiều lớp mái. Trả về độ cao nóc. */
export function hall(
  b: Sculpt,
  w: number,
  d: number,
  style: Style,
  at: At,
  options: { base?: number; wall?: number; tiers?: number; columns?: number; detail?: Detail; eave?: number; shrink?: number; crest?: boolean; pitch?: number; tile?: number; /** Chiều cao tường từng tầng, thay cho `wall`. */ storeys?: readonly number[] } = {},
): number {
  const { base = 0.12, wall = options.storeys?.[0] ?? w * 0.28, tiers = 1, columns = 4, eave = 0.24, shrink = 0.68, crest = false, pitch = style.pitch * 0.95 } = options;
  const detail = options.detail ?? "mid";
  const rich = detail === "rich";
  const tile = options.tile === undefined ? {} : { tile: options.tile };
  let y = base;
  b.at(at, () => {
    if (base) plinth(b, w * 1.14, base, d * 1.2, style, {}, w * 0.34, detail);
    let [tw, td, th] = [w * 0.86, d * 0.78, wall];
    for (let t = 0; t < tiers; t++) {
      const first = t === 0;
      room(b, tw, th + 0.02, td, style, { y }, { columns: first ? columns : 0, door: first, porch: first ? d * 0.07 : 0, sideWindows: detail !== "low" && first, detail });
      y += th;
      const e = eave * (first ? 1 : 0.85);
      const [rw, rd] = [tw + w * e, td + w * e];
      if (t === tiers - 1) {
        y += roof(b, rw, rd, style, { y }, { detail, gable: tw > td * 1.15, pitch, crest, ...tile });
      } else {
        const [nw, nd] = [tw * shrink, td * shrink];
        y += skirt(b, rw, rd, nw, nd, style, { y }, { detail, ...(rich && tile) }) - 0.01;
        [tw, td, th] = [nw, nd, options.storeys?.[t + 1] ?? th * 0.62];
      }
    }
  });
  return y;
}

/** Tháp nhiều tầng n cạnh, thon dần. Trả về độ cao đỉnh. */
export function pagoda(
  b: Sculpt,
  r: number,
  tiers: number,
  sides: number,
  storey: number,
  style: Style,
  at: At,
  options: { detail?: Detail; taper?: number; finial?: number; windows?: boolean; eave?: number; roofPitch?: number; tile?: number } = {},
): number {
  const { taper = 0.84, finial = r * 1.1, windows = true, eave = 1.12, roofPitch = 0.55 + style.pitch * 0.7 } = options;
  const detail = options.detail ?? "mid";
  const rich = grade(b, detail) === "rich";
  let y = 0;
  b.at(at, () => {
    let [rr, hh] = [r, storey];
    for (let t = 0; t < tiers; t++) {
      const last = t === tiers - 1;
      const wall = rr * 0.72;
      b.lathe([[wall, y - 0.01], [wall * 0.96, y + hh]], sides, style.wall, {}, "none");
      const apothem = wall * Math.cos(Math.PI / sides);
      const half = wall * Math.sin(Math.PI / sides);
      if (rich) {
        // Gờ sàn, cột góc và xà dưới mái của từng tầng.
        b.lathe([[wall * 1.08, y - 0.01], [wall * 1.08, y + hh * 0.13], [wall, y + hh * 0.13]], sides, [style.stoneDark, style.stone], {}, "none");
        b.lathe([[wall * 1.03, y + hh * 0.82], [wall * 1.03, y + hh]], sides, style.pillar, {}, "none");
        if (sides <= 8) {
          for (let i = 0; i < sides; i++) {
            const a = ((i - 0.5) * Math.PI * 2) / sides;
            b.tube([[Math.sin(a) * wall, y, Math.cos(a) * wall], [Math.sin(a) * wall * 0.97, y + hh, Math.cos(a) * wall * 0.97]], rr * 0.05, 4, style.pillar, false);
          }
        }
      }
      if (windows) {
        // Cửa sổ ở mặt trước và hai mặt bên gần nhất.
        for (const i of sides > 4 || rich ? [-1, 0, 1] : [0]) {
          b.at({ ry: (i * Math.PI * 2) / sides, y }, () => {
            const entry = t === 0 && i === 0;
            if (!rich) panel(b, 0, hh * 0.25, half, hh * 0.47, apothem + 0.004, entry ? style.door : style.window);
            else if (entry) doorway(b, 0, half * 1.25, hh * 0.8, apothem, 2, style);
            else lattice(b, 0, hh * 0.28, half * 0.95, hh * 0.46, apothem * 0.99, style);
          });
        }
      }
      y += hh;
      const next = rr * taper;
      y += spire(b, rr * eave, sides, last ? rr * roofPitch : rr * 0.3, style, { y }, { detail, top: last ? 0 : next * 0.7, finial: last ? finial : 0, ...(options.tile !== undefined && { tile: options.tile }) });
      [rr, hh] = [next, hh * 0.9];
    }
  });
  return y;
}

/**
 * Đoạn tường từ `a` tới `c` trên mặt đất, đầu tường có mái nhỏ.
 * Cái Bang rào tre vót nhọn, Mặc Gia ghép ván đai đồng, Minh Giáo cắm chông trên đầu tường.
 */
export function rampart(b: Sculpt, a: P2, c: P2, h: number, t: number, style: Style, y = 0, detail: Detail = "mid"): void {
  const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const rich = grade(b, detail) === "rich";
  const at = { x: (a[0] + c[0]) / 2, y, z: (a[1] + c[1]) / 2, ry: -Math.atan2(c[1] - a[1], c[0] - a[0]) };
  const x = length / 2;
  const z = t / 2;
  b.at(at, () => {
    if (style.sect === "cai_bang") return palisade(b, length, h, t, style, rich);
    if (style.sect === "mac_gia") {
      b.box(length, h * 0.24, t * 1.25, style.stoneDark, {}, { top: [1, 0.9], topPaint: style.stone });
      b.box(length, h * 0.9, t * 0.8, style.wall);
      b.box(length, h * 0.1, t * 1.25, style.edge, { y: h * 0.9 }, { under: rich });
      const bays = Math.max(1, Math.round(length / (rich ? 0.34 : 0.7)));
      for (let i = 0; i <= bays; i++) b.box(t * 0.4, h * 1.06, t * 1.1, style.pillar, { x: lerp(-x + t * 0.2, x - t * 0.2, i / bays) });
      return;
    }
    for (const s of [-1, 1]) {
      b.at({ ry: s > 0 ? 0 : Math.PI }, () => {
        b.face([[-x, 0, z * 1.2], [x, 0, z * 1.2], [x, h * 0.3, z * 1.1], [-x, h * 0.3, z * 1.1]], style.stoneDark);
        b.face([[-x, h * 0.3, z], [x, h * 0.3, z], [x, h, z], [-x, h, z]], style.wall);
        if (rich) b.face([[-x, h * 0.3, z * 1.1], [x, h * 0.3, z * 1.1], [x, h * 0.3, z], [-x, h * 0.3, z]], style.stone);
        b.face([[x, 0, z * 1.1], [x, 0, -z * 1.1], [x, h, -z], [x, h, z]], style.wall);
        b.face([[x, h * 0.94, z * 1.9], [x, h * 0.94, -z * 1.9], [x, h + t * 0.7, 0]], style.edge);
        const [low, top] = [h * 0.94, h + t * 0.7];
        if (!rich) {
          b.face([[-x, low, z * 1.9], [x, low, z * 1.9], [x, top, 0], [-x, top, 0]], style.roof);
          return;
        }
        const cols = Math.max(2, Math.round(length / 0.14));
        for (let i = 0; i < cols; i++) {
          const [x0, x1] = [lerp(-x, x, i / cols), lerp(-x, x, (i + 1) / cols)];
          const [xm, fold] = [(x0 + x1) / 2, 0.028];
          b.face([[x0, low, z * 1.9], [xm, low + fold, z * 1.9], [xm, top, 0], [x0, top, 0]], style.roof);
          b.face([[xm, low + fold, z * 1.9], [x1, low, z * 1.9], [x1, top, 0], [xm, top, 0]], style.roofAlt);
          b.face([[x0, low - 0.02, z * 1.9], [x1, low - 0.02, z * 1.9], [x1, low, z * 1.9], [xm, low + fold, z * 1.9], [x0, low, z * 1.9]], style.edge);
        }
      });
    }
    if (rich) b.box(length, t * 0.24, t * 0.3, style.ridge, { y: h + t * 0.62 });
    if (style.sect === "minh_giao") {
      const spikes = Math.max(2, Math.round(length / (rich ? 0.26 : 0.5)));
      for (let i = 0; i < spikes; i++) b.lathe([[t * 0.2, 0], [0, t * 1.5]], 3, style.edge, { x: lerp(-x, x, (i + 0.5) / spikes), y: h + t * 0.5 });
    }
  });
}

/** Rào tre vót nhọn, cao thấp so le, buộc hai đai lạt. */
function palisade(b: Sculpt, length: number, h: number, t: number, style: Style, rich: boolean): void {
  const r = rich ? 0.042 : 0.07;
  const count = Math.max(2, Math.round(length / (r * 2.15)));
  const tones = [C.bamboo, mix(C.bamboo, C.straw, 0.5), C.bambooDark];
  for (let i = 0; i < count; i++) {
    const [x, top] = [lerp(-length / 2 + r, length / 2 - r, i / (count - 1)), h * b.range(0.96, 1.22)];
    b.tube([[x, 0, 0], [x, top, 0], [x, top + r * 2.4, 0]], [r, r * 0.95, 0], rich ? 5 : 4, tones[(i * 2 + (i % 5)) % 3]!, false);
  }
  for (const y of [0.3, 0.74]) b.box(length, r * 0.9, r * 2.7, y > 0.5 ? style.edge : C.woodDark, { y: h * y }, { under: true });
  if (rich) b.box(length, h * 0.1, t, style.stoneDark, {}, { top: [1, 0.6], topPaint: style.stone });
}

/** Cổng tam quan: cột, xà và mái. Lối đi dọc theo z. Trả về chiều cao. */
export function archway(
  b: Sculpt,
  w: number,
  h: number,
  style: Style,
  at: At,
  options: { bays?: 1 | 3; detail?: Detail; double?: boolean } = {},
): number {
  const { bays = 1, detail = "mid", double = false } = options;
  const rich = grade(b, detail) === "rich";
  let top = h;
  b.at(at, () => {
    const r = h * 0.055;
    const post = (x: number, ph: number) => {
      if (rich) return column(b, r, ph, style, { x });
      b.box(r * 3.2, h * 0.1, r * 3.2, style.stone, { x }, { top: 0.8 });
      b.lathe([[r, h * 0.08], [r * 0.9, ph]], 6, style.pillar, { x }, "none");
    };
    const inner = bays === 3 ? w * 0.27 : w * 0.42;
    for (const s of [-1, 1]) post(s * inner, h);
    b.box(inner * 2 + r * 4, h * 0.1, r * 1.5, style.pillar, { y: h * 0.72 }, { under: true });
    b.box(inner * 2 + r * 6, h * 0.08, r * 2.2, style.edge, { y: h * 0.93 }, { under: true });
    // Hoành phi.
    b.box(inner * 0.9, h * 0.17, r, style.door, { y: h * 0.76, z: r * 1.1 }, { under: true });
    b.box(inner * 0.66, h * 0.09, r * 0.4, style.bannerMark === C.ink ? C.hoe : style.window.replace("!", ""), { y: h * 0.8, z: r * 1.7 });
    if (bays === 3) {
      for (const s of [-1, 1]) {
        post(s * w * 0.48, h * 0.74);
        b.box(w * 0.24, h * 0.08, r * 1.3, style.pillar, { x: s * w * 0.375, y: h * 0.66 }, { under: true });
        roof(b, w * 0.3, w * 0.24, style, { x: s * w * 0.4, y: h * 0.74 }, { detail });
      }
    }
    const rw = inner * 2 + w * 0.2;
    top = h + roof(b, rw, w * 0.3, style, { y: h }, { detail });
    if (double) {
      b.box(rw * 0.5, h * 0.16, w * 0.1, style.wall, { y: top - h * 0.08 });
      top += h * 0.06;
      top += roof(b, rw * 0.72, w * 0.25, style, { y: top }, { detail });
    }
  });
  return top;
}
