/**
 * Tuyệt kỹ bằng giấy cắt cho trận xem nhanh: tám kiểu, màu và mảnh giấy theo phái, binh khí theo từng người.
 * Mỗi hình chỉ phụ thuộc vào thời điểm, nên tua, dừng hay vẽ lại một khung bất kỳ đều ra cùng một hình.
 */
import { heroes, type ActiveSkill, type HeroId } from "@smtb/config";
import { burst, cloud, crescent, disc, ink, missile, outline, paint, paletteOf, scrap, scrapOf, sheet, trace, type Ctx, type Missile, type Pair, type Palette, type ScrapShape } from "./paper.ts";

export type Point = { x: number; y: number };
/** Một lần ra chiêu. Tọa độ là điểm ảnh của sân khấu. */
export type Act = {
  hero: HeroId;
  skill: ActiveSkill;
  /** Chỗ người ra chiêu, giữa đội người đó, và giữa đội bên kia. */
  from: Point;
  own: Point;
  foe: Point;
  /** Bán kính một đội. */
  size: number;
  /** Phần lấy đà đã qua, 0 tới 1. */
  wind: number;
  /** Mili giây kể từ lúc đòn chạm, âm khi còn lấy đà. */
  after: number;
};
type Look = Act & { pal: Palette; bits: ScrapShape; face: 1 | -1; angle: number };
type Draw = (c: Ctx, a: Look) => void;

// ───────────── Nhịp và chỗ ─────────────

export const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
export const easeIn = (t: number): number => clamp(t) ** 3;
/** Vọt quá đích một chút rồi về. */
export const spring = (t: number): number => {
  const k = clamp(t);
  return 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const between = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
/** Hiện dần trong `rise` phần đầu của đà, tan dần từ `hold` tới `end` mili giây sau khi chạm. */
const show = ({ wind, after }: Act, hold: number, end: number, rise = 0.5): number => (after < 0 ? clamp(wind / rise) : 1 - clamp((after - hold) / (end - hold)));
/** Số ngẫu nhiên cố định cho từng mảnh, để khung nào cũng vẽ đúng chỗ. */
export function rand(seed: number, i: number): number {
  let h = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  return ((h ^ (h >>> 13)) >>> 0) / 0x1_0000_0000;
}
export function put(c: Ctx, { x, y }: Point, draw: () => void, { turn = 0, sx = 1, sy = sx, alpha = 1 }: { turn?: number; sx?: number; sy?: number; alpha?: number } = {}): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  if (turn) c.rotate(turn);
  c.scale(sx, sy);
  c.globalAlpha *= alpha;
  draw();
  c.restore();
}
const LINE = 1.6;

/** Mảnh giấy văng ra từ một chỗ, rơi theo sức nặng. */
export function scatter(c: Ctx, at: Point, shape: ScrapShape, pal: Palette, { seed, count, ms, life = 760, power, size, lift = 0.5 }: { seed: number; count: number; ms: number; life?: number; power: number; size: number; lift?: number }): void {
  if (ms < 0 || ms > life) return;
  const t = ms / 1000;
  for (let i = 0; i < count; i++) {
    const a = rand(seed, i * 4) * Math.PI * 2;
    const v = power * (0.45 + rand(seed, i * 4 + 1) * 0.75);
    const slow = (1 - Math.exp(-3.2 * t)) / 3.2;
    const p = { x: at.x + Math.cos(a) * v * slow, y: at.y + (Math.sin(a) * v * 0.7 - power * lift) * slow + 230 * t * t };
    const r = size * (0.6 + rand(seed, i * 4 + 2) * 0.8);
    put(c, p, () => scrap(c, shape, r, i % 3 ? pal.main : pal.accent, pal.dark), { turn: a + t * (6 + rand(seed, i * 4 + 3) * 9) * (i % 2 ? 1 : -1), alpha: 1 - easeIn(ms / life) });
  }
}

/** Vòng giấy lan trên mặt đất. */
export function ring(c: Ctx, at: Point, r: number, width: number, color: string, alpha: number): void {
  if (width <= 0) return;
  put(c, at, () => {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    outline(c, width, color);
  }, { sx: 1, sy: 0.42, alpha });
}

