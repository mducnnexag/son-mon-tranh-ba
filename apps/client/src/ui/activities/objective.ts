/** Từ điều kiện của nhiệm vụ suy ra câu việc cần làm và nơi cần tới. Thuần tính toán để kiểm thử được. */
import {
  army as armyRules,
  bandit,
  BUILDINGS,
  daily as dailyRules,
  economy,
  healCost,
  MAX_BUILDING_LEVEL,
  RESOURCES,
  STAGES,
  recruit,
  structures,
  TECHNIQUES,
  techniques,
  trainCost,
  troops as troopSpecs,
  unlocks,
  type BranchId,
  type BuildingId,
  type Objective,
  type QuestId,
  type ResourceId,
  type Resources,
  type SectId,
} from "@smtb/config";
import { canPlaceStronghold, countTroops, Ground, isWalkable, positionAt, type Moving, type Terrain } from "@smtb/sim/shared";
import type { ArmyView, MapObject, PlayerView, QuestView, StrongholdView, Target } from "@smtb/protocol";
import type { Panel } from "../../state/ui.ts";
import { leadModifiers } from "../commanders.ts";
import { upgradeBlock } from "../logic/buildings.ts";
import { completes } from "../logic/library.ts";
import { gatherRate } from "../logic/march.ts";
import { STRONG } from "../logic/raid.ts";
import { questInfo } from "./content.ts";

/** Cần đi tìm gì trên bản đồ. */
export type Search =
  | { find: "bandit"; minLevel: number }
  | { find: "node"; resource: ResourceId | null }
  /** `scout`: chỉ cần thả chim câu, đừng đem quân tới. */
  | { find: "stronghold"; sect: SectId | null; scout?: true }
  | { find: "ally" }
  /** Môn phái ẩn cư, để Nga Mi tới chữa bệnh. */
  | { find: "hermit" }
  /** Sơn môn của mình. */
  | { find: "home" }
  | { find: "army" }
  /** Ô rừng hoặc đèo để nấp, và ô trống gần nhà để đặt bẫy. */
  | { find: "lair" }
  | { find: "yard" };

/** `panel`: mở bảng. `map`: bay tới mục tiêu hợp nhất rồi chọn nó. */
/** `job`: tới công trình để luyện quân hay chữa thương, không phải để nâng cấp. */
export type Destination = { go: "panel"; panel: Panel; job?: true } | { go: "map"; search: Search };

type Me = Pick<PlayerView, "buildings" | "builds" | "tracking" | "sect" | "fragments" | "items" | "learned" | "guildId" | "encounters" | "healing" | "wounded" | "aidReadyAt" | "incoming" | "campaign"> & {
  /** Nhà đang bị đánh: giặc đã tới cổng nên không còn trong `incoming`. */
  besieged?: boolean;
};

