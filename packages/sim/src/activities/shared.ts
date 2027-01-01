import { BUILDINGS, type HeroId, heroes, MAX_BUILDING_LEVEL, type Objective, raid, recruit, type Reward, scaledReward, sects, techniques, type Troops, TROOPS, troops as troopSpecs, unlocks } from "@smtb/config";
import type { CommandArgs, CommandErrorCode, CommandName, CommandResults, RankingRow } from "@smtb/protocol";
import { type GameCore, GameError, type GameEvent, type Player } from "../contract.ts";

/** Việc do chính các hoạt động tạo ra, cộng vào nhiệm vụ cùng chỗ với sự kiện của lõi. */
export type ActivityEvent = GameEvent | { type: "arena" | "dungeon_floor" | "encounter" | "boss_hit"; player: string };

export type Handlers = {
  [K in CommandName]?: (game: GameCore, player: Player, args: CommandArgs[K]) => CommandResults[K];
};

export function fail(code: CommandErrorCode): never {
  throw new GameError(code);
}

export function requireHall(player: Player, level: number): void {
  if (player.buildings.main_hall < level) fail("requires_main_hall");
}

export function countTroops(troops: Troops): number {
  return TROOPS.reduce((sum, id) => sum + (troops[id] ?? 0), 0);
}

export function scaledFor(player: Player, reward: Reward, share?: number): Reward {
  return scaledReward(reward, player.buildings.main_hall, share);
}

/** Gộp nhiều phần thưởng thành một. */
export function mergeRewards(...rewards: Reward[]): Reward {
  const total: Reward = {};
  for (const { res, items, xp, fragments, infamy } of rewards) {
    for (const [id, count] of Object.entries(res ?? {}) as ["food", number][]) (total.res ??= {})[id] = (total.res[id] ?? 0) + count;
    for (const [id, count] of Object.entries(items ?? {}) as ["speed_5m", number][]) (total.items ??= {})[id] = (total.items[id] ?? 0) + count;
    if (xp) total.xp = (total.xp ?? 0) + xp;
    if (fragments) total.fragments = (total.fragments ?? 0) + fragments;
    if (infamy) total.infamy = (total.infamy ?? 0) + infamy;
  }
  return total;
}

/** Chọn một phần tử theo trọng số. Danh sách không được rỗng. */
export function pickWeighted<T>(game: GameCore, list: readonly T[], weight: (item: T) => number): T {
  let left = game.random() * list.reduce((sum, item) => sum + weight(item), 0);
  for (const item of list) {
    left -= weight(item);
    if (left < 0) return item;
  }
  return list[list.length - 1]!;
}

/** Lấy ngẫu nhiên `count` phần tử khác nhau. */
export function sample<T>(game: GameCore, list: readonly T[], count: number): T[] {
  const pool = [...list];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) picked.push(...pool.splice(Math.floor(game.random() * pool.length), 1));
  return picked;
}

/**
 * Cho một toán quân máy kéo tới một sơn môn từ hướng thứ `side` trong tám hướng. Chỗ đó bị chặn thì thử hướng kế bên,
 * rồi lùi gần lại. Trả về `false` nếu không có đường nào.
 */
export function marchOn(
  game: GameCore,
  host: { id: string; x: number; y: number },
  { distance, side, troops, heroLevel, tag }: { distance: number; side: number; troops: Troops; heroLevel: number; tag: string },
): boolean {
  const from = [distance, distance / 2].flatMap((reach) => Array.from({ length: 8 }, (_, turn) => ({ reach, angle: ((side + turn) * Math.PI) / 4 })));
  for (const { reach, angle } of from) {
    const cell = game.freeCellNear(Math.round(host.x + Math.cos(angle) * reach), Math.round(host.y + Math.sin(angle) * reach), 4);
    if (!cell) continue;
    try {
      game.launchNpcArmy({ from: cell, target: { kind: "stronghold", id: host.id }, troops, heroLevel, tag });
      return true;
    } catch (error) {
      if (error instanceof GameError) return false;
      throw error;
    }
  }
  return false;
}

/** Người chơi thật. Môn phái máy không làm nhiệm vụ. */
export function* humans(game: GameCore): Generator<Player> {
  for (const player of game.state.players.values()) if (!player.npc) yield player;
}

export function rankingRow(game: GameCore, id: string, rank: number, score: number): RankingRow | null {
  const player = game.state.players.get(id);
  if (!player) return null;
  const guild = player.guildId === null ? undefined : game.state.guilds.get(player.guildId);
  return { rank, id, name: player.name, sect: player.sect, guild: guild?.tag ?? null, score };
}