/** Vệt giấy thuôn nhọn ở đuôi. */
function trail(c: Ctx, tail: Point, head: Point, width: number, color: string, alpha: number): void {
  const d = Math.hypot(head.x - tail.x, head.y - tail.y) || 1;
  const nx = (-(head.y - tail.y) / d) * width;
  const ny = ((head.x - tail.x) / d) * width;
  put(c, { x: 0, y: 0 }, () => sheet(c, [[tail.x, tail.y], [head.x + nx, head.y + ny], [head.x - nx, head.y - ny]], color), { alpha });
}

// ───────────── Tám kiểu ─────────────

/** Món ném ra và cách nó đi tới. `length` so với bán kính đội. */
type Throw = { item: Missile; count: number; length: number; way: "pierce" | "rain" | "spin" | "chop" | "slam" };
const throws: Partial<Record<HeroId, Throw>> = {
  tong_hanh_chu: { item: "sword", count: 1, length: 1.7, way: "pierce" },
  lieu_nhu_suong: { item: "blossom", count: 3, length: 1.15, way: "pierce" },
  luc_doan_thuy: { item: "sabre", count: 1, length: 2.3, way: "chop" },
  co_kiem_no: { item: "sword", count: 13, length: 0.95, way: "rain" },
  tham_truong_phong: { item: "sword", count: 1, length: 2.7, way: "pierce" },
  tieu_bat_y: { item: "staff", count: 1, length: 2, way: "spin" },
  duong_co_hong: { item: "arrow", count: 1, length: 1.9, way: "pierce" },
  duong_vo_anh: { item: "needles", count: 11, length: 0.9, way: "rain" },
  le_han_giang: { item: "palm", count: 1, length: 2.7, way: "slam" },
  mac_dien: { item: "bolt", count: 3, length: 1.35, way: "pierce" },
};

