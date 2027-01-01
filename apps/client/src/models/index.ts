/**
 * Hợp đồng của bộ model low-poly. Model dựng bằng mã, không tải file ngoài.
 *
 * Quy ước chung cho mọi model:
 * - `BufferGeometry` đã gộp thành một, không có index, có `position`, `normal` phẳng và `color` (không gian màu tuyến tính).
 * - Đơn vị là ô bản đồ. Đáy nằm ở y = 0, tâm ở gốc tọa độ, mặt trước nhìn về +z.
 * - Gọi lại cùng một mã thì trả về cùng một đối tượng (đã nhớ), nên không được sửa kết quả.
 */
import { BoxGeometry, BufferAttribute, type BufferGeometry, Color } from "three";
import type { BranchId, BuildingId, HeroId, ResourceId, SectId } from "@smtb/config";

export type ModelId =
  // Người: cao khoảng 0,55 ô (đệ tử) và 0,75 ô (hiệp khách)
  | `troop:${SectId | "bandit"}:${BranchId}`
  | `hero:${HeroId}`
  | "hero:bandit"
  | "boss"
  // Trên bản đồ: sơn môn chiếm 3 × 3 ô, ba cỡ theo cấp 1–3, 4–7, 8–10
  | `stronghold:${SectId}:${1 | 2 | 3}`
  | `node:${ResourceId}`
  | `camp:${1 | 2 | 3}`
  | "post"
  | "cart"
  | "pigeon"
  | "flag"
  // Cảnh vật
  | `tree:${"pine" | "bamboo" | "maple" | "plum"}`
  | `rock:${1 | 2 | 3}`
  | `peak:${1 | 2 | 3}`
  | "bridge"
  | "gate"
  | "lantern"
  // Cảnh sơn môn: ba cỡ theo cấp 1–3, 4–7, 8–10. Rộng tối đa 4 × 4 đơn vị
  | `building:${BuildingId}:${SectId}:${1 | 2 | 3}`
  | `mountain:${SectId}`;

export function getModel(_id: ModelId): BufferGeometry {
  // Hình tạm để các phần khác chạy được trong lúc chờ model thật.
  const box = new BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0).toNonIndexed();
  const color = new Color("#b9a27a");
  const colors = new Float32Array(box.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  box.setAttribute("color", new BufferAttribute(colors, 3));
  box.deleteAttribute("uv");
  return box;
}

/** Ảnh chân dung (data URL, nền trong suốt) chụp từ chính model 3D. Đã nhớ. */
export async function portrait(_hero: HeroId, _size = 128): Promise<string> {
  return "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
}
