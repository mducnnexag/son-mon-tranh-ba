/** Từ điều kiện của nhiệm vụ suy ra câu việc cần làm và nơi cần tới. Thuần tính toán để kiểm thử được. */
import {
  army as armyRules,
  daily as dailyRules,
  MAX_BUILDING_LEVEL,
  SECT_HEROES,
  techniques,
  troops as troopSpecs,
  unlocks,
  type BuildingId,
  type Objective,
  type ResourceId,
  type SectId,
} from "@smtb/config";
import { countTroops, positionAt, type Moving } from "@smtb/sim/shared";
import type { MapObject, PlayerView, QuestView, StrongholdView, Target } from "@smtb/protocol";
import { branches, buildings, resourceNames } from "@smtb/text";
import { full } from "../kit/format.ts";
import type { Panel } from "../../state/ui.ts";

export function objectiveText(o: Objective, goal = "count" in o ? o.count : 0): string {
  const n = full(goal);
  if (o.kind === "reach") {
    switch (o.what) {
      case "building":
        return `Nâng ${buildings[o.building].name} lên cấp ${o.level}`;
      case "troops":
        return `Có đủ ${n} đệ tử`;
      case "power":
        return `Đạt ${n} lực chiến`;
      case "techniques":
        return `Tham ngộ ${n} võ công`;
      case "foreign_techniques":
        return `Tham ngộ ${n} võ công của phái khác`;
      case "hero_level":
        return `Có một hiệp khách đạt cấp ${o.level}`;
      case "guild":
        return "Vào một bang hội";
      case "campaign":
        return `Vượt ải ${o.stage} ở Hành Tẩu`;
      case "tracking":
        return "Chọn một võ công để truy tầm";
    }
  }
  switch (o.what) {
    case "build":
      return `Nâng cấp công trình ${n} lần`;
    case "train":
      return `Luyện ${n} đệ tử${o.branch ? ` ${branches[o.branch].name}` : ""}`;
    case "heal":
      return `Chữa lành ${n} đệ tử`;
    case "gather":
      return `Mang về ${n} ${o.resource ? resourceNames[o.resource].toLowerCase() : "tài nguyên"} từ mỏ`;
    case "bandit":
      return `Diệt ${n} toán sơn tặc${o.minLevel && o.minLevel > 1 ? ` từ cấp ${o.minLevel}` : ""}`;
    case "raid":
      return `Cướp thành công ${n} sơn môn`;
    case "field_win":
      return `Thắng ${n} đạo quân ngoài bản đồ`;
    case "fragment":
      return `Thu được ${n} tàn quyển`;
    case "scout":
      return `Do thám ${n} lần`;
    case "help":
      return `Giúp đồng môn ${n} lần`;
    case "rally":
      return `Góp quân tập kết ${n} lần`;
    case "reinforce":
      return `Viện trợ đồng minh ${n} lần`;
    case "arena":
      return `Đấu Lôi Đài ${n} trận`;
    case "dungeon_floor":
      return `Vượt ${n} tầng Bí Cảnh`;
    case "escort":
      return `Áp tiêu tới nơi ${n} chuyến`;
    case "encounter":
      return `Giải quyết ${n} kỳ ngộ`;
    case "boss":
      return `Góp sức đánh Ma Đầu ${n} lần`;
  }
}

/** Cần đi tìm gì trên bản đồ. */
export type Search =
  | { find: "bandit"; minLevel: number }
  | { find: "node"; resource: ResourceId | null }
  | { find: "stronghold"; sect: SectId | null }
  | { find: "ally" }
  | { find: "army" };

/** `panel`: mở bảng. `map`: bay tới mục tiêu hợp nhất rồi chọn nó. */
export type Destination = { go: "panel"; panel: Panel } | { go: "map"; search: Search };

type Me = Pick<PlayerView, "buildings" | "builds" | "tracking" | "sect" | "fragments" | "guildId">;

/** Công trình nên nâng tiếp: thấp nhất trong số chưa chạm trần của Chính Điện, hết thì tới Chính Điện. */
export function nextBuilding(me: Pick<Me, "buildings" | "builds">): BuildingId {
  const hall = me.buildings.main_hall;
  const open = (Object.keys(me.buildings) as BuildingId[])
    .filter((b) => b !== "main_hall" && me.buildings[b] < Math.min(hall, MAX_BUILDING_LEVEL) && !me.builds.some((q) => q.building === b))
    .sort((a, b) => me.buildings[a] - me.buildings[b]);
  return open[0] ?? "main_hall";
}