const frontal: Draw = (c, a) => {
  const { item, count, length, way } = throws[a.hero] ?? { item: "sword", count: 1, length: 1.6, way: "pierce" };
  const r = a.size * length;
  const draw = () => missile(c, item, r, a.pal);
  const fly = clamp((a.wind - 0.68) / 0.32);
  const gone = clamp(a.after / 240);
  switch (way) {
    case "pierce":
      for (let i = 0; i < count; i++) {
        const side = (i - (count - 1) / 2) * a.size * 0.62;
        const spread = { x: -Math.sin(a.angle) * side, y: Math.cos(a.angle) * side };
        const back = mix(0, -a.size * 0.45, easeOut(a.wind / 0.66));
        const start = { x: a.from.x + spread.x + Math.cos(a.angle) * back, y: a.from.y - a.size * 0.9 + spread.y + Math.sin(a.angle) * back };
        const end = { x: a.foe.x + spread.x * 0.7, y: a.foe.y + spread.y * 0.7 };
        // Cắm tới nơi rồi đi xuyên thêm một quãng.
        const k = a.after < 0 ? easeIn(fly) : 1 + 0.42 * easeOut(gone);
        const at = between(start, end, k);
        const aim = Math.atan2(end.y - start.y, end.x - start.x);
        const grow = 0.35 + 0.65 * spring(a.wind / 0.4);
        if (fly > 0) trail(c, between(start, end, Math.max(0, k - 0.62)), at, r * 0.13, a.pal.light, 0.75 * (1 - gone));
        put(c, at, draw, { turn: aim, sx: grow, sy: Math.cos(aim) < 0 ? -grow : grow, alpha: clamp(a.wind / 0.2) * (1 - gone) });
      }
      break;
    case "rain":
      for (let i = 0; i < count; i++) {
        const spot = { x: a.foe.x + (rand(3, i) * 2 - 1) * a.size * 1.15, y: a.foe.y + (rand(5, i) * 1.3 - 0.5) * a.size * 0.8 };
        const late = rand(7, i) * 150 - 30;
        const t = clamp(((a.after < 0 ? (a.wind - 1) * 620 : a.after) - late) / 190 + 1);
        const hover = { x: a.from.x + (i - (count - 1) / 2) * a.size * 0.2, y: a.from.y - a.size * (1.5 + Math.sin((i / (count - 1)) * Math.PI) * 0.6) };
        const at = between(hover, spot, easeIn(t));
        const aim = Math.atan2(spot.y - hover.y, spot.x - hover.x);
        const ready = Math.max(0, spring((a.wind * count * 1.5 - i) / 3));
        put(c, at, draw, { turn: t > 0 ? aim : mix(-Math.PI / 2, aim, easeOut((a.wind - 0.5) / 0.2)), sx: ready, sy: Math.cos(aim) < 0 ? -ready : ready, alpha: 1 - clamp((a.after - late - 300) / 200) });
      }
      break;
    case "spin": {
      const at = a.after < 0 ? between({ x: a.from.x, y: a.from.y - a.size * 0.8 }, a.foe, easeIn(fly)) : a.foe;
      const turn = a.wind * 7 + Math.max(0, a.after) * 0.024;
      const fade = show(a, 260, 520, 0.2);
      for (const lag of [0.34, 0]) put(c, at, draw, { turn: (turn - lag) * a.face, sx: spring(a.wind / 0.4), alpha: lag ? fade * 0.35 : fade });
      put(c, at, () => {
        crescent(c, r * 0.56, turn - 2, turn, r * 0.1);
        c.fillStyle = a.pal.light;
        c.fill();
      }, { sx: a.face, sy: 1, alpha: fade * 0.9 });
      break;
    }
    case "chop": {
      // Thanh đao lớn giơ cao trên đầu địch rồi bổ xuống, để lại một vệt cong.
      const swing = a.after < 0 ? mix(-2.1, -2.35, easeOut(a.wind / 0.7)) + easeIn(fly) * 2.9 : 0.55;
      const grow = spring(a.wind / 0.35);
      const hilt = { x: a.foe.x - a.face * r * 0.46, y: a.foe.y - a.size * 0.25 };
      if (fly > 0) put(c, hilt, () => {
        crescent(c, r * 0.98, -2.35, swing, r * 0.3);
        c.fillStyle = a.pal.light;
        c.fill();
      }, { sx: a.face, sy: 1, alpha: 0.8 * (1 - gone) });
      put(c, hilt, () => {
        c.rotate(swing);
        c.translate(r * 0.48, 0);
        draw();
      }, { sx: a.face * grow, sy: grow, alpha: clamp(a.wind / 0.2) * (1 - clamp((a.after - 160) / 240)) });
      break;
    }
    case "slam": {
      const near = easeIn(fly);
      const at = a.after < 0 ? between({ x: a.from.x, y: a.from.y - a.size }, a.foe, near) : a.foe;
      const grow = a.after < 0 ? mix(0.55, 1, near) * spring(a.wind / 0.45) : 1 + 0.18 * easeOut(a.after / 120);
      put(c, at, draw, { turn: Math.sin(a.angle) * 0.4 * a.face, sx: grow * a.face, sy: grow, alpha: clamp(a.wind / 0.2) * (1 - clamp((a.after - 300) / 320)) });
      break;
    }
  }
};

/** Cây côn khổng lồ quay một vòng giữa đám địch, kéo theo ba lưỡi gió. */
const sweep: Draw = (c, a) => {
  const swing = (a.wind - 0.6) / 0.4;
  const at = between(a.own, a.foe, a.after < 0 ? easeIn(swing) : 1);
  const turn = a.after < 0 ? -2.6 - 0.5 * easeOut(a.wind / 0.6) + easeIn(swing) * 3 : 0.4 + easeOut(a.after / 480) * 5.4;
  const fade = show(a, 380, 640, 0.25);
  for (let i = 0; i < 3; i++) {
    const grow = a.size * (0.75 + i * 0.36) * (0.7 + 0.45 * easeOut(Math.max(0, a.after) / 420));
    put(c, at, () => {
      crescent(c, grow, turn - 2.3 + i * 0.3, turn - i * 0.1, a.size * (0.34 - i * 0.07));
      c.fillStyle = i === 1 ? a.pal.accent : a.pal.light;
      c.fill();
      if (i !== 2) outline(c, LINE);
    }, { sx: a.face, sy: 0.62, alpha: a.after < 0 ? 0.5 * clamp((a.wind - 0.5) / 0.3) : fade });
  }
  const grow = spring(a.wind / 0.4);
  put(c, at, () => {
    c.rotate(turn);
    c.translate(a.size * 0.62, 0);
    missile(c, "staff", a.size * 1.7, { ...a.pal, main: paint("hoe-dark"), dark: ink(0.5), accent: paint("hoe") });
  }, { sx: a.face * grow, sy: 0.72 * grow, alpha: fade });
};

