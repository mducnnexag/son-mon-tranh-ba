/** Số liệu của công trình theo cấp, điều kiện nâng cấp và những gì mở ra. */
import {
  army,
  armySizePerLevel,
  buildCost,
  BUILDINGS,
  clinicPerLevel,
  economy,
  heroes as heroSpecs,
  libraryDiscountPerLevel,
  MAX_BUILDING_LEVEL,
  maxArmies,
  PRODUCES,
  productionPerHour,
  recruit,
  RESOURCES,
  SECT_HEROES,
  unlocks,
  wallDefensePerLevel,
  type BuildingId,
  type HeroId,
  type Modifiers,
  type Resources,
  type SectId,
  type TroopId,
} from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { heroes } from "@smtb/text";
import { full, percent } from "../kit/format.ts";

export type Stat = { label: string; now: string; next: string | null };

/** Các chỉ số của công trình ở cấp này, và ở cấp sau nếu còn nâng được. */
export function buildingStats(building: BuildingId, level: number): Stat[] {
  const top = level >= MAX_BUILDING_LEVEL;
  const stat = (label: string, at: (level: number) => string): Stat => ({ label, now: at(level), next: top ? null : at(level + 1) });
  if (PRODUCES[building]) {
    return [
      stat("Mỗi giờ", (l) => `+${full(productionPerHour(l))}`),
      stat("Kho chứa", (l) => full(productionPerHour(l) * economy.storageHours)),
      stat("Mật Khố giấu", (l) => full(productionPerHour(l) * economy.protectedHours)),
    ];
  }
  switch (building) {
    case "main_hall":
      return [
        stat("Số người mỗi đạo", (l) => full(armySizePerLevel * l)),
        stat("Số đạo cùng lúc", (l) => String(maxArmies(l))),
        stat("Bạc được giấu", (l) => full(economy.protectedSilverPerLevel * l)),
      ];
    case "training":
      return [stat("Luyện nhanh hơn", (l) => percent(army.trainingDiscountPerLevel * (l - 1)))];
    case "clinic":
      return [stat("Giường bệnh", (l) => full(clinicPerLevel * l))];
    case "library":
      return [stat("Bớt phí tham ngộ", (l) => percent(libraryDiscountPerLevel * l))];
    default:
      return [stat("Quân giữ nhà cứng hơn", (l) => percent(wallDefensePerLevel * l))];
  }
}

export type HallUnlock = { level: number; text: string; hero?: HeroId };
/** Những gì mở ra khi Chính Điện đạt cấp, theo thứ tự cấp. Người có sẵn từ đầu không tính. */
export function hallUnlocks(sect: SectId): HallUnlock[] {
  const list: HallUnlock[] = [
    { level: unlocks.campaign, text: "Hành Tẩu Giang Hồ" },
    { level: unlocks.bounties, text: "Nhiệm vụ giang hồ" },
    { level: unlocks.guild, text: "Lập và vào bang hội" },
    { level: recruit.minMainHall, text: "Khách Điếm" },
    { level: unlocks.arena, text: "Lôi Đài" },
    { level: unlocks.escort, text: "Áp tiêu" },
    { level: unlocks.dungeon, text: "Bí cảnh" },
    { level: unlocks.armies[1], text: "Đạo quân thứ hai" },
    { level: unlocks.siege, text: "Cơ Quan, khi Diễn Võ Trường cũng lên cấp này" },
    { level: unlocks.rally, text: "Tập kết cùng bang" },
    { level: unlocks.armies[2], text: "Đạo quân thứ ba" },
    ...SECT_HEROES[sect].flatMap((hero, i) => (unlocks.heroes[i]! > 1 ? [{ level: unlocks.heroes[i]!, text: `${heroes[hero].name} gia nhập`, hero }] : [])),
  ];
  return list.sort((a, b) => a.level - b.level);
}

/** Cấp Chính Điện để hiệp khách này tự tới, `null` nếu không phải người của phái. */
export function joinLevel(sect: SectId, hero: HeroId): number | null {
  const index = SECT_HEROES[sect].indexOf(hero);
  return index < 0 ? null : unlocks.heroes[index]!;
}

export type UpgradeBlock = "max" | "building" | "main_hall" | "queue" | "resources";
/** Vì sao chưa nâng được, hoặc `null` nếu nâng được ngay. Việc khó gỡ hơn đứng trước. */
export function upgradeBlock(player: Pick<PlayerView, "buildings" | "builds">, have: Resources, building: BuildingId): UpgradeBlock | null {
  const next = player.buildings[building] + 1;
  if (next > MAX_BUILDING_LEVEL) return "max";
  if (player.builds.some((b) => b.building === building)) return "building";
  if (building !== "main_hall" && next > player.buildings.main_hall) return "main_hall";
  if (player.builds.length >= economy.buildQueues) return "queue";
  const cost = buildCost(building, next);
  return RESOURCES.some((r) => have[r] < cost[r]) ? "resources" : null;
}

/** Công trình nên xây tiếp: cấp thấp nhất còn nâng được, Chính Điện nếu mọi nhà đã theo kịp. */
export function suggestBuilding(player: Pick<PlayerView, "buildings" | "builds">): BuildingId | null {
  const plenty: Resources = { food: Infinity, wood: Infinity, iron: Infinity, silver: Infinity };
  const open = BUILDINGS.filter((b) => upgradeBlock(player, plenty, b) === null);
  return open.reduce<BuildingId | null>((best, b) => (best === null || player.buildings[b] < player.buildings[best] ? b : best), null);
}

/** Người không dẫn quân thì giúp việc nhà, kể cả người đang giữ cổng. */
export const idleHeroes = (player: Pick<PlayerView, "heroes">): HeroId[] => player.heroes.filter((h) => !h.armyId).map((h) => h.id);
/** Người giỏi việc này nhất trong số đang rảnh, và giúp nhanh hơn bao nhiêu phần. */
export function helperOf(player: Pick<PlayerView, "heroes">, job: "healSpeed" | "buildSpeed"): { hero: HeroId; share: number } | null {
  let best: { hero: HeroId; share: number } | null = null;
  for (const hero of idleHeroes(player)) {
    const share = (heroSpecs[hero].passive as Modifiers | undefined)?.[job] ?? 0;
    if (share > (best?.share ?? 0)) best = { hero, share };
  }
  return best;
}

/** Cấp Diễn Võ Trường để luyện được loại quân này. */
export const trainLevel = (troop: TroopId): number => Math.max(troop.startsWith("siege") ? unlocks.siege : 1, troop.endsWith("2") ? unlocks.secondTier : 1);
