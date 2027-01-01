/** Giao chiến trên bản đồ: vào trận, từng nhịp, rút lui, phân thắng bại. Công thức sát thương nằm ở `combat.ts`. */
import { bandit as banditSpec, bossForce, hero as heroConfig, type Modifiers, raidRatio, type Troops, xpPerEnemyLost } from "@smtb/config";
import type { Target } from "@smtb/protocol";
import {
  continueMarch,
  equip,
  halt,
  isStationedAt,
  isStuck,
  locate,
  participants,
  sendHome,
  settleGathering,
  startGathering,
  stationAt,
  stopGathering,
  stopWork,
  touchTarget,
} from "./armies.ts";
import { type CombatStep, isBehind, newFight, recoverWounded, standUp, stepCombat, unitTick } from "./combat.ts";
import type { Army, Combatant, FightState, Player, Structure, WorldObject } from "./contract.ts";
import { armyChampion, hostChampion, npcStance, openDuel } from "./duels.ts";
import type { Game } from "./game.ts";
import { heroModifiers } from "./modifiers.ts";
import { beatBandit, type Gains, lootArmy, noGains, raidStronghold } from "./raids.ts";
import { placeOf, reportBattle } from "./reports.ts";
import { guardAt, readyTowers } from "./structures.ts";
import { addTroops, countTroops, troopId } from "./troops.ts";
import { BANDIT_NAME } from "./views.ts";
import { queueRespawn } from "./world.ts";

type Foe = WorldObject & { kind: "bandit" | "boss" };

/** Một bên trong trận ở nhịp này. */
export type Unit = {
  id: string;
  name: string;
  side: Combatant;
  army: Army | null;
  /** Người đang giữ nhà, khi bên này là quân trong sơn môn. */
  host: Player | null;
  object: Foe | null;
};

/** Một mục tiêu đang bị đánh, cùng mọi bên công và thủ ở đó. */
export type Front = { target: Target; attackers: Unit[]; defenders: Unit[] };

const alive = (unit: Unit): boolean => countTroops(unit.side.troops) > 0;
const keyOf = (target: Target): string => (target.kind === "cell" ? "cell" : `${target.kind}:${target.id}`);

// ───────────── Vào trận ─────────────

function openFight(game: Game, troops: Troops, before: { wounded: number; dead: number }): FightState {
  const fight = newFight(countTroops(troops), game.now);
  fight.entered = { troops: addTroops(troops, {}), ...before };
  return fight;
}

function startArmyFight(game: Game, army: Army): FightState {
  if (army.fight) return army.fight;
  if (army.state === "gather") settleGathering(game, army);
  halt(game, army);
  stopWork(army);
  army.state = "fight";
  army.fight = openFight(game, army.troops, { wounded: countTroops(army.wounded), dead: countTroops(army.dead) });
  game.timers.set(`army:${army.id}`, null);
  game.timers.set(`convoy:${army.id}`, null);
  game.touchArmy(army);
  touchTarget(game, army.target);
  for (const id of participants(army)) game.touch(id, "heroes");
  return army.fight;
}

/**
 * Đạo đã áp sát mục tiêu của nó: hai bên vào trận, tỷ võ nếu cả hai vừa mới vào. Viện binh tới sau, hay đạo thứ hai
 * tới đánh cùng một mục tiêu, thì không tỷ võ lại.
 */