/** Chuông loe ở miệng, thân đứng, vai tròn. */
const PROFILE: readonly Pair[] = [[0, 1], [0.08, 0.9], [0.3, 0.8], [0.62, 0.72], [0.8, 0.6], [0.92, 0.38], [1, 0.1]];
/** Nửa bề rộng của chuông ở độ cao `y` (0 là miệng chuông, 1 là đỉnh). */
const bell = (w: number, y: number): number => {
  const at = PROFILE.findIndex(([h]) => h >= y);
  const [a, b] = [PROFILE[Math.max(0, at - 1)]!, PROFILE[at]!];
  return w * mix(a[1], b[1], b[0] > a[0] ? (y - a[0]) / (b[0] - a[0]) : 1);
};
/** Chuông đồng, vòm nón hay tường sắt úp xuống che cả đội. */
const guard: Draw = (c, a) => {
  const { sect } = heroes[a.hero];
  const w = a.size * 1.28;
  const h = a.size * 1.95;
  const base = { x: a.own.x, y: a.own.y + a.size * 0.72 };
  const drop = a.after < 0 ? -(1 - easeIn(a.wind)) * a.size * 1.5 : 0;
  const thud = a.after < 0 ? 0 : Math.sin(clamp(a.after / 260) * Math.PI) * 0.09;
  const shape = { sx: 1 + thud, sy: 1 - thud, alpha: show(a, 560, 900, 0.45) };
  if (sect === "mac_gia") {
    // Năm tấm vách dựng lên lần lượt.
    put(c, base, () => {
      for (let i = 0; i < 5; i++) {
        const up = Math.max(0, spring((a.wind * 7 - i) / 2.4));
        const x = (i - 2) * w * 0.44;
        const top = -h * (0.72 - Math.abs(i - 2) * 0.06) * up;
        const peak = top - h * 0.09 * up;
        sheet(c, [[x - w * 0.21, 0], [x - w * 0.21, top], [x, peak], [x + w * 0.21, top], [x + w * 0.21, 0]], a.pal.main, LINE);
        sheet(c, [[x, 0], [x, peak], [x + w * 0.21, top], [x + w * 0.21, 0]], a.pal.dark);
        put(c, { x, y: top * 0.58 }, () => scrap(c, "gear", w * 0.13, a.pal.accent, a.pal.dark), { turn: a.wind * 4 + Math.max(0, a.after) / 260, alpha: clamp(up) });
      }
    }, { ...shape, alpha: shape.alpha * 0.86 });
  } else {
    const hat = sect === "cai_bang";
    const edge: Pair[] = hat ? [[-w * 1.06, 0], [-w * 0.5, -h * 0.52], [0, -h * 0.86], [w * 0.5, -h * 0.52], [w * 1.06, 0], [0, h * 0.08]] : [];
    if (!hat) for (let i = 0; i <= 24; i++) {
      const y = i <= 12 ? i / 12 : (24 - i) / 12;
      edge.push([(i <= 12 ? -1 : 1) * bell(w, y), -y * h]);
    }
    put(c, { x: base.x, y: base.y + drop }, () => {
      c.save();
      trace(c, edge);
      c.clip();
      c.globalAlpha *= 0.42;
      c.fillStyle = a.pal.main;
      c.fillRect(-w * 1.1, -h, w * 2.2, h * 1.2);
      // Dải sáng và dải tối chạy dọc thân, cho thấy bề mặt cong.
      c.fillStyle = a.pal.light;
      c.fillRect(-w * 0.72, -h, w * 0.26, h * 1.1);
      c.fillStyle = a.pal.dark;
      c.fillRect(w * 0.5, -h, w * 0.6, h * 1.1);
      c.restore();
      trace(c, edge);
      outline(c, 3, a.pal.dark);
      c.beginPath();
      for (const y of hat ? [0.26, 0.5] : [0.16, 0.24, 0.62]) {
        const half = hat ? w * (1.06 - y * 1.16) : bell(w, y);
        c.moveTo(-half, -y * h);
        c.quadraticCurveTo(0, -y * h + h * 0.05, half, -y * h);
      }
      outline(c, 2.2, a.pal.main);
      if (hat) return;
      disc(c, 0, -h * 1.05, w * 0.13, a.pal.main, LINE);
      for (let i = -2; i <= 2; i++) disc(c, i * w * 0.24, -h * 0.4, w * 0.055, a.pal.accent, 1);
    }, shape);
  }
  // Đòn của địch đập vào rồi văng ra.
  for (let i = 0; i < 4; i++) {
    const ms = a.after - 120 - i * 110;
    if (ms < 0 || ms > 200) continue;
    put(c, { x: base.x + a.face * w * (0.72 + (i % 2) * 0.16), y: base.y - h * (0.28 + i * 0.13) }, () => {
      burst(c, a.size * 0.24, 6, i);
      c.fillStyle = paint("paper");
      c.fill();
      outline(c, LINE);
    }, { sx: spring(ms / 120), alpha: 1 - ms / 200 });
  }
};
const guardGround: Draw = (c, a) => {
  if (a.after < 0) return;
  const t = easeOut(a.after / 420);
  ring(c, { x: a.own.x, y: a.own.y + a.size * 0.72 }, a.size * (0.9 + 1.5 * t), 7 * (1 - t), a.pal.main, 1);
  // Chuông thanh tẩy thì tỏa thêm tia sáng.
  if (a.skill.kind === "guard" && a.skill.cleanse) put(c, a.own, () => {
    for (let i = 0; i < 10; i++) {
      c.rotate(Math.PI / 5);
      sheet(c, [[0, 0], [-a.size * 0.16, -a.size * 2.1], [a.size * 0.16, -a.size * 2.1]], a.pal.light);
    }
  }, { turn: a.after / 1400, sx: easeOut(a.after / 260), alpha: 0.75 * show(a, 400, 860) });
};

