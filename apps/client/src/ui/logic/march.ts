/** Ước tính chuyến đi bằng đúng hàm tìm đường và tốc độ của máy chủ. */
import { army, map, sectRules, structures, type Modifiers, type Resources, type ResourceId, type SectId, type Troops } from "@smtb/config";
import type { ArmyMode, ArmyState, Target } from "@smtb/protocol";
import { branchShares, findPath, pathLength, terrainSpeed, travelSpeed, type Terrain } from "@smtb/sim/shared";

type Cell = { x: number; y: number };

export const distance = (a: Cell, b: Cell): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Lộ trình tới mục tiêu: chiều dài và hệ số chậm vì rừng. `null` nếu không có đường. */
export type Route = { length: number; ease: number };
export function routeTo(terrain: Terrain, from: Cell, to: Cell): Route | null {
  const path = findPath(terrain, from, to);
  return path && { length: pathLength(path), ease: terrainSpeed(terrain, path) };
}

/** Số giây hành quân. Chưa chọn quân thì tính theo tốc độ gốc. */
export function marchSeconds(route: Route, troops: Troops = {}, modifiers: Modifiers = {}, slow = 1): number {
  return route.length / (travelSpeed(troops, modifiers) * route.ease * slow);
}

/** Chim câu bay thẳng, không theo đường đi. */
export const scoutSeconds = (from: Cell, to: Cell): number => distance(from, to) / army.scoutSpeed;

/** Trữ lượng lúc đầy của mỏ, để vẽ thanh còn lại. */
export const nodeCapacity = (resource: ResourceId, level: number): number => map.nodeBase * level * map.nodeShare[resource];

/** Mỗi giờ khai thác được bao nhiêu. Chưa tính người cùng bang ở gần giúp thêm, nên thực tế chỉ có nhanh hơn. */
export function gatherRate(resource: ResourceId | null, modifiers: Modifiers = {}, sect?: SectId): number {
  const bonus =
    (sect === "cai_bang" ? sectRules.cai_bang.gatherSpeed : 0) +
    (modifiers.gatherSpeed ?? 0) +
    (resource === "food" ? (modifiers.gatherFood ?? 0) : 0) +
    (resource === "iron" ? (modifiers.gatherIron ?? 0) : 0);
  return army.gatherPerHour * (1 + bonus);
}

/** Thu thập: mang được bao nhiêu và mất bao lâu. */
export function gatherPlan(left: number, carry: number, resource: ResourceId, modifiers: Modifiers = {}, sect?: SectId): { amount: number; seconds: number } {
  const amount = Math.min(left, carry);
  return { amount, seconds: (amount / gatherRate(resource, modifiers, sect)) * 3600 };
}

/** Số giây phá một tháp canh: càng nhiều Cơ Quan càng nhanh. */
export const demolishSeconds = (troops: Troops, modifiers: Modifiers = {}): number =>
  structures.tower.demolishSec / (1 + branchShares(troops).siege * army.siegeWallBreak * (1 + (modifiers.wallBreak ?? 0)));

export const total = (res: Partial<Resources>): number => Object.values(res).reduce((sum, n) => sum + n, 0);

const sameTarget = (a: Target | null, b: Target): boolean =>
  !!a && a.kind === b.kind && (a.kind === "cell" || b.kind === "cell" ? a.kind === "cell" && b.kind === "cell" && a.x === b.x && a.y === b.y : a.id === b.id);
/** Đạo quân đã lo đúng mục tiêu này rồi thì điều tới nữa là vô nghĩa. Đang giao chiến thì bất kể đi với mục đích gì. */
export const alreadyOn = (army: { state: ArmyState; mode: ArmyMode; own: { target: Target | null } }, target: Target, mode: ArmyMode): boolean =>
  army.state !== "return" && sameTarget(army.own.target, target) && (army.state === "fight" || army.mode === mode);
