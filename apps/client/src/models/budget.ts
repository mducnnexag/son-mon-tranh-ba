import type { Lod, ModelId } from "./index.ts";

/** Số tam giác tối đa của từng nhóm. Trang xem model và bài kiểm thử dùng chung, game không tải. */
export function budget(id: ModelId, lod: Lod = "near"): number {
  const size = Number(id.at(-1));
  const pick = (near: number, far: number) => (lod === "near" ? near : far);
  if (id.startsWith("troop")) return id.endsWith("siege") ? 320 : 200;
  if (id.startsWith("hero")) return pick(3500, 700);
  // Hai nửa `boss:body` và `boss:arm` ghép lại bằng `boss`.
  if (id.startsWith("boss")) return pick(7000, 1300);
  if (id.startsWith("stronghold")) return pick([2500, 3500, 4500][size - 1]!, 900);
  if (id.startsWith("building")) return pick([1800, 2800, 4000][size - 1]!, 1200);
  if (id.startsWith("tree")) return 60;
  if (id.startsWith("rock")) return 40;
  if (id.startsWith("peak")) return 150;
  if (id.startsWith("mountain")) return 6000;
  if (id === "post" || id === "cart" || id === "bridge" || id === "gate" || id === "tower") return 500;
  return 300;
}