/** Trăng đỏ mọc sau lưng địch, những dải giấy chảy ngược về bên mình. */
const bloodMoon: Draw = (c, a) => {
  const up = a.wind / 0.8;
  const r = a.size * 1.05;
  put(c, { x: a.foe.x, y: a.foe.y - r * easeOut(up) }, () => {
    disc(c, 0, 0, r * 1.26, paint("son", 0.22));
    disc(c, 0, 0, r, paint("son"), LINE);
    crescent(c, r, -0.9, 1.9, r * 0.34);
    c.fillStyle = a.pal.dark;
    c.fill();
    for (const [x, y, k] of [[-0.35, -0.3, 0.16], [0.1, 0.25, 0.1], [-0.15, 0.42, 0.13]] as const) disc(c, x * r, y * r, k * r, a.pal.dark);
  }, { sx: 0.4 + 0.6 * spring(up), alpha: show(a, 620, 960) });
};
const lifesteal: Draw = (c, a) => {
  if (a.after < 0) return;
  for (let i = 0; i < 6; i++) {
    const t = (a.after - i * 70) / 560;
    if (t < 0 || t > 1.25) continue;
    const s = { x: a.foe.x + (rand(11, i) - 0.5) * a.size * 1.3, y: a.foe.y + (rand(13, i) - 0.6) * a.size };
    const e = { x: a.own.x + (rand(17, i) - 0.5) * a.size, y: a.own.y + (rand(19, i) - 0.5) * a.size * 0.8 };
    const bend = { x: (s.x + e.x) / 2, y: Math.min(s.y, e.y) - a.size * (0.5 + (i % 3) * 0.55) };
    const upper: Pair[] = [];
    const lower: Pair[] = [];
    for (let n = 0; n <= 12; n++) {
      const k = clamp(mix(t - 0.42, t, n / 12));
      const p = between(between(s, bend, k), between(bend, e, k), k);
      const thick = a.size * 0.1 * Math.sin((n / 12) * Math.PI * 0.86 + 0.1);
      upper.push([p.x, p.y - thick]);
      lower.unshift([p.x, p.y + thick]);
    }
    sheet(c, [...upper, ...lower], i % 2 ? paint("son") : a.pal.dark, 1);
    if (t > 0.9) put(c, e, () => {
      burst(c, a.size * 0.26, 6, i);
      c.fillStyle = a.pal.light;
      c.fill();
    }, { sx: spring((t - 0.9) / 0.2), alpha: 1 - clamp((t - 1) / 0.25) });
  }
};

