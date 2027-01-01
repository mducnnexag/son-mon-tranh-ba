/** Việc phụ nên làm khi nhiệm vụ chính đang phải chờ, hoặc khi quân còn mỏng quá chưa đánh được. */
import { bandit, buildCost, items, RESOURCES, unlocks, type BuildingId, type HeroId, type ItemId, type ResourceId, type Resources } from "@smtb/config";
import type { ArmyView, PlayerView } from "@smtb/protocol";
import { countTroops } from "@smtb/sim/shared";
import { canTrain, meanwhile, type Destination } from "../activities/objective.ts";
import { openStage } from "./stage.ts";
import { levelUp } from "./tasks.ts";

type Speed = Extract<ItemId, "speed_1h" | "speed_5m">;
export type Aside =
  | { do: "build"; building: BuildingId }
  | { do: "train" }
  | { do: "hero"; hero: HeroId; level: number }
  | { do: "stage"; index: number }
  | { do: "dungeon"; going: boolean }
  | { do: "arena"; left: number }
  /** Đốt hương cho một công trình đang xây, hoặc cho tốp đang luyện. */
  | { do: "speed"; item: Speed; on: BuildingId | "troops" }
  | { do: "bandit" }
  | { do: "gather"; resource: ResourceId };

type Me = Pick<PlayerView, "buildings" | "builds" | "training" | "armySize" | "maxArmies" | "campaign" | "dungeon" | "arena" | "heroes" | "sect" | "troops" | "garrisonHero" | "items">;
type Options = {
  now: number;
  /** Việc kế tiếp thiếu quân: luyện trước cả xây, và đừng cho ai đi đâu. */
  thin?: boolean;
  /** Đang chờ luyện cho xong. */
  drilling?: boolean;
  /** Đạo quân của nhiệm vụ đã lên đường, đạo còn lại được đi việc khác. */
  sent?: boolean;
  /** Giặc sắp tới: giữ hết quân ở nhà. */
  stay?: boolean;
};

/** Ít hơn chừng này thì gánh về chẳng được bao nhiêu. */
const PORTERS = 50;
/** Hương cháy gần hết tác dụng mới đáng đốt: hàng chờ phải còn ít nhất chừng này phần thời gian nó rút được. */
const WORTH = 0.8;

/** Nén hương dài nhất đốt được mà không phí, cho tốp quân hoặc công trình đang dở. Chính Điện trước, rồi tới nhà còn lâu nhất. */
function speedUp(me: Me, now: number, troopsFirst: boolean): Aside | null {
  const builds = [...me.builds].sort((a, b) => Number(b.building === "main_hall") - Number(a.building === "main_hall") || b.end - a.end).map((b) => ({ on: b.building as BuildingId | "troops", end: b.end }));
  const troops = me.training ? [{ on: "troops" as const, end: me.training.end }] : [];
  for (const { on, end } of troopsFirst ? [...troops, ...builds] : [...builds, ...troops]) {
    const item = (["speed_1h", "speed_5m"] as const).find((id) => me.items[id] && end - now >= items[id].seconds * 1000 * WORTH);
    if (item) return { do: "speed", item, on };
  }
  return null;
}

/**
 * Xếp theo thứ tự nên làm: việc chạy nền trước (xây, luyện), cho hiệp khách lên cấp, rồi tới việc đánh được ngay mà không tốn
 * quân (Hành Tẩu, Bí Cảnh, Lôi Đài). Hết việc mới đốt hương cho khỏi đợi, sau cùng là cho đạo quân đang rảnh đi dẹp trại hay gánh đồ.
 */
export function asideFor(me: Me, have: Resources, armies: readonly Pick<ArmyView, "mode">[], { now, thin = false, drilling = false, sent = false, stay = false }: Options): Aside | null {
  if (thin) {
    const drill = canTrain(me, have) ? ({ do: "train" } as const) : me.training ? speedUp({ ...me, builds: [] }, now, true) : null;
    if (drill) return drill;
  }
  const building = meanwhile(me, have);
  if (building) return building === "training" ? { do: "train" } : { do: "build", building };
  const hero = [...me.heroes].sort((a, b) => b.level - a.level).find((h) => levelUp(h, me.items));
  if (hero) return { do: "hero", hero: hero.id, level: hero.level + 1 };
  const index = openStage(me);
  if (index !== null) return { do: "stage", index };
  const hall = me.buildings.main_hall;
  if (hall >= unlocks.dungeon && (me.dungeon.run || me.dungeon.runs > 0)) return { do: "dungeon", going: !!me.dungeon.run };
  if (hall >= unlocks.arena && me.arena.attempts > 0) return { do: "arena", left: me.arena.attempts };
  const speed = speedUp(me, now, drilling);
  if (speed) return speed;
  // Chừa lại một đạo cho nhiệm vụ: đạo cuối mà đi gánh đồ thì việc chính phải đợi nó về.
  const slots = me.maxArmies - armies.filter((a) => a.mode !== "scout").length;
  const home = countTroops(me.troops);
  if (stay || thin || slots < (sent ? 1 : 2) || home < PORTERS || !me.heroes.some((h) => !h.armyId && h.id !== me.garrisonHero)) return null;
  const least = RESOURCES.reduce((a, b) => (have[b] < have[a] ? b : a));
  // Kho đã dư để lên hai lần Chính Điện thì gánh thêm cũng vậy, đi dẹp trại còn được kinh nghiệm.
  if (have[least] >= buildCost("main_hall", Math.min(hall + 1, 10)).food * 2 && home >= bandit(1).troops * 2) return { do: "bandit" };
  return { do: "gather", resource: least };
}

export function asideTo(aside: Aside): Destination {
  const upgrade = (building: BuildingId): Destination => ({ go: "panel", panel: { kind: "building", building, tab: "upgrade" } });
  const drill: Destination = { go: "panel", panel: { kind: "building", building: "training" }, job: true };
  switch (aside.do) {
    case "build":
      return upgrade(aside.building);
    case "train":
      return drill;
    case "speed":
      return aside.on === "troops" ? drill : upgrade(aside.on);
    case "hero":
      return { go: "panel", panel: { kind: "heroes", hero: aside.hero } };
    case "stage":
      return { go: "panel", panel: { kind: "activities", tab: "campaign" } };
    case "dungeon":
      return { go: "panel", panel: { kind: "activities", tab: "dungeon" } };
    case "arena":
      return { go: "panel", panel: { kind: "activities", tab: "arena" } };
    case "bandit":
      return { go: "map", search: { find: "bandit", minLevel: 1 } };
    case "gather":
      return { go: "map", search: { find: "node", resource: aside.resource } };
  }
}
