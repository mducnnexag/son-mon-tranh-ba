/** Nhiệm vụ chính tuyến, nhiệm vụ ngày và nhiệm vụ giang hồ. */
import {
  arena as arenaConfig,
  bounty,
  BOUNTIES,
  BOUNTY_WEIGHTS,
  type BountyDef,
  type BountyRarity,
  CHAPTERS,
  daily,
  DAILIES,
  type DailyDef,
  DAILY_CHESTS,
  goalOf,
  type Objective,
  questsOf,
  scaledGoal,
  unlocks,
} from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import type { GameCore, Player } from "../contract.ts";
import { dayEnd } from "./day.ts";
import { type ActivityEvent, canDo, countAdded, currentReach, fail, guestHeroes, type Handlers, hasGuildmates, pickWeighted, sample, scaledFor } from "./shared.ts";
import type { ActivityState } from "./state.ts";

type Progress = ActivityState["main"][number];
type Bounty = ActivityState["bounties"]["board"][number];

const SECT_BOUNTY_WEIGHT = 3;

const questDefs = new Map(CHAPTERS.flatMap((chapter) => chapter.quests).map((quest) => [quest.id, quest]));
const dailyDefs = new Map<string, DailyDef>(DAILIES.map((def) => [def.id, def]));
const bountyDefs = new Map<string, BountyDef>(BOUNTIES.map((def) => [def.id, def]));

// ───────────── Chính tuyến ─────────────

export function openChapter(game: GameCore, player: Player, index: number): Progress[] {
  return questsOf(CHAPTERS[index], player.sect).map(({ id, objective }) => {
    const goal = goalOf(objective);
    // Tín Vật gom cả ngày mới đủ, nên ai đã mời trước khi chương mở thì tính luôn, không bắt mời thêm người nữa.
    const start = objective.what === "recruit" ? guestHeroes(player) : liveProgress(game, player, objective, 0);
    return { id, progress: Math.min(goal, start), goal, claimed: false };
  });
}

/** Loại "đạt tới" đọc trạng thái lúc này, nhưng đã đạt một lần thì giữ luôn, dù sau đó quân có hao đi. */
function liveProgress(game: GameCore, player: Player, objective: Objective, stored: number): number {
  return objective.kind === "reach" && stored < goalOf(objective) ? currentReach(game, player, objective) : stored;
}

function progressOf(game: GameCore, player: Player, quest: Progress): number {
  const objective = questDefs.get(quest.id)?.objective;
  return objective ? Math.min(quest.goal, liveProgress(game, player, objective, quest.progress)) : quest.progress;
}

/** Hồi hai đòi dẹp ba trại từ cấp 2. */
const CAMPS_CHAPTER = 1;

/** Chương mới cần lên đài, áp tiêu hay vào hang mà lượt hôm nay đã hết thì cho thêm vừa đủ, để không ai phải chờ sang ngày. */
function lendAttempts(game: GameCore, player: Player, index: number): void {
  const { arena, escort, dungeon } = player.act;
  for (const { objective } of questsOf(CHAPTERS[index], player.sect)) {
    if (objective.kind !== "count") continue;
    if (objective.what === "arena") arena.attempts = Math.max(arena.attempts, Math.min(objective.count, arenaConfig.attemptsPerDay));
    if (objective.what === "escort") escort.left = Math.max(escort.left, 1);
    if (objective.what === "dungeon_floor" && !dungeon.run) dungeon.runs = Math.max(dungeon.runs, 1);
  }
  game.touch(player.id, "arena", "escort", "dungeon");
}

function refresh(game: GameCore, player: Player, quest: Progress): boolean {
  if (isDone(quest)) return false;
  // Mốc ghi lúc mở chương. Bản mới hạ mốc xuống thì người đang làm dở cũng được hưởng; nâng lên thì thôi.
  const objective = questDefs.get(quest.id)?.objective;
  const eased = objective !== undefined && goalOf(objective) < quest.goal;
  if (eased) quest.goal = goalOf(objective);
  const progress = progressOf(game, player, quest);
  if (progress === quest.progress) return eased;
  quest.progress = progress;
  return true;
}

/** Điều kiện của các việc chính tuyến còn dở. */
export function openObjectives({ act }: Player): Objective[] {
  return act.main.flatMap((quest) => (isDone(quest) ? [] : (questDefs.get(quest.id)?.objective ?? [])));
}

/** Nhiều thay đổi (chọn võ công, mất quân, vào bang) không phát sự kiện, nên mỗi giây đọc lại một lần. */
export function pollReach(game: GameCore, player: Player): void {
  const changed = player.act.main.filter((quest) => refresh(game, player, quest));
  if (changed.length === 0) return;
  game.touch(player.id, "quests");
  announce(game, player, changed.filter(isDone).map(({ id }) => ({ kind: "main", id })));
}