/** Đĩa âm dương quay trước đội, mũi tên của địch tới rồi bật ngược lại. */
const reflect: Draw = (c, a) => {
  const r = a.size * 0.92;
  const at = between(a.own, a.foe, 0.3);
  const turn = a.wind * 5 + Math.max(0, a.after) / 190;
  put(c, at, () => {
    disc(c, 0, 0, r * 1.14, a.pal.light);
    c.fillStyle = a.pal.dark;
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * Math.PI) / 4 - turn * 0.6);
      c.fillRect(-r * 0.14, -r * 1.13, r * 0.28, r * 0.07);
      c.restore();
    }
    c.rotate(turn);
    disc(c, 0, 0, r, paint("paper"), 2.2);
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    c.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
    c.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2);
    c.fillStyle = a.pal.main;
    c.fill();
    disc(c, 0, -r / 2, r * 0.14, paint("paper"));
    disc(c, 0, r / 2, r * 0.14, a.pal.main);
  }, { sx: spring(a.wind / 0.4), alpha: show(a, 520, 860, 0.2) });
  for (let i = 0; i < 6; i++) {
    const meet = { x: at.x + (rand(23, i) - 0.5) * r * 0.9, y: at.y + (rand(29, i) - 0.5) * r * 1.3 };
    const home = { x: a.foe.x + (rand(31, i) - 0.5) * a.size * 1.2, y: a.foe.y + (rand(37, i) - 0.5) * a.size };
    // Chạm đĩa lúc đà còn một phần ba, quay về tới địch đúng lúc đòn chạm.
    const t = (a.after < 0 ? a.wind * 620 - 620 : a.after) - i * 34;
    if (t < -460 || t > 130) continue;
    const back = t > -210;
    const p = back ? between(meet, home, easeIn((t + 210) / 250)) : between(home, meet, (t + 460) / 250);
    put(c, p, () => missile(c, "arrow", a.size * 0.72, back ? a.pal : paletteOf(null)), { turn: Math.atan2(home.y - meet.y, home.x - meet.x) + (back ? 0 : Math.PI), alpha: 1 - clamp((t - 40) / 90) });
    if (back && t < -60) put(c, meet, () => {
      burst(c, a.size * 0.22, 6, i);
      c.fillStyle = paint("hoe-light");
      c.fill();
      outline(c, 1);
    }, { sx: spring((t + 210) / 110), alpha: 1 - clamp((t + 150) / 90) });
  }
};

/** Đóa sen giấy nở dưới chân, cánh bay lên, người ngã đứng dậy. */
const lotus: Draw = (c, a) => {
  const alpha = show(a, 640, 980, 0.3);
  for (const [layer, count, reach] of [[0, 10, 1.62], [1, 8, 1.2], [2, 6, 0.78]] as const) {
    const r = a.size * reach * Math.max(0, spring((a.wind - layer * 0.14) / 0.6));
    if (r < 1) continue;
    const [bright, dim] = layer === 1 ? [a.pal.main, a.pal.dark] : [a.pal.light, a.pal.main];
    put(c, { x: a.own.x, y: a.own.y + a.size * 0.5 }, () => {
      c.rotate(layer * 0.35);
      for (let i = 0; i < count; i++) {
        c.rotate((Math.PI * 2) / count);
        sheet(c, [[0, 0], [-r * 0.22, -r * 0.56], [0, -r], [r * 0.22, -r * 0.56]], bright, LINE);
        sheet(c, [[0, 0], [0, -r], [r * 0.22, -r * 0.56]], dim);
      }
      if (layer === 2) disc(c, 0, 0, a.size * 0.2, paint("hoe"), LINE);
    }, { sx: 1, sy: 0.46, alpha });
  }
};
const renew: Draw = (c, a) => {
  for (let i = 0; i < 16; i++) {
    const t = ((a.after < 0 ? (a.wind - 1) * 620 : a.after) + 380 - rand(41, i) * 420) / 900;
    if (t < 0 || t > 1) continue;
    const spin = i * 2.4 + t * 5;
    const wide = a.size * (1.15 - t * 0.45);
    put(c, { x: a.own.x + Math.cos(spin) * wide, y: a.own.y + a.size * 0.55 + Math.sin(spin) * wide * 0.4 - t * a.size * 2.5 }, () => scrap(c, "petal", a.size * 0.15, i % 3 ? a.pal.main : a.pal.accent, a.pal.dark), { turn: spin, alpha: Math.sin(t * Math.PI) });
  }
  for (let i = 0; i < 2; i++) {
    const t = (a.after - i * 160) / 620;
    if (t > 0) ring(c, { x: a.own.x, y: a.own.y + a.size * (0.5 - easeOut(t) * 1.5) }, a.size * 1.08, 4, paint("hoe-light"), 1 - clamp(t));
  }
};

