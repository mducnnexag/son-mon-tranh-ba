/**
 * Bản đồ nhìn từ phía giao diện: địa hình, quan hệ với mình, vị trí của mục tiêu, đường đi.
 * Mọi hàm đọc `strongholds`, `objects`, `armies` ở đây đều tự theo dõi `*Rev` tương ứng, nên component gọi chúng luôn vẽ lại khi dữ liệu đổi.
 */
import type { ArmyView, MapObject, OwnArmy, StrongholdView, Target } from "@smtb/protocol";
import { generateTerrain, positionAt, type Terrain } from "@smtb/sim/shared";
import { armies, armiesRev, guild, me, objects, objectsRev, strongholds, strongholdsRev, world, worldNow } from "../state/game.ts";
import { cameraAt, cameraTo, panel, scene, selection } from "../state/ui.ts";
import { routeTo, type Route } from "./logic/march.ts";

let cached: { key: string; terrain: Terrain } | null = null;
/** Dựng một lần cho mỗi thế giới. */
export function getTerrain(): Terrain | null {
  const info = world.value;
  if (!info) return null;
  const key = `${info.seed}:${info.mapSize}`;
  if (cached?.key !== key) cached = { key, terrain: generateTerrain(info.seed, info.mapSize) };
  return cached.terrain;
}

/** `mine`: của mình. `ally`: cùng bang. `npc`: máy giữ. `foe`: mọi người còn lại. */
export type Relation = "mine" | "ally" | "foe" | "npc";
const sameGuild = (tag: string | null): boolean => !!tag && !!guild.value && (guild.value.tag === tag || guild.value.id === tag);
export function relationOf(s: Pick<StrongholdView, "id" | "guild" | "npc">): Relation {
  if (s.id === me.value?.id) return "mine";
  if (sameGuild(s.guild)) return "ally";
  return s.npc ? "npc" : "foe";
}
export function armyRelation(army: ArmyView): Relation {
  if (army.owner && army.owner === me.value?.id) return "mine";
  if (sameGuild(army.guild)) return "ally";
  return army.owner ? "foe" : "npc";
}

export type MyArmy = ArmyView & { own: OwnArmy };
/** Các đạo quân có người của mình, kể cả liên quân do người khác dẫn. Chim câu không tính. */
export function myArmies(): MyArmy[] {
  void armiesRev.value;
  const player = me.value;
  if (!player) return [];
  const led = new Set(player.heroes.map((h) => h.armyId));
  return [...armies.values()].filter((a): a is MyArmy => !!a.own && a.mode !== "scout" && (a.owner === player.id || led.has(a.id))).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Sơn môn của mình như trên bản đồ. Tin `me` tới trước tin `strongholds`, nên phải theo dõi riêng. */
export function myStronghold(): StrongholdView | null {
  void strongholdsRev.value;
  return (me.value && strongholds.get(me.value.id)) ?? null;
}

export type Place = { x: number; y: number };
/** Vị trí lúc này của mục tiêu, `null` nếu không còn thấy. */
export function placeOf(target: Target): Place | null {
  void [strongholdsRev.value, objectsRev.value, armiesRev.value];
  switch (target.kind) {
    case "cell":
      return target;
    case "stronghold":
      return strongholds.get(target.id) ?? null;
    case "army": {
      const army = armies.get(target.id);
      if (!army) return null;
      const { x, y } = positionAt(army, worldNow());
      return { x: Math.round(x), y: Math.round(y) };
    }
    default:
      return objects.get(target.id) ?? null;
  }
}
export function objectOf<K extends MapObject["kind"]>(target: Target, kind: K): Extract<MapObject, { kind: K }> | null {
  void objectsRev.value;
  const object = target.kind === kind ? objects.get((target as { id: string }).id) : undefined;
  return object?.kind === kind ? (object as Extract<MapObject, { kind: K }>) : null;
}

/** Bẫy hoặc tháp. Đích hành quân gọi chung là `structure`. */
export function structureOf(target: Target): Extract<MapObject, { kind: "trap" | "tower" }> | null {
  void objectsRev.value;
  const object = target.kind === "structure" ? objects.get(target.id) : undefined;
  return object?.kind === "trap" || object?.kind === "tower" ? object : null;
}

const routes = new Map<string, Route | null>();
/** Đường từ một chỗ tới chỗ khác, mặc định là từ sơn môn của mình. */
export function routeFrom(to: Place, from: Place | null = me.value): Route | null {
  const terrain = getTerrain();
  if (!terrain || !from) return null;
  const key = `${terrain.size}:${Math.round(from.x)},${Math.round(from.y)}>${to.x},${to.y}`;
  if (!routes.has(key)) {
    if (routes.size > 60) routes.clear();
    routes.set(key, routeTo(terrain, from, to));
  }
  return routes.get(key)!;
}

/** Đang ở bản đồ, không bảng nào che, và ô này nằm trong màn hình. */
export function inSight(at: { x: number; y: number }): boolean {
  const { x, y, width, height } = cameraAt.value;
  return scene.value === "map" && !panel.value && Math.abs(at.x - x) < width * 0.4 && Math.abs(at.y - y) < height * 0.4;
}

/** Đưa người chơi tới một chỗ trên bản đồ và chọn luôn thứ ở đó. */
export function goTo(place: Place | null, target: Target | null = null): void {
  if (!place) return;
  panel.value = null;
  scene.value = "map";
  selection.value = target;
  cameraTo.value = { x: place.x, y: place.y, zoom: "near" };
}
