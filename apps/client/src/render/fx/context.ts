import type { BranchId, HeroId, SectId } from "@smtb/config";
import { Color } from "three";
import type { SoundName } from "../../audio/index.ts";
import type { LabelLayer } from "../common/labels.ts";
import type { Relation } from "../common/palette.ts";
import type { Detail } from "../map/view-frame.ts";
import { type FxKit, SECT_FX } from "./kit.ts";
import type { Loss } from "./merge.ts";
import type { NumberLayer } from "./numbers.ts";
import type { Timeline } from "./timeline.ts";

/** Những gì mọi hiệu ứng cần, làm mới mỗi khung hình. */
export type Ctx = {
  kit: FxKit;
  numbers: NumberLayer;
  timeline: Timeline;
  labels: LabelLayer;
  /** Nhân vào mọi kích thước khi nhìn từ xa. */
  grow: number;
  /** Phần số mảnh phụ nên vẽ, 0–1. */
  detail: number;
  zoom: Detail;
  calm: boolean;
  night: number;
  /** Camera cách mặt đất bao nhiêu ô. */
  distance: number;
  /** Một điểm ảnh CSS ở giữa màn hình dài bao nhiêu ô. */
  unit: number;
  ground(x: number, z: number): number;
  /** Dừng hình và rung. Chỉ gọi cho trận có quân mình. */
  jolt(stopSeconds: number, pixels: number): void;
  /** Phát tiếng tại một chỗ trên bản đồ sau `delay` giây; xa thì nhỏ, quá xa thì thôi. */
  sound(name: SoundName, x: number, z: number, delay: number, volume?: number): void;
};

/** Một bên đang giao chiến. Giữ suốt trận, sửa tại chỗ. */
export type Unit = {
  id: string;
  kind: "army" | "stronghold" | "bandit" | "boss";
  relation: Relation;
  side: Loss["side"];
  sect: SectId | null;
  hero: HeroId | null;
  branch: BranchId | "mixed";
  size: number;
  /** Quân ban đầu, biết chắc hoặc ước lượng. */
  total: number;
  /** Giữa khối đệ tử, hoặc tâm công trình: nơi đánh thường diễn ra. */
  x: number;
  y: number;
  z: number;
  /** Chỗ chủ tướng đứng: tuyến trước, gần người xem nhất. Trạng thái và nộ bám theo đây. */
  leadX: number;
  leadY: number;
  leadZ: number;
  /** Nơi tuyệt kỹ giáng xuống: giữa chủ tướng và khối đệ tử. */
  aimX: number;
  aimZ: number;
  /** Mốc đặt thanh quân. */
  barX: number;
  barY: number;
  barZ: number;
  yaw: number;
  /** Bán kính chỗ đứng. */
  radius: number;
  /** Công trình hoặc ma đầu cao bao nhiêu ô. Đạo quân là 0. */
  tall: number;
  left: number;
  rage: number;
  status: number;
  /** Nhịp đánh thứ mấy. */
  turn: number;
  /** Các mốc trên đồng hồ của cảnh, rất nhỏ khi chưa xảy ra. */
  tickAt: number;
  strikeAt: number;
  castAt: number;
  recoilAt: number;
  recoil: number;
  pushX: number;
  pushZ: number;
  /** Phần quân mất mỗi giây, làm mượt: để biết bên nào đang thua. */
  bleed: number;
  /** Quân mất và hồi chưa hiện thành số, kèm phần quân tương ứng. */
  owedLost: number;
  owedShare: number;
  owedHeal: number;
  /** Mức hiện của từng trạng thái, cùng thứ tự với `AURAS`. */
  aura: Float32Array;
};

const NEUTRAL = { main: new Color("#b98a52"), light: new Color("#f3e3bd"), accent: new Color("#6b4a30") };
const DEMON = { main: new Color("#c22a1a"), light: new Color("#ffb45c"), accent: new Color("#2a2320") };
export const colorOf = (unit: { kind: Unit["kind"]; sect: SectId | null }): { main: Color; light: Color; accent: Color } =>
  unit.sect ? SECT_FX[unit.sect] : unit.kind === "boss" ? DEMON : NEUTRAL;

/** Một ô dựng đứng trông chỉ còn chừng này ô trên màn hình, vì camera nhìn từ trên xuống. */
const UPRIGHT = 0.79;
/** Nâng một điểm theo phương đứng để nó lên cao `pixels` điểm ảnh CSS trên màn hình. */
export const raised = (ctx: Ctx, y: number, pixels: number): number => y + (pixels * ctx.unit) / UPRIGHT;
/** Giữa con số cao `size` điểm ảnh đặt ngay trên thanh quân, và trên cả hàng con dấu nếu có. */
export const overBar = (ctx: Ctx, unit: Unit, size: number): number => raised(ctx, unit.barY, 20 + size * 0.62 + (unit.status ? 21 : 0));

export const between = (low: number, high: number): number => low + Math.random() * (high - low);
/** Số mảnh phụ sau khi giảm theo máy và theo số trận, ít nhất một. */
export const many = (ctx: Ctx, n: number): number => Math.max(1, Math.round(n * ctx.detail));