/** Mây độc tuôn từ tay áo, quấn lấy cả đội địch. */
const poison: Draw = (c, a) => {
  const drift = Math.max(0, a.after) / 1000;
  for (let i = 0; i < 9; i++) {
    const go = easeOut((a.wind * 1.5 - i * 0.055) / 0.95);
    const turn = i * 0.7 + drift * 1.3 + a.wind;
    const rest = { x: a.foe.x + Math.cos(turn) * a.size * (0.5 + (i % 3) * 0.3), y: a.foe.y + Math.sin(turn) * a.size * 0.5 - a.size * 0.12 };
    const r = a.size * (0.26 + (i % 3) * 0.07) * (0.35 + 0.65 * go + drift * 0.3);
    put(c, between({ x: a.from.x, y: a.from.y - a.size * 0.3 }, rest, go), () => cloud(c, r, [a.pal.main, a.pal.accent, a.pal.light][i % 3]!, a.pal.dark), { sx: i % 2 ? -1 : 1, sy: 1, alpha: clamp(go * 3) * 0.9 * show(a, 680, 1_050, 0.01) });
  }
  for (let i = 0; i < 10; i++) {
    const t = (a.after - i * 60) / 560;
    if (t > 0 && t < 1) put(c, { x: a.foe.x + (rand(43, i) * 2 - 1) * a.size, y: a.foe.y + a.size * (0.4 - t * 1.5) }, () => disc(c, 0, 0, a.size * 0.075 * (0.6 + rand(47, i)), a.pal.accent, 1), { alpha: 1 - t });
  }
};
const puddle: Draw = (c, a) => put(c, { x: a.foe.x, y: a.foe.y + a.size * 0.55 }, () => disc(c, 0, 0, a.size * 1.45 * easeOut((a.wind - 0.4) / 0.6), a.pal.dark), { sx: 1, sy: 0.4, alpha: 0.42 * show(a, 680, 1_050, 0.8) });