export function engage(game: Game, army: Army, ambush = false): void {
  const target = army.target!;
  const me = locate(army, game.now);
  const foe = target.kind === "army" ? game.state.armies.get(target.id)! : null;
  // Chỉ đánh được từ sau lưng, và chỉ gọi là đuổi kịp, khi đối phương đang đi.
  const moving = foe !== null && (foe.state === "march" || foe.state === "return") && !isStuck(game, foe);
  const at = moving ? locate(foe, game.now) : null;
  const behind = at !== null && isBehind(me, at, at.angle);

  const fight = startArmyFight(game, army);
  fight.attacking = true;
  fight.backstab = behind;
  if (ambush) fight.ambush = true;
  else if (moving) fight.pursuit = true;
  if (foe) {
    const fresh = foe.fight === undefined;
    if (fresh && !ambush) {
      for (const id of participants(foe)) game.notify(id, { code: "army_attacked", params: { by: nameOf(game, army) } });
    }
    startArmyFight(game, foe);
    if (fresh) openDuel(game, armyChampion(game, army), armyChampion(game, foe));
  } else if (target.kind === "stronghold") {
    const host = game.player(target.id);
    // Quân tập kết tính theo người mạnh nhất.
    fight.ratio = Math.min(...participants(army).map((id) => raidRatio(standing(game, host), standing(game, game.player(id)))), 1);
    const siege = openSiege(game, host);
    // Nhà không còn ai thì người trấn giữ cũng chẳng còn quân mà khích lệ.
    if (siege && countTroops(host.troops) > 0) openDuel(game, armyChampion(game, army), hostChampion(host, siege));
  } else if (target.kind === "bandit" || target.kind === "boss") {
    const object = game.state.objects.get(target.id) as Foe;
    if (!object.fight) {
      const troops = object.kind === "bandit" ? banditTroops(object.level) : bossTroops(object.level);
      object.fight = openFight(game, troops, { wounded: 0, dead: 0 });
      if (object.kind === "bandit") object.left = troops;
      game.touchObject(object);
    }
  }
  game.effect({ kind: "battle_start", x: me.x, y: me.y }, me.x, me.y);
}

const standing = (game: Game, player: Player) => ({ npc: player.npc, level: player.buildings.main_hall, power: game.power(player.id) });

/** Trả về trận giữ nhà nếu nó vừa bắt đầu. */
function openSiege(game: Game, host: Player): FightState | null {
  const { sieges } = game.state.world;
  const fresh = !sieges[host.id];
  if (fresh) {
    sieges[host.id] = { fight: openFight(game, host.troops, { wounded: 0, dead: 0 }), initial: { ...host.troops }, wounded: {}, dead: {} };
    game.touchStronghold(host.id);
  }
  for (const guest of game.state.armies.values()) if (guest.state === "station" && isStationedAt(guest, host)) startArmyFight(game, guest);
  return fresh ? sieges[host.id]!.fight : null;
}

/** Viện binh tới lúc sơn môn đang bị đánh thì vào trận ngay. */
export function joinDefense(game: Game, army: Army, host: Player): void {
  if (game.state.world.sieges[host.id]) startArmyFight(game, army);
}

export function banditTroops(level: number, share = 1): Troops {
  const { troops, tier } = banditSpec(level);
  return spread(Math.max(1, Math.floor(troops * share)), tier);
}

function bossTroops(level: number): Troops {
  return spread(bossForce.perLevel * level, 1);
}

/** Chia đều ba nhánh. */
function spread(count: number, tier: 1 | 2): Troops {
  const third = Math.floor(count / 3);
  return { [troopId("guard", tier)]: count - 2 * third, [troopId("swift", tier)]: third, [troopId("ranged", tier)]: third };
}

/** Quân máy không có hiệp khách, nhưng mạnh như có một chủ tướng cấp này. */
export function leaderless(level: number): Modifiers {
  return { damage: level * heroConfig.damagePerLevel, damageTaken: -level * heroConfig.toughnessPerLevel };
}

// ───────────── Dựng các bên ─────────────

function nameOf(game: Game, army: Army): string {
  return army.owner === null ? BANDIT_NAME : (game.state.players.get(army.owner)?.name ?? BANDIT_NAME);
}

