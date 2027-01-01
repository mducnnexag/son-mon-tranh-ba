import type { SectId } from "@smtb/config";
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, IcosahedronGeometry, type IUniform } from "three";
import { quad } from "../common/batches.ts";
import { shared } from "../common/materials.ts";
import { HOE, INK, PAPER, SON } from "../common/palette.ts";
import type { Particles } from "../common/particles.ts";
import { type GlyphId, glyphTexture, rectOf } from "./glyphs.ts";
import { FxPool } from "./pool.ts";
import { glyphMaterial, SHELL_LAYOUT, shellMaterial, solidMaterial, SPRITE_LAYOUT, STROKE_LAYOUT, strokeMaterial } from "./shaders.ts";

/**
 * Bộ khối dựng hiệu ứng. Mỗi khối một lượt vẽ dù có bao nhiêu bản; mọi chuyển động tính trong shader từ lúc sinh ra.
 * Gọi một lần lúc tung chiêu, dùng `delay` để xếp lịch; không phải cập nhật gì ở các khung hình sau.
 * Đơn vị dài là ô bản đồ (một đạo quân rộng chừng 2 ô, người cao chừng 0,5), thời gian là giây, góc là radian.
 */

// ───────────── Cách tả một khối ─────────────

export type Timing = {
  /** Chờ bao lâu mới hiện. */
  delay?: number;
  life: number;
  /** Thời gian hiện ra và tan đi, nằm trong `life`. */
  in?: number;
  out?: number;
};
export type Paint = {
  tint: Color;
  /** Màu phần sáng, mặc định là giấy điệp. */
  light?: Color;
  /** 0: sáng tối theo cảnh. 1: tự sáng, đêm vẫn rõ (mặc định). Tới 2: cộng thêm ánh sáng, chỉ dùng cho chớp và tia. */
  glow?: number;
  alpha?: number;
};

const MOVE = { drift: 0, fly: 1, orbit: 2 } as const;
const FACE = { camera: 0, along: 1, ground: 2, wall: 3, tumble: 4, stand: 5 } as const;
const APPEAR = { pop: 0, fade: 1, spread: 2, turn: 3, wipe: 4, stamp: 5, none: 6 } as const;
const VANISH = { erode: 0, shrink: 1, fade: 2, burn: 3, wipe: 4 } as const;

export type Motion = {
  x: number;
  y: number;
  z: number;
  /**
   * `drift` (mặc định): bay theo vận tốc `vx, vy, vz`, chịu `gravity` và `drag`, không rơi quá `floor`.
   * `fly`: bay tới `tx, ty, tz` trong `arrive` giây, vồng lên `arch`, tới nơi thì cắm lại đó.
   * `orbit`: chạy vòng quanh điểm đầu, bán kính `radius` → `radiusEnd`, `speed` radian mỗi giây, từ góc `angle`, lên cao `rise`.
   */
  move?: keyof typeof MOVE;
  vx?: number;
  vy?: number;
  vz?: number;
  gravity?: number;
  drag?: number;
  floor?: number;
  tx?: number;
  ty?: number;
  tz?: number;
  arch?: number;
  arrive?: number;
  /** Mũ của đường bay: 1 đều, 2 nhanh dần, 0,5 chậm dần. */
  ease?: number;
  radius?: number;
  radiusEnd?: number;
  speed?: number;
  rise?: number;
  /** Góc đầu và tốc độ xoay. */
  angle?: number;
  spin?: number;
};
export type GlyphSpec = Motion &
  Timing &
  Paint & {
    shape: GlyphId;
    /** Nửa chiều cao, tính bằng ô. Bề ngang theo đúng hình, nhân thêm `wide`. */
    size: number;
    wide?: number;
    /** Cỡ lúc hết đời so với lúc đầu. */
    grow?: number;
    /**
     * `camera`: quay về người xem. `along`: mũi hướng theo đường bay (kiếm, tên, kim). `ground`: nằm trên đất, `angle` 0 là đầu hình chỉ về -z.
     * `wall`: dựng đứng, mặt quay theo `angle`. `tumble`: lộn nhào. `stand`: đứng thẳng, chân ở điểm neo.
     */
    face?: keyof typeof FACE;
    /** `pop`: nảy ra. `spread`: lan từ tâm. `turn`: vẽ vòng theo kim đồng hồ. `wipe`: từ dưới lên. `stamp`: đóng dấu từ to về nhỏ. */
    appear?: keyof typeof APPEAR;
    /** `erode`: mực bong dần (mặc định). `burn`: cháy mép. `wipe`: mất từ dưới lên. */
    vanish?: keyof typeof VANISH;
  };
