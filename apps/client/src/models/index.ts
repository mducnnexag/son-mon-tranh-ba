/**
 * Hợp đồng của bộ model low-poly. Model dựng bằng mã, không tải file ngoài.
 *
 * Quy ước chung cho mọi model:
 * - `BufferGeometry` đã gộp thành một, không có index, có `position`, `normal` phẳng và `color` (không gian màu tuyến tính).
 * - Đơn vị là ô bản đồ. Đáy nằm ở y = 0, tâm ở gốc tọa độ, mặt trước nhìn về +z.
 * - Gọi lại cùng một mã thì trả về cùng một đối tượng (đã nhớ), nên không được sửa kết quả.
 */
import type { BufferGeometry } from "three";
import {
  BRANCHES,
  BUILDINGS,
  HEROES,
  RESOURCES,
  SECTS,
  type BranchId,
  type BuildingId,
  type HeroId,
  type ResourceId,
  type SectId,
} from "@smtb/config";
import { buildingBuilders } from "./buildings.ts";
import { banditChief, boss, heroBuilders } from "./heroes.ts";
import { mountain } from "./mountain.ts";
import { peak, rock, trees } from "./nature.ts";
import { styles } from "./palette.ts";
import { troop } from "./people.ts";
import { bridge, camp, cart, flag, lantern, node, passGate, pigeon, post } from "./props.ts";
import { Sculpt } from "./sculpt.ts";
import { stronghold } from "./stronghold.ts";

export { strongholdSlots } from "./mountain.ts";
export { portrait } from "./portrait.ts";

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

type Recipe = {
  draw: (b: Sculpt) => void;
  /** Tầm cao còn bị tối ở chân vật. */
  contact: number;
};

const SIZES = [1, 2, 3] as const;
const recipes = new Map<ModelId, Recipe>();
const add = (id: ModelId, draw: Recipe["draw"], contact = 0.3) => recipes.set(id, { draw, contact });

for (const who of [...SECTS, "bandit"] as const) {
  for (const branch of BRANCHES) add(`troop:${who}:${branch}`, (b) => troop(b, who, branch), 0.2);
}
for (const id of HEROES) add(`hero:${id}`, heroBuilders[id], 0.25);
add("hero:bandit", banditChief, 0.25);
add("boss", boss, 0.4);
for (const sect of SECTS) for (const size of SIZES) add(`stronghold:${sect}:${size}`, (b) => stronghold(b, sect, size), 0.4);
for (const kind of RESOURCES) add(`node:${kind}`, (b) => node(b, kind));
for (const size of SIZES) add(`camp:${size}`, (b) => camp(b, size));
add("post", post);
add("cart", cart);
add("pigeon", pigeon, 0);
add("flag", flag);
for (const kind of ["pine", "bamboo", "maple", "plum"] as const) add(`tree:${kind}`, trees[kind], 0.4);
for (const kind of SIZES) add(`rock:${kind}`, (b) => rock(b, kind));
for (const kind of SIZES) add(`peak:${kind}`, (b) => peak(b, kind), 0.8);
add("bridge", bridge);
add("gate", passGate, 0.4);
add("lantern", lantern);
for (const building of BUILDINGS) {
  for (const sect of SECTS) {
    for (const size of SIZES) add(`building:${building}:${sect}:${size}`, (b) => buildingBuilders[building](b, styles[sect], size), 0.4);
  }
}
for (const sect of SECTS) add(`mountain:${sect}`, (b) => mountain(b, sect), 1.2);

/** Mọi mã hợp lệ, theo nhóm. */
export const MODEL_IDS: readonly ModelId[] = [...recipes.keys()];

const built = new Map<ModelId, BufferGeometry>();

export function getModel(id: ModelId): BufferGeometry {
  let geometry = built.get(id);
  if (!geometry) {
    const recipe = recipes.get(id);
    if (!recipe) throw new Error(`Không có model "${id}"`);
    const sculpt = new Sculpt(id);
    recipe.draw(sculpt);
    geometry = sculpt.finish(recipe.contact);
    geometry.name = id;
    built.set(id, geometry);
  }
  return geometry;
}