function armyUnit(game: Game, army: Army, towers: readonly Structure[]): Unit {
  const owner = army.owner === null ? undefined : game.state.players.get(army.owner);
  const host = army.target?.kind === "stronghold" ? game.state.players.get(army.target.id) : undefined;
  const inside = host !== undefined && isStationedAt(army, host);
  const [x, y] = army.path[0]!;
  const tower = owner ? guardAt(game, towers, owner.id, { x, y }) : 0;
  return {
    id: army.id,
    name: nameOf(game, army),
    army,
    host: null,
    object: null,
    side: {
      id: army.id,
      sect: owner?.sect ?? null,
      heroes: owner ? equip(owner, army.heroes) : [],
      troops: army.troops,
      wounded: army.wounded,
      dead: army.dead,
      fight: army.fight!,
      x,
      y,
      home: inside,
      wall: inside ? host.buildings.wall : 0,
      gathering: army.gatherAt !== null,
      morale: army.fight!.morale ?? 0,
      rally: army.mode === "rally",
      bandit: !owner,
      ...(tower > 0 && { tower }),
      ...(!owner && { extra: leaderless(army.heroLevel) }),
    },
  };
}

function homeUnit(game: Game, host: Player, siege: Game["state"]["world"]["sieges"][string], towers: readonly Structure[]): Unit {
  const { fight, wounded, dead } = siege;
  const tower = guardAt(game, towers, host.id, host);
  return {
    id: host.id,
    name: host.name,
    army: null,
    host,
    object: null,
    side: {
      id: host.id,
      sect: host.sect,
      heroes: host.garrisonHero === null ? [] : equip(host, [host.garrisonHero]),
      troops: host.troops,
      wounded,
      dead,
      fight,
      x: host.x,
      y: host.y,
      home: true,
      wall: host.buildings.wall,
      gathering: false,
      morale: fight.morale ?? 0,
      ...(tower > 0 && { tower }),
    },
  };
}

function objectUnit(object: Foe, attacker: Unit | null): Unit {
  const boss = object.kind === "boss";
  // Ma đầu đánh từng đạo bằng trọn sức, nên mỗi đạo gặp một bản riêng, đủ quân ở mỗi nhịp; máu thật nằm ở `hp`.
  const id = boss && attacker ? `${object.id}/${attacker.id}` : object.id;
  let fight = object.fight!;
  if (boss && attacker) {
    fight = newFight(bossForce.perLevel * object.level, fight.startedAt);
    // Hiệu ứng lên ma đầu thì ai cũng được nhờ, riêng độc chỉ tính ở bản của người hạ độc để không bị nhân lên.
    fight.buffs = object.fight!.buffs.filter((buff) => buff.kind !== "poison" || buff.by === attacker.id);
  }
  return {
    id,
    name: boss ? `Ma đầu cấp ${object.level}` : `${BANDIT_NAME} cấp ${object.level}`,
    army: null,
    host: null,
    object,
    side: {
      id,
      sect: null,
      heroes: [],
      troops: object.kind === "boss" ? bossTroops(object.level) : (object.left ?? {}),
      wounded: {},
      dead: {},
      fight,
      x: object.x,
      y: object.y,
      home: false,
      wall: 0,
      gathering: false,
      morale: 0,
      bandit: true,
      gentle: boss,
      extra: leaderless(object.kind === "boss" ? object.level : banditSpec(object.level).heroLevel),
    },
  };
}

