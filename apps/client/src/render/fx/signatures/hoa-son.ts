import type { HeroId } from "@smtb/config";
import { Color } from "three";
import { FX_COLOR, type FxKit } from "../kit.ts";
import type { SignatureFx } from "./types.ts";

const TAU = Math.PI * 2;
const INK_BLUE = new Color("#1d2a44");
const STREAM = new Color("#3f8fd6");
const FOAM = new Color("#f2f9ff");
const PINE = new Color("#2f6b4f");
/** Hướng lên của màn hình, tính trong cảnh. */
const UP_Y = 0.62;
const UP_Z = -0.79;

/**
 * Thẩm Trường Phong, Một Kiếm Hỏi Tâm: một nét mực khép vòng quanh quân địch (câu hỏi), lặng đi một nhịp chờ câu trả lời,
 * rồi đúng một đường kiếm thẳng xẻ ngang. Kiếm đã qua, vòng tròn mới tách làm đôi.
 */
const motKiemHoiTam: SignatureFx = {
  impact: 0.78,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, count, between }) {
    const cut = 0.66;
    const hit = 0.78;
    const aim = aims[0]!;
    const r = Math.min(1.75 * g, Math.max(1.45 * g, aim.radius * 1.15));
    const h = aim.y + 0.85 * g;
    const ring = { y: h, nx: 0, ny: 0.79, nz: 0.61, style: "ink", light: color.light, thinTail: 0.3, thinHead: 0.3 } as const;
    // Câu hỏi.
    kit.arc({ ...ring, x: aim.x, z: aim.z, radius: r, from: -2.0, sweep: TAU * 0.97, width: 0.24 * g, tint: INK_BLUE, draw: 0.3, tail: 1, ease: 0.8, delay: 0.24, life: hit - 0.24, out: 0.001 });
    kit.glyph({ shape: "ripple", face: "ground", x, y: y + 0.05, z, size: 1.1 * g, grow: 2.2, tint: color.main, light: color.light, appear: "spread", delay: 0.28, life: 0.9, in: 0.2, out: 0.5 });
    // Câu trả lời: một đường kiếm dài gấp mấy lần hàng quân.
    const back = 1.3 * g;
    const on = 2.7 * g;
    const sx = x - dirX * back;
    const sz = z - dirZ * back;
    const ex = aim.x + dirX * on;
    const ez = aim.z + dirZ * on;
    const line = { x: sx, y: y + 0.85 * g, z: sz, tx: ex, ty: h, tz: ez } as const;
    const wide = (0.17 + 0.15 * power) * g;
    kit.path({ ...line, width: wide, tint: color.main, light: FX_COLOR.white, draw: 0.07, tail: 1, ease: 0.5, thinTail: 0.75, thinHead: 0.6, delay: cut, life: 0.7, out: 0.4 });
    kit.path({ ...line, width: wide * 0.5, style: "ray", tint: color.light, light: FX_COLOR.white, glow: 1.5, draw: 0.001, tail: 1, thinTail: 0.4, thinHead: 0.4, delay: hit - 0.02, life: 0.22, out: 0.16 });
    // Vòng tròn đứt đôi, hai nửa trượt theo hai phía của đường kiếm.
    const lean = Math.atan2(dirZ * 0.61, dirX);
    for (const side of [0, 1]) {
      const away = (side ? 1 : -1) * 0.2 * g;
      const along = (side ? -1 : 1) * 0.16 * g;
      kit.arc({ ...ring, x: aim.x - dirZ * away + dirX * along, z: aim.z + dirX * away + dirZ * along, radius: r, from: lean + side * Math.PI - Math.PI + 0.06, sweep: Math.PI - 0.12, width: 0.26 * g, tint: INK_BLUE, draw: 0.001, tail: 1, thinTail: 0.06, thinHead: 0.06, delay: hit, life: 1.15, out: 0.7 });
    }
    const n = count(14);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const px = sx + (ex - sx) * t;
      const pz = sz + (ez - sz) * t;
      const side = i % 2 ? 1 : -1;
      kit.glyph({ shape: i % 3 ? "gold" : "needle", face: i % 3 ? "tumble" : "along", x: px, y: h, z: pz, vx: -dirZ * side * between(0.4, 1.5) + dirX * 0.6, vy: between(0.4, 1.5), vz: dirX * side * between(0.4, 1.5) + dirZ * 0.6, gravity: -2, drag: 0.8, size: (i % 3 ? 0.08 : 0.22) * g, spin: between(3, 7), tint: i % 3 ? color.accent : color.main, light: FX_COLOR.white, delay: hit + t * 0.05, life: 1.2 });
    }
  },
};