/** Người bị thương chiếm từ chừng này số cần có thì chữa trước, rẻ và nhanh hơn luyện người mới. */
const MANY_HURT = 0.05;
/** Nên tới Dược Lư trước khi luyện thêm: nhiều người đang nằm đó mà thầy thuốc còn rảnh tay. */
export const healFirst = (o: Objective, me: Pick<Me, "healing" | "wounded">): boolean => o.kind === "reach" && o.what === "troops" && !me.healing && countTroops(me.wounded) >= o.count * MANY_HURT;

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
  const building = (id: BuildingId) => open({ kind: "building", building: id, tab: "upgrade" });
  const work = (id: BuildingId): Destination => ({ go: "panel", panel: { kind: "building", building: id }, job: true });
  const map = (search: Search): Destination => ({ go: "map", search });
  const inn = () => (me.buildings.main_hall < recruit.minMainHall ? building("main_hall") : open({ kind: "heroes", tab: "inn" }));
  if (o.kind === "reach") {
    switch (o.what) {
      case "building":
        // Công trình khác không vượt được cấp Chính Điện, nên khi bị chặn thì dẫn tới Chính Điện trước.
        return building(o.building !== "main_hall" && me.buildings[o.building] >= me.buildings.main_hall ? "main_hall" : o.building);
      case "troops":
        return work(healFirst(o, me) ? "clinic" : "training");
      case "power":
        return building(nextBuilding(me));
      case "techniques":
      case "foreign_techniques": {
        // Thiếu mảnh thì vào Tàng Kinh Các chỉ để nhìn: dẫn thẳng tới nhà phái có mảnh đang truy tầm.
        const quarry = quarryOf(o.what === "foreign_techniques", me);
        return quarry ? map({ find: "stronghold", sect: quarry }) : open({ kind: "library" });
      }
      case "tracking":
        return open({ kind: "library" });
      case "hero_level":
        return open({ kind: "heroes" });
      case "heroes":
        return inn();
      case "guild":
        return me.buildings.main_hall < unlocks.guild ? building("main_hall") : open({ kind: "guild" });
      case "campaign": {
        // Ải kế tiếp có thể đòi Chính Điện cao hơn mức mở Hành Tẩu.
        const next = STAGES[me.campaign.stars.filter(Boolean).length];
        return me.buildings.main_hall < (next?.minMainHall ?? unlocks.campaign) ? building("main_hall") : open({ kind: "activities", tab: "campaign" });
      }
    }
  }
  const activity = (tab: NonNullable<Extract<Panel, { kind: "activities" }>["tab"]>, level = 1) =>
    me.buildings.main_hall < level ? building("main_hall") : open({ kind: "activities", tab });
  const guild = () => (me.buildings.main_hall < unlocks.guild && !me.guildId ? building("main_hall") : open({ kind: "guild" }));
  switch (o.what) {
    case "build":
      return building(nextBuilding(me));
    case "train":
      return work("training");
    case "heal":
      return work("clinic");
    case "gather":
      return map({ find: "node", resource: o.resource ?? null });
    case "bandit":
      return map({ find: "bandit", minLevel: o.minLevel ?? 1 });
    case "recruit":
      return inn();
    case "ambush":
      return map({ find: "lair" });
    case "trap":
      return map({ find: "yard" });
    case "scout":
      return map({ find: "stronghold", sect: null, scout: true });
    case "aid":
      return map({ find: "hermit" });
    case "defend":
      return map({ find: "home" });
    case "duel":
    case "raid":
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
      // Kỳ ngộ chỉ gặp dọc đường, chưa có chuyện nào đợi thì phải xuất quân đã.
      return me.encounters.length > 0 ? activity("encounters") : map({ find: "bandit", minLevel: 1 });
    case "boss":
      return activity("boss");
  }
}

export type Found = { target: Target; x: number; y: number };
type Seeker = Pick<PlayerView, "id" | "x" | "y" | "power" | "troops" | "armySize">;

/** Đông gấp đôi toán cướp thì thắng mà không hao bao nhiêu. */
const comfortable = (level: number) => bandit(level).troops * 2;

/** Nhà mạnh quá thì đứng sau mọi nhà vừa sức, dù có gần hay đúng phái đang cần tới đâu: đem quân tới đó là mất trắng. */
const TOO_STRONG = 1_000;

/** Sơn môn cướp được, xếp từ hợp nhất: vừa sức, gần, đúng phái đang cần tàn quyển. */
export function rankFoes(me: Pick<Seeker, "id" | "x" | "y" | "power">, all: Iterable<StrongholdView>, options: { guildTag: string | null; now: number; sect?: SectId | null }): { foe: StrongholdView; far: number }[] {
  const scored: { foe: StrongholdView; far: number; score: number }[] = [];
  for (const foe of all) {
    if (foe.id === me.id || foe.shieldUntil > options.now || (foe.guild && foe.guild === options.guildTag)) continue;
    const ratio = foe.power / Math.max(1, me.power);
    // Dưới 0,8 thì mất phần thưởng và tăng ác danh, trên 1,2 thì dễ thua.
    const fit = ratio < 0.8 ? (0.8 - ratio) * 60 : Math.max(0, ratio - 1.2) * 40;
    const far = Math.hypot(foe.x - me.x, foe.y - me.y);
    scored.push({ foe, far, score: far + fit + (options.sect && foe.sect !== options.sect ? 60 : 0) + (ratio > STRONG ? TOO_STRONG : 0) });
  }
  return scored.sort((a, b) => a.score - b.score || (a.foe.id < b.foe.id ? -1 : 1));
}

