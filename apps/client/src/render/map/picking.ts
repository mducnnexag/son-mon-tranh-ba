import type { Target } from "@smtb/protocol";

/** Một vật có thể chạm vào. `x, y` là tâm và `radius` là bán kính nhìn thấy trên màn hình, điểm ảnh CSS. */
export type Candidate = { target: Exclude<Target, { kind: "cell" }>; x: number; y: number; radius: number; mine?: boolean };

/** Nửa cạnh vùng chạm tối thiểu 44 điểm. */
export const MIN_RADIUS = 22;

/** Khi chồng nhau: thứ nhỏ và di động khó chạm hơn nên được ưu tiên hơn nhà và mỏ. */
const BONUS: Record<Candidate["target"]["kind"], number> = { army: 0.45, boss: 0.35, stronghold: 0.2, bandit: 0.1, structure: 0.1, node: 0.05, post: 0 };

/** Điểm càng thấp càng dễ được chọn, `null` là chạm trượt. */
function score(candidate: Candidate, x: number, y: number): number | null {
  const radius = Math.max(MIN_RADIUS, candidate.radius);
  const distance = Math.hypot(candidate.x - x, candidate.y - y) / radius;
  if (distance > 1) return null;
  return distance - BONUS[candidate.target.kind] - (candidate.mine ? 0.1 : 0);
}

const same = (a: Target | null, b: Target): boolean => a !== null && a.kind !== "cell" && b.kind !== "cell" && a.kind === b.kind && a.id === b.id;

/**
 * Chọn vật dưới ngón tay. Chạm lại đúng chỗ vật đang chọn thì chuyển sang vật kế tiếp nằm chồng lên nó,
 * nhờ vậy không có vật nào bị che mất hẳn.
 */
export function pickTarget(candidates: readonly Candidate[], x: number, y: number, current: Target | null): Candidate["target"] | null {
  const hits = candidates
    .map((candidate) => ({ candidate, score: score(candidate, x, y) }))
    .filter((hit): hit is { candidate: Candidate; score: number } => hit.score !== null)
    .sort((a, b) => a.score - b.score);
  if (hits.length === 0) return null;
  const at = hits.findIndex((hit) => same(current, hit.candidate.target));
  return hits[(at + 1) % hits.length]!.candidate.target;
}