/** Bang có từ hai người trở lên. */
export function hasGuildmates(game: GameCore, player: Player): boolean {
  return player.guildId !== null && (game.state.guilds.get(player.guildId)?.members.length ?? 0) >= 2;
}

/** Hiệp khách mời từ phái khác. */
export function guestHeroes(player: Player): number {
  return (Object.keys(player.heroes) as HeroId[]).filter((id) => heroes[id].sect !== player.sect).length;
}

/** Việc chỉ vài người làm được thì chỉ giao cho họ. */
export function canDo(game: GameCore, player: Player, objective: Objective): boolean {
  if (objective.kind !== "count") return true;
  switch (objective.what) {
    case "ambush":
      return player.sect === "duong_mon";
    case "aid":
      return player.sect === "nga_mi";
    case "trap":
      return player.sect === "mac_gia" || (Object.keys(player.heroes) as HeroId[]).some((id) => heroes[id].passive?.extraTraps);
    case "build":
      return BUILDINGS.some((id) => player.buildings[id] < MAX_BUILDING_LEVEL);
    case "train":
      return objective.branch !== "siege" || player.buildings.training >= unlocks.siege;
    case "recruit":
      return canInvite(game, player);
    default:
      return true;
  }
}

/** Đang đủ Tín Vật để mời ngay một người nào đó. Người chính phái không tới nhà kẻ bị truy nã. */
function canInvite(game: GameCore, player: Player): boolean {
  const wanted = game.infamyOf(player.id) >= raid.wantedAt;
  const open = (Object.keys(heroes) as HeroId[]).filter(
    (id) => heroes[id].sect !== player.sect && !player.heroes[id] && !(wanted && sects[heroes[id].sect].alignment === "right"),
  );
  return player.buildings.main_hall >= recruit.minMainHall && open.some((id) => recruit.cost[heroes[id].rank] <= (player.items.token ?? 0));
}

/** Tiến độ của điều kiện loại "đạt tới", đọc thẳng từ trạng thái. */
export function currentReach(game: GameCore, player: Player, objective: Objective & { kind: "reach" }): number {
  switch (objective.what) {
    case "building":
      return player.buildings[objective.building];
    case "troops":
      return ownedTroops(game, player);
    case "power":
      return game.power(player.id);
    case "techniques":
      return player.learned.length;
    case "foreign_techniques":
      return player.learned.filter((id) => techniques[id].sect !== player.sect).length;
    case "hero_level":
      return Math.max(...Object.values(player.heroes).map((hero) => hero.level));
    case "heroes":
      return Object.keys(player.heroes).length;
    case "guild":
      return player.guildId === null ? 0 : 1;
    case "campaign":
      return player.act.campaign.stars.length;
    case "tracking":
      return player.tracking === null ? 0 : 1;
  }
}

/** Quân lành lặn ở nhà lẫn ở ngoài, gồm cả phần góp vào quân tập kết. */
function ownedTroops(game: GameCore, player: Player): number {
  let total = countTroops(player.troops);
  for (const army of game.state.armies.values()) {
    if (army.parts) {
      for (const part of army.parts) if (part.player === player.id) total += countTroops(part.troops);
    } else if (army.owner === player.id) total += countTroops(army.troops);
  }
  for (const rally of game.state.rallies.values()) {
    for (const part of rally.parts) if (part.player === player.id) total += countTroops(part.troops);
  }
  return total;
}

/** Sự kiện này cộng bao nhiêu vào điều kiện loại "đếm". */
export function countAdded(objective: Objective, event: ActivityEvent): number {
  if (objective.kind !== "count") return 0;
  switch (objective.what) {
    case "train":
      return event.type === "train" && (!objective.branch || troopSpecs[event.troop].branch === objective.branch) ? event.count : 0;
    case "heal":
    case "help":
      return event.type === objective.what ? event.count : 0;
    case "gather":
      return event.type === "gather" && (!objective.resource || event.resource === objective.resource) ? Math.round(event.amount) : 0;
    case "bandit":
      return event.type === "bandit" && event.level >= (objective.minLevel ?? 1) ? 1 : 0;
    case "duel":
      return event.type === "duel" && event.won ? 1 : 0;
    case "escort":
      return event.type === "escort_done" ? 1 : 0;
    case "boss":
      return event.type === "boss_hit" ? 1 : 0;
    default:
      return event.type === objective.what ? 1 : 0;
  }
}