/** Tìm chỗ nấp và chỗ đặt bẫy trong chừng này ô quanh nhà, hợp nhất là cách nhà `SPOT_BEST` ô. */
const SPOT_REACH = Math.min(18, structures.reach);
const SPOT_BEST = 7;

/** Mục tiêu hợp nhất cho nhiệm vụ: gần, và vừa sức. */
export function findTarget(
  search: Search,
  me: Seeker,
  world: { terrain?: Terrain | null; objects: Iterable<MapObject>; strongholds: Iterable<StrongholdView>; armies: Iterable<Moving & { id: string; owner: string | null; guild: string | null; mode: string }>; guildTag: string | null; now: number },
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
    case "stronghold": {
      const first = rankFoes(me, world.strongholds, { ...world, sect: search.sect })[0]?.foe;
      return first ? { target: { kind: "stronghold", id: first.id }, x: first.x, y: first.y } : null;
    }
    case "ally":
      for (const s of world.strongholds) if (s.id !== me.id && s.guild && s.guild === world.guildTag) offer(far(s.x, s.y) - (s.underAttack ? 1_000 : 0), { kind: "stronghold", id: s.id }, s.x, s.y);
      break;
    case "hermit":
      // Nhà đang bị đánh thì chưa vào chữa được.
      for (const s of world.strongholds) if (s.npc) offer(far(s.x, s.y) + (s.underAttack ? 1_000 : 0), { kind: "stronghold", id: s.id }, s.x, s.y);
      break;
    case "home":
      return { target: { kind: "stronghold", id: me.id }, x: me.x, y: me.y };
    case "army":
      for (const a of world.armies) {
        if (a.owner === me.id || a.mode === "scout" || (a.guild && a.guild === world.guildTag)) continue;
        const at = positionAt(a, world.now);
        offer(far(at.x, at.y) + (a.mode === "gather" ? -10 : 0), { kind: "army", id: a.id }, Math.round(at.x), Math.round(at.y));
      }
      break;
    case "lair":
    case "yard": {
      const { terrain } = world;
      if (!terrain) break;
      const homes = [...world.strongholds];
      const taken = [...world.objects];
      const lair = search.find === "lair";
      for (let y = Math.max(0, me.y - SPOT_REACH); y <= Math.min(terrain.size - 1, me.y + SPOT_REACH); y++) {
        for (let x = Math.max(0, me.x - SPOT_REACH); x <= Math.min(terrain.size - 1, me.x + SPOT_REACH); x++) {
          const ground = terrain.ground[y * terrain.size + x];
          const fits = lair ? (ground === Ground.forest || ground === Ground.pass) && isWalkable(terrain, x, y) : canPlaceStronghold(terrain, x, y);
          if (!fits || homes.some((s) => Math.hypot(s.x - x, s.y - y) <= structures.clear) || taken.some((o) => Math.hypot(o.x - x, o.y - y) < 1.5)) continue;
          // Cách nhà chừng vài ô: gần quá thì địch thấy nhà trước, xa quá thì không ai đi qua.
          offer(Math.abs(far(x, y) - SPOT_BEST), { kind: "cell", x, y }, x, y);
        }
      }
      break;
    }
  }
  return (best as { found: Found } | null)?.found ?? null;
}

// ───────────── Nhiệm vụ nào đang cần để mắt ─────────────

export const isDone = (q: Pick<QuestView, "progress" | "goal">): boolean => q.progress >= q.goal;

export type Focus =
  /** Trận đầu đời sắp đánh hoặc đang đánh: ở lại bản đồ mà xem. */
  | { kind: "watch"; quest: QuestView; army: Sent; target: Target }
  /** Đạo quân đã đào đủ cho nhiệm vụ: gọi về cho sớm. */
  | { kind: "recall"; quest: QuestView; army: Sent }
  | { kind: "claim"; quest: QuestView }
  | { kind: "chapter" }
  | { kind: "do"; quest: QuestView }
  | { kind: "none" };

