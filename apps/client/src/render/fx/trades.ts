import { type HeroId, auraRadius, heroes as heroSpecs } from "@smtb/config";
import type { ArmyView, MapObject } from "@smtb/protocol";
import { heroes as heroText } from "@smtb/text";
import { Color } from "three";
import { armies, me, objects } from "../../state/game.ts";
import { clamp, hashText, lerp } from "../common/noise.ts";
import { HOE, PAPER } from "../common/palette.ts";
import { armyRelation } from "../map/relations.ts";
import { type Frame, inRect } from "../map/view-frame.ts";
import { type Ctx, raised, type Unit } from "./context.ts";
import type { GlyphId } from "./glyphs.ts";
import { FX_COLOR, SECT_FX } from "./kit.ts";

/**
 * Nghề riêng: tuyệt kỹ luôn hiệu lực thì không có lúc ra chiêu, nên hình của nó hiện đúng lúc nó đang giúp thật:
 * đang gặt, đang chở về, đang đánh sơn tặc. Con dấu nhỏ cạnh chủ tướng đọc được cả khi nhìn xa, hình quanh người chỉ vẽ khi nhìn gần.
 * Vẽ lại mỗi khung hình nên không được cấp phát gì trong các hàm `draw`.
 */
type Scene = {
  ctx: Ctx;
  /** Chân chủ tướng. */
  x: number;
  y: number;
  z: number;
  /** Hướng trước mặt và hướng bên phải, dài 1. */
  aheadX: number;
  aheadZ: number;
  sideX: number;
  sideZ: number;
  g: number;
  time: number;
  main: Color;
  light: Color;
  unit: Unit | null;
  foe: Unit | null;
};
type Trade = {
  /** Hình trên con dấu. */
  icon: GlyphId;
  ink: Color;
  /** Nghề này có đang giúp đạo quân không. */
  works(army: ArmyView, foe: Unit | null): boolean;
  /** Có hiệu lực cả khi chỉ làm phó tướng. */
  deputy?: true;
  /** Hình vẽ gần đã có vật treo trên đầu rồi, khỏi đóng thêm con dấu. */
  topped?: true;
  draw(s: Scene): void;
};

const TAU = Math.PI * 2;
const SIDES = [-1, 1] as const;
const LEAF = new Color("#6f9a4a");
const WATER = new Color("#5d9fc0");
const DUSK = new Color("#4b3f63");
const IRON = new Color("#54657a");
const SILK = new Color("#d98aa6");
const GOLD = new Color("#d08a1c");
const GOLD_LIGHT = new Color("#ffc94a");
const SEAL_PAPER = new Color("#fdf5df");
/** 0 → 1 → 0, tròn hai đầu. */
const arch = (t: number): number => Math.sin(clamp(t, 0, 1) * Math.PI);
/** Phần lẻ của nhịp, lệch nhau theo `i`. */
const beat = (time: number, pace: number, i = 0, of = 1): number => (((time * pace + i / of) % 1) + 1) % 1;

const nodes = new WeakMap<ArmyView, MapObject | null>();
/** Mỏ mà đạo này đang đứng đào. Tin mới về đạo quân là một đối tượng mới, nên chỉ tìm một lần cho mỗi tin. */
function resourceOf(army: ArmyView): string | null {
  if (army.state !== "gather") return null;
  let node = nodes.get(army);
  if (node === undefined) {
    const [x, y] = army.path[0]!;
    node = null;
    for (const object of objects.values()) if (object.kind === "node" && object.x === Math.round(x) && object.y === Math.round(y)) node = object;
    nodes.set(army, node);
  }
  return node?.kind === "node" ? node.resource : null;
}
/** Đang chở của về. Của người khác thì không biết chắc, trừ đạo đi thu thập. */
const laden = ({ state, mode, own }: ArmyView): boolean =>
  state === "return" && (own ? own.cargo.food + own.cargo.wood + own.cargo.iron + own.cargo.silver >= 1 : mode === "gather");
