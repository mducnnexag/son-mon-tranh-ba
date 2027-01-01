import { clamp, lerp, smoothstep } from "../common/noise.ts";

/** Góc nhìn quanh núi. `climb` chạy từ chân núi (0) lên đỉnh (1). Góc tính bằng radian. */
export type Pose = { yaw: number; climb: number; distance: number };
export type Range = { near: number; far: number };
type Point = readonly [number, number, number];

export const MAX_YAW = 0.95;
export const FOV = 32;
const FOOT: Point = [0, 1, 6.3];
const PEAK: Point = [0, 6.4, -7.6];

/** Các điểm ngoài cùng cần nằm gọn trong khung khi lùi xa nhất: cổng, hai mép thềm, mái nhà trên đỉnh. */
const OUTLINE: readonly Point[] = [
  [-4.9, 0.5, 9.4], [4.9, 0.5, 9.4], [-6.3, 0.7, 4], [6.3, 0.7, 4], [-6.2, 3.1, -4], [6.2, 3.1, -4], [-4.2, 9.6, -8.6], [5, 10.4, -8.6],
];

/** Góc ngẩng camera: càng lại gần càng hạ thấp cho thấy bề thế của nhà cửa. */
export function pitchAt(distance: number, range: Range, portrait: boolean): number {
  const t = smoothstep(range.near, range.far, distance);
  return lerp(0.46, portrait ? 0.68 : 0.55, t);
}

/** Điểm camera nhìn vào. */
export function focusAt(climb: number): { x: number; y: number; z: number } {
  return { x: lerp(FOOT[0], PEAK[0], climb), y: lerp(FOOT[1], PEAK[1], climb), z: lerp(FOOT[2], PEAK[2], climb) };
}

/** Lùi xa nhất vẫn trượt lên xuống được một đoạn để lôi đỉnh núi ra khỏi thanh tài nguyên, lại gần thì đi được khắp núi. */
export function climbRange(distance: number, range: Range): readonly [number, number] {
  const free = 0.2 + 0.3 * (1 - clamp((distance - range.near) / (range.far - range.near), 0, 1));
  return [0.5 - free, 0.5 + free];
}

export function clampPose(pose: Pose, range: Range): Pose {
  const distance = clamp(pose.distance, range.near, range.far);
  const [low, high] = climbRange(distance, range);
  return { yaw: clamp(pose.yaw, -MAX_YAW, MAX_YAW), climb: clamp(pose.climb, low, high), distance };
}

/**
 * Khoảng cách vừa đủ để cả ngọn núi lọt khung hình tỷ lệ `aspect`.
 * `top` và `bottom`: phần chiều cao bị giao diện che ở hai đầu, 0 tới 1.
 */
export function fitDistance(aspect: number, portrait: boolean, top: number, bottom: number): number {
  const half = Math.tan((FOV * Math.PI) / 360);
  const focus = focusAt(0.5);
  let low = 10;
  let high = 90;
  for (let i = 0; i < 18; i++) {
    const distance = (low + high) / 2;
    const pitch = portrait ? 0.68 : 0.55;
    const [s, c] = [Math.sin(pitch), Math.cos(pitch)];
    const fits = OUTLINE.every(([x, y, z]) => {
      const dy = y - focus.y;
      const dz = z - focus.z;
      const depth = distance - (dz * c + dy * s);
      const up = (dy * c - dz * s) / (depth * half);
      return depth > 1 && Math.abs(x - focus.x) / (depth * half * aspect) < 1.02 && up < 1 - top * 2 && up > -1 + bottom * 2;
    });
    if (fits) high = distance;
    else low = distance;
  }
  return high;
}