/** Trận tám mảnh khép lại quanh địch. Mỗi người khóa bằng một thứ: mây, kiếm băng, gậy trúc, điệu nhạc, tám cửa. */
const hinder: Draw = (c, a) => {
  const s = a.size;
  const shut = easeIn(a.wind);
  const pinch = a.after < 0 ? 0 : Math.sin(clamp(a.after / 240) * Math.PI) * 0.13;
  const r = s * (mix(2.5, 1.22, shut) - pinch);
  const turn = (1 - shut) * 2.4 + Math.max(0, a.after) / 2_600;
  const alpha = show(a, 640, 980, 0.3);
  const at = { x: a.foe.x, y: a.foe.y + s * 0.16 };
  const spots = Array.from({ length: 8 }, (_, i) => {
    const t = (i * Math.PI) / 4 + turn;
    return { i, t, x: at.x + Math.cos(t) * r, y: at.y + Math.sin(t) * r * 0.56 };
  });
  // Dây nối tám mảnh, căng ra lúc trận khép.
  put(c, { x: 0, y: 0 }, () => {
    trace(c, spots.map((p) => [p.x, p.y] as const));
    outline(c, 6, a.pal.dark);
    outline(c, 3, a.pal.accent);
  }, { alpha: alpha * clamp((a.wind - 0.75) / 0.25) });
  for (const { i, t, x, y } of spots.sort((m, n) => m.y - n.y)) {
    switch (a.hero) {
      case "co_thanh_ly":
        // Ba vạch quẻ, vạch liền và vạch đứt xen nhau.
        put(c, { x, y }, () => {
          sheet(c, [[-s * 0.26, -s * 0.3], [s * 0.26, -s * 0.3], [s * 0.26, s * 0.16], [-s * 0.26, s * 0.16]], a.pal.main, LINE);
          c.fillStyle = a.pal.accent;
          for (let n = 0; n < 3; n++) {
            const top = s * (n * 0.13 - 0.24);
            const solid = (i >> n) & 1;
            c.fillRect(-s * 0.2, top, s * (solid ? 0.4 : 0.17), s * 0.075);
            if (!solid) c.fillRect(s * 0.03, top, s * 0.17, s * 0.075);
          }
        }, { sx: 1 + pinch, alpha });
        break;
      case "mac_thien_ly":
        put(c, { x, y: y - s * 0.34 }, () => missile(c, "staff", s * 1.25, { ...a.pal, accent: a.pal.light }), { turn: Math.PI / 2 + Math.cos(t) * 0.22 * (1 - pinch * 4), alpha });
        break;
      case "han_bich_van":
        put(c, { x, y: y - s * 0.2 }, () => missile(c, "sword", s * 0.95, { ...a.pal, light: paint("cham-light"), main: paint("cham") }), { turn: Math.atan2(at.y - y + s * 0.2, at.x - x), alpha });
        break;
      case "hong_yen": {
        const wave = Math.sin(t * 3 + Math.max(0, a.after) / 90) * s * 0.16;
        put(c, { x, y: y + wave }, () => scrap(c, "flame", s * 0.25, paint(i % 2 ? "son" : "hoe"), a.pal.dark), { turn: wave * 0.05, alpha });
        break;
      }
      default:
        put(c, { x, y }, () => scrap(c, a.bits, s * (a.bits === "cloud" ? 0.3 : 0.24), i % 2 ? a.pal.main : a.pal.light, a.pal.dark), { turn: a.bits === "cloud" ? 0 : t, alpha });
    }
  }
  // Tiếng nhạc dồn từ ngoài vào trong.
  if (a.hero === "hong_yen") for (let i = 0; i < 3; i++) {
    const t = ((Math.max(0, a.after) + i * 210 + a.wind * 400) % 630) / 630;
    ring(c, at, s * (1.9 - t * 1.2), 3, paint(i % 2 ? "hoe" : "son"), alpha * t);
  }
};
const snare: Draw = (c, a) => put(c, { x: a.foe.x, y: a.foe.y + a.size * 0.16 }, () => disc(c, 0, 0, a.size * mix(2.5, 1.22, easeIn(a.wind)), a.pal.main), { sx: 1, sy: 0.55, alpha: 0.2 * show(a, 640, 980, 0.4) });

/** `life`: số mili giây còn thấy sau khi chạm. */
const acts: Record<ActiveSkill["kind"], { under?: Draw; over: Draw; life: number }> = {
  frontal: { over: frontal, life: 560 },
  sweep: { over: sweep, life: 660 },
  guard: { under: guardGround, over: guard, life: 920 },
  lifesteal: { under: bloodMoon, over: lifesteal, life: 1_000 },
  reflect: { over: reflect, life: 880 },
  renew: { under: lotus, over: renew, life: 1_000 },
  poison: { under: puddle, over: poison, life: 1_060 },
  hinder: { under: snare, over: hinder, life: 1_000 },
};

/** Hai kiểu lo cho đội mình, còn lại nhằm vào địch. */
export const aimsAtOwn = (kind: ActiveSkill["kind"]): boolean => kind === "guard" || kind === "renew";
/** Giảm chuyển động: giữ nguyên hình lúc đẹp nhất, chỉ hiện ra rồi mờ đi. */
const STILL = 170;

export function drawAct(c: Ctx, act: Act, layer: "under" | "over", calm: boolean): void {
  const { life, [layer]: draw } = acts[act.skill.kind];
  if (!draw || act.after > life) return;
  const { sect } = heroes[act.hero];
  const look: Look = { ...act, pal: paletteOf(sect), bits: scrapOf[sect], face: act.foe.x >= act.own.x ? 1 : -1, angle: Math.atan2(act.foe.y - act.from.y, act.foe.x - act.from.x) };
  if (!calm) return draw(c, look);
  put(c, { x: 0, y: 0 }, () => draw(c, act.skill.kind === "frontal" ? { ...look, wind: 1, after: -1 } : { ...look, wind: 1, after: STILL }), { alpha: act.after < 0 ? clamp((act.wind - 0.3) / 0.7) : 1 - clamp((act.after - 420) / 280) });
}