const raiding = ({ mode }: ArmyView): boolean => mode === "attack" || mode === "rally";

/** Vật nhỏ nảy ra từ người rồi rơi về phía sau: nước sánh khỏi thùng, tiền rơi khỏi bao. */
function spill(s: Scene, shape: GlyphId, count: number, tint: Color, light: Color, size: number, spin: number): void {
  const { ctx, x, y, z, g, time } = s;
  for (let i = 0; i < count; i++) {
    const t = beat(time, 1.15, i, count);
    const side = (i % 2 ? 1 : -1) * (0.28 + 0.22 * t) * g;
    const back = (0.1 + 0.75 * t) * g;
    const up = (0.62 + 0.55 * arch(t * 0.9 + 0.1) - 0.62 * t * t) * g;
    ctx.kit.liveGlyph(shape, x + s.sideX * side - s.aheadX * back, y + up, z + s.sideZ * side - s.aheadZ * back, size * g, tint, light, Math.min(1, (1 - t) * 4), spin * t * 6 + i, 0);
  }
}
/** Bụi cuốn sau gót. */
function dust(s: Scene, count: number, reach: number): void {
  const { ctx, x, y, z, g, time } = s;
  for (let i = 0; i < count; i++) {
    const t = beat(time, 1.5, i, count);
    const back = (0.25 + reach * t) * g;
    const side = Math.sin(i * 2.6) * 0.2 * g;
    ctx.kit.liveGlyph("cloud", x + s.sideX * side - s.aheadX * back, y + (0.08 + 0.2 * t) * g, z + s.sideZ * side - s.aheadZ * back, (0.1 + 0.11 * t) * g, FX_COLOR.dust, PAPER, 0.75 * (1 - t), 0, 0);
  }
}