type Busy = Pick<PlayerView, "quests" | "builds" | "training" | "healing" | "maxArmies" | "heroes"> & Me;
/** `digs`: loại tài nguyên của mỏ đạo này đang khai thác, khi còn thấy mỏ. */
type Sent = Pick<ArmyView, "id" | "mode" | "state" | "start" | "path" | "own"> & { digs?: ResourceId | null };

const undone = (q: QuestView): boolean => !q.claimed && !isDone(q);
/** Chính tuyến đang có việc loại này chưa xong. */
export const wants = (me: Pick<PlayerView, "quests">, what: Objective["what"]): boolean => me.quests.main.some((q) => undone(q) && questInfo(q.id).objective?.what === what);

/**
 * Trận đầu còn không quá chừng này là tới nơi thì thôi chỉ sang việc khác: làm dở việc kia là lỡ trận. Còn lâu hơn thì vừa
 * đủ đánh một ải Hành Tẩu, không để người mới ngồi nhìn quân đi.
 */
const WATCH_MS = 30_000;
/** Trận đầu đời đang tới gần hoặc đang đánh. Chỉ tính toán sơn tặc trong hồi một. */
function firstBattle(me: Busy, now: number, armies: readonly Sent[]): Extract<Focus, { kind: "watch" }> | null {
  const quest = me.quests.chapter === 0 && me.quests.main.find((q) => undone(q) && questInfo(q.id).objective?.what === "bandit");
  if (!quest) return null;
  for (const army of armies) {
    const target = army.own?.target;
    if (army.mode !== "attack" || target?.kind !== "bandit") continue;
    if (army.state === "fight" || (army.state === "march" && (army.own!.arriveAt ?? Infinity) - now <= WATCH_MS)) return { kind: "watch", quest, army, target };
  }
  return null;
}

/** Trừ hao giờ hai máy lệch nhau, để không gọi về lúc còn thiếu vài đơn vị. */
const DIG_SLACK_MS = 2_000;
/** Còn chưa tới chừng này là tự đầy gùi thì cứ để quân làm nốt. */
const RECALL_WORTH_MS = 30_000;
/** Đạo đang khai thác đã đào đủ phần nhiệm vụ còn thiếu. Tính theo tốc độ chậm nhất nên không bao giờ gọi hụt. */
function dugEnough(quest: QuestView, me: Busy, now: number, armies: readonly Sent[]): Sent | null {
  const { objective: o } = questInfo(quest.id);
  if (o?.what !== "gather") return null;
  for (const army of armies) {
    const { own, digs = null } = army;
    if (army.mode !== "gather" || army.state !== "gather" || !own || (o.resource && digs !== o.resource)) continue;
    const dug = ((now - army.start - DIG_SLACK_MS) / 3_600_000) * gatherRate(digs, leadModifiers(me, own.heroes), me.sect);
    if (dug >= quest.goal - quest.progress && (own.gatherEndsAt ?? Infinity) - now > RECALL_WORTH_MS) return army;
  }
  return null;
}

/** Việc còn dở và còn thiếu bao nhiêu. Chính tuyến trước, rồi việc giang hồ đã nhận, rồi việc ngày. */
export type Errand = { id: string; name: string; short: number };
type Tasks = Pick<PlayerView, "quests" | "daily" | "bounties">;
function errand(me: Tasks, fits: (o: Objective) => boolean): (Errand & { objective: Objective }) | null {
  const open = [...me.quests.main, ...me.bounties.board.filter((b) => b.state === "active").map((b) => ({ ...b, claimed: false })), ...me.daily.quests];
  for (const q of open) {
    const { name, objective } = questInfo(q.id);
    if (undone(q) && objective && fits(objective)) return { id: q.id, name, short: q.goal - q.progress, objective };
  }
  return null;
}
/** Việc thu thập hợp với mỏ này. Đã có đạo đi lo rồi thì thôi. */
export function gatherErrand(me: Tasks, resource: ResourceId, armies: readonly Pick<Sent, "mode" | "state">[]): Errand | null {
  if (armies.some((a) => a.mode === "gather" && a.state !== "return")) return null;
  return errand(me, (o) => o.what === "gather" && (!o.resource || o.resource === resource));
}
/** Việc luyện thêm người, hoặc có đủ người lành lặn. `branch`: phải đúng nhánh ấy mới tính. */
export function trainErrand(me: Tasks): (Errand & { branch: BranchId | null }) | null {
  const found = errand(me, (o) => o.what === "train" || o.what === "troops");
  return found && { ...found, branch: (found.objective.what === "train" && found.objective.branch) || null };
}

