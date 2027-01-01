/** Tỷ võ đầu trận: thế nào khắc thế nào, và nên ra thế gì khi biết địch. */
import { openingDuel, sectRules, STANCES, type SectId, type StanceId } from "@smtb/config";

const BEATS: Record<StanceId, StanceId> = { attack: "break", break: "defend", defend: "attack" };
/** Thế thắng được `foe`. */
export const answerTo = (foe: StanceId): StanceId => STANCES.find((s) => BEATS[s] === foe)!;
export const beatenBy = (mine: StanceId): StanceId => BEATS[mine];

export type DuelResult = "win" | "tie" | "loss";
export const duelResult = (mine: StanceId, foe: StanceId): DuelResult => (mine === foe ? "tie" : BEATS[mine] === foe ? "win" : "loss");

/** Phần sát thương được cộng cả trận khi phái này thắng tỷ võ. */
export const duelPrize = (sect: SectId | null): number => openingDuel.morale * (sect === "hoa_son" ? sectRules.hoa_son.duelTimes : 1);