const SOLID = { shard: 0, pillar: 1, rock: 2 } as const;
export type SolidSpec = Motion &
  Timing &
  Paint & {
    /** `shard`: mảnh thoi dài theo hướng bay. `pillar`: trụ sáu cạnh, gốc ở chân. `rock`: đá. */
    shape: keyof typeof SOLID;
    /** Nửa chiều dài của `shard`, chiều cao của `pillar`, bán kính của `rock`. */
    size: number;
    /** Bề dày so với chiều dài. */
    wide?: number;
    grow?: number;
    face?: "along" | "up" | "tumble";
    appear?: "pop" | "wipe" | "none";
    vanish?: "erode" | "shrink";
  };

const STROKE = { blade: 0, ink: 1, silk: 2, fire: 3, ray: 4, mist: 5, chain: 6 } as const;
type StrokeLook = Paint & {
  delay?: number;
  life: number;
  out?: number;
  /** Nửa bề rộng chỗ to nhất. */
  width: number;
  /** `blade`: kiếm quang. `ink`: nét cọ. `silk`: lụa. `fire`: lửa. `ray`: tia sáng. `mist`: khói, sương. `chain`: xích. */
  style?: keyof typeof STROKE;
  /** Đầu dải chạy hết đường trong chừng này giây. */
  draw?: number;
  /** Đuôi dài bằng phần nào của đường. Từ 1 trở lên: cả dải ở lại tới hết đời. */
  tail?: number;
  ease?: number;
  /** Phần thuôn ở đuôi và ở đầu, 0–1 chiều dài. */
  thinTail?: number;
  thinHead?: number;
  /** `camera`: luôn bẹt về người xem. `plane`: nằm trong mặt phẳng của cung. `upright`: dựng đứng như bức tường. */
  facing?: "camera" | "plane" | "upright";
};
/** Cung tròn hoặc xoắn ốc quanh trục (`nx, ny, nz`), mặc định nằm ngang. Góc 0 chỉ về +x, góc dương quay về +z. */
export type ArcSpec = StrokeLook & { x: number; y: number; z: number; radius: number; radiusEnd?: number; from: number; sweep: number; rise?: number; nx?: number; ny?: number; nz?: number };
/** Đường từ A tới B, vồng lên `arch`, uốn lượn `sway` ô chừng `waves` nhịp. */
export type PathSpec = StrokeLook & { x: number; y: number; z: number; tx: number; ty: number; tz: number; arch?: number; sway?: number; waves?: number; phase?: number };

const SHELL = { bell: 0, dome: 1, wave: 2, column: 3, vortex: 4, lotus: 5 } as const;
export type ShellSpec = Timing &
  Paint & {
    /** `bell`: chuông. `dome`: vòm mai rùa. `wave`: vòng sóng lan. `column`: cột nét cọ. `vortex`: lốc. `lotus`: đài sen nở. */
    shape: keyof typeof SHELL;
    x: number;
    y: number;
    z: number;
    /** Cỡ lúc đã nở hết. */
    radius: number;
    height: number;
    /** Bán kính lúc đầu so với `radius`, và chiều cao lúc cuối so với `height`, đổi trong `growFor` giây. */
    from?: number;
    heightEnd?: number;
    growFor?: number;
    twist?: number;
    spin?: number;
  };

// ───────────── Màu ─────────────