/** Việc riêng của Hoa Sơn ở hồi hai: chỉ xin một lần tỷ võ, thắng thua trận ấy không quan trọng. Trả về tên việc. */
const DUEL_ONLY: QuestId = "c2_hoa_son";
export function duelErrand(me: Pick<PlayerView, "quests">): string | null {
  return me.quests.main.some((q) => q.id === DUEL_ONLY && undone(q)) ? questInfo(DUEL_ONLY).name : null;
}

/** Đã gom đủ mảnh của một võ công chưa học, tính cả mảnh vô danh trong túi. */
const canLearn = (me: Pick<Me, "fragments" | "learned" | "sect" | "items" | "tracking">, foreign: boolean): boolean => TECHNIQUES.some((t) => completes(me, t) && (!foreign || techniques[t].sect !== me.sect));

/** Phái cần đi cướp để có mảnh võ công đang truy tầm. `null` khi đã đủ mảnh, hoặc phải vào Tàng Kinh Các chọn thứ để truy tầm đã. */
function quarryOf(foreign: boolean, me: Pick<Me, "fragments" | "learned" | "sect" | "items" | "tracking">): SectId | null {
  if (!me.tracking || canLearn(me, foreign)) return null;
  const { sect } = techniques[me.tracking];
  return foreign && sect === me.sect ? null : sect;
}

/** Việc đang tự chạy thì trả về lúc xong, làm được ngay thì 0. Sắp hoàn tất miễn phí được cũng tính là làm được ngay. */
function readyAt(quest: QuestView, me: Busy, now: number, armies: readonly Sent[]): number {
  const { objective } = questInfo(quest.id);
  if (!objective) return 0;
  if (objective.what === "aid") return me.aidReadyAt > now ? me.aidReadyAt : 0;
  const waiting = waitingFor(objective, me, armies);
  // Chưa đủ mảnh thì phải đi cướp nhiều chuyến: mọi việc làm được ngay đều lên trước, nhưng vẫn hơn là ngồi chờ.
  if (!waiting && objective.kind === "reach" && (objective.what === "techniques" || objective.what === "foreign_techniques") && !canLearn(me, objective.what === "foreign_techniques")) return 1;
  if (waiting) return freeNow(waiting, now) ? 0 : (waiting.end ?? (waiting.kind === "army" && waiting.state === "fight" ? now : Infinity));
  // Cần công trình khác nâng trước, mà công trình đó cũng đang xây.
  const to = destination(objective, me);
  const building = to.go === "panel" && to.panel.kind === "building" ? to.panel.building : null;
  const queue = me.builds.find((b) => b.building === building);
  return queue && queue.end - now > economy.freeFinishSec * 1000 ? queue.end : 0;
}
export const freeNow = (w: Waiting, now: number): boolean => w.kind === "building" && w.end - now <= economy.freeFinishSec * 1000;

/** Trận đầu đời đứng trên hết, rồi nhận thưởng, rồi việc đầu tiên làm được ngay. Mọi việc đều đang chờ thì chỉ vào việc sắp xong nhất. */
export function focusOf(me: Busy, now: number, armies: readonly Sent[] = []): Focus {
  const { main, chapterClaimable } = me.quests;
  const battle = firstBattle(me, now, armies);
  if (battle) return battle;
  const ready = main.find((q) => isDone(q) && !q.claimed);
  if (ready) return { kind: "claim", quest: ready };
  if (chapterClaimable) return { kind: "chapter" };
  const open = main.filter((q) => !q.claimed);
  // Toán cướp của nhiệm vụ giữ nhà đang trên đường tới hay đang phá cổng: đừng chỉ người ta đem quân đi chỗ khác.
  const guard = (me.besieged || raidersAt(me)) && open.find((q) => questInfo(q.id).objective?.what === "defend");
  if (guard) return { kind: "do", quest: guard };
  for (const quest of open) {
    const army = dugEnough(quest, me, now, armies);
    if (army) return { kind: "recall", quest, army };
  }
  const [next] = open.map((quest) => ({ quest, at: readyAt(quest, me, now, armies) })).sort((a, b) => (a.at === b.at ? 0 : a.at - b.at));
  return next ? { kind: "do", quest: next.quest } : { kind: "none" };
}