/** Vệt đao hình trăng trong mặt phẳng đứng chứa hướng đánh, từ góc `high` xuống góc `low` (0 là nằm ngang về phía đích). */
function chop(kit: FxKit, x: number, y: number, z: number, dirX: number, dirZ: number, radius: number, high: number, low: number, width: number, tint: Color, delay: number, draw: number): void {
  // Trục nằm ngang, vuông góc với hướng đánh. Hai trục của cung trong shader: e1 = trục × ẑ, e2 = e1 × trục.
  const nx = dirZ;
  const nz = -dirX;
  const flat = Math.abs(nz) > 0.99;
  const angle = (phi: number) => {
    const [dx, dy, dz] = [dirX * Math.cos(phi), Math.sin(phi), dirZ * Math.cos(phi)];
    return flat ? Math.atan2(-nz * dy, dx) : Math.atan2((-nz * dx + nx * dz) * Math.sign(nx), -dy * Math.sign(nx));
  };
  const from = angle(high);
  let sweep = angle(low) - from;
  if (sweep > Math.PI) sweep -= TAU;
  if (sweep < -Math.PI) sweep += TAU;
  kit.arc({ x, y, z, nx, ny: 0, nz, radius, from, sweep, width, tint, light: FX_COLOR.white, draw, tail: 0.85, ease: 1.5, thinTail: 0.7, thinHead: 0.12, delay, life: 0.6, out: 0.34 });
}

/**
 * Thẩm Tiểu Lâu, Truy Phong Kiếm: người hóa thành gió, chỉ còn mấy vệt bóng chạy vòng ra sau lưng địch;
 * địch vừa giật mình thì nhát chém từ phía sau đã tới, người lướt xuyên qua hàng quân rồi tan theo gió.
 */
