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
