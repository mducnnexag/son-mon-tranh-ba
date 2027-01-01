/** Ba thế tỷ võ: tên, hình, màu, thế nào khắc thế nào. Dùng ở Lôi Đài, màn tỷ võ đầu trận, chiến báo và do thám. */
import type { StanceId } from "@smtb/config";
import { stances as names } from "@smtb/text";
import { Icon, type IconName } from "../kit/index.tsx";
import { beatenBy } from "../logic/duel.ts";

export { answerTo, duelPrize as duelBonus } from "../logic/duel.ts";

// Phải giống cảnh tỷ võ trên bản đồ (`render/fx/scenes.ts`): Công kiếm đỏ, Thủ khiên xanh, Phá nắm đấm vàng.
export const stanceIcon: Record<StanceId, IconName> = { attack: "sword", defend: "shield", break: "fist" };
const pigment: Record<StanceId, string> = { attack: "son", defend: "cham", break: "hoe" };
export const stanceTone = (id: StanceId) => ({ "--tone": `var(--${pigment[id]})`, "--light": `var(--${pigment[id]}-light)` });
export const stanceEdge = (mine: StanceId, theirs: StanceId): 1 | 0 | -1 => (beatenBy(mine) === theirs ? 1 : beatenBy(theirs) === mine ? -1 : 0);
/** Dấu tròn của thế. */
export const StanceSeal = ({ id }: { id: StanceId }) => (
  <i class="b-stance-seal" style={stanceTone(id)}>
    <Icon name={stanceIcon[id]} />
  </i>
);
export const Stance = ({ id }: { id: StanceId }) => (
  <span class="b-stance" style={stanceTone(id)}>
    <StanceSeal id={id} /> {names[id].name}
  </span>
);
