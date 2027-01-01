/** Tiếng cho từng lúc của trận xem nhanh. Tiếng nào cũng có chỗ vang nhất riêng, nên phải phát sớm để rơi đúng lúc đòn chạm. */
import { heroes, type HeroId, type Troops } from "@smtb/config";
import type { SoundName } from "../../../audio/index.ts";
import { branchOrder } from "../odds.ts";
import { DUEL } from "./script.ts";

/** Giây từ lúc phát tới chỗ vang nhất. */
const PEAK = { skill: 0.55, duel: 0.42 };

/** Mỗi kiểu tuyệt kỹ một tiếng. */
export function castSound(hero: HeroId): SoundName {
  const skill = heroes[hero].active;
  return skill ? `skill_${skill.kind}` : "signature";
}
/** Đòn thường nghe theo nhánh đông nhất của bên ra đòn. */
export const strikeSound = (troops: Troops): SoundName => `strike_${branchOrder(troops)[0]!}`;
/** Phát lúc lật thế, vang lúc hai người chạm nhau. `hero`: người tung tuyệt kỹ của mình, ở Lôi Đài. */
export function duelSound(speed: number, hero: HeroId | null = null): [SoundName, delay: number] {
  const skill = hero && heroes[hero].active;
  return [skill ? castSound(hero) : "duel", Math.max(0, (DUEL.impact - DUEL.reveal) / 1000 / speed - (skill ? PEAK.skill : PEAK.duel))];
}