/** Lúc toán giặc gần nhất tới cổng nhà mình. */
const raidersAt = (me: Pick<Me, "incoming">): number | null => {
  const times = me.incoming.filter((i) => i.target.kind === "stronghold").map((i) => i.arriveAt);
  return times.length ? Math.min(...times) : null;
};

/** `raiders`: ngồi nhà đợi giặc tới. `end` là lúc chúng tới cổng, chưa thấy bóng thì `null`. `atGate`: đang đánh nhau ngoài cổng. */
export type Waiting = { kind: "building" | "training" | "healing"; start: number; end: number } | { kind: "raiders"; end: number | null; atGate?: true } | { kind: "army"; id: string; state: "march" | "gather" | "fight" | "ambush" | "demolish" | "away"; end: number | null };

/** Đạo quân đang đi làm đúng việc ấy, hoặc mọi đạo đều ở ngoài nên phải đợi một đạo về. */
function sentFor(o: Objective, me: Pick<Busy, "maxArmies"> & Me, armies: readonly Sent[]): Waiting | null {
  const to = destination(o, me);
  // Áp tiêu chọn người ở bảng riêng, nhưng cũng cần một đạo rảnh như mọi việc ngoài bản đồ.
  const escorts = o.what === "escort" && to.go === "panel" && to.panel.kind === "activities";
  if (to.go !== "map" && !escorts) return null;
  for (const { id, mode, state, own } of armies) {
    if (!own?.target || state === "station" || state === "return") continue;
    const aim = own.target.kind;
    const fits = {
      bandit: aim === "bandit",
      encounter: aim === "bandit" || mode === "gather" || mode === "scout",
      gather: mode === "gather",
      raid: mode === "attack" && aim === "stronghold",
      fragment: mode === "attack" && aim === "stronghold",
      techniques: mode === "attack" && aim === "stronghold",
      foreign_techniques: mode === "attack" && aim === "stronghold",
      duel: mode === "attack" && (aim === "stronghold" || aim === "army"),
      ambush: mode === "ambush",
      field_win: mode === "attack" && aim === "army",
      scout: mode === "scout",
      reinforce: mode === "reinforce",
      escort: mode === "escort",
    }[o.what as string];
    if (fits) return { kind: "army", id, state, end: state === "gather" ? own.gatherEndsAt : state === "march" ? own.arriveAt : null };
  }
  // Chim câu không chiếm chỗ của đạo quân nào.
  const out = armies.filter((a) => a.mode !== "scout");
  if (o.what === "scout" || o.what === "trap" || o.what === "aid" || !out[0] || out.length < me.maxArmies) return null;
  const arrival = (a: Sent) => (a.state === "return" ? a.own?.arriveAt : null) ?? Infinity;
  const first = out.reduce((a, b) => (arrival(b) < arrival(a) ? b : a), out[0]!);
  return { kind: "army", id: first.id, state: "away", end: Number.isFinite(arrival(first)) ? arrival(first) : null };
}

