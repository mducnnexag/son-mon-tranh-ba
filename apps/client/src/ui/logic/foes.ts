/** Biết gì về đối thủ trước khi đánh. */
import { bandit, hero, raid, type Troops, troops as specs } from "@smtb/config";
import type { ReportBody, ReportView } from "@smtb/protocol";

/** Lực chiến của trại sơn tặc. */
export function banditPower(level: number): number {
  const { troops, tier, heroLevel } = bandit(level);
  return troops * specs[`guard${tier}`].power + heroLevel * hero.powerPerLevel;
}

export type Scouted = Extract<ReportBody, { kind: "scout" }> & { at: number };
/** Tin do thám mới nhất về một chỗ. Người ta có thể đã xuất quân từ lúc đó, nên kèm giờ để người chơi tự cân nhắc. */
export function lastScout(reports: readonly ReportView[], at: { x: number; y: number }): Scouted | null {
  const found = reports.find((r) => r.kind === "scout" && r.target.x === at.x && r.target.y === at.y);
  return found?.kind === "scout" ? found : null;
}

/** Thế tỷ võ do thám thấy còn đúng không. Môn phái ẩn cư cứ đánh xong một trận là nghĩ lại, tin từ trước trận ấy thành tin cũ. */
export const stanceHolds = (reports: readonly ReportView[], at: { x: number; y: number; npc: boolean }, seen: Scouted): boolean =>
  !at.npc || !reports.some((r) => r.kind === "battle" && r.at > seen.at && r.place.kind === "stronghold" && r.place.x === at.x && r.place.y === at.y);

/** Quân số của mọi loại trong tin do thám. */
export const headcount = (troops: Troops): number => Object.values(troops).reduce((sum, n) => sum + n, 0);

/** Phần cướp được nhiều nhất từ kho đã do thám, chưa trừ phần Mật Khố vì không biết. */
export const mostLoot = (stored: number): number => Math.floor(stored * raid.share);