/** Mọi mặt trận đang diễn ra, dựng lại từ trạng thái. */
function collectFronts(game: Game): { fronts: Front[]; units: Map<string, Unit> } | null {
  const { armies, players, objects, world } = game.state;
  const fighting = [...armies.values()].filter((army) => army.state === "fight" && army.fight);
  if (fighting.length === 0 && Object.keys(world.sieges).length === 0) return null;
  const units = new Map<string, Unit>();
  const add = (unit: Unit): Unit => {
    units.set(unit.id, unit);
    return unit;
  };
  const towers = readyTowers(game);
  for (const army of fighting) add(armyUnit(game, army, towers));

  const fronts = new Map<string, Front>();
  for (const army of fighting) {
    if (!army.fight!.attacking || !army.target) continue;
    const key = keyOf(army.target);
    let front = fronts.get(key);
    if (!front) fronts.set(key, (front = { target: army.target, attackers: [], defenders: [] }));
    front.attackers.push(units.get(army.id)!);
  }
  for (const id of Object.keys(world.sieges)) {
    const target: Target = { kind: "stronghold", id };
    if (!fronts.has(keyOf(target))) fronts.set(keyOf(target), { target, attackers: [], defenders: [] });
  }
  for (const front of fronts.values()) {
    const { target, attackers, defenders } = front;
    if (target.kind === "stronghold") {
      const host = players.get(target.id)!;
      const siege = world.sieges[host.id];
      if (siege) defenders.push(add(homeUnit(game, host, siege, towers)));
      for (const army of fighting) if (isStationedAt(army, host)) defenders.push(units.get(army.id)!);
      const keepers = defenders.filter(alive);
      if (keepers.length > 1) for (const { side } of keepers) side.together = true;
    } else if (target.kind === "army") {
      const unit = units.get(target.id);
      if (unit) defenders.push(unit);
    } else if (target.kind === "bandit" || target.kind === "boss") {
      const object = objects.get(target.id) as Foe | undefined;
      if (object?.kind === "boss") for (const attacker of attackers) defenders.push(add(objectUnit(object, attacker)));
      else if (object) defenders.push(add(objectUnit(object, null)));
    }
  }
  return { fronts: [...fronts.values()], units };
}

/** Các cặp đánh nhau. Mục tiêu do chính mình chọn đứng trước để tuyệt kỹ hướng về đó. */
function collectPairs(fronts: readonly Front[]): [string, string][] {
  const forward: [string, string][] = [];
  const back: [string, string][] = [];
  for (const { target, attackers, defenders } of fronts) {
    attackers.forEach((attacker, i) => {
      for (const defender of target.kind === "boss" ? defenders.slice(i, i + 1) : defenders) {
        forward.push([attacker.id, defender.id]);
        back.push([defender.id, attacker.id]);
      }
    });
  }
  return [...forward, ...back];
}

// ───────────── Mỗi nhịp ─────────────

export function battleTick(game: Game): void {
  const field = collectFronts(game);
  if (!field) return;
  const { fronts, units } = field;
  const sides = new Map([...units].map(([id, unit]) => [id, unit.side]));
  const result = stepCombat(sides, collectPairs(fronts), game.now);

  for (const { unit: id, hero, hits, healed } of result.signatures) {
    const { side } = units.get(id)!;
    const real = hits.map(({ unit, lost }) => ({ unit: unit.split("/")[0]!, lost }));
    game.effect({ kind: "signature", unit: id, hero, x: side.x, y: side.y, hits: real, ...(healed.length > 0 && { healed }) }, side.x, side.y);
  }
  for (const front of fronts) if (front.target.kind === "boss") wearDownBoss(game, front, result);
  for (const unit of units.values()) showUnit(game, unit, result);
  for (const front of fronts) resolve(game, front);
  for (const unit of units.values()) {
    if (unit.army && !alive(unit)) rout(game, unit, fronts);
    else if (unit.army) settle(game, unit.army);
  }
  for (const front of fronts) closeFront(game, front);
}