export const trades: Partial<Record<HeroId, Trade>> = {
  /** Phục Hổ Quyền: hai nắm đấm thủ thế, tới nhịp thì giáng xuống sơn tặc, để lại vết vuốt. */
  giac_khong: {
    icon: "fist",
    ink: HOE,
    works: (army, foe) => army.state === "fight" && (foe?.kind === "bandit" || foe?.kind === "boss"),
    draw({ ctx, x, y, z, sideX, sideZ, g, time, main, light, unit, foe }) {
      if (!unit || !foe) return;
      const hit = (time - unit.strikeAt) / 0.5;
      const flying = hit >= 0 && hit <= 1;
      const top = foe.y + Math.min(1.1, foe.tall * 0.5);
      for (const side of SIDES) {
        const late = clamp(hit * 1.5 - (side > 0 ? 0.35 : 0), 0, 1);
        const go = flying ? 1 - (1 - late) ** 3 : 0;
        const px = x + sideX * 0.5 * side * g;
        const pz = z + sideZ * 0.5 * side * g;
        const size = (0.2 + 0.16 * go) * g;
        ctx.kit.liveGlyph("fist", lerp(px, foe.x, go * 0.86), lerp(y + (0.78 + 0.05 * Math.sin(time * 5 + side)) * g, top, go), lerp(pz, foe.z, go * 0.86), size, main, light, late >= 1 ? 1 - clamp((hit - 0.8) * 5, 0, 1) : 1, side * 0.35, 0);
      }
      if (hit > 0.45 && hit < 1.5) ctx.kit.liveGlyph("claw", foe.x, top + 0.1, foe.z + 0.3, 0.72 * g * Math.min(1, (hit - 0.45) * 5 + 0.4), HOE, FX_COLOR.white, 1 - clamp((hit - 0.9) / 0.6, 0, 1), -0.3, 0);
    },
  },
  /** Gánh Nước Lên Non: nước sánh ra hai bên đòn gánh, vẽ vòng dưới chân. */
  nhat_dau: {
    icon: "bucket",
    ink: WATER,
    works: (army) => laden(army) || army.state === "gather",
    draw(s) {
      const { ctx, x, y, z, g, time } = s;
      for (const side of SIDES) {
        const swing = Math.sin(time * 6 + side) * 0.05;
        ctx.kit.liveGlyph("bucket", x + s.sideX * 0.46 * side * g, y + (0.42 + swing) * g, z + s.sideZ * 0.46 * side * g, 0.2 * g, HOE, PAPER, 1, swing * 2.5, 0);
      }
      spill(s, "drop", 8, WATER, FX_COLOR.white, 0.095, 0);
      const t = beat(time, 0.8);
      ctx.kit.liveGlyph("ripple", x, y + 0.045, z, (0.3 + 0.5 * t) * g, WATER, FX_COLOR.white, 0.8 * (1 - t), 0, 2);
    },
  },
  /** Dưỡng Khí Quyết: vòng khí quanh chủ tướng khép dần theo nộ của cả đạo. */
  diep_tinh: {
    icon: "swirl",
    ink: SECT_FX.vo_dang.main,
    deputy: true,
    works: (army) => army.state === "fight" && army.hero !== null && heroSpecs[army.hero].active !== undefined,
    draw({ ctx, x, y, z, g, time, unit }) {
      const { main, light } = SECT_FX.vo_dang;
      const full = clamp((unit?.rage ?? 0) / 100, 0.04, 1);
      const from = ctx.calm ? 0 : time * 0.8;
      ctx.kit.liveArc("blade", x, y + 0.34 * g, z, 0.62 * g, from, TAU * full, 0.1 * g, 0.075 * g, main, light, 0.95);
      for (let i = 0; i < 5; i++) {
        const t = beat(time, 0.7, i, 5);
        const a = i * 2.5 + time * 0.6;
        const d = (1 - t) * 1.05 * g;
        ctx.kit.liveGlyph("swirl", x + Math.cos(a) * d, y + (0.1 + 0.45 * t) * g, z + Math.sin(a) * d, 0.17 * g * arch(t), main, light, arch(t), -time * 3 + i, 0);
      }
    },
  },
  /** Hái Thuốc Đêm Trăng: trăng nhỏ treo trên đầu, lá thuốc bay về tay. */
  bach_thach: {
    icon: "petal",
    ink: LEAF,
    topped: true,
    works: (army) => resourceOf(army) === "food",
    draw({ ctx, x, y, z, g, time }) {
      ctx.kit.liveGlyph("fullmoon", x, y + (1.5 + 0.04 * Math.sin(time * 1.3)) * g, z, 0.24 * g, PAPER, FX_COLOR.white, 1, 0, 0);
      ctx.kit.liveGlyph("enso", x, y + 0.05, z, 0.62 * g, LEAF, PAPER, 0.6, time * 0.3, 2);
      for (let i = 0; i < 8; i++) {
        const t = beat(time, 0.42, i, 8);
        const a = i * 2.4 + t * 2.6;
        const d = (1 - t) ** 0.8 * 1.35 * g;
        ctx.kit.liveGlyph("petal", x + Math.cos(a) * d, y + (0.12 + 0.75 * arch(t * 0.75)) * g, z + Math.sin(a) * d, 0.15 * g, LEAF, PAPER, Math.min(1, t * 6, (1 - t) * 6), a * 2, 0);
      }
    },
  },
  /** Ngàn Tơ Trận: xem `silkTrap`, hình nằm dưới chân quân địch chứ không ở chủ tướng. */
  to_cam_tu: { icon: "web", ink: SILK, works: () => false, draw() {} },
  /** Lửa Lò Không Tắt: búa rèn nện từng nhịp, tàn lửa bắn lên. */
  lao_thiet: {
    icon: "hammer",
    ink: IRON,
    works: (army) => resourceOf(army) === "iron",
    draw({ ctx, x, y, z, aheadX, aheadZ, g, time }) {
      const t = beat(time, 1.05);
      // Nhấc chậm, nện nhanh, nảy nhẹ.
      const lift = t < 0.62 ? arch((t / 0.62) * 0.5) : t < 0.76 ? 1 - (t - 0.62) / 0.14 : 0.12 * arch((t - 0.76) / 0.24);
      const px = x + aheadX * 0.5 * g;
      const pz = z + aheadZ * 0.5 * g;
      ctx.kit.liveGlyph("hammer", px + 0.2 * g, y + (0.48 + 0.62 * lift) * g, pz + 0.05, 0.36 * g, IRON, FX_COLOR.steel, 1, -1.35 + 1.15 * lift, 0);
      const after = (((t - 0.76) % 1) + 1) % 1;
      if (after < 0.16) ctx.kit.liveGlyph("spark", px, y + 0.3 * g, pz, (0.3 + after * 1.6) * g, FX_COLOR.ember, FX_COLOR.white, 1 - after / 0.16, 0.3, 0);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.3;
        const d = after * (0.9 + 0.35 * Math.sin(i * 5)) * g;
        ctx.kit.liveGlyph("gold", px + Math.cos(a) * d, y + (0.3 + after * 1.7 - after * after * 2.1) * g, pz + Math.sin(a) * d, 0.055 * g, FX_COLOR.ember, HOE, clamp((0.8 - after) * 3, 0, 1), time * 6 + i, 0);
      }
      ctx.kit.liveGlyph("flame", px, y + 0.04, pz, (0.24 + 0.03 * Math.sin(time * 11)) * g, FX_COLOR.ember, HOE, 0.95, 0, 5);
    },
  },
  /** Nửa Thành Cơm Áo: bát cơm bốc khói, vòng hạt gạo bao trọn vùng đồng bang được nhờ. */
  ha_ban_thanh: {
    icon: "bowl",
    ink: HOE,
    topped: true,
    works: (army) => (army.state === "gather" || army.state === "station") && armyRelation(army) !== "foe",
    draw({ ctx, x, y, z, g, time }) {
      ctx.kit.liveGlyph("bowl", x, y + (1.42 + 0.03 * Math.sin(time * 2)) * g, z, 0.27 * g, HOE, PAPER, 1, 0, 0);
      for (let i = 0; i < 3; i++) {
        const t = beat(time, 0.5, i, 3);
        ctx.kit.liveGlyph("cloud", x + Math.sin(i * 2 + t * 3) * 0.1 * g, y + (1.62 + 0.5 * t) * g, z, (0.06 + 0.09 * t) * g, PAPER, FX_COLOR.white, 0.8 * arch(t), 0, 0);
      }
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU + (ctx.calm ? 0 : time * 0.06);
        const px = x + Math.cos(a) * auraRadius;
        const pz = z + Math.sin(a) * auraRadius;
        ctx.kit.liveGlyph("gold", px, ctx.ground(px, pz) + 0.05, pz, 0.21, HOE, PAPER, 0.95, a, 2);
      }
    },
  },
  /** Nhanh Chân Lẹ Tay: chạy tung bụi. */
  a_phuc: {
    icon: "runner",
    ink: LEAF,
    works: laden,
    draw(s) {
      dust(s, 5, 0.9);
      const { ctx, x, y, z, g, time } = s;
      for (let i = 0; i < 3; i++) {
        const t = beat(time, 1.9, i, 3);
        const back = (0.3 + 1.1 * t) * g;
        const side = (i - 1) * 0.34 * g;
        ctx.kit.liveGlyph("feather", x + s.sideX * side - s.aheadX * back, y + (0.5 + 0.16 * i) * g, z + s.sideZ * side - s.aheadZ * back, 0.13 * g, LEAF, PAPER, 1 - t, t * 5 + i, 0);
      }
    },
  },
  /** Phi Yến Rút Lui: đôi én lượn quanh đường về. */
  duong_song_phi: {
    icon: "swallow",
    ink: DUSK,
    works: (army) => army.state === "return",
    draw({ ctx, x, y, z, aheadX, aheadZ, g, time, main, light }) {
      for (let i = 0; i < 2; i++) {
        const a = time * 2.1 + i * Math.PI;
        const px = x + Math.cos(a) * 0.72 * g - aheadX * 0.15;
        const pz = z + Math.sin(a) * 0.5 * g - aheadZ * 0.15;
        // Én bay vòng: nghiêng theo chiều đang lượn trên màn hình.
        ctx.kit.liveGlyph("swallow", px, y + (1.02 + 0.16 * Math.sin(time * 3 + i * 2)) * g, pz, (0.25 + 0.03 * Math.sin(time * 16 + i)) * g, DUSK, PAPER, 1, -Math.sin(a) * 1.35, 0);
        for (let k = 1; k <= 3; k++) {
          const b = a - k * 0.34;
          ctx.kit.liveGlyph("gold", x + Math.cos(b) * 0.72 * g - aheadX * 0.15, y + (1.0 + 0.16 * Math.sin(time * 3 - k * 0.3 + i * 2)) * g, z + Math.sin(b) * 0.5 * g - aheadZ * 0.15, 0.07 * g * (1 - k * 0.2), main, light, 0.8 - k * 0.2, b, 0);
        }
      }
    },
  },
  /** Quạ Đêm: bầy quạ kèm chim câu do thám, xem `nightCrows`. */
  hac_nha: { icon: "crow", ink: DUSK, works: () => false, draw() {} },
  /** Vơ Vét Sạch Sẽ: bao đầy quá, tiền rơi dọc đường. */
  quy_tieu_that: {
    icon: "coin",
    ink: GOLD,
    works: (army) => army.state === "return" && raiding(army) && laden(army),
    draw: (s) => spill(s, "coin", 9, GOLD, GOLD_LIGHT, 0.115, 1),
  },
  /** Bẫy Liên Hoàn: bánh răng quay dưới bẫy, xem `chainTraps`. */
  mac_linh: { icon: "cog", ink: SECT_FX.mac_gia.main, works: () => false, draw() {} },
};

