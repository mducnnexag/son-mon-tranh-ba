/** Chiến lợi phẩm, tàn quyển và ác danh sau khi thắng. */
import {
  bandit as banditSpec,
  escort as escortConfig,
  fragment as fragmentConfig,
  npc as npcConfig,
  raid,
  RESOURCES,
  type Resources,
  sectRules,
  type SectId,
  TECHNIQUES,
  type TechniqueId,
  techniques,
} from "@smtb/config";
import { armyModifiers, participants } from "./armies.ts";
import { type Unit, sharesOf } from "./battles.ts";
import type { Player, WorldObject } from "./contract.ts";
import type { Game } from "./game.ts";
import { HOUR, isWanted, noResources, protectedResources, sumResources } from "./rules.ts";
import { carryCapacity } from "./troops.ts";

/** Phần một đạo thu được sau trận. Ác danh và tàn quyển ghi riêng cho từng người trong đạo. */
export type Gains = { loot: Resources; infamy: Map<string, number>; fragments: Map<string, TechniqueId> };
type Winner = { unit: Unit; share: number };

export const noGains = (): Gains => ({ loot: noResources(), infamy: new Map(), fragments: new Map() });

/** Đạo bị đánh nhỏ hơn phần này của bên thắng thì không tính là chiến công, để không ai nuôi quân mồi. */
const WORTHY_SHARE = 0.1;

/** Xếp hàng lên đạo, không quá sức mang trừ khi có xe ngựa chở giúp. Trả về phần mang được. */
function load(game: Game, unit: Unit, offered: Resources, carts = false): Resources {
  const army = unit.army!;
  const room = Math.max(0, carryCapacity(army.troops, armyModifiers(game, army), true) - sumResources(army.cargo));
  const scale = carts ? 1 : Math.min(1, room / Math.max(1, sumResources(offered)));
  const taken = noResources();
  for (const key of RESOURCES) {
    taken[key] = Math.floor(offered[key] * scale);
    army.cargo[key] += taken[key];
  }
  return taken;
}

/** Tăng ác danh cho kẻ cướp. Cướp người đang bị truy nã thì không mang tiếng. */
function disgrace(game: Game, gains: Gains, robber: Player, victim: Player, amount: number): void {
  if (isWanted(victim, game.now)) return;
  const sect = robber.sect === "minh_giao" ? sectRules.minh_giao.infamy : 1;
  const infamy = amount * sect * (victim.npc ? npcConfig.infamyShare : 1);
  gains.infamy.set(robber.id, infamy);
  game.addInfamy(robber.id, infamy);
}

function fragmentOf(game: Game, player: Player, sect: SectId): TechniqueId {
  const { tracking } = player;
  if (tracking !== null && techniques[tracking].sect === sect) return tracking;
  return game.pickFragment(player, TECHNIQUES.filter((id) => techniques[id].sect === sect));
}

function award(game: Game, gains: Gains, player: Player, technique: TechniqueId): void {
  gains.fragments.set(player.id, technique);
  game.giveFragment(player, technique);
}

// ───────────── Cướp sơn môn ─────────────

export function raidStronghold(game: Game, victim: Player, winners: readonly Winner[], out: Map<Unit, Gains>): void {
  const robbers = winners.filter(({ unit }) => unit.army!.tag === undefined);
  // Quân Thủ Sơn chỉ thử sức, không lấy gì.
  if (robbers.length === 0) return;
  game.settle(victim);
  const kept = protectedResources(victim);
  const exposed = noResources();
  for (const key of RESOURCES) exposed[key] = Math.max(0, victim.res[key] - kept[key]) * raid.share;
  const wanted = isWanted(victim, game.now);

  for (const { unit, share } of robbers) {
    const army = unit.army!;
    const leader = army.owner === null ? null : game.player(army.owner);
    const ratio = army.fight?.ratio ?? 1;
    const tier = raid.tiers.find((candidate) => ratio >= candidate.ratio)!;
    const bonus = 1 + (leader?.sect === "minh_giao" ? sectRules.minh_giao.loot : 0) + (wanted ? raid.wantedLootBonus : 0);
    const offered = noResources();
    for (const key of RESOURCES) offered[key] = Math.min(victim.res[key], exposed[key] * share * tier.loot * bonus);
    const gains = noGains();
    gains.loot = load(game, unit, offered);
    for (const key of RESOURCES) victim.res[key] = Math.max(0, victim.res[key] - gains.loot[key]);
    out.set(unit, gains);

    for (const { player: id, share: part } of sharesOf(army)) {
      const robber = game.player(id);
      const today = robber.raidLog.filter((entry) => entry.at > game.now - 24 * HOUR);
      const before = today.filter((entry) => entry.victim === victim.id).length;
      robber.raidLog = [...today, { victim: victim.id, at: game.now }];
      robber.stats.raids++;
      game.touchQuietly(robber.id);
      if (robber.npc) continue;
      disgrace(game, gains, robber, victim, tier.infamy);
      if (tier.fragment && before + 1 < raid.sameVictimLimit) tryRaidFragment(game, gains, robber, victim.sect);
      const loot = noResources();
      for (const key of RESOURCES) loot[key] = Math.floor(gains.loot[key] * part);
      game.notify(robber.id, { code: "raid_won", params: { victim: victim.name }, reward: { res: loot } });
      game.emit({ type: "raid", player: robber.id, victim: victim.id, loot });
      game.track(robber.id, "raid", { victim: victim.id, npc: victim.npc, ratio: Math.round(ratio * 100) / 100, loot: sumResources(loot) });
    }
  }

  victim.stats.raided++;
  const first = robbers[0]!.unit;
  if (first.army!.owner !== null) {
    const ms = victim.npc ? npcConfig.raidedShieldMs : raid.raidedShieldMs;
    victim.shieldUntil = Math.max(victim.shieldUntil, game.now + ms);
    game.touch(victim.id, "shieldUntil");
    game.emit({ type: "raided", player: victim.id, by: first.army!.owner });
  }
  game.notify(victim.id, { code: "raided", params: { by: first.name } });
}