function wearDownBoss(game: Game, { target, attackers, defenders }: Front, { damage }: CombatStep): void {
  const boss = target.kind === "boss" ? game.state.objects.get(target.id) : undefined;
  if (boss?.kind !== "boss") return;
  // Gom hiệu ứng từ các bản về. Ai tung lại thì chỉ giữ lần mới nhất, nên số hiệu ứng không vượt quá số người đánh.
  const buffs = new Map<string, FightState["buffs"][number]>();
  for (const { side } of defenders) {
    for (const buff of side.fight.buffs) {
      const key = `${buff.kind}:${buff.by}`;
      if (buff.until > (buffs.get(key)?.until ?? 0)) buffs.set(key, buff);
    }
  }
  boss.fight!.buffs = [...buffs.values()];
  for (const attacker of attackers) {
    const dealt = Math.min(boss.hp, damage.get(attacker.id) ?? 0);
    if (dealt <= 0) continue;
    boss.hp -= dealt;
    for (const { player, share } of sharesOf(attacker.army!)) {
      game.emit({ type: "boss_damage", player, boss: boss.id, damage: dealt * share });
    }
  }
  // Trong nhật ký trận, phần "địch còn lại" là máu của ma đầu.
  for (const { side } of attackers) {
    const last = side.fight.log.points.at(-1);
    if (last) last[2] = Math.ceil((boss.hp / boss.maxHp) * 1000);
  }
  game.touchObject(boss);
}

/** Phần góp của từng người trong một đạo, tổng bằng 1. */
export function sharesOf(army: Army): { player: string; share: number }[] {
  if (!army.parts) return army.owner === null ? [] : [{ player: army.owner, share: 1 }];
  const total = army.parts.reduce((sum, part) => sum + countTroops(part.troops), 0);
  return army.parts.map((part) => ({ player: part.player, share: countTroops(part.troops) / Math.max(1, total) }));
}

function showUnit(game: Game, { side, army, host, object }: Unit, result: CombatStep): void {
  const tick = unitTick(side, result, game.now);
  if (object?.kind === "boss") {
    // Mỗi đạo gặp một bản của ma đầu: máu lấy số thật, phần mất thì cộng mọi bản lại.
    const [, , , lost, healed, status] = tick;
    const seen = game.fightOf(object.id);
    const left = Math.ceil((object.hp / object.maxHp) * 1000);
    game.showFight([object.id, left, 0, lost + (seen?.[3] ?? 0), healed + (seen?.[4] ?? 0), status | (seen?.[5] ?? 0)], side.x, side.y);
  } else game.showFight(tick, side.x, side.y);
  // Quân số đổi mỗi giây phải được lưu, nhưng chưa cần báo cho cả bản đồ.
  if (army) game.touchArmy(army);
  if (host) game.touchQuietly(host.id, "troops");
  if (object?.kind === "bandit") game.touchObject(object);
}

// ───────────── Phân thắng bại ─────────────

