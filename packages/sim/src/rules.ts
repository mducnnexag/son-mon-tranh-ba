/** Phép tính trên trạng thái của một người chơi, không đổi gì cả. */
import {
  armySizePerLevel,
  BUILDINGS,
  clinicPerLevel,
  economy,
  hero as heroConfig,
  items,
  libraryDiscountPerLevel,
  power as powerConfig,
  PRODUCES,
  productionPerHour,
  raid,
  RESOURCES,
  technique as techniqueConfig,
  type Resources,
} from "@smtb/config";
import type { CommandErrorCode } from "@smtb/protocol";
import { GameError, type Player } from "./contract.ts";

export const HOUR = 3_600_000;

export function fail(code: CommandErrorCode): never {
  throw new GameError(code);
}

export const noResources = (): Resources => ({ food: 0, wood: 0, iron: 0, silver: 0 });

export function sumResources(res: Partial<Resources>): number {
  return RESOURCES.reduce((sum, key) => sum + (res[key] ?? 0), 0);
}

export function perHour(player: Player): Resources {
  const total = noResources();
  for (const building of BUILDINGS) {
    const resource = PRODUCES[building];
    if (resource) total[resource] += productionPerHour(player.buildings[building]);
  }
  return total;
}

export function storage(player: Player): Resources {
  const total = perHour(player);
  for (const key of RESOURCES) total[key] *= economy.storageHours;
  return total;
}

/** Phần Mật Khố giữ được khi bị cướp. */
export function protectedResources(player: Player): Resources {
  const total = perHour(player);
  for (const key of RESOURCES) total[key] *= economy.protectedHours;
  total.silver = economy.protectedSilverPerLevel * player.buildings.main_hall;
  return total;
}

/** Tài nguyên có tại `now`. Mỏ nhà ngừng khi kho đầy, phần cướp hoặc thưởng thì vẫn giữ nguyên dù vượt trần. */
export function resourcesAt(player: Player, now: number): Resources {
  const rate = perHour(player);
  const hours = Math.max(0, now - player.resAt) / HOUR;
  const res = { ...player.res };
  for (const key of RESOURCES) {
    const room = Math.max(0, rate[key] * economy.storageHours - res[key]);
    res[key] += Math.min(room, rate[key] * hours);
  }
  return res;
}

export function armySizeOf(player: Player): number {
  return armySizePerLevel * player.buildings.main_hall;
}

export function clinicCapacity(player: Player): number {
  return clinicPerLevel * player.buildings.clinic;
}

export function exactInfamy(player: Player, now: number): number {
  return Math.max(0, player.infamy - ((now - player.infamyAt) / HOUR) * raid.infamyDecayPerHour);
}

/** Ác danh tại `now`, làm tròn lên. */
export function infamyAt(player: Player, now: number): number {
  return Math.max(0, Math.ceil(exactInfamy(player, now) - 1e-6)) + 0;
}

export function isWanted(player: Player, now: number): boolean {
  return infamyAt(player, now) >= raid.wantedAt;
}

/** Ngân lượng để tham ngộ chiêu kế tiếp. Chiêu có sẵn lúc đầu không tính. */
export function learnCost(player: Player): number {
  const learned = player.learned.length - (techniqueConfig.startWithOwnExternal ? 1 : 0);
  const discount = 1 - libraryDiscountPerLevel * player.buildings.library;
  return Math.round(techniqueConfig.learnSilver * techniqueConfig.learnGrowth ** Math.max(0, learned) * discount);
}

/** Lực chiến ngoài phần quân: công trình, hiệp khách, võ công đã học. */
export function basePower(player: Player): number {
  let total = player.learned.length * techniqueConfig.power;
  for (const building of BUILDINGS) total += player.buildings[building] * powerConfig.perBuildingLevel;
  for (const hero of Object.values(player.heroes)) total += hero.level * heroConfig.powerPerLevel;
  return total;
}

export function packResources(player: Player, count: number): Resources {
  const total = perHour(player);
  for (const key of RESOURCES) total[key] *= items.res_pack.hours * count;
  return total;
}

/** Số ngẫu nhiên kế tiếp trong [0, 1). Trạng thái nằm trong thế giới nên chạy lại được. */
export function nextRandom(world: { rng: number }): number {
  world.rng = (world.rng + 0x6d2b79f5) >>> 0;
  let t = world.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
}
