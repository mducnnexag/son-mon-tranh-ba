/** Quân mất hoặc hồi của một bên trong một nhịp, kèm chỗ đứng để biết ai ở cạnh ai. */
export type Loss = {
  id: string;
  /** Mình, đồng minh, hay kẻ đang đánh với mình hoặc đồng minh; `other` là trận của người lạ. */
  side: "mine" | "ally" | "foe" | "other";
  x: number;
  y: number;
  z: number;
  amount: number;
  /** Độ nặng 0–1. */
  weight: number;
  heal: boolean;
};

/** Trận của người lạ chỉ hiện số khi đáng kể. */
const OTHERS_FROM = 0.3;
const RANK: Record<Loss["side"], number> = { mine: 3, foe: 2, ally: 1, other: 0 };

/**
 * Gộp các số cùng bên đứng gần nhau thành một, rồi giữ lại nhiều nhất `limit` số đáng xem nhất: của mình trước, nặng trước.
 * Nhiều đạo vây một chỗ thì mỗi bên chỉ còn một con số.
 */
export function mergeLosses(list: readonly Loss[], near: number, limit: number): Loss[] {
  const groups: (Loss & { parts: number })[] = [];
  for (const loss of list) {
    if (loss.amount <= 0 || (loss.side === "other" && loss.weight < OTHERS_FROM)) continue;
    const group = groups.find((g) => g.side === loss.side && g.heal === loss.heal && Math.hypot(g.x - loss.x, g.z - loss.z) < near);
    if (!group) {
      groups.push({ ...loss, parts: 1 });
      continue;
    }
    // Chỗ hiện số nghiêng về đạo mất nhiều hơn.
    const share = loss.amount / (group.amount + loss.amount);
    group.x += (loss.x - group.x) * share;
    group.y = Math.max(group.y, loss.y);
    group.z += (loss.z - group.z) * share;
    group.amount += loss.amount;
    group.weight = Math.max(group.weight, loss.weight);
    group.parts++;
  }
  return groups.sort((a, b) => RANK[b.side] - RANK[a.side] || b.weight - a.weight).slice(0, limit).map(({ parts: _, ...loss }) => loss);
}

/** Mấy nhịp mới hiện số một lần. Trận của mình nhịp nào cũng hiện; trận người khác dồn lại, càng đông càng thưa. */
export function tallyEvery(side: Loss["side"], fights: number): number {
  if (side === "mine" || side === "foe") return fights > 8 ? 2 : 1;
  return fights > 8 ? 4 : fights > 3 ? 3 : 2;
}

/**
 * Trừ phần quân mất đã hiện riêng cho tuyệt kỹ ra khỏi số của nhịp, để không đếm hai lần.
 * Máy chủ gửi hai thứ này trong hai tin, tin nào tới trước cũng được.
 */
export class Claims {
  #owed = new Map<string, number>();

  claim(id: string, lost: number): void {
    this.#owed.set(id, (this.#owed.get(id) ?? 0) + lost);
  }
  /** Phần còn lại của nhịp sau khi trừ. Nợ chỉ sống tới nhịp này. */
  settle(id: string, lost: number): number {
    const owed = this.#owed.get(id) ?? 0;
    this.#owed.delete(id);
    return Math.max(0, lost - owed);
  }
}