function resolve(game: Game, front: Front): void {
  const { target, attackers, defenders } = front;
  const winners = attackers.filter(alive);
  const boss = target.kind === "boss" ? (game.state.objects.get(target.id) as Extract<Foe, { kind: "boss" }>) : null;
  const held = boss ? boss.hp > 0 : defenders.some(alive);
  if (held || winners.length === 0) {
    const standing = defenders.filter(alive);
    for (const loser of attackers.filter((unit) => !alive(unit))) for (const winner of standing) repel(game, front, winner, loser);
    if (boss && !held) game.endBoss(boss.id, true);
    return;
  }

  // Bên công thắng.
  const gains = new Map<Unit, Gains>();
  const total = winners.reduce((sum, unit) => sum + countTroops(unit.side.troops), 0);
  const shares = winners.map((unit) => ({ unit, share: countTroops(unit.side.troops) / total }));
  if (target.kind === "stronghold") raidStronghold(game, game.player(target.id), shares, gains);
  else if (target.kind === "army") lootArmy(game, defenders[0]!, shares, gains, true);
  else if (target.kind === "bandit") beatBandit(game, defenders[0]!.object!, shares, gains);

  const convoy = defenders[0]?.army?.convoy;
  let xpPool = boss ? 0 : lossesOf(defenders) * xpPerEnemyLost;
  if (target.kind === "bandit") xpPool = banditSpec(defenders[0]!.object!.level).xp;
  else if (convoy) xpPool = banditSpec(convoy.level).xp * convoy.share;
  for (const { unit, share } of shares) {
    const army = unit.army!;
    const gain = gains.get(unit) ?? noGains();
    const xp = Math.round(xpPool * share);
    celebrate(unit);
    gainXp(game, army, xp);
    reportBattle(game, unit, rivalsOf(front, unit), "win", "attack", placeOf(game, front), gain, xp);
    if (army.mode === "rally") for (const id of participants(army)) game.emit({ type: "rally", player: id, won: true });
    endTag(game, army, true);
    army.target = null;
    army.fight!.attacking = false;
  }
  // Quân đồn trú và đạo bị đánh tan nhận báo cáo ở `rout`; quân trong sơn môn nhận ở đây.
  const home = defenders.find((unit) => unit.host);
  if (home) {
    const xp = Math.round(lossesOf(attackers) * xpPerEnemyLost);
    giveHomeXp(game, home.host!, xp);
    const loot = [...gains.values()].reduce((sum, gain) => addLoot(sum, gain.loot), noGains().loot);
    reportBattle(game, home, winners, "loss", "defend", placeOf(game, front), { ...noGains(), loot }, xp);
  }
  const { side } = defenders[0]!;
  game.effect({ kind: "battle_end", x: side.x, y: side.y, winner: winners[0]!.id }, side.x, side.y);
  if (boss) game.endBoss(boss.id, true);
  if (target.kind === "bandit") {
    game.removeObject(target.id);
    queueRespawn(game, "bandit");
  }
}

const addLoot = (a: Gains["loot"], b: Gains["loot"]): Gains["loot"] => ({
  food: a.food + b.food,
  wood: a.wood + b.wood,
  iron: a.iron + b.iron,
  silver: a.silver + b.silver,
});

/** Một bên thủ vừa đánh tan một đạo tới đánh. */
function repel(game: Game, front: Front, winner: Unit, loser: Unit): void {
  const gains = new Map<Unit, Gains>();
  const army = winner.army;
  if (front.target.kind === "army") lootArmy(game, loser, [{ unit: winner, share: 1 }], gains, false);
  const standing = front.defenders.filter(alive).length;
  const xp = winner.object ? 0 : Math.round((lossesOf([loser]) * xpPerEnemyLost) / standing);
  celebrate(winner);
  if (army) gainXp(game, army, xp);
  if (winner.host) {
    giveHomeXp(game, winner.host, xp);
    game.emit({ type: "defend", player: winner.host.id });
  }
  if (army) endTag(game, army, true);
  reportBattle(game, winner, [loser], "win", "defend", placeOf(game, front), gains.get(winner) ?? noGains(), xp);
  game.effect({ kind: "battle_end", x: loser.side.x, y: loser.side.y, winner: winner.id.split("/")[0]! }, loser.side.x, loser.side.y);
}

/** Quân mỗi bên đã mất từ đầu trận. */
function lossesOf(units: readonly Unit[]): number {
  return units.reduce((sum, { side }) => sum + Math.max(0, side.fight.initial - countTroops(side.troops)), 0);
}

/** Thắng trận thì một phần quân bị thương trở lại, nếu có Huyết Diễm Công. */
const celebrate = ({ side }: Unit): void => void recoverWounded(side, heroModifiers(side.heroes).woundedRecovery ?? 0);

function gainXp(game: Game, army: Army, xp: number): void {
  if (!army.parts) {
    if (army.owner !== null) game.giveXp(game.player(army.owner), army.heroes, xp);
    return;
  }
  const shares = sharesOf(army);
  army.parts.forEach((part, i) => game.giveXp(game.player(part.player), part.heroes, Math.round(xp * shares[i]!.share)));
}

function giveHomeXp(game: Game, host: Player, xp: number): void {
  if (host.garrisonHero !== null) game.giveXp(host, [host.garrisonHero], xp);
}

