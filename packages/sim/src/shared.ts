/** Phần trình duyệt cũng dùng: vị trí đạo quân và địa hình. Không kéo theo lõi mô phỏng. */
export { canPlaceStronghold, generateTerrain, Ground, heightAt, isWalkable, type Terrain } from "./terrain.ts";

/** Phép tính hành quân và quân số, để ước tính trong trình duyệt khớp với máy chủ. */
export { armyPower, branchShares, carryCapacity, countTroops, takeTroops } from "./troops.ts";
export { heroModifiers, type EquippedHero } from "./modifiers.ts";
export { findPath, terrainSpeed, travelSpeed, type Trip } from "./path.ts";
/** Chữa, xây và số bẫy, tháp có tính hiệp khách đang rảnh. */
export { bestOf, buildMs, healMs, structureLimit } from "./household.ts";

export type Moving = { path: readonly (readonly [number, number])[]; start: number; speed: number };

/** Vị trí tại `now` và hướng đi (radian, 0 là +x, π/2 là +y). Đi hết đường thì đứng ở điểm cuối. */
export function positionAt(army: Moving, now: number): { x: number; y: number; angle: number; arrived: boolean } {
  const { path } = army;
  let left = (Math.max(0, now - army.start) / 1000) * army.speed;
  let angle = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!;
    const [bx, by] = path[i]!;
    const length = Math.hypot(bx - ax, by - ay);
    angle = Math.atan2(by - ay, bx - ax);
    if (left < length) {
      const t = left / length;
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, angle, arrived: false };
    }
    left -= length;
  }
  const [x, y] = path[path.length - 1]!;
  return { x, y, angle, arrived: true };
}

/** Chiều dài đường đi, tính bằng ô. */
export function pathLength(path: readonly (readonly [number, number])[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  }
  return total;
}
