import type { PerspectiveCamera } from "three";
import type { GroundDecals } from "../common/decals.ts";
import type { Billboards } from "../common/icons.ts";
import type { LabelLayer } from "../common/labels.ts";
import type { Particles } from "../common/particles.ts";
import type { Quality } from "../common/quality.ts";

/** Mức chi tiết theo độ xa của camera. */
export type Detail = "near" | "mid" | "far";

/** Vùng mặt đất trong khung nhìn. */
export type Rect = { x0: number; z0: number; x1: number; z1: number };

/** Những gì các lớp của bản đồ cần để vẽ một khung hình. */
export type Frame = {
  /** Giờ thế giới, mili giây. */
  now: number;
  /** Giây từ khung hình trước. */
  dt: number;
  camera: PerspectiveCamera;
  distance: number;
  detail: Detail;
  rect: Rect;
  night: number;
  /** Bóng giả ngả theo hướng này, `null` khi đã có bóng thật. */
  shade: { x: number; z: number } | null;
  quality: Quality;
  decals: GroundDecals;
  icons: Billboards;
  labels: LabelLayer;
  particles: Particles;
};

export const inRect = (rect: Rect, x: number, z: number, margin = 0): boolean =>
  x >= rect.x0 - margin && x <= rect.x1 + margin && z >= rect.z0 - margin && z <= rect.z1 + margin;