function endTag(game: Game, army: Army, won: boolean): void {
  if (army.tag === undefined) return;
  const { tag } = army;
  delete army.tag;
  game.emit({ type: "tagged_army_end", army: army.id, tag, won });
}

/** Các bên đang đánh với `unit` ở mặt trận này. Ma đầu thì mỗi đạo gặp một bản riêng. */
function rivalsOf({ target, attackers, defenders }: Front, unit: Unit): Unit[] {
  const i = attackers.indexOf(unit);
  if (i < 0) return attackers;
  return target.kind === "boss" ? defenders.slice(i, i + 1) : defenders;
}

/** Đạo bị đánh tan: báo cáo, rồi người bị thương tự tìm đường về. */
function rout(game: Game, unit: Unit, fronts: readonly Front[]): void {
  const army = unit.army!;
  if (army.state !== "fight") return;
  const asAttacker = fronts.find((front) => front.attackers.includes(unit));
  const asDefender = fronts.find((front) => front.defenders.includes(unit));
  const front = asAttacker ?? asDefender;
  if (front) {
    const role = asAttacker ? "attack" : "defend";
    const rivals = rivalsOf(front, unit);
    const bothFell = rivals.every((rival) => !alive(rival));
    const friends = asAttacker ? front.attackers : front.defenders;
    const xp = front.target.kind === "boss" ? 0 : Math.round((lossesOf(rivals) * xpPerEnemyLost) / friends.length);
    gainXp(game, army, xp);
    reportBattle(game, unit, rivals, bothFell ? "draw" : "loss", role, placeOf(game, front), noGains(), xp);
  }
  fallApart(game, army);
}

function fallApart(game: Game, army: Army): void {
  if (army.mode === "rally") for (const id of participants(army)) game.emit({ type: "rally", player: id, won: false });
  endTag(game, army, false);
  const stunned = (army.fight?.stunned ?? 0) > 0;
  for (const id of participants(army)) game.notify(id, { code: "army_lost", ...(stunned && { params: { boss: 1 } }) });
  if (army.gatherAt !== null) stopGathering(game, army);
  army.cargo = { food: 0, wood: 0, iron: 0, silver: 0 };
  if (army.mode === "reinforce" && army.target?.kind === "stronghold") {
    const guild = game.state.players.get(army.target.id)?.guildId;
    if (guild != null) game.touchGuild(guild);
  }
  if (army.owner === null) {
    game.removeArmy(army);
    return;
  }
  sendHome(game, army);
  for (const id of participants(army)) game.touch(id, "power");
}

/** Sau khi phân thắng bại: không còn ai để đánh thì làm tiếp việc đang dở hoặc về nhà. */
function settle(game: Game, army: Army): void {
  if (army.state !== "fight" || army.fight?.attacking) return;
  const { armies } = game.state;
  for (const other of armies.values()) {
    if (other.fight?.attacking && other.target?.kind === "army" && other.target.id === army.id && countTroops(other.troops) > 0) return;
  }
  const host = army.target?.kind === "stronghold" ? game.state.players.get(army.target.id) : undefined;
  if (host && isStationedAt(army, host) && game.state.world.sieges[host.id] && underSiege(game, host)) return;
  resume(game, army);
}

function underSiege(game: Game, host: Player): boolean {
  for (const army of game.state.armies.values()) {
    if (army.fight?.attacking && army.target?.kind === "stronghold" && army.target.id === host.id && countTroops(army.troops) > 0) return true;
  }
  return false;
}

function resume(game: Game, army: Army): void {
  for (const id of participants(army)) game.touch(id, "power", "heroes");
  const host = army.target?.kind === "stronghold" ? game.state.players.get(army.target.id) : undefined;
  const stationed = host !== undefined && isStationedAt(army, host);
  standUp(army);
  delete army.fight;
  if (army.gatherAt !== null) {
    startGathering(game, army);
  } else if (stationed) {
    stationAt(game, army);
  } else if (army.target === null) {
    sendHome(game, army);
  } else {
    continueMarch(game, army);
  }
}