/** Màu của từng phái khi ra chiêu: chính, sáng, và sắc nhấn. Sáng hơn màu áo để nổi trên cỏ, rừng, tuyết và đêm. */
export const SECT_FX: Record<SectId, { main: Color; light: Color; accent: Color }> = {
  thieu_lam: { main: new Color("#f0a91e"), light: new Color("#fff0b8"), accent: new Color("#c9442b") },
  vo_dang: { main: new Color("#5fb3c9"), light: new Color("#eefaf8"), accent: new Color("#2a3b4d") },
  nga_mi: { main: new Color("#ee7f9d"), light: new Color("#fff1ee"), accent: new Color("#5fae86") },
  hoa_son: { main: new Color("#3a78d0"), light: new Color("#f3f8ff"), accent: new Color("#e0a32e") },
  cai_bang: { main: new Color("#a8ad36"), light: new Color("#fbf6c8"), accent: new Color("#8a5a2c") },
  duong_mon: { main: new Color("#8f5fd0"), light: new Color("#efe2ff"), accent: new Color("#6fd08c") },
  minh_giao: { main: new Color("#dd3a22"), light: new Color("#ffd28a"), accent: new Color("#2a2320") },
  mac_gia: { main: new Color("#cf8238"), light: new Color("#ffe6b0"), accent: new Color("#4d8f86") },
};
export const FX_COLOR = {
  paper: PAPER,
  ink: INK,
  red: SON,
  gold: HOE,
  steel: new Color("#cfe3f2"),
  dust: new Color("#dcc598"),
  earth: new Color("#8a6a48"),
  jade: new Color("#4fb583"),
  blood: new Color("#d8281a"),
  poison: new Color("#7fc24a"),
  ice: new Color("#a5dcf0"),
  ember: new Color("#ff8a2a"),
  white: new Color("#ffffff"),
} as const;

const SOIL = new Color("#6b4c30");

// ───────────── Hình cơ sở ─────────────

const STRIP = 30;
function strip(): BufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= STRIP; i++) {
    points.push(i / STRIP, -1, 0, i / STRIP, 1, 0);
    if (i < STRIP) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index);
  return geometry;
}
function tube(around: number, up: number): BufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) points.push(i / around, j / up, 0);
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i;
      index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index);
  return geometry;
}
/** Mảnh thoi, trụ và đá gộp vào một hình; `aPart` cho biết đỉnh nào thuộc khối nào. Trục dài là z. */
function solids(): BufferGeometry {
  const v = [[0, 0, 1], [0.5, 0, -0.25], [0, 0.34, -0.1], [-0.5, 0, -0.25], [0, -0.34, -0.1], [0, 0, -1]] as const;
  const faces = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]] as const;
  const shard = new BufferGeometry();
  shard.setAttribute("position", new BufferAttribute(new Float32Array(faces.flat().flatMap((i) => v[i]!)), 3));
  // Trụ hơi thót trên, gốc ở chân, dựng theo trục z.
  const pillar = new CylinderGeometry(0.82, 1, 1, 6, 1, false).toNonIndexed().translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const rock = new IcosahedronGeometry(1, 0);
  const parts = [shard, pillar, rock];
  const position: number[] = [];
  const normal: number[] = [];
  const part: number[] = [];
  parts.forEach((geometry, i) => {
    geometry.computeVertexNormals();
    position.push(...geometry.getAttribute("position").array);
    normal.push(...geometry.getAttribute("normal").array);
    for (let k = 0; k < geometry.getAttribute("position").count; k++) part.push(i);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1));
  return geometry;
}

// ───────────── Bộ khối ─────────────

/** Số bản sống cùng lúc của mỗi khối. Đầy thì bản cũ nhất nhường chỗ. */
const ROOM = { glyphs: 900, marks: 260, solids: 260, strokes: 420, shells: 64 } as const;
const LIVE = { glyphs: 240, marks: 64, solids: 1, strokes: 64, shells: 32 } as const;

export class FxKit {
  readonly particles: Particles;
  /** Bật trong lúc vẽ những thứ bám theo đạo đứng yên: chúng không giữ cho bản đồ phải vẽ hết tốc độ. */
  still = false;
  #glyphs: FxPool;
  #marks: FxPool;
  #solids: FxPool;
  #strokes: FxPool;
  #shells: FxPool;
  #atlas: IUniform<CanvasTexture>;

