import type { SectId } from "@smtb/config";
import type { ArmyView, StrongholdView } from "@smtb/protocol";
import type { Relation } from "../common/palette.ts";
import { guild, me } from "../../state/game.ts";

const myTag = (): string | null => guild.peek()?.tag ?? null;

export function relationOf(owner: string | null, tag: string | null): Relation {
  if (owner !== null && owner === me.peek()?.id) return "mine";
  return tag !== null && tag === myTag() ? "ally" : "foe";
}
export const strongholdRelation = (s: StrongholdView): Relation => relationOf(s.id, s.guild);
export const armyRelation = (a: ArmyView): Relation => relationOf(a.owner, a.guild);

/** Cỡ sơn môn theo cấp Chính Điện: 1–3, 4–7, 8–10. */
export const sizeOf = (level: number): 1 | 2 | 3 => (level >= 8 ? 3 : level >= 4 ? 2 : 1);
export const strongholdModel = (sect: SectId, level: number) => `stronghold:${sect}:${sizeOf(level)}` as const;
