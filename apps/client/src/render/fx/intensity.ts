import { clamp } from "../common/noise.ts";
import type { Quality } from "../common/quality.ts";

/** Quân số ước lượng của đạo người lạ theo độ lớn 1–5 (các mốc 200, 500, 1.000, 1.700 của máy chủ). */
const BY_SIZE = [120, 340, 740, 1_320, 2_100] as const;
export const troopsOfSize = (size: number): number => BY_SIZE[clamp(Math.round(size), 1, 5) - 1]!;

/** Mất chừng này phần quân trong một đòn là nặng hết mức. */
const CRUSHING = 0.1;

/**
 * Độ nặng 0–1 của một lần mất quân so với quân ban đầu của đạo. Đánh thường mất chừng 0,5–1% mỗi giây (0,22–0,32),
 * tuyệt kỹ 2–5% (0,45–0,7). Căn bậc hai để đòn nhẹ vẫn thấy được mà đòn nặng vẫn hơn hẳn.
 */
export function weightOf(lost: number, total: number): number {
  if (lost <= 0 || total <= 0) return 0;
  return Math.sqrt(clamp(lost / total / CRUSHING, 0, 1));
}

export type Grade = "light" | "solid" | "heavy";
export const gradeOf = (weight: number): Grade => (weight < 0.36 ? "light" : weight < 0.58 ? "solid" : "heavy");

/** Cỡ chữ số sát thương, điểm ảnh CSS. */
export function numberSize(weight: number, signature: boolean): number {
  return Math.round(signature ? 24 + 18 * weight : 14 + 16 * weight);
}

/** Dừng hình bao lâu (giây) khi một đòn chạm. Chỉ đòn nặng mới có. */
export function hitStop(weight: number, signature: boolean): number {
  const force = weight + (signature ? 0.12 : 0);
  return force < 0.55 ? 0 : 0.045 + 0.045 * clamp((force - 0.55) / 0.45, 0, 1);
}

/** Biên độ rung camera, điểm ảnh CSS. */
export function shakeOf(weight: number, signature: boolean): number {
  const force = weight + (signature ? 0.12 : 0);
  return force < 0.45 ? 0 : 2 + 6 * clamp((force - 0.45) / 0.55, 0, 1);
}

/** Phần số mảnh phụ nên vẽ: máy yếu và cảnh đông trận thì bớt, hình chính luôn còn. */
export function detailOf(quality: Quality, fights: number): number {
  const machine = [1, 0.8, 0.55, 0.35][quality.level] ?? 0.35;
  return machine * clamp(5 / Math.max(1, fights), 0.3, 1);
}