const truyPhongKiem: SignatureFx = {
  impact: 0.58,
  play({ kit, x, y, z, dirX, dirZ, aims, color, power, grow: g, count, between, calm }) {
    const hit = 0.58;
    const aim = aims[0]!;
    const r = Math.min(1.7 * g, Math.max(1.35 * g, aim.radius * 1.15));
    // Vòng qua phía gần người xem để thấy rõ cả đường chạy.
    const ahead = dirX < 0 ? -1 : 1;
    const from = Math.atan2(-dirZ, -dirX);
    const spot = (t: number) => ({ x: aim.x + Math.cos(from - ahead * Math.PI * t) * r, z: aim.z + Math.sin(from - ahead * Math.PI * t) * r });
    const go = 0.24;
    const come = 0.44;
    const size = (0.62 + 0.16 * power) * g;
    const man = { shape: "runner", face: "camera", light: FX_COLOR.white, appear: "none" } as const;
    kit.glyph({ shape: "swirl", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: r * 1.25, wide: -ahead, tint: color.main, light: FOAM, appear: "turn", spin: calm ? 0 : -ahead * 2.2, delay: go, life: 1.3, in: 0.24, out: 0.6 });
    // Ba lớp gió cuốn vòng ra sau lưng.
    for (const [k, tint] of [INK_BLUE, color.main, STREAM].entries()) {
      kit.arc({ x: aim.x, y: aim.y + (0.22 + k * 0.42) * g, z: aim.z, radius: r * (1.14 - k * 0.07), from: from + ahead * 0.25, sweep: -ahead * (Math.PI * 1.12 + k * 0.5), rise: 0.15 * g, width: (0.3 - k * 0.07) * g, style: k === 1 ? "mist" : "ink", tint, light: FOAM, draw: come - go + 0.04, tail: 0.85, ease: 0.8, thinTail: 0.7, thinHead: 0.15, delay: go + k * 0.02, life: 0.62, out: 0.34 });
    }
    // Bóng người nối nhau dọc theo vòng gió.
    const shades = 3;
    for (let i = 0; i < shades; i++) {
      const t = (i + 0.35) / shades;
      const at = spot(t);
      kit.glyph({ ...man, x: at.x, y: aim.y + 0.72 * g, z: at.z + 0.1, size: size * (0.84 + 0.06 * i), wide: ahead * 1.15, tint: STREAM, alpha: 0.3 + 0.1 * i, vanish: "erode", delay: go + (come - go) * t, life: 0.16, out: 0.14 });
    }
    // Hiện ra sau lưng, quay mũi kiếm lại. Địch giờ mới giật mình.
    const back = spot(1);
    const through = { x: aim.x - dirX * 0.55 * r, z: aim.z - dirZ * 0.55 * r } as const;
    kit.glyph({ ...man, x: back.x, y: aim.y + 0.8 * g, z: back.z + 0.1, size, wide: -ahead, tint: color.main, appear: "pop", delay: come - 0.02, life: hit - 0.05 - come + 0.04, in: 0.08, out: 0.001 });
    kit.glyph({ shape: "exclaim", x: aim.x, y: aim.y + 2 * g, z: aim.z + 0.2, size: 0.5 * g, tint: FX_COLOR.red, light: FX_COLOR.gold, delay: come - 0.02, life: 0.2, in: 0.06, out: 0.04, vanish: "shrink" });
    kit.glyph({ ...man, x: back.x, y: aim.y + 0.8 * g, z: back.z + 0.1, move: "fly", tx: through.x, ty: aim.y + 0.75 * g, tz: through.z + 0.35, arrive: 0.13, ease: 0.7, size, wide: -ahead, tint: color.main, delay: hit - 0.05, life: 0.3, out: 0.16 });
    // Nhát chém quét từ sau lưng ra trước mặt.
    const slash = { x: aim.x, y: aim.y + 0.75 * g, z: aim.z + 0.1, nx: 0, ny: 0.79, nz: 0.61, sweep: ahead * (Math.PI + 0.5), from: ahead > 0 ? -0.35 : Math.PI + 0.35, light: FX_COLOR.white, tail: 0.95, thinTail: 0.7, thinHead: 0.25, ease: 0.6 } as const;
    kit.arc({ ...slash, radius: r * 0.95, width: (0.3 + 0.14 * power) * g, tint: color.main, draw: 0.09, delay: hit - 0.05, life: 0.6, out: 0.34 });
    kit.arc({ ...slash, radius: r * 0.74, width: 0.1 * g, tint: color.accent, draw: 0.1, delay: hit - 0.03, life: 0.5, out: 0.3 });
    // Lá thông bị gió cuốn theo.
    const n = count(16);
    for (let i = 0; i < n; i++) {
      kit.glyph({ shape: i % 4 ? "needle" : "bamboo", face: "along", x: aim.x, y: aim.y + between(0.2, 1.4) * g, z: aim.z, move: "orbit", radius: r * between(0.9, 1.15), radiusEnd: r * between(1.2, 1.7), angle: from - ahead * between(0, 2.4), speed: -ahead * between(3, 6) * (calm ? 0.5 : 1), rise: between(0.1, 0.8) * g, size: between(0.16, 0.26) * g, tint: PINE, light: FX_COLOR.jade, delay: go + between(0, 0.2), life: between(0.8, 1.3), out: 0.4 });
    }
    for (let i = 0; i < count(5); i++) kit.particles.puff({ x: x + between(-0.3, 0.3), y: y + 0.1, z: z + between(-0.2, 0.3), vx: -dirX * between(0.3, 1), vy: between(0.2, 0.7), vz: -dirZ * between(0.3, 1), size: between(0.12, 0.2) * g, grow: 2, drag: 2, life: 0.7, tint: FX_COLOR.dust, delay: go });
  },
};

/**
 * Lục Đoạn Thủy, Đoạn Thủy Đao: một dòng suối lớn chảy ngang qua hàng quân địch, đại đao bổ từ trên trời xuống chém đứt dòng suối;
 * hai nửa bật ra hai bên, rồi suối lại nối liền, như lần ông chém đứt con suối thật.
 */
