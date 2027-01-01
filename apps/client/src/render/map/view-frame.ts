import type { PerspectiveCamera } from "three";
import type { GroundDecals } from "../common/decals.ts";
import type { Billboards } from "../common/icons.ts";
import type { LabelLayer } from "../common/labels.ts";
import type { Particles } from "../common/particles.ts";
import type { Quality } from "../common/quality.ts";

/** Mức chi tiết theo độ xa của camera. */
export type Detail = "near" | "mid" | "far";

/**
 * Vùng mặt đất trong khung nhìn: hình thang có đáy trên ở `z0` rộng từ `x0` tới `x1`. `near` là nửa bề rộng đáy dưới ở `z1`,
 * không có thì coi là hình chữ nhật.
 */
export type Rect = { x0: number; z0: number; x1: number; z1: number; near?: number };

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

export function inRect(rect: Rect, x: number, z: number, margin = 0): boolean {
  if (x < rect.x0 - margin || x > rect.x1 + margin || z < rect.z0 - margin || z > rect.z1 + margin) return false;
  if (rect.near === undefined) return true;
  const wide = (rect.x1 - rect.x0) / 2;
  const deep = rect.z1 - rect.z0;
  const down = Math.min(1, Math.max(0, (z - rect.z0) / deep));
  return Math.abs(x - (rect.x0 + rect.x1) / 2) <= wide + (rect.near - wide) * down + margin * (1 + (wide - rect.near) / deep);
}

export const grown = (rect: Rect, by: number): Rect => ({
  x0: rect.x0 - by,
  z0: rect.z0 - by,
  x1: rect.x1 + by,
  z1: rect.z1 + by,
  ...(rect.near !== undefined && { near: rect.near + by }),
});
