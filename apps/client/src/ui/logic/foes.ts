/** Biết gì về đối thủ trước khi đánh. */
import { bandit, hero, raid, TROOPS, type Troops, troops as specs, wallDefensePerLevel } from "@smtb/config";
import type { ReportBody, ReportView } from "@smtb/protocol";
import { armyPower } from "@smtb/sim/shared";
import { enemyAsSide, type Side } from "../activities/odds.ts";

/** Lực chiến của trại sơn tặc. */
export function banditPower(level: number): number {
  const { troops, tier, heroLevel } = bandit(level);
  return troops * specs[`guard${tier}`].power + heroLevel * hero.powerPerLevel;
}
/** Trại sơn tặc thành một bên giao chiến: ba nhánh chia đều. */
export function camp(level: number): Side {
  const { troops, tier, heroLevel } = bandit(level);
  const third = Math.floor(troops / 3);
  return enemyAsSide({ troops: { guard: troops - 2 * third, swift: third, ranged: third }, tier, heroLevel });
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

/** Tin cũ hơn chừng này thì số quân giữ nhà không còn đáng tin: một chuyến đi gần đã kịp về. */
const STALE_MS = 5 * 60_000;
export const isStale = (seen: Scouted, now: number): boolean => now - seen.at > STALE_MS;

/**
 * Người giữ nhà, tính cho trường hợp xấu nhất: viện binh và cả quân đang vắng đều có mặt, chia nhánh như số quân đã thấy.
 * `pierced` là phần tường bị Cơ Quan của mình phá.
 */
export function garrison(seen: Scouted, pierced = 0): Side {
  const home = headcount(seen.troops);
  const all = home + seen.reinforcements + (seen.away ?? 0);
  const troops: Troops = {};
  if (home > 0) for (const t of TROOPS) troops[t] = ((seen.troops[t] ?? 0) * all) / home;
  else for (const t of ["guard1", "swift1", "ranged1"] as const) troops[t] = all / 3;
  return {
    troops,
    sect: seen.sect,
    heroes: seen.heroes.map(({ id, level }) => ({ id, level, techniques: [] })),
    tough: 1 + wallDefensePerLevel * (seen.wall ?? 0) * (1 - pierced),
  };
}
export const sidePower = ({ troops, heroes }: Side): number => Math.round(armyPower(troops, heroes));

/** Phần cướp được nhiều nhất từ kho đã do thám, chưa trừ phần Mật Khố vì không biết. */
export const mostLoot = (stored: number): number => Math.floor(stored * raid.share);