const doanThuyDao: SignatureFx = {
  impact: 0.56,
  play({ kit, dirX, dirZ, aims, color, power, grow: g, count, between, ground, calm }) {
    const hit = 0.56;
    const aim = aims[0]!;
    const long = (3.1 + 0.6 * power) * g;
    const wide = (0.42 + 0.14 * power) * g;
    // Suối vắt ngang đường đao.
    const [rx, rz] = [-dirZ, dirX];
    const bank = (t: number) => ({ x: aim.x + rx * t, y: ground(aim.x + rx * t, aim.z + rz * t) + 0.3 * g, z: aim.z + rz * t });
    const flow = (from: number, to: number, spec: { delay: number; life: number; out: number; draw: number; sway: number; waves?: number; thin?: number }) => {
      const [a, b] = [bank(from), bank(to)];
      const edge = { ...a, tx: b.x, ty: b.y, tz: b.z, waves: 1.5, style: "ink", tail: 1, ease: 0.7, ...spec } as const;
      kit.path({ ...edge, width: wide, tint: STREAM, light: FOAM, thinTail: spec.thin ?? 0.45, thinHead: 0.45 });
      kit.path({ ...edge, y: edge.y + 0.08 * g, ty: edge.ty + 0.08 * g, width: wide * 0.34, style: "mist", tint: color.main, light: FOAM, thinTail: spec.thin ?? 0.5, thinHead: 0.5, delay: spec.delay + 0.03, life: spec.life - 0.03 });
    };
    flow(-long, long, { delay: 0.18, life: hit - 0.18, out: 0.001, draw: 0.24, sway: 0.34 * g });
    for (const side of [-1, 1]) {
      flow(side * (0.62 + 0.25 * power) * g, side * long * 1.12, { delay: hit, life: 0.56, out: 0.12, draw: 0.001, sway: side * 0.3 * g, waves: 0.75, thin: 0.12 });
      // Mép suối dựng lên thành vách nước dọc hai bên nhát chém.
      const gap = side * (0.42 + 0.2 * power) * g;
      const [vx, vz] = [aim.x + rx * gap, aim.z + rz * gap];
      const half = 1.25 * g;
      const tall = (0.34 + 0.14 * power) * g;
      kit.path({ x: vx - dirX * half, y: aim.y + tall * 0.9, z: vz - dirZ * half, tx: vx + dirX * half, ty: aim.y + tall * 0.9, tz: vz + dirZ * half, width: tall, style: "mist", facing: "upright", tint: STREAM, light: FOAM, draw: 0.07, tail: 1, thinTail: 0.35, thinHead: 0.35, delay: hit - 0.01, life: 0.5, out: 0.24 });
    }
    // Suối nối lại.
    flow(-long * 1.05, long * 1.05, { delay: hit + 0.54, life: 0.95, out: 0.5, draw: 0.2, sway: 0.34 * g });
    // Đại đao: giơ thẳng lên trời, dừng một nhịp, bổ xuống.
    const blade = (1.55 + 0.35 * power) * g;
    // Đánh dọc theo hướng nhìn thì chém chéo đi một chút, kẻo lưỡi đao chỉ còn thấy cạnh.
    const lean = (dirX < 0 ? -1 : 1) * Math.max(Math.abs(dirX), 0.75);
    const norm = Math.hypot(lean, dirZ);
    const [cx, cz] = [lean / norm, dirZ / norm];
    const px = aim.x - cx * 1.25 * blade;
    const pz = aim.z - cz * 1.25 * blade;
    const py = aim.y + 0.55 * g;
    const high = 1.85;
    const low = 0.02;
    const draw = 0.15;
    const start = hit - draw;
    const pose = (phi: number, delay: number, life: number, look: { alpha?: number; out: number; appear?: "pop"; vanish?: "fade" | "erode" }) => {
      const [c, s] = [Math.cos(phi), Math.sin(phi)];
      kit.glyph({ shape: "dadao", face: "along", x: px + cx * c * blade, y: py + s * blade, z: pz + cz * c * blade + 0.1, vx: cx * c * 0.01, vy: s * 0.01, vz: cz * c * 0.01, size: blade, wide: dirX < 0 ? -1.15 : 1.15, tint: color.main, light: FX_COLOR.white, appear: "none", vanish: "fade", delay, life, in: 0.1, ...look });
    };
    chop(kit, px, py, pz, cx, cz, blade * 1.6, high, low, 0.46 * g, color.main, start, draw);
    chop(kit, px, py, pz, cx, cz, blade * 1.22, high, low, 0.16 * g, color.accent, start + 0.012, draw);
    pose(high, 0.2, start + (draw - 0.03) * (1 / (calm ? 3 : 6)) ** (1 / 1.5) - 0.19, { out: 0.001, appear: "pop" });
    // Mỗi lúc chỉ một lưỡi đao, nối nhau theo vệt trăng.
    const poses = calm ? 3 : 6;
    const when = (i: number) => start + (draw - 0.03) * (i / poses) ** (1 / 1.5);
    for (let i = 1; i < poses; i++) pose(high + ((low - high) * i) / poses, when(i), when(i + 1) - when(i) + 0.012, { out: 0.001 });
    pose(low, hit - 0.03, 0.5, { out: 0.2, vanish: "erode" });
    const n = count(16);
    for (let i = 0; i < n; i++) {
      const t = between(-1.4, 1.6) * g;
      const side = i % 2 ? 1 : -1;
      const out = between(1, 2.6) * g;
      kit.glyph({ shape: "drop", x: aim.x + dirX * t, y: aim.y + 0.3 * g, z: aim.z + dirZ * t, vx: -dirZ * side * out, vy: between(2.4, 4.8), vz: dirX * side * out, gravity: -8.5, floor: aim.y + 0.05, size: between(0.08, 0.16) * g, tint: STREAM, light: FOAM, delay: hit + between(0, 0.06), life: between(0.7, 1), out: 0.2, vanish: "shrink" });
    }
  },
};