/** Con dấu cách mặt đất dưới chân chủ tướng chừng này điểm ảnh, lệch sang phải: không đè lên thanh quân. */
const SEAL_UP = 52;
const SEAL_SIDE = 15;
const SEAL_PX = 9.5;
/** Nhiều nhất chừng này đạo được vẽ cùng lúc. */
const CAP = { high: 14, low: 6 } as const;
type Locate = (id: string) => { x: number; y: number; z: number; yaw?: number } | null;

/** Mọi nghề riêng đang có tác dụng trên bản đồ. */
export class Trades {
  /** Đạo này lần trước nghề có đang giúp không. Vừa chuyển sang có thì xướng tên một lần. */
  #known = new Map<string, boolean>();
  #turn = new Set<string>();
  /** Đạo địch đã bị tơ quấn, để cũng chỉ xướng tên một lần. */
  #snared = new Set<string>();
  #scene = { ctx: null! as Ctx, x: 0, y: 0, z: 0, aheadX: 0, aheadZ: 1, sideX: 1, sideZ: 0, g: 1, time: 0, main: HOE, light: PAPER, unit: null as Unit | null, foe: null as Unit | null };

  clear(): void {
    this.#known.clear();
    this.#snared.clear();
  }

  /** Người đang giúp đạo này bằng nghề riêng: chủ tướng, hoặc phó tướng nếu nghề cho phép. */
  static helper(army: ArmyView): HeroId | null {
    if (army.hero && trades[army.hero] && !trades[army.hero]!.deputy) return army.hero;
    for (const id of army.own?.heroes ?? []) if (id !== army.hero && trades[id]?.deputy) return id;
    return null;
  }