  constructor(parent: { add(...objects: object[]): unknown }, particles: Particles, atlasScale = 1) {
    this.particles = particles;
    this.#atlas = { value: glyphTexture(atlasScale) };
    this.#glyphs = new FxPool(quad(), SPRITE_LAYOUT, glyphMaterial(this.#atlas, false), ROOM.glyphs, LIVE.glyphs);
    this.#marks = new FxPool(quad(), SPRITE_LAYOUT, glyphMaterial(this.#atlas, true), ROOM.marks, LIVE.marks);
    this.#solids = new FxPool(solids(), SPRITE_LAYOUT, solidMaterial(), ROOM.solids, LIVE.solids);
    this.#strokes = new FxPool(strip(), STROKE_LAYOUT, strokeMaterial(), ROOM.strokes, LIVE.strokes);
    this.#shells = new FxPool(tube(36, 6), SHELL_LAYOUT, shellMaterial(), ROOM.shells, LIVE.shells);
    this.#marks.mesh.renderOrder = -1.5;
    this.#shells.mesh.renderOrder = 6;
    this.#strokes.mesh.renderOrder = 7;
    this.#glyphs.mesh.renderOrder = 8;
    for (const pool of this.#pools) parent.add(pool.mesh);
  }

  get #pools(): FxPool[] {
    return [this.#glyphs, this.#marks, this.#solids, this.#strokes, this.#shells];
  }

  /** Số bản đang vẽ của từng khối, để đo. */
  get counts(): number[] {
    return this.#pools.map((pool) => pool.drawn);
  }

  /** Giây trên đồng hồ của cảnh. Đồng hồ này chậm lại khi dừng hình. */
  get now(): number {
    return shared.uTime.value;
  }

  /** Mảnh giấy cắt: vũ khí, hoa lá, dấu hiệu. `face: "ground"` thì nằm trên mặt đất, dưới chân mọi người. */
  glyph(g: GlyphSpec): void {
    const pool = g.face === "ground" ? this.#marks : this.#glyphs;
    const birth = this.now + (g.delay ?? 0);
    this.#sprite(pool.data, pool.slot(birth, g.life), g, birth, FACE[g.face ?? "camera"], APPEAR[g.appear ?? "pop"], VANISH[g.vanish ?? "erode"]);
    const { u, v, w, h, wide } = rectOf(g.shape);
    const o = this.#at;
    pool.data[o + 13] = wide * (g.wide ?? 1);
    // Đất vỡ luôn màu đất, không đen như mực.
    if (g.shape === "crack" && g.tint === FX_COLOR.ink) SOIL.toArray(pool.data, o + 16);
    pool.data[o + 24] = u;
    pool.data[o + 25] = v;
    pool.data[o + 26] = w;
    pool.data[o + 27] = h;
  }

  /** Khối đặc có sáng tối: kiếm khí, gai đất, trụ, đá. */
  solid(s: SolidSpec): void {
    const pool = this.#solids;
    const birth = this.now + (s.delay ?? 0);
    const face = s.face ?? (s.shape === "shard" ? "along" : s.shape === "rock" ? "tumble" : "up");
    this.#sprite(pool.data, pool.slot(birth, s.life), s, birth, face === "along" ? 1 : face === "tumble" ? 4 : 0, APPEAR[s.appear ?? "pop"], VANISH[s.vanish ?? "erode"]);
    pool.data[this.#at + 13] = s.wide ?? 1;
    pool.data[this.#at + 24] = SOLID[s.shape];
  }

  #at = 0;
  #sprite(data: Float32Array, o: number, s: Motion & Timing & Paint & { size: number; grow?: number }, birth: number, face: number, appear: number, vanish: number): void {
    this.#at = o;
    const move = MOVE[s.move ?? "drift"];
    data[o] = s.x;
    data[o + 1] = s.y;
    data[o + 2] = s.z;
    data[o + 3] = move;
    if (move === 0) {
      data[o + 4] = s.vx ?? 0;
      data[o + 5] = s.vy ?? 0;
      data[o + 6] = s.vz ?? 0;
      data[o + 7] = s.gravity ?? 0;
      data[o + 8] = s.drag ?? 0;
      data[o + 9] = s.floor ?? -99;
    } else if (move === 1) {
      data[o + 4] = s.tx ?? s.x;
      data[o + 5] = s.ty ?? s.y;
      data[o + 6] = s.tz ?? s.z;
      data[o + 7] = s.arch ?? 0;
      data[o + 8] = s.arrive ?? s.life;
      data[o + 9] = s.ease ?? 1;
    } else {
      data[o + 4] = s.radius ?? 1;
      data[o + 5] = s.radiusEnd ?? s.radius ?? 1;
      data[o + 6] = s.rise ?? 0;
      data[o + 7] = 0;
      data[o + 8] = s.speed ?? 1;
      data[o + 9] = 0;
    }
    data[o + 10] = s.spin ?? 0;
    data[o + 11] = s.angle ?? 0;
    data[o + 12] = s.size;
    data[o + 14] = s.grow ?? 1;
    data[o + 15] = face;
    this.#paint(data, o + 16, s);
    data[o + 28] = birth;
    data[o + 29] = s.life;
    data[o + 30] = s.in ?? Math.min(0.16, s.life * 0.25);
    data[o + 31] = s.out ?? s.life * 0.35;
    data[o + 32] = appear;
    data[o + 33] = vanish;
  }

  #paint(data: Float32Array, o: number, p: Paint): void {
    const light = p.light ?? PAPER;
    data[o] = p.tint.r;
    data[o + 1] = p.tint.g;
    data[o + 2] = p.tint.b;
    data[o + 3] = p.glow ?? 1;
    data[o + 4] = light.r;
    data[o + 5] = light.g;
    data[o + 6] = light.b;
    data[o + 7] = p.alpha ?? 1;
  }

  /** Dải theo cung tròn: vệt chém, vòng xoáy, lụa quấn. */
  arc(s: ArcSpec): void {
    const o = this.#stroke(s);
    const { data } = this.#strokes;
    data[o] = s.x;
    data[o + 1] = s.y;
    data[o + 2] = s.z;
    data[o + 3] = 0;
    const flat = s.nx === undefined && s.nz === undefined;
    data[o + 4] = s.nx ?? 0;
    data[o + 5] = s.ny ?? (flat ? 1 : 0);
    data[o + 6] = s.nz ?? 0;
    data[o + 7] = s.radius;
    data[o + 8] = s.from;
    data[o + 9] = s.sweep;
    data[o + 10] = s.rise ?? 0;
    data[o + 11] = s.radiusEnd ?? s.radius;
  }

  /** Dải từ A tới B: đuôi vật bay, tia, xích, dải lụa, khói. */
  path(s: PathSpec): void {
    const o = this.#stroke(s);
    const { data } = this.#strokes;
    data[o] = s.x;
    data[o + 1] = s.y;
    data[o + 2] = s.z;
    data[o + 3] = 1;
    data[o + 4] = s.tx;
    data[o + 5] = s.ty;
    data[o + 6] = s.tz;
    data[o + 7] = s.arch ?? 0;
    data[o + 8] = s.sway ?? 0;
    data[o + 9] = s.waves ?? 1;
    data[o + 10] = s.phase ?? 0;
    data[o + 11] = 0;
  }

  #stroke(s: StrokeLook): number {
    const birth = this.now + (s.delay ?? 0);
    const o = this.#strokes.slot(birth, s.life);
    const { data } = this.#strokes;
    data[o + 12] = s.width;
    data[o + 13] = STROKE[s.style ?? "blade"] + (s.facing === "plane" ? 10 : s.facing === "upright" ? 20 : 0);
    data[o + 14] = s.thinTail ?? 0.7;
    data[o + 15] = s.thinHead ?? 0.25;
    this.#paint(data, o + 16, s);
    data[o + 24] = birth;
    data[o + 25] = s.life;
    data[o + 26] = s.draw ?? 0.16;
    data[o + 27] = s.out ?? s.life * 0.5;
    data[o + 28] = s.tail ?? 1;
    data[o + 29] = s.ease ?? 0.6;
    return o;
  }