/**
 * Cố Kiếm Nô, Bách Kiếm Tề Minh: tám thanh kiếm lớn xòe thành vòng sau lưng rồi cùng vút lên trời;
 * mỗi đạo địch trước mặt lãnh một thanh khổng lồ cắm thẳng xuống, kiếm nhỏ dựng quanh như rừng, rồi tất cả cùng ngân.
 */
const bachKiemTeMinh: SignatureFx = {
  impact: 0.6,
  stagger: 0.09,
  play({ kit, x, y, z, dirX, aims, color, power, grow: g, count, between, ground, rand, calm }) {
    const hit = 0.6;
    const cy = y + 1.15 * g;
    const wheel = 8;
    for (let i = 0; i < wheel; i++) {
      const a = (i / wheel) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const spread = 1.28 * g;
      const at = { x: x + s * spread, y: cy + c * spread * UP_Y, z: z + c * spread * UP_Z } as const;
      const look = { shape: "sword", size: 0.9 * g, wide: 1.15, tint: color.main, light: FX_COLOR.white } as const;
      const born = 0.16 + i * 0.014;
      kit.glyph({ ...look, angle: a, x: x + s * 0.3 * g, y: cy + c * 0.3 * g * UP_Y, z: z + c * 0.3 * g * UP_Z, move: "fly", tx: at.x, ty: at.y, tz: at.z, arrive: 0.1, ease: 0.6, delay: born, life: 0.42 - born, in: 0.08, out: 0.001 });
      // Cùng vút lên.
      kit.glyph({ ...look, face: "along", ...at, move: "fly", tx: at.x + s * 0.4, ty: at.y + 7 * g, tz: at.z, arrive: 0.2, ease: 1.6, appear: "none", delay: 0.41, life: 0.2, out: 0.06, vanish: "fade" });
    }
    kit.arc({ x, y: cy, z, nx: 0, ny: 0.79, nz: 0.61, radius: 2.2 * g, from: -Math.PI / 2, sweep: TAU, width: 0.1 * g, style: "ink", tint: color.accent, light: color.light, draw: 0.16, tail: 1, delay: 0.24, life: 0.45, out: 0.22 });
    for (const [k, aim] of aims.entries()) {
      const at = hit + k * 0.09;
      const size = (1.5 + 0.4 * power) * g;
      const drop = { move: "fly", ease: 1.8, light: FX_COLOR.white, tint: color.main, appear: "none", shape: "sword", face: "along" } as const;
      // Rừng kiếm nhỏ sau lưng trước, thanh chính giữa, rồi kiếm nhỏ phía trước.
      // Chừa phía có chủ tướng mình, kẻo kiếm cắm ngay trước mặt.
      const toward = Math.atan2(aim.z - z, aim.x - x);
      const ring = Array.from({ length: 5 }, (_, i) => toward + (i - 2) * 0.95 + (rand() - 0.5) * 0.3).sort((a, b) => Math.sin(a) - Math.sin(b));
      const r = Math.max(1.05 * g, aim.radius);
      const plant = (a: number, i: number) => {
        const [qx, qz] = [aim.x + Math.cos(a) * r * 1.15, aim.z + Math.sin(a) * r];
        const small = between(0.7, 0.86) * g;
        const gy = ground(qx, qz);
        kit.glyph({ ...drop, x: qx + Math.cos(a) * 0.5 * g, y: gy + 4.5 * g, z: qz, tx: qx, ty: gy + small * 0.72, tz: qz, arrive: 0.14, size: small, delay: at - 0.1 + i * 0.018, life: 1.5, out: 0.45 });
        kit.particles.puff({ x: qx, y: gy + 0.06, z: qz, vx: Math.cos(a), vy: 0.4, vz: Math.sin(a), size: 0.1 * g, grow: 2, drag: 2.4, life: 0.7, tint: FX_COLOR.dust, delay: at + 0.04 + i * 0.018 });
      };
      ring.slice(0, 3).forEach((a, i) => plant(a, i * 2));
      const sky = { x: aim.x - dirX * 0.25 * g, z: aim.z } as const;
      kit.glyph({ ...drop, ...sky, y: aim.y + 7 * g, tx: aim.x, ty: aim.y + size * 0.62, tz: aim.z + 0.15, arrive: 0.16, size, wide: 1.3, delay: at - 0.16, life: 1.7, out: 0.5 });
      kit.path({ ...sky, y: aim.y + 6 * g, tx: aim.x, ty: aim.y + 0.2 * g, tz: aim.z + 0.1, width: 0.34 * g, tint: color.main, light: FX_COLOR.white, draw: 0.14, ease: 1.8, tail: 0.8, thinHead: 0.08, delay: at - 0.14, life: 0.42, out: 0.24 });
      ring.slice(3).forEach((a, i) => plant(a, i * 2 + 1));
      kit.glyph({ shape: "crack", face: "ground", x: aim.x, y: aim.y + 0.05, z: aim.z, size: 1.9 * g, angle: toward, tint: FX_COLOR.ink, light: color.light, appear: "spread", delay: at, life: 1.7, in: 0.12, out: 0.8 });
      // Cùng ngân: vòng tiếng lan ra từ lưỡi kiếm.
      for (let i = 0; i < 2; i++) {
        kit.glyph({ shape: "ripple", face: "ground", x: aim.x, y: aim.y + 0.06, z: aim.z, size: 1.1 * g, grow: 2.3, tint: i ? color.accent : color.main, light: color.light, appear: "fade", delay: at + 0.05 + i * 0.22, life: 1, in: 0.06, out: 0.6 });
        for (const side of [0, Math.PI]) {
          kit.arc({ x: aim.x, y: aim.y + 0.95 * g, z: aim.z, nx: 0, ny: 0.79, nz: 0.61, radius: (0.75 + i * 0.35) * g, from: side - 0.5, sweep: 1, width: 0.09 * g, style: "ink", tint: color.accent, light: color.light, draw: 0.08, tail: 1, thinTail: 0.5, thinHead: 0.5, delay: at + 0.1 + i * 0.12, life: calm ? 0.8 : 0.5, out: 0.26 });
        }
      }
    }
    const n = count(8);
    for (let i = 0; i < n; i++) kit.glyph({ shape: "gold", face: "tumble", x: x + between(-1.2, 1.2) * g, y: cy + between(-0.5, 1) * g, z, vx: between(-0.4, 0.4), vy: between(1.5, 3.5), vz: 0, drag: 1.5, size: 0.08 * g, spin: between(3, 7), tint: color.accent, light: FX_COLOR.white, delay: 0.42, life: 0.9 });
  },
};

export const hoaSon: Partial<Record<HeroId, SignatureFx>> = { tham_tieu_lau: truyPhongKiem, luc_doan_thuy: doanThuyDao, co_kiem_no: bachKiemTeMinh, tham_truong_phong: motKiemHoiTam };