// ───────────── Hết trận ─────────────

/** Không còn ai đánh nữa thì sơn môn hết bị vây, sơn tặc trở lại đủ quân. */
function closeFront(game: Game, { target }: Front): void {
  if (target.kind === "stronghold") {
    const host = game.player(target.id);
    const siege = game.state.world.sieges[host.id];
    if (!siege || underSiege(game, host)) return;
    delete game.state.world.sieges[host.id];
    // Giữ nhà thì không mất người bị thương dù Dược Lư đã đầy.
    host.wounded = addTroops(host.wounded, siege.wounded);
    game.touch(host.id, "troops", "wounded");
    game.touchStronghold(host.id);
    // Thế vừa dùng đã lộ, môn phái máy nghĩ lại lần sau ra thế nào.
    if (host.npc) host.garrisonStance = npcStance(game, host.sect);
  } else if (target.kind === "bandit" || target.kind === "boss") {
    const object = game.state.objects.get(target.id) as Foe | undefined;
    if (!object?.fight) return;
    for (const army of game.state.armies.values()) {
      if (army.fight?.attacking && army.target?.kind === target.kind && army.target.id === target.id) return;
    }
    delete object.fight;
    if (object.kind === "bandit") delete object.left;
    game.touchObject(object);
  }
}

/** Đạo rời trận giữa chừng: chịu thêm một nhịp đòn mà không đánh trả được. */
export function leaveFight(game: Game, army: Army): void {
  const field = collectFronts(game);
  const unit = field?.units.get(army.id);
  if (!field || !unit) {
    delete army.fight;
    return;
  }
  const { fronts, units } = field;
  const mine = fronts.filter((front) => front.attackers.includes(unit) || front.defenders.includes(unit));
  const pairs = collectPairs(mine).filter(([, hit]) => hit === army.id);
  const copies = new Map([...units].map(([id, { side }]) => [id, id === army.id ? side : structuredClone(side)]));
  stepCombat(copies, pairs, game.now);

  for (const front of mine) {
    const attacking = front.attackers.includes(unit);
    const rivals = rivalsOf(front, unit).filter(alive);
    const place = placeOf(game, front);
    reportBattle(game, unit, rivals, "loss", attacking ? "attack" : "defend", place, noGains(), 0);
    // Viện binh bỏ đi thì bên công vẫn đang đánh sơn môn, trận của họ chưa xong.
    if (!attacking && front.target.kind !== "army") continue;
    for (const rival of rivals) {
      // Bên thủ giữ được chỗ thì thắng; bên đang đuổi đánh thì chưa xong việc.
      if (rival.army || rival.host) reportBattle(game, rival, [unit], attacking ? "win" : "draw", attacking ? "defend" : "attack", place, noGains(), 0);
      if (!attacking && rival.army) chaseAgain(game, rival.army);
    }
  }
  const fell = countTroops(army.troops) === 0;
  if (fell) fallApart(game, army);
  else {
    if (army.mode === "rally") for (const id of participants(army)) game.emit({ type: "rally", player: id, won: false });
    endTag(game, army, false);
    standUp(army);
    delete army.fight;
    army.state = "return";
  }
  for (const front of mine) {
    if (front.attackers.includes(unit)) for (const { army: other } of front.defenders) if (other) settle(game, other);
    closeFront(game, front);
  }
  game.touchArmy(army);
}

/** Mục tiêu vừa bỏ chạy thì đuổi theo. */
function chaseAgain(game: Game, army: Army): void {
  if (!army.fight) return;
  army.fight.attacking = false;
  const attacked = [...game.state.armies.values()].some(
    (other) => other.fight?.attacking && other.target?.kind === "army" && other.target.id === army.id,
  );
  if (!attacked) continueMarch(game, army);
}