function tryRaidFragment(game: Game, gains: Gains, robber: Player, sect: SectId): void {
  const sure = robber.raidMisses >= fragmentConfig.raidPity;
  // Luôn lấy số ngẫu nhiên, để lần chắc chắn nhận không làm lệch dãy số so với lần thường.
  const lucky = game.random() < fragmentConfig.raidChance;
  if (sure || lucky) {
    robber.raidMisses = 0;
    award(game, gains, robber, fragmentOf(game, robber, sect));
  } else robber.raidMisses++;
}

// ───────────── Thắng ngoài đồng ─────────────

export function lootArmy(game: Game, loser: Unit, winners: readonly Winner[], out: Map<Unit, Gains>, aggressor: boolean): void {
  const army = loser.army!;
  const victim = army.owner === null ? null : game.player(army.owner);
  const spoils = { ...army.cargo };
  const robbed = army.escort ? Math.round(army.escort.silver * escortConfig.robbedShare) : 0;
  const wasGathering = army.gatherAt !== null;

  for (const { unit, share } of winners) {
    const winner = unit.army!;
    const offered = noResources();
    for (const key of RESOURCES) offered[key] = spoils[key] * share;
    const gains = noGains();
    gains.loot = load(game, unit, offered, army.convoy !== undefined);
    for (const key of RESOURCES) army.cargo[key] = Math.max(0, army.cargo[key] - gains.loot[key]);
    const silver = Math.floor(robbed * share);
    winner.cargo.silver += silver;
    gains.loot.silver += silver;
    out.set(unit, gains);

    const worthy = loser.side.fight.initial >= unit.side.fight.initial * WORTHY_SHARE;
    for (const id of participants(winner)) {
      const player = game.player(id);
      if (player.npc) continue;
      if (aggressor && wasGathering && victim) disgrace(game, gains, player, victim, raid.gathererInfamy);
      if (army.convoy) countBandit(game, gains, player, army.convoy.level);
      if (!worthy) continue;
      player.stats.fieldWins++;
      game.touchQuietly(id);
      if (victim && game.random() < fragmentConfig.fieldChance) award(game, gains, player, fragmentOf(game, player, victim.sect));
      game.emit({ type: "field_win", player: id, victim: army.owner });
    }
  }

  if (army.escort && victim) {
    const { silver } = army.escort;
    delete army.escort;
    game.emit({ type: "escort_robbed", player: victim.id, by: winners[0]!.unit.army!.owner, silver });
  }
}

// ───────────── Diệt sơn tặc ─────────────

export function beatBandit(game: Game, object: WorldObject & { level: number }, winners: readonly Winner[], out: Map<Unit, Gains>): void {
  const { loot } = banditSpec(object.level);
  for (const { unit, share } of winners) {
    const army = unit.army!;
    const gains = noGains();
    for (const key of RESOURCES) {
      gains.loot[key] = Math.floor(loot[key] * share);
      army.cargo[key] += gains.loot[key];
    }
    out.set(unit, gains);
    for (const id of participants(army)) {
      const player = game.player(id);
      if (!player.npc) countBandit(game, gains, player, object.level);
    }
  }
}

/** Phần ngoài của cải khi dẹp một toán sơn tặc, đóng trại hay đang đi đường đều như nhau. */
function countBandit(game: Game, gains: Gains, player: Player, level: number): void {
  player.stats.bandits++;
  game.touchQuietly(player.id);
  if (game.random() < fragmentConfig.banditChance) award(game, gains, player, game.pickFragment(player, TECHNIQUES));
  game.emit({ type: "bandit", player: player.id, level });
}