  update(ctx: Ctx, frame: Frame, units: ReadonlyMap<string, Unit>, foes: ReadonlyMap<string, Unit>, locate: Locate): void {
    const time = ctx.kit.now;
    const s = this.#scene;
    s.ctx = ctx;
    s.g = ctx.grow;
    s.time = time;
    const turn = this.#turn;
    turn.clear();
    let room: number = frame.quality.level >= 2 ? CAP.low : CAP.high;
    for (const army of armies.values()) {
      const id = Trades.helper(army);
      if (!id) continue;
      turn.add(army.id);
      const trade = trades[id]!;
      const foe = foes.get(army.id) ?? null;
      const on = trade.works(army, foe);
      const before = this.#known.get(army.id);
      this.#known.set(army.id, on);
      if (!on || ctx.zoom === "far" || room <= 0) continue;
      const spot = locate(army.id);
      if (!spot || !inRect(frame.rect, spot.x, spot.z, id === "ha_ban_thanh" ? auraRadius : 1)) continue;
      room--;
      if (before === false && armyRelation(army) === "mine") this.#announce(ctx, id, spot.x, spot.y, spot.z);
      // Đạo đứng yên làm việc thì không giữ cho bản đồ phải vẽ hết tốc độ.
      ctx.kit.still = army.state === "gather" || army.state === "station";
      if (ctx.zoom === "near") {
        const yaw = spot.yaw ?? 0;
        s.x = spot.x;
        s.y = spot.y;
        s.z = spot.z;
        s.aheadX = Math.sin(yaw);
        s.aheadZ = Math.cos(yaw);
        s.sideX = s.aheadZ;
        s.sideZ = -s.aheadX;
        s.main = SECT_FX[heroSpecs[id].sect].main;
        s.light = SECT_FX[heroSpecs[id].sect].light;
        s.unit = units.get(army.id) ?? null;
        s.foe = foe;
        trade.draw(s);
      }
      if (army.state !== "fight" && !(trade.topped && ctx.zoom === "near")) this.#seal(ctx, trade, spot.x, spot.y, spot.z);
      if (id === "ha_ban_thanh") this.#feed(ctx, army);
      ctx.kit.still = false;
    }
    for (const id of this.#known.keys()) if (!turn.has(id)) this.#known.delete(id);
    if (ctx.zoom === "far") return;
    this.#silkTrap(ctx, frame, locate);
    this.#nightCrows(ctx, frame, locate);
    ctx.kit.still = true;
    this.#chainTraps(ctx, frame);
    ctx.kit.still = false;
  }

  #announce(ctx: Ctx, id: HeroId, x: number, y: number, z: number): void {
    const { main, light } = SECT_FX[heroSpecs[id].sect];
    ctx.labels.shout(heroText[id].skill, "mine", x, y + 1.5 * ctx.grow, z);
    ctx.kit.glyph({ shape: "burst", x, y: y + 0.7 * ctx.grow, z, size: 0.8 * ctx.grow, tint: main, light, life: 0.55, vanish: "burn" });
  }

