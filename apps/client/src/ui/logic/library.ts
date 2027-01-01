/** Xếp 24 võ công cho dễ tìm: theo phái, theo số mảnh đang có, hay những thứ đã học. */
import { SLOTS, technique as rules, TECHNIQUES, techniques as specs, type SectId, type TechniqueId } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";

type Owned = Pick<PlayerView, "learned" | "fragments">;

/** Ba võ công của một phái: ngoại công, khinh công, nội công. */
export const artsOf = (sect: SectId): TechniqueId[] => SLOTS.flatMap((slot) => TECHNIQUES.filter((t) => specs[t].sect === sect && specs[t].slot === slot));

/** Những thứ chưa học mà đã có mảnh, chia theo số mảnh còn thiếu, thiếu ít đứng trước. */
export function gathering({ learned, fragments }: Owned): { missing: number; arts: TechniqueId[] }[] {
  const groups = new Map<number, TechniqueId[]>();
  for (const id of TECHNIQUES) {
    const have = fragments[id] ?? 0;
    if (have <= 0 || learned.includes(id)) continue;
    const missing = Math.max(0, rules.fragmentsNeeded - have);
    groups.set(missing, [...(groups.get(missing) ?? []), id]);
  }
  return [...groups].map(([missing, arts]) => ({ missing, arts })).sort((a, b) => a.missing - b.missing);
}

/**
 * Số Tàn Quyển Vô Danh nên lấy trong túi ra dùng cho võ công này, 0 là thôi. Chỉ dùng khi bù đủ phần thiếu, hoặc khi đang
 * truy tầm đúng thứ này: mảnh vô danh hiếm, đừng mời người ta rải mỗi nơi một mảnh.
 */
export function fromBag({ learned, fragments, items, tracking }: Owned & Pick<PlayerView, "items" | "tracking">, id: TechniqueId): number {
  const spare = items.fragment_any ?? 0;
  const missing = rules.fragmentsNeeded - (fragments[id] ?? 0);
  if (spare <= 0 || missing <= 0 || learned.includes(id)) return 0;
  return spare >= missing ? missing : tracking === id ? spare : 0;
}
/** Dùng mảnh trong túi là đủ để tham ngộ ngay. */
export const completes = (me: Owned & Pick<PlayerView, "items" | "tracking">, id: TechniqueId): boolean =>
  !me.learned.includes(id) && (me.fragments[id] ?? 0) + fromBag(me, id) >= rules.fragmentsNeeded;