const isDone = (quest: { progress: number; goal: number }) => quest.progress >= quest.goal;

/** Mỗi lần chỉ báo một tin, dù nhiều việc xong cùng lúc. */
function announce(game: GameCore, player: Player, done: { kind: "main" | "daily" | "bounty"; id: string }[]): void {
  const [first] = done;
  if (first) game.notify(player.id, { code: "quest_done", params: { ...first, count: done.length } });
}

/** Cộng tiến độ cho mọi nhiệm vụ loại "đếm" đang mở. */
export function addProgress(game: GameCore, player: Player, event: ActivityEvent): void {
  const { act } = player;
  const done: Parameters<typeof announce>[2] = [];
  const advance = (quest: { progress: number; goal: number }, objective: Objective | undefined): "done" | "moved" | null => {
    if (!objective || isDone(quest)) return null;
    const added = countAdded(objective, event);
    if (added <= 0) return null;
    quest.progress = Math.min(quest.goal, quest.progress + added);
    return isDone(quest) ? "done" : "moved";
  };
  for (const quest of act.main) {
    const result = advance(quest, questDefs.get(quest.id)?.objective);
    if (result) game.touch(player.id, "quests");
    if (result === "done") done.push({ kind: "main", id: quest.id });
  }
  for (const entry of act.bounties.board) {
    if (entry.state !== "active") continue;
    const result = advance(entry, bountyDefs.get(entry.id)?.objective);
    if (result) game.touch(player.id, "bounties");
    if (result === "done") {
      entry.state = "done";
      entry.endsAt = null;
      done.push({ kind: "bounty", id: entry.id });
    }
  }
  for (const quest of act.daily.quests) {
    const result = advance(quest, dailyDefs.get(quest.id)?.objective);
    if (result) game.touch(player.id, "daily");
    if (result === "done") done.push({ kind: "daily", id: quest.id });
  }
  announce(game, player, done);
}

const chapterReady = (act: ActivityState) => act.main.length > 0 && act.main.every((quest) => quest.claimed);

/** Việc hợp cấp, hợp phái và người này làm được. */
function suits(game: GameCore, player: Player, def: DailyDef | BountyDef): boolean {
  return player.buildings.main_hall >= def.minMainHall && (!def.sect || def.sect === player.sect) && canDo(game, player, def.objective);
}

// ───────────── Nhiệm vụ ngày ─────────────

export function rollDaily(game: GameCore, player: Player): ActivityState["daily"] {
  const level = player.buildings.main_hall;
  const open = DAILIES.filter((def) => suits(game, player, def) && (!def.guild || hasGuildmates(game, player)));
  const perTier = Math.floor(daily.count / 3);
  const quests = [20, 25, 30].flatMap((points) => sample(game, open.filter((def) => def.points === points), perTier));
  return {
    quests: quests.map((def) => ({ id: def.id, progress: 0, goal: scaledGoal(def.objective.count, def.scale ?? 0, level), claimed: false })),
    points: 0,
    chests: daily.chests.map(() => false),
  };
}

// ───────────── Nhiệm vụ giang hồ ─────────────

/** Bỏ việc quá hạn, và dán bảng mới khi tới giờ. Việc đang làm hoặc chờ nhận thưởng thì giữ lại. */
export function tickBounties(game: GameCore, player: Player): void {
  const { bounties } = player.act;
  const expired = bounties.board.filter((entry) => entry.state === "active" && entry.endsAt! <= game.now);
  if (expired.length > 0) {
    bounties.board = bounties.board.filter((entry) => !expired.includes(entry));
    for (const entry of expired) game.notify(player.id, { code: "bounty_expired", params: { id: entry.id } });
    game.touch(player.id, "bounties");
  }
  if (player.buildings.main_hall < unlocks.bounties || game.now < bounties.refreshAt) return;
  const previous = bounties.board.map((entry) => entry.id);
  const kept = bounties.board.filter((entry) => entry.state !== "open");
  for (let slot = 0; slot < bounty.slots; slot++) {
    if (kept.some((entry) => entry.slot === slot)) continue;
    const picked = pickBounty(game, player, [...previous, ...kept.map((entry) => entry.id)]);
    if (picked) kept.push(openBounty(player, slot, picked));
  }
  bounties.board = kept.sort((a, b) => a.slot - b.slot);
  bounties.refreshAt = game.now + bounty.refreshMs;
  game.touch(player.id, "bounties");
}

function pickBounty(game: GameCore, player: Player, avoid: string[]): BountyDef | null {
  const open = BOUNTIES.filter((def) => suits(game, player, def) && !avoid.includes(def.id));
  if (open.length === 0) return null;
  const rarities = ([1, 2, 3] as const).filter((rarity) => open.some((def) => def.rarity === rarity));
  const rarity: BountyRarity = pickWeighted(game, rarities, (r) => BOUNTY_WEIGHTS[r]);
  // Việc riêng của phái dễ gặp hơn, để mỗi ngày thấy được chừng một lần.
  return pickWeighted(game, open.filter((def) => def.rarity === rarity), (def) => (def.sect ? SECT_BOUNTY_WEIGHT : 1));
}

