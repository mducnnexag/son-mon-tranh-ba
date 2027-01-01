import type { PerspectiveCamera, Scene } from "three";
import type { Quality } from "./common/quality.ts";

/** Nhịp vẽ cảnh đang cần: `idle` đứng yên, `live` có vật tự chuyển động, `full` người chơi đang thao tác. */
export type Pace = "idle" | "live" | "full";

/** Một cảnh 3D. `Stage` chỉ gọi `update` cho cảnh đang hiện, nên cảnh ẩn không tốn gì. */
export interface SceneView {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly pace: Pace;
  /** Đồng hồ của shader nhân với số này, không có thì là 1. */
  readonly timeScale?: number;
  enter(): void;
  leave(): void;
  resize(width: number, height: number): void;
  setQuality(quality: Quality): void;
  /** `now`: mili giây từ lúc mở trang. `dt`: giây từ khung hình trước. */
  update(now: number, dt: number): void;
  /** Dựng thử một khung hình khi cảnh chưa hiện, để mọi lớp hình có mặt lúc dịch sẵn shader. Chờ `breathe` giữa các việc nặng. */
  rehearse?(breathe: () => Promise<void>): Promise<void>;
  /** Chạm một cái, tọa độ điểm ảnh CSS. */
  tap(x: number, y: number): void;
  /** Ô ở giữa màn hình, chỉ bản đồ mới có. */
  readonly center?: { x: number; y: number };
}

/** Giờ trong ngày dùng để tính ánh sáng. Khi phát triển có thể ép bằng `?hour=21`. */
export const forcedHour: number | null = (() => {
  if (!import.meta.env.DEV) return null;
  const value = new URLSearchParams(location.search).get("hour");
  return value === null ? null : Number(value);
})();