/** Việc của nhiệm vụ đang tự chạy, chỉ cần chờ: trả về hàng chờ tương ứng. */
export function waitingFor(o: Objective, me: Omit<Busy, "quests">, armies: readonly Sent[] = []): Waiting | null {
  if (o.kind === "reach" && o.what === "building") {
    const queue = me.builds.find((b) => b.building === o.building);
    return queue ? { kind: "building", start: queue.start, end: queue.end } : null;
  }
  if (o.kind === "count" && o.what === "build" && me.builds.length > 0) {
    const queue = me.builds.reduce((a, b) => (b.end < a.end ? b : a));
    return { kind: "building", start: queue.start, end: queue.end };
  }
  if (o.what === "defend") return me.besieged ? { kind: "raiders", end: null, atGate: true } : { kind: "raiders", end: raidersAt(me) };
  const trains = (o.kind === "count" && o.what === "train") || (o.kind === "reach" && o.what === "troops");
  // Chữa và luyện chạy song song: còn việc nào bỏ trống thì chưa phải là chờ.
  if (healFirst(o, me)) return null;
  if (trains && me.training && !(o.kind === "count" && o.what === "train" && o.branch && troopSpecs[me.training.troop].branch !== o.branch)) {
    return { kind: "training", start: me.training.start, end: me.training.end };
  }
  if (o.kind === "count" && o.what === "heal" && me.healing) return { kind: "healing", start: me.healing.start, end: me.healing.end };
  return sentFor(o, me, armies);
}

/** Việc có ích làm được ngay trong lúc chờ: thợ rảnh thì xây, lò luyện rảnh thì luyện. */
export function meanwhile(me: Pick<PlayerView, "buildings" | "builds" | "training">, have: Resources): BuildingId | null {
  // Diễn Võ Trường để dành cho việc luyện quân.
  const open = BUILDINGS.filter((b) => b !== "training" && upgradeBlock(me, have, b) === null).sort((a, b) => me.buildings[a] - me.buildings[b]);
  return open[0] ?? (canTrain(me, have) ? "training" : null);
}

/** Lò luyện đang rảnh và đủ của cho một tốp nhỏ. */
export function canTrain(me: Pick<PlayerView, "builds" | "training">, have: Resources): boolean {
  const cost = trainCost("guard1", 20);
  return !me.training && !me.builds.some((b) => b.building === "training") && RESOURCES.every((r) => have[r] >= cost[r]);
}

/**
 * Việc kế tiếp là đi đánh mà quân ở nhà mỏng quá: tới nơi chỉ có thua. Cướp sơn môn cùng cấp thì cần chừng ba phần tư cỡ đạo,
 * dẹp trại thì cần đông hơn trại một chút.
 */
const RAID_SHARE = 0.75;
export function tooThin(o: Objective, me: Me & Pick<PlayerView, "armySize" | "troops">): boolean {
  const home = countTroops(me.troops);
  if (o.what === "bandit") return home < Math.min(me.armySize, bandit(o.minLevel ?? 1).troops * 1.3);
  const raids = o.what === "raid" || o.what === "fragment" || ((o.what === "techniques" || o.what === "foreign_techniques") && quarryOf(o.what === "foreign_techniques", me));
  return !!raids && home < me.armySize * RAID_SHARE;
}

/** Chừng này phần đệ tử đang nằm chờ chữa thì đạo quân đã mỏng thấy rõ. */
const THINNED = 0.2;
/**
 * Nên chữa thương trước đã, dù đang làm việc gì: đông người nằm, thầy thuốc rảnh tay và kho đủ trả. Không nhắc thì người mới
 * cứ đánh tiếp với đạo quân mỗi lúc một mỏng. Hồi một thì chưa nhắc: hồi hai có việc dạy chữa thương, phải còn người mà chữa.
 */
export function shouldHeal(me: Pick<PlayerView, "quests" | "healing" | "wounded" | "troops">, have: Resources, armies: readonly Sent[] = []): boolean {
  const hurt = countTroops(me.wounded);
  if (!hurt || me.healing || me.quests.chapter === 0) return false;
  const cost = healCost(me.wounded);
  // Người đang ở ngoài vẫn là người lành: cả đạo đi vắng thì mươi người nằm nhà chưa phải chuyện gấp.
  const well = armies.reduce((sum, { own }) => sum + countTroops(own?.troops ?? {}), countTroops(me.troops));
  return hurt >= (hurt + well) * THINNED && RESOURCES.every((r) => have[r] >= cost[r]);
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

/** Ước lượng phút đi từ nhà tới một ô. Đường thật vòng hơn đường chim bay một chút. */
export const travelMinutes = (cells: number, speedShare = 1): number => Math.max(1, Math.round((cells * 1.15) / (armyRules.baseSpeed * speedShare) / 60));