function openBounty(player: Player, slot: number, def: BountyDef): Bounty {
  const goal = scaledGoal(def.objective.count, def.scale, player.buildings.main_hall);
  return { slot, id: def.id, rarity: def.rarity, progress: 0, goal, state: "open", endsAt: null };
}

// ───────────── Lệnh ─────────────

export const questCommands: Handlers = {
  "quest.claim"(game, player, { quest: id }) {
    const quest = player.act.main.find((entry) => entry.id === id);
    if (!quest) fail(questDefs.has(id) ? "already_claimed" : "nothing_to_do");
    if (quest.claimed) fail("already_claimed");
    refresh(game, player, quest);
    if (!isDone(quest)) fail("not_done");
    quest.claimed = true;
    game.touch(player.id, "quests");
    game.track(player.id, "quest_claim", { quest: id });
    return { reward: game.give(player.id, questDefs.get(id)!.reward) };
  },

  "chapter.claim"(game, player) {
    const { act } = player;
    const chapter = CHAPTERS[act.chapter];
    if (!chapter) fail("nothing_to_do");
    if (!chapterReady(act)) fail("not_done");
    act.chapter++;
    act.main = openChapter(game, player, act.chapter);
    lendAttempts(game, player, act.chapter);
    // Trại quanh nhà có thể đã bị chính họ hay hàng xóm dẹp mất lúc còn ở hồi một.
    if (act.chapter === CAMPS_CHAPTER) game.ensureStarterObjects(player.id);
    game.touch(player.id, "quests");
    game.track(player.id, "chapter_claim", { chapter: chapter.id });
    return { reward: game.give(player.id, chapter.reward) };
  },

  "daily.claim"(game, player, { quest: id }) {
    const quest = player.act.daily.quests.find((entry) => entry.id === id) ?? fail("nothing_to_do");
    if (quest.claimed) fail("already_claimed");
    if (!isDone(quest)) fail("not_done");
    const def = dailyDefs.get(id)!;
    quest.claimed = true;
    player.act.daily.points += def.points;
    game.touch(player.id, "daily");
    return { reward: game.give(player.id, scaledFor(player, def.reward)) };
  },

  "daily.chest"(game, player, { index }) {
    const { points, chests } = player.act.daily;
    const mark = daily.chests[index] ?? fail("nothing_to_do");
    if (chests[index]) fail("already_claimed");
    if (points < mark) fail("not_done");
    chests[index] = true;
    game.touch(player.id, "daily");
    game.track(player.id, "daily_chest", { index });
    return { reward: game.give(player.id, scaledFor(player, DAILY_CHESTS[index]!)) };
  },

  "bounty.accept"(game, player, { slot }) {
    const { board } = player.act.bounties;
    const entry = board.find((other) => other.slot === slot) ?? fail("nothing_to_do");
    if (entry.state !== "open") fail("already_claimed");
    if (board.filter((other) => other.state === "active").length >= bounty.maxActive) fail("busy");
    entry.state = "active";
    entry.endsAt = game.now + bountyDefs.get(entry.id)!.hours * 3_600_000;
    game.touch(player.id, "bounties");
    return null;
  },

  "bounty.claim"(game, player, { slot }) {
    const { bounties } = player.act;
    const entry = bounties.board.find((other) => other.slot === slot) ?? fail("nothing_to_do");
    if (entry.state !== "done") fail(entry.state === "active" && entry.endsAt! <= game.now ? "expired" : "not_done");
    bounties.board = bounties.board.filter((other) => other !== entry);
    game.touch(player.id, "bounties");
    game.track(player.id, "bounty_claim", { bounty: entry.id });
    return { reward: game.give(player.id, scaledFor(player, bountyDefs.get(entry.id)!.reward)) };
  },
};

// ───────────── Phần xem ─────────────

export function questViews(game: GameCore, player: Player): Pick<PlayerView, "quests" | "daily" | "bounties"> {
  const { act } = player;
  return {
    quests: {
      chapter: act.chapter,
      main: act.main.map((quest) => ({
        ...quest,
        progress: progressOf(game, player, quest),
      })),
      chapterClaimable: chapterReady(act),
    },
    daily: {
      quests: act.daily.quests.map((quest) => ({ ...quest, points: dailyDefs.get(quest.id)?.points ?? 0 })),
      points: act.daily.points,
      chests: act.daily.chests,
      resetsAt: dayEnd(game.now),
    },
    bounties: { board: act.bounties.board, refreshAt: act.bounties.refreshAt },
  };
}
