/** Môn phái do máy điều khiển: luôn có mục tiêu vừa sức trên bản đồ, kể cả khi ít người online. */
import {
  armySizePerLevel,
  type BranchId,
  BRANCHES,
  BUILDINGS,
  hero as heroConfig,
  type HeroId,
  map,
  npc as config,
  RESOURCES,
  SECT_HEROES,
  SECTS,
  type SectId,
  sects,
  TECHNIQUES,
  techniques,
  type Troops,
  troops as troopSpecs,
  unlocks,
  world as worldConfig,
} from "@smtb/config";
import type { Target } from "@smtb/protocol";
import { armiesOut, dispatch, gatherer, prepareArmy, takeForce } from "./armies.ts";
import { GameError, type Player } from "./contract.ts";
import { npcStance } from "./duels.ts";
import type { Game } from "./game.ts";
import { perHour } from "./rules.ts";
import { canSettle, type Cell, footprint } from "./spawn.ts";
import type { Terrain } from "./terrain.ts";
import { addTroops, countTroops, scoreTroops, takeTroops, troopId } from "./troops.ts";

const PLACES = [
  "Mây Trắng", "Suối Vắt", "Đá Dựng", "Gió Ngàn", "Trăng Khuyết", "Cây Sa Mộc", "Dốc Sương", "Thác Bạc", "Khe Trúc", "Nương Chàm",
  "Hang Dơi", "Đồi Mận", "Lưng Trời", "Bến Lau", "Rừng Lim", "Sương Muối", "Đá Vôi", "Ruộng Thang", "Suối Ngược", "Hoa Ban",
  "Đèo Cụt", "Vách Nứa", "Lá Dong", "Nắng Muộn", "Chim Gõ", "Cửa Rừng", "Măng Đắng", "Khói Bếp", "Đầu Nguồn", "Cỏ Tranh",
] as const;
const KINDS: Record<SectId, readonly string[]> = {
  thieu_lam: ["Am", "Viện", "Tự"],
  vo_dang: ["Quán", "Cung", "Đạo Viện"],
  nga_mi: ["Tịnh Am", "Vân Đài", "Thủy Các"],
  hoa_son: ["Kiếm Quán", "Phong", "Các"],
  cai_bang: ["Phân Đà", "Miếu", "Xóm"],
  duong_mon: ["Bảo", "Lâu", "Trúc Viện"],
  minh_giao: ["Trại", "Đàn", "Động"],
  mac_gia: ["Xưởng", "Lò Rèn", "Thành"],
};

/**
 * Nhánh sở trường là nhánh của đệ tử đặc biệt: một nửa quân, hai nhánh kia chia đôi phần còn lại. Riêng Cơ Quan yếu khi
 * bị đánh giáp mặt, nên Mặc Gia chỉ để một phần năm, đủ cho người do thám thấy mà nhà vẫn vững.
 */
function troopShares(sect: SectId, level: number): Partial<Record<BranchId, number>> {
  const { branch } = troopSpecs[sects[sect].elite];
  if (branch !== "siege") return { guard: 0.25, swift: 0.25, ranged: 0.25, [branch]: 0.5 };
  return level < unlocks.siege ? { guard: 0.5, swift: 0.25, ranged: 0.25 } : { guard: 0.35, swift: 0.2, ranged: 0.25, siege: 0.2 };
}

// ───────────── Dựng ─────────────

/** Rải đều khắp bản đồ: mỗi chỗ mới lấy nơi xa các chỗ trước nhất trong số ô thử. */
export function npcSites(terrain: Terrain, rng: () => number, count: number): Cell[] {
  const sites: Cell[] = [];
  const occupied = new Set<number>();
  for (let n = 0; n < count; n++) {
    let best: Cell | null = null;
    let bestDistance = 0;
    for (let found = 0, i = 0; found < 12 && i < 600; i++) {
      const x = Math.floor(rng() * terrain.size);
      const y = Math.floor(rng() * terrain.size);
      if (!canSettle(terrain, sites, occupied, x, y)) continue;
      found++;
      const near = sites.reduce((min, site) => Math.min(min, Math.hypot(site.x - x, site.y - y)), terrain.size);
      if (near > bestDistance) {
        best = { x, y };
        bestDistance = near;
      }
    }
    if (!best) break;
    sites.push(best);
    for (const key of footprint(terrain, best, true)) occupied.add(key);
  }
  return sites;
}

function levelAt(game: Game, { x, y }: Cell): number {
  const half = (game.state.world.mapSize - 1) / 2;
  const central = 1 - Math.max(Math.abs(x - half), Math.abs(y - half)) / half;
  const level = config.minLevel + Math.floor(central * (config.maxLevel - config.minLevel + 1) + (game.random() - 0.5) * 1.6);
  return Math.max(config.minLevel, Math.min(config.maxLevel, level));
}

function nameFor(game: Game, sect: SectId): string {
  const used = new Set([...game.state.players.values()].map((player) => player.name));
  const free = PLACES.flatMap((place) => KINDS[sect].map((kind) => `${place} ${kind}`)).filter((name) => !used.has(name));
  return free.length > 0 ? game.pick(free) : `${game.pick(PLACES)} ${game.pick(KINDS[sect])} ${used.size}`;
}