  #seal(ctx: Ctx, { icon, ink }: Trade, x: number, y: number, z: number): void {
    const size = SEAL_PX * ctx.unit;
    const top = raised(ctx, y, SEAL_UP);
    const px = x + SEAL_SIDE * ctx.unit;
    ctx.kit.liveGlyph("fullmoon", px, top, z, size, SEAL_PAPER, SEAL_PAPER, 1, 0, 0);
    ctx.kit.liveGlyph(icon, px, top, z + 0.02, size * 0.72, ink, PAPER, 1, 0, 0);
  }

  /** Hà Bán Thành: đạo nào đang gặt trong vòng thì có bát cơm trên đầu. */
  #feed(ctx: Ctx, helper: ArmyView): void {
    const [hx, hy] = helper.path[0]!;
    for (const army of armies.values()) {
      if (army === helper || army.state !== "gather") continue;
      if (army.owner !== helper.owner && (army.guild === null || army.guild !== helper.guild)) continue;
      const [x, y] = army.path[0]!;
      if (Math.hypot(x - hx, y - hy) > auraRadius) continue;
      this.#seal(ctx, trades.ha_ban_thanh!, x + 0.5, ctx.ground(x + 0.5, y + 0.5), y + 0.5);
    }
  }

  /** Tô Cẩm Tú giữ nhà: tơ quấn chân mọi đạo đang kéo tới. */
  #silkTrap(ctx: Ctx, frame: Frame, locate: Locate): void {
    const player = me.peek();
    if (player?.garrisonHero !== "to_cam_tu") return void this.#snared.clear();
    const { kit, grow: g } = ctx;
    const { now } = kit;
    for (const incoming of player.incoming) {
      const army = armies.get(incoming.army);
      if (incoming.target.kind !== "stronghold" || army?.state !== "march") continue;
      const spot = locate(army.id);
      if (!spot || !inRect(frame.rect, spot.x, spot.z, 1)) continue;
      if (!this.#snared.has(army.id)) this.#announce(ctx, "to_cam_tu", spot.x, spot.y, spot.z);
      this.#snared.add(army.id);
      const { x, y, z } = spot;
      kit.liveGlyph("web", x, y + 0.05, z, 1.15 * g, SILK, PAPER, 0.95, now * 0.12, 2);
      if (ctx.zoom !== "near") continue;
      for (let i = 0; i < 3; i++) kit.liveArc("silk", x, y + (0.16 + i * 0.2) * g, z, (0.62 - i * 0.07) * g, now * (1.2 + i * 0.4) + i * 2, 3.9, 0.16 * g, 0.05 * g, SILK, PAPER, 0.95);
    }
    if (player.incoming.length === 0) this.#snared.clear();
  }

  /** Hắc Nha rảnh ở nhà: hai con quạ bay kèm chim câu, nhà bị dòm không hay biết. */
  #nightCrows(ctx: Ctx, frame: Frame, locate: Locate): void {
    const player = me.peek();
    if (!player?.heroes.some((hero) => hero.id === "hac_nha" && hero.armyId === null)) return;
    const { kit, grow: g } = ctx;
    const { now } = kit;
    for (const army of armies.values()) {
      if (army.mode !== "scout" || army.owner !== player.id) continue;
      const spot = locate(army.id);
      if (!spot || !inRect(frame.rect, spot.x, spot.z, 3)) continue;
      const turned = hashText(army.id) * TAU;
      for (let i = 0; i < 2; i++) {
        const a = now * 1.3 + turned + i * Math.PI;
        kit.liveGlyph("crow", spot.x + Math.cos(a) * 0.62 * g, spot.y + (2.35 + 0.14 * Math.sin(now * 2.2 + i * 2)) * g, spot.z + Math.sin(a) * 0.4 * g, (0.26 + 0.035 * Math.sin(now * 13 + i * 2)) * g, DUSK, PAPER, 1, 0.14 * Math.sin(now * 2 + i), 0);
      }
      for (let i = 0; i < 3; i++) {
        const t = beat(now, 0.45, i, 3);
        kit.liveGlyph("feather", spot.x + Math.sin(i * 2.3 + t * 4) * 0.4 * g, spot.y + (2.2 - 1.3 * t) * g, spot.z + Math.cos(i * 1.9) * 0.3 * g, 0.12 * g, DUSK, PAPER, Math.min(1, t * 5, (1 - t) * 4), Math.sin(t * 8 + i), 0);
      }
    }
  }

  /** Mặc Linh: bẫy của mình có thêm bánh răng quay, nhìn là biết bẫy này nặng đòn hơn. */
  #chainTraps(ctx: Ctx, frame: Frame): void {
    const player = me.peek();
    if (!player || ctx.zoom !== "near" || !player.heroes.some((hero) => hero.id === "mac_linh")) return;
    const { main, light } = SECT_FX.mac_gia;
    for (const trap of player.structures) {
      const x = trap.x + 0.5;
      const z = trap.y + 0.5;
      if (trap.kind !== "trap" || !inRect(frame.rect, x, z, 1)) continue;
      const y = ctx.ground(x, z) + 0.05;
      ctx.kit.liveGlyph("cog", x, y, z, 0.74, main, light, 0.95, ctx.kit.now * 0.5, 2);
      ctx.kit.liveGlyph("gear", x + 0.66, y, z + 0.34, 0.3, main, light, 0.95, -ctx.kit.now * 1.15, 2);
    }
  }
}