  /** Vỏ tròn xoay quanh trục đứng. */
  shell(s: ShellSpec): void {
    const birth = this.now + (s.delay ?? 0);
    const o = this.#shells.slot(birth, s.life);
    const { data } = this.#shells;
    data[o] = s.x;
    data[o + 1] = s.y;
    data[o + 2] = s.z;
    data[o + 3] = SHELL[s.shape];
    data[o + 4] = s.radius;
    data[o + 5] = s.height;
    data[o + 6] = s.twist ?? 0;
    data[o + 7] = s.spin ?? 0;
    data[o + 8] = s.from ?? (s.shape === "wave" ? 0.15 : 1);
    data[o + 9] = s.heightEnd ?? (s.shape === "wave" ? 0.35 : 1);
    data[o + 10] = s.growFor ?? (s.shape === "wave" ? s.life : 0.3);
    data[o + 11] = 0;
    this.#paint(data, o + 12, s);
    data[o + 20] = birth;
    data[o + 21] = s.life;
    data[o + 22] = s.in ?? 0.2;
    data[o + 23] = s.out ?? s.life * 0.4;
  }

  // ───────────── Bản sống một khung hình ─────────────

  /**
   * Mảnh giấy vẽ lại mỗi khung hình, dùng cho thứ bám theo đạo quân. Không cấp phát bộ nhớ.
   * `face`: 0 quay về người xem, 2 nằm trên đất, 5 đứng thẳng.
   */
  liveGlyph(shape: GlyphId, x: number, y: number, z: number, size: number, tint: Color, light: Color, alpha: number, angle: number, face: 0 | 2 | 5): void {
    const pool = face === 2 ? this.#marks : this.#glyphs;
    const o = pool.liveSlot(this.still);
    if (o < 0) return;
    const { data } = pool;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data.fill(0, o + 3, o + 9);
    data[o + 9] = -99;
    data[o + 10] = 0;
    data[o + 11] = angle;
    data[o + 12] = size;
    data[o + 14] = 1;
    data[o + 15] = face;
    this.#livePaint(data, o + 16, tint, light, alpha);
    const { u, v, w, h, wide } = rectOf(shape);
    data[o + 13] = wide;
    data[o + 24] = u;
    data[o + 25] = v;
    data[o + 26] = w;
    data[o + 27] = h;
    this.#liveLife(data, o + 28);
    data[o + 32] = APPEAR.none;
    data[o + 33] = VANISH.fade;
  }