export function destination(o: Objective, me: Me): Destination {
  const open = (panel: Panel): Destination => ({ go: "panel", panel });
  const building = (id: BuildingId) => open({ kind: "building", building: id });
  const map = (search: Search): Destination => ({ go: "map", search });
  if (o.kind === "reach") {
    switch (o.what) {
      case "building":
        // Công trình khác không vượt được cấp Chính Điện, nên khi bị chặn thì dẫn tới Chính Điện trước.
        return building(o.building !== "main_hall" && me.buildings[o.building] >= me.buildings.main_hall ? "main_hall" : o.building);
      case "troops":
        return building("training");
      case "power":
        return building(nextBuilding(me));
      case "techniques":
      case "foreign_techniques":
      case "tracking":
        return open({ kind: "library" });
      case "hero_level":
        return open({ kind: "heroes" });
      case "guild":
        return me.buildings.main_hall < unlocks.guild ? building("main_hall") : open({ kind: "guild" });
      case "campaign":
        return me.buildings.main_hall < unlocks.campaign ? building("main_hall") : open({ kind: "activities", tab: "campaign" });
    }
  }
  const activity = (tab: NonNullable<Extract<Panel, { kind: "activities" }>["tab"]>, level = 1) =>
    me.buildings.main_hall < level ? building("main_hall") : open({ kind: "activities", tab });
  const guild = () => (me.buildings.main_hall < unlocks.guild && !me.guildId ? building("main_hall") : open({ kind: "guild" }));
  switch (o.what) {
    case "build":
      return building(nextBuilding(me));
    case "train":
      return building("training");
    case "heal":
      return building("clinic");
    case "gather":
      return map({ find: "node", resource: o.resource ?? null });
    case "bandit":
      return map({ find: "bandit", minLevel: o.minLevel ?? 1 });
    case "raid":
    case "scout":
      return map({ find: "stronghold", sect: me.tracking && o.what === "raid" ? techniques[me.tracking].sect : null });
    case "fragment":
      return me.tracking ? map({ find: "stronghold", sect: techniques[me.tracking].sect }) : open({ kind: "library" });
    case "field_win":
      return map({ find: "army" });
    case "help":
    case "rally":
      return guild();
    case "reinforce":
      return me.guildId ? map({ find: "ally" }) : guild();
    case "arena":
      return activity("arena", unlocks.arena);
    case "dungeon_floor":
      return activity("dungeon", unlocks.dungeon);
    case "escort":
      return activity("escort", unlocks.escort);
    case "encounter":
      return activity("encounters");
    case "boss":
      return activity("boss");
  }
}

export type Found = { target: Target; x: number; y: number };
type Seeker = Pick<PlayerView, "id" | "x" | "y" | "power" | "troops" | "armySize">;

/** Sơn tặc cấp này cần khoảng chừng này quân mới thắng thoải mái. Cùng công thức với `bandit()` trong cấu hình. */
const comfortable = (level: number) => 70 * 1.42 ** (level - 1) * 1.3;

/** Mục tiêu hợp nhất cho nhiệm vụ: gần, và vừa sức. */
export function findTarget(
  search: Search,
  me: Seeker,
  world: { objects: Iterable<MapObject>; strongholds: Iterable<StrongholdView>; armies: Iterable<Moving & { id: string; owner: string | null; guild: string | null; mode: string }>; guildTag: string | null; now: number },
): Found | null {
  let best: { score: number; found: Found } | null = null;
  const offer = (score: number, target: Target, x: number, y: number) => {
    if (!best || score < best.score) best = { score, found: { target, x, y } };
  };
  const far = (x: number, y: number) => Math.hypot(x - me.x, y - me.y);
  switch (search.find) {
    case "bandit": {
      const force = Math.min(me.armySize, countTroops(me.troops));
      for (const o of world.objects) {
        if (o.kind !== "bandit" || o.level < search.minLevel || o.fighting) continue;
        // Mục tiêu quá sức bị đẩy xuống cuối chứ không loại hẳn, vì vẫn có thể là lựa chọn duy nhất.
        offer(far(o.x, o.y) + Math.max(0, comfortable(o.level) / Math.max(1, force) - 1) * 200, { kind: "bandit", id: o.id }, o.x, o.y);
      }
      break;
    }
    case "node":
      for (const o of world.objects)
        if (o.kind === "node" && !o.by && o.left > 0 && (!search.resource || o.resource === search.resource)) offer(far(o.x, o.y) - o.level, { kind: "node", id: o.id }, o.x, o.y);
      break;
    case "stronghold":
      for (const s of world.strongholds) {
        if (s.id === me.id || s.shieldUntil > world.now || (s.guild && s.guild === world.guildTag)) continue;
        const ratio = s.power / Math.max(1, me.power);
        // Dưới 0,8 thì mất phần thưởng và tăng ác danh, trên 1,2 thì dễ thua.
        const fit = ratio < 0.8 ? (0.8 - ratio) * 60 : Math.max(0, ratio - 1.2) * 40;
        offer(far(s.x, s.y) + fit + (search.sect && s.sect !== search.sect ? 60 : 0), { kind: "stronghold", id: s.id }, s.x, s.y);
      }
      break;
    case "ally":
      for (const s of world.strongholds) if (s.id !== me.id && s.guild && s.guild === world.guildTag) offer(far(s.x, s.y) - (s.underAttack ? 1_000 : 0), { kind: "stronghold", id: s.id }, s.x, s.y);
      break;
    case "army":
      for (const a of world.armies) {
        if (a.owner === me.id || a.mode === "scout" || (a.guild && a.guild === world.guildTag)) continue;
        const at = positionAt(a, world.now);
        offer(far(at.x, at.y) + (a.mode === "gather" ? -10 : 0), { kind: "army", id: a.id }, Math.round(at.x), Math.round(at.y));
      }
      break;
  }
  return (best as { found: Found } | null)?.found ?? null;
}

