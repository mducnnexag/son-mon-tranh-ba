import type { ModelId } from "./index.ts";

/** Số tam giác tối đa của từng nhóm. Trang xem model và bài kiểm thử dùng chung, game không tải. */
export function budget(id: ModelId): number {
  const size = Number(id.at(-1));
  if (id.startsWith("troop")) return 200;
  if (id.startsWith("hero")) return 700;
  if (id.startsWith("stronghold")) return [900, 1600, 2400][size - 1]!;
  if (id.startsWith("building")) return [500, 900, 1400][size - 1]!;
  if (id.startsWith("tree")) return 60;
  if (id.startsWith("rock")) return 40;
  if (id.startsWith("peak")) return 150;
  if (id.startsWith("mountain")) return 6000;
  if (id === "boss") return 1500;
  if (id === "post" || id === "cart" || id === "bridge" || id === "gate") return 500;
  return 300;
}