  liveShell(shape: keyof typeof SHELL, x: number, y: number, z: number, radius: number, height: number, spin: number, tint: Color, light: Color, alpha: number): void {
    const o = this.#shells.liveSlot(this.still);
    if (o < 0) return;
    const { data } = this.#shells;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = SHELL[shape];
    data[o + 4] = radius;
    data[o + 5] = height;
    data[o + 6] = spin;
    data[o + 7] = 0;
    data[o + 8] = data[o + 9] = 1;
    data[o + 10] = data[o + 11] = 0;
    this.#livePaint(data, o + 12, tint, light, alpha);
    this.#liveLife(data, o + 20);
  }

  /** Cung sống một khung hình, nằm ngang quanh (x, y, z). */
  liveArc(style: keyof typeof STROKE, x: number, y: number, z: number, radius: number, from: number, sweep: number, rise: number, width: number, tint: Color, light: Color, alpha: number): void {
    const o = this.#strokes.liveSlot(this.still);
    if (o < 0) return;
    const { data } = this.#strokes;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = data[o + 4] = data[o + 6] = 0;
    data[o + 5] = 1;
    data[o + 7] = data[o + 11] = radius;
    data[o + 8] = from;
    data[o + 9] = sweep;
    data[o + 10] = rise;
    data[o + 12] = width;
    data[o + 13] = STROKE[style];
    data[o + 14] = data[o + 15] = 0.3;
    this.#livePaint(data, o + 16, tint, light, alpha);
    this.#liveLife(data, o + 24);
    data[o + 28] = 1;
    data[o + 29] = 1;
  }

  #livePaint(data: Float32Array, o: number, tint: Color, light: Color, alpha: number): void {
    data[o] = tint.r;
    data[o + 1] = tint.g;
    data[o + 2] = tint.b;
    data[o + 3] = 1;
    data[o + 4] = light.r;
    data[o + 5] = light.g;
    data[o + 6] = light.b;
    data[o + 7] = alpha;
  }
  /** Không đặt bằng giờ hiện tại: nhiễu lấy hạt giống từ lúc sinh, đổi mỗi khung hình thì hình sẽ rung. */
  #liveLife(data: Float32Array, o: number): void {
    data[o] = 0;
    data[o + 1] = 1e6;
    data[o + 2] = data[o + 3] = 0;
  }

  // ───────────── Vòng đời ─────────────

  /** Gọi cuối mỗi khung hình. Trả về `true` khi còn thứ đang chạy. */
  flush(): boolean {
    let active = this.#glyphs.flush();
    active = this.#marks.flush() || active;
    active = this.#solids.flush() || active;
    active = this.#strokes.flush() || active;
    return this.#shells.flush() || active;
  }

  clear(): void {
    for (const pool of this.#pools) pool.clear();
  }

  dispose(): void {
    for (const pool of this.#pools) pool.dispose();
    this.#atlas.value.dispose();
  }
}