// ───────────── Nhiệm vụ nào đang cần để mắt ─────────────

export const isDone = (q: Pick<QuestView, "progress" | "goal">): boolean => q.progress >= q.goal;

export type Focus =
  | { kind: "claim"; quest: QuestView }
  | { kind: "chapter" }
  | { kind: "do"; quest: QuestView }
  | { kind: "none" };

/** Ưu tiên nhận thưởng trước, rồi tới việc đầu tiên còn dở. */
export function focusOf(quests: PlayerView["quests"]): Focus {
  const ready = quests.main.find((q) => isDone(q) && !q.claimed);
  if (ready) return { kind: "claim", quest: ready };
  if (quests.chapterClaimable) return { kind: "chapter" };
  const next = quests.main.find((q) => !q.claimed);
  return next ? { kind: "do", quest: next } : { kind: "none" };
}

/** Việc của nhiệm vụ đang tự chạy, chỉ cần chờ: trả về hàng chờ tương ứng. */
export function waitingFor(o: Objective, me: Pick<PlayerView, "builds" | "training" | "healing">): { kind: "building" | "training" | "healing"; start: number; end: number } | null {
  if (o.kind === "reach" && o.what === "building") {
    const queue = me.builds.find((b) => b.building === o.building);
    return queue ? { kind: "building", start: queue.start, end: queue.end } : null;
  }
  if (o.kind === "count" && o.what === "build" && me.builds.length > 0) {
    const queue = me.builds.reduce((a, b) => (b.end < a.end ? b : a));
    return { kind: "building", start: queue.start, end: queue.end };
  }
  const trains = (o.kind === "count" && o.what === "train") || (o.kind === "reach" && o.what === "troops");
  if (trains && me.training && !(o.kind === "count" && o.what === "train" && o.branch && troopSpecs[me.training.troop].branch !== o.branch)) {
    return { kind: "training", start: me.training.start, end: me.training.end };
  }
  if (o.kind === "count" && o.what === "heal" && me.healing) return { kind: "healing", start: me.healing.start, end: me.healing.end };
  return null;
}

/** Số việc nhận thưởng được, để đặt chấm đỏ. */
export function claimable(me: Pick<PlayerView, "quests" | "daily" | "bounties">): { main: number; daily: number; bounty: number; total: number } {
  const main = me.quests.main.filter((q) => isDone(q) && !q.claimed).length + (me.quests.chapterClaimable ? 1 : 0);
  const chestMarks = dailyChests(me.daily);
  const daily = me.daily.quests.filter((q) => isDone(q) && !q.claimed).length + chestMarks.filter((c) => c.state === "ready").length;
  const bounty = me.bounties.board.filter((b) => b.state === "done").length;
  return { main, daily, bounty, total: main + daily + bounty };
}

export function dailyChests(d: PlayerView["daily"]): { index: number; at: number; state: "locked" | "ready" | "opened" }[] {
  return dailyRules.chests.map((at, index) => ({ index, at, state: d.chests[index] ? "opened" : d.points >= at ? "ready" : "locked" }));
}

/** Hiệp khách đầu tiên của phái, dùng làm người dẫn chuyện. */
export const narrator = (sect: SectId) => SECT_HEROES[sect][0];
/** Ước lượng phút đi từ nhà tới một ô. Đường thật vòng hơn đường chim bay một chút. */
export const travelMinutes = (cells: number, speedShare = 1): number => Math.max(1, Math.round((cells * 1.15) / (armyRules.baseSpeed * speedShare) / 60));
