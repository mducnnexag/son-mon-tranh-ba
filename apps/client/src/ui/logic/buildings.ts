/** Số liệu của công trình theo cấp, điều kiện nâng cấp và những gì mở ra. */
import {
  army,
  armySizePerLevel,
  buildCost,
  BUILDINGS,
  clinicPerLevel,
  economy,
  libraryDiscountPerLevel,
  MAX_BUILDING_LEVEL,
  maxArmies,
  PRODUCES,
  productionPerHour,
  RESOURCES,
  SECT_HEROES,
  unlocks,
  wallDefensePerLevel,
  type BuildingId,
  type Resources,
  type SectId,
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
        stat("Cỡ mỗi đạo quân", (l) => `${full(armySizePerLevel * l)} người`),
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

/** Những gì mở ra khi Chính Điện đạt cấp, theo thứ tự cấp. */
export function hallUnlocks(sect: SectId): { level: number; text: string }[] {
  const [, second, third] = SECT_HEROES[sect];
  const list = [
    { level: unlocks.campaign, text: "Hành Tẩu Giang Hồ" },
    { level: unlocks.bounties, text: "Nhiệm vụ giang hồ" },
    { level: unlocks.secondHero, text: `${heroes[second].name} gia nhập` },
    { level: unlocks.guild, text: "Lập và vào bang hội" },
    { level: unlocks.arena, text: "Lôi Đài" },
    { level: unlocks.escort, text: "Áp tiêu" },
    { level: unlocks.dungeon, text: "Bí cảnh" },
    { level: unlocks.armies[1], text: "Đạo quân thứ hai" },
    { level: unlocks.rally, text: "Tập kết cùng bang" },
    { level: unlocks.thirdHero, text: `${heroes[third].name} gia nhập` },
    { level: unlocks.armies[2], text: "Đạo quân thứ ba" },
  ];
  return list.sort((a, b) => a.level - b.level);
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
