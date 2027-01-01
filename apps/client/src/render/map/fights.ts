/** Một bên đang giao chiến trên bản đồ, `x, y` tính bằng ô. */
export type Fighter = {
  id: string;
  kind: "army" | "stronghold" | "bandit" | "boss";
  x: number;
  y: number;
  owner: string | null;
  guild: string | null;
  /** Mục tiêu đã biết chắc (chỉ quân mình và đồng minh mới có). */
  target?: string | null;
};

/** Xa hơn chừng này ô thì không thể đang đánh nhau. */
const REACH = 4.2;

function hostile(a: Fighter, b: Fighter): boolean {
  if (a.id === b.id || (a.kind !== "army" && b.kind !== "army")) return false;
  if (a.owner !== null && a.owner === b.owner) return false;
  return a.guild === null || a.guild !== b.guild;
}

/**
 * Đoán xem ai đang đánh ai. Máy chủ chỉ báo đạo nào đang giao chiến, không báo với ai,
 * nên lấy mục tiêu đã biết, không có thì lấy đối thủ gần nhất.
 */
export function pairFoes(fighters: readonly Fighter[]): Map<string, Fighter> {
  const byId = new Map(fighters.map((f) => [f.id, f]));
  const result = new Map<string, Fighter>();
  for (const fighter of fighters) {
    const known = fighter.target ? byId.get(fighter.target) : undefined;
    if (known) {
      result.set(fighter.id, known);
      continue;
    }
    let best: Fighter | null = null;
    let bestDistance = REACH;
    for (const other of fighters) {
      const distance = Math.hypot(other.x - fighter.x, other.y - fighter.y);
      // Kẻ đang nhắm đúng vào mình thì gần như chắc chắn là đối thủ.
      const weight = other.target === fighter.id ? distance - 2 : distance;
      if (weight < bestDistance && hostile(fighter, other)) {
        best = other;
        bestDistance = weight;
      }
    }
    if (best) result.set(fighter.id, best);
  }
  return result;
}
