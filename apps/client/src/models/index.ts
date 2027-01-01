/**
 * Hợp đồng của bộ model. Model dựng bằng mã, không tải file ngoài.
 *
 * Hiệp khách, ma đầu, công trình và sơn môn là mid-poly: bề mặt cong được bo mượt, có chi tiết phụ, và có thêm bản
 * `far` nhẹ để vẽ từ xa. Đệ tử, cảnh vật và đồ vật giữ low-poly mặt phẳng, hai bản là một.
 *
 * Quy ước chung cho mọi model:
 * - `BufferGeometry` đã gộp thành một, không có index, có `position`, `normal` và `color` (không gian màu tuyến tính).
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
import { heroModels } from "./heroes/index.ts";
import { banditChief, boss, bossArm, bossBody } from "./monsters.ts";
import { mountain } from "./mountain.ts";
import { peak, rock, trees } from "./nature.ts";
import { styles } from "./palette.ts";
import { troop } from "./people.ts";
import { bridge, camp, cart, flag, lantern, node, passGate, pigeon, post, tower, trap } from "./props.ts";
import { type Lod, Sculpt } from "./sculpt.ts";
import { stronghold } from "./stronghold.ts";

export type { Lod } from "./sculpt.ts";
export { bossShoulder } from "./monsters.ts";
export { strongholdSlots } from "./mountain.ts";
export { portrait } from "./portrait.ts";

export type ModelId =
  // Người: cao khoảng 0,55 ô (đệ tử) và 0,75 ô (hiệp khách)
  | `troop:${SectId | "bandit"}:${BranchId}`
  | `hero:${HeroId}`
  | "hero:bandit"
  | "boss"
  // Ma đầu tách đôi để vung đao: đặt `boss:arm` ở `bossShoulder` rồi xoay quanh trục x. Góc 0 thì khít như `boss`
  | "boss:body"
  | "boss:arm"
  // Trên bản đồ: sơn môn chiếm 3 × 3 ô, ba cỡ theo cấp 1–3, 4–7, 8–10
  | `stronghold:${SectId}:${1 | 2 | 3}`
  | `node:${ResourceId}`
  | `camp:${1 | 2 | 3}`
  | "post"
  | "cart"
  | "pigeon"
  | "flag"
  // Cơ quan đặt trên bản đồ: bẫy nằm trong 1 ô, tháp canh cao khoảng 1,6 ô
  | "trap"
  | "tower"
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
  /** Bộ phận rời: gốc tọa độ ở khớp nối, không dời đáy về y = 0. */
  hang?: boolean;
};

const SIZES = [1, 2, 3] as const;
const recipes = new Map<ModelId, Recipe>();
const add = (id: ModelId, draw: Recipe["draw"], contact = 0.3) => recipes.set(id, { draw, contact });

for (const who of [...SECTS, "bandit"] as const) {
  for (const branch of BRANCHES) add(`troop:${who}:${branch}`, (b) => troop(b, who, branch), 0.2);
}
for (const id of HEROES) add(`hero:${id}`, heroModels[id].draw, 0.25);
add("hero:bandit", banditChief, 0.25);
add("boss", boss, 0.4);
add("boss:body", bossBody, 0.4);
recipes.set("boss:arm", { draw: bossArm, contact: 0, hang: true });
for (const sect of SECTS) for (const size of SIZES) add(`stronghold:${sect}:${size}`, (b) => stronghold(b, sect, size), 0.4);
for (const kind of RESOURCES) add(`node:${kind}`, (b) => node(b, kind));
for (const size of SIZES) add(`camp:${size}`, (b) => camp(b, size));
add("post", post);
add("cart", cart);
add("pigeon", pigeon, 0);
add("flag", flag);
add("trap", trap, 0.1);
add("tower", tower);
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

const built = new Map<string, BufferGeometry>();
/** Chỉ các nhóm này có bản `far` riêng. */
const DETAILED = /^(hero|boss|stronghold|building)/;

export function getModel(id: ModelId, lod: Lod = "near"): BufferGeometry {
  const version: Lod = DETAILED.test(id) ? lod : "near";
  const key = `${version}:${id}`;
  let geometry = built.get(key);
  if (!geometry) {
    const recipe = recipes.get(id);
    if (!recipe) throw new Error(`Không có model "${id}"`);
    const sculpt = new Sculpt(id, version);
    recipe.draw(sculpt);
    geometry = sculpt.finish(recipe.contact, recipe.hang);
    geometry.name = id;
    built.set(key, geometry);
  }
  return geometry;
}