export function addNpc(game: Game, at: Cell, index: number): Player {
  const sect = SECTS[index % SECTS.length]!;
  const level = levelAt(game, at);
  const player = game.addPlayer({ id: game.newId("npc"), name: nameFor(game, sect), sect, npc: true, at });
  for (const building of BUILDINGS) player.buildings[building] = level;
  const roster = SECT_HEROES[sect].filter((_, i) => level >= unlocks.heroes[i]!);
  const heroLevel = Math.min(heroConfig.maxLevel, Math.max(1, Math.round(level * config.heroLevelShare)));
  for (const hero of roster) player.heroes[hero] = { level: heroLevel, xp: 0, slots: {} };
  player.garrisonHero = roster[roster.length - 1]!;
  // Cấp cao thì thuộc thêm võ công phái mình, gắn cho người trấn môn.
  const own = TECHNIQUES.filter((id) => techniques[id].sect === sect);
  player.learned = own.slice(0, level >= 7 ? 3 : level >= 4 ? 2 : 1);
  for (const id of player.learned) player.heroes[player.garrisonHero]!.slots[techniques[id].slot] = id;
  player.troops = fullTroops(player);
  const made = perHour(player);
  for (const key of RESOURCES) player.res[key] = made[key] * (8 + 8 * game.random());
  player.res.silver = config.silverPerLevel * level * (0.7 + 0.3 * game.random());
  game.touchAll(player.id);
  return player;
}

/** Quân số khi đã hồi đủ. */
function fullTroops(player: Player): Troops {
  const level = player.buildings.main_hall;
  const [low, high] = config.troopShare;
  const share = low + ((high - low) * (level - 1)) / (config.maxLevel - 1);
  const count = Math.round(armySizePerLevel * level * share);
  const tier = level >= 7 ? 2 : 1;
  const shares = troopShares(player.sect, level);
  const troops: Troops = {};
  let left = count;
  for (const branch of BRANCHES) if (shares[branch]) left -= troops[troopId(branch, tier)] = Math.floor(count * shares[branch]);
  troops[troopId("guard", tier)]! += left;
  return troops;
}

// ───────────── Suy nghĩ ─────────────

/** Rải các môn phái ra nhiều nhịp để không dồn việc vào một lúc. Chỉ phụ thuộc mã nên chạy lại vẫn vậy. */
function offsetOf(id: string, period: number): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0;
  return hash % period;
}

export function npcTick(game: Game): void {
  const period = config.thinkMs / worldConfig.tickMs;
  const beat = Math.floor(game.now / worldConfig.tickMs) % period;
  for (const player of game.npcs) if (offsetOf(player.id, period) === beat) think(game, player);
}

function think(game: Game, player: Player): void {
  if (game.state.world.sieges[player.id]) return;
  recover(game, player);
  if (armiesOut(game, player.id) > 0) return;
  if (game.random() < config.revengeChance && revenge(game, player)) return;
  if (game.random() < config.gatherChance) gather(game, player);
}

function recover(game: Game, player: Player): void {
  const full = fullTroops(player);
  const away = game.armiesOf(player.id).reduce<Troops>((sum, army) => addTroops(sum, army.troops), {});
  const size = countTroops(full);
  const missing = size - countTroops(player.troops) - countTroops(away);
  const richest = config.silverPerLevel * player.buildings.main_hall;
  if (missing > 0) {
    player.wounded = {};
    const wave = takeTroops(full, Math.min(missing, Math.ceil(size * config.regenShare)));
    player.troops = addTroops(player.troops, wave);
    game.touch(player.id, "troops", "wounded");
  }
  if (player.res.silver < richest) {
    game.settle(player);
    player.res.silver = Math.min(richest, player.res.silver + richest * config.regenShare);
  }
}

/** Cho một đạo đi nếu có đường. Người trấn môn ở lại, trừ khi chỉ có một mình. */
function march(game: Game, player: Player, mode: "attack" | "gather", target: Target, to: Cell, troops: Troops): boolean {
  const heroes = (Object.keys(player.heroes) as HeroId[]).filter((id) => id !== player.garrisonHero).slice(0, 1);
  if (heroes.length === 0) heroes.push(Object.keys(player.heroes)[0] as HeroId);
  try {
    const level = player.heroes[heroes[0]!]!.level;
    const army = prepareArmy(game, { owner: player.id, mode, heroes, heroLevel: level, troops, target, stance: npcStance(game, player.sect), from: player, to });
    takeForce(game, player, heroes, troops);
    dispatch(game, army);
    return true;
  } catch (error) {
    if (error instanceof GameError) return false;
    throw error;
  }
}

function gather(game: Game, player: Player): void {
  const near = map.starterRadius;
  const nodes = [...game.state.objects.values()].filter(
    (object) => object.kind === "node" && Math.hypot(object.x - player.x, object.y - player.y) <= near && !gatherer(game, object),
  );
  if (nodes.length === 0) return;
  const node = game.pick(nodes);
  const troops = takeTroops(player.troops, Math.floor(countTroops(player.troops) * 0.35));
  if (countTroops(troops) < 20) return;
  march(game, player, "gather", { kind: "node", id: node.id }, node, troops);
}

/** Đòi lại chút thể diện: nhắm người vừa cướp mình, đang không có khiên, và chỉ bằng quân yếu hơn họ. */
function revenge(game: Game, player: Player): boolean {
  const since = game.now - config.revengeWindowMs;
  const robbers = game.people.filter(
    (other) => other.shieldUntil <= game.now && other.raidLog.some((entry) => entry.victim === player.id && entry.at > since),
  );
  if (robbers.length === 0) return false;
  const robber = game.pick(robbers);
  const forces = game.armiesOf(robber.id).reduce((sum, army) => sum + scoreTroops(army.troops), scoreTroops(robber.troops));
  const limit = Math.min(forces, game.power(robber.id)) * config.revengePower;
  const mine = takeTroops(player.troops, Math.floor(countTroops(player.troops) * 0.6));
  const score = scoreTroops(mine);
  const troops = score > limit ? takeTroops(mine, Math.floor((countTroops(mine) * limit) / score)) : mine;
  if (countTroops(troops) < 20) return false;
  return march(game, player, "attack", { kind: "stronghold", id: robber.id }, robber, troops);
}
