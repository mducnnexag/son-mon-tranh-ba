/**
 * Giao tranh, mỗi nhịp một giây (spec 4.5). Thuần túy: chỉ sửa `troops`, `wounded`, `dead` và `fight` của các bên.
 *
 * Quy ước thêm so với công thức trong spec:
 * - Một đạo đánh nhiều đích cùng lúc thì chia sức theo quân số từng đích, vì vẫn chỉ có chừng ấy người.
 *   Tuyệt kỹ thì đánh đủ lực lên từng đích.
 * - Quân mất của mỗi loại tỷ lệ với đúng sát thương nhắm vào loại đó, nên trong đạo trộn nhánh bị khắc hao trước.
 */
import {
  BRANCHES,
  type BranchId,
  combat as config,
  COUNTERS,
  type HeroId,
  heroes as heroSpecs,
  type Modifiers,
  TROOPS,
  type TroopId,
  type Troops,
  troops as specs,
  wallDefensePerLevel,
} from "@smtb/config";
import type { BattleLog, SideReport, UnitTick } from "@smtb/protocol";
import type { Combatant, FightState, VirtualResult, VirtualSide } from "./contract.ts";
import { battleModifiers } from "./modifiers.ts";
import { addTroops, countTroops } from "./troops.ts";

const MAX_RAGE = 100;
const MAX_LOG_POINTS = 40;
const MAX_LOG_SIGNATURES = 40;

const VERSUS: Record<BranchId, "damageVsGuard" | "damageVsSwift" | "damageVsRanged"> = {
  guard: "damageVsGuard",
  swift: "damageVsSwift",
  ranged: "damageVsRanged",
};

export type SignatureCast = { unit: string; hero: HeroId; targets: string[] };
export type CombatStep = {
  signatures: SignatureCast[];
  /** Số quân địch mỗi bên vừa loại khỏi vòng chiến. Cộng lại đúng bằng tổng quân mất của mọi bên. */
  damage: Map<string, number>;
};

export function newFight(initial: number, now: number): FightState {
  return { startedAt: now, initial, rage: 0, signatures: 0, backstab: false, buffs: [], log: { points: [], signatures: [] } };
}

/** Một bên trong nhịp đang tính, với số liệu chụp lúc đầu nhịp. */
type Unit = {
  side: Combatant;
  count: number;
  modifiers: Modifiers;
  /** Theo thứ tự cặp đưa vào: đích đầu tiên là mục tiêu chính. */
  targets: Unit[];
  enemies: Set<Unit>;
  attackers: number;
  /** Sát thương nhận trong nhịp: theo loại quân, và theo người gây. */
  incoming: Record<TroopId, number>;
  from: Map<Unit, number>;
};

/**
 * Tính một nhịp. Mỗi cặp là "bên trước đánh bên sau"; muốn đánh trả thì thêm cặp ngược lại. Cặp trùng chỉ tính một lần.
 * Mọi sát thương tính theo quân số đầu nhịp rồi mới trừ, nên kết quả không phụ thuộc thứ tự các bên.
 * Với mỗi bên, cặp đưa vào đầu tiên là mục tiêu chính (dùng để biết đâu là "phía trước").
 */
export function stepCombat(
  sides: ReadonlyMap<string, Combatant>,
  pairs: readonly (readonly [attacker: string, target: string])[],
  now: number,
): CombatStep {
  const units = new Map<string, Unit>();
  const unitOf = (id: string): Unit | null => {
    let unit = units.get(id);
    if (!unit) {
      const side = sides.get(id);
      const count = side ? countTroops(side.troops) : 0;
      if (!side || count <= 0) return null;
      unit = {
        side,
        count,
        modifiers: battleModifiers(side),
        targets: [],
        enemies: new Set(),
        attackers: 0,
        incoming: { guard1: 0, swift1: 0, ranged1: 0, guard2: 0, swift2: 0, ranged2: 0 },
        from: new Map(),
      };
      units.set(id, unit);
    }
    return unit;
  };
  for (const [attackerId, targetId] of pairs) {
    const attacker = unitOf(attackerId);
    const target = unitOf(targetId);
    if (!attacker || !target || attacker === target || attacker.targets.includes(target)) continue;
    attacker.targets.push(target);
    attacker.enemies.add(target);
    target.enemies.add(attacker);
    if (attacker.count >= target.count * config.surroundMinShare) target.attackers++;
  }

  const engaged = [...units.values()].filter((unit) => unit.enemies.size > 0);
  for (const unit of engaged) logPoint(unit, secondsInto(unit.side.fight, now), false);

  const signatures: SignatureCast[] = [];
  const strikes: { unit: Unit; targets: Unit[]; seconds: number }[] = [];
  for (const unit of engaged) {
    unit.side.fight.buffs = unit.side.fight.buffs.filter((buff) => buff.until > now);
    const cast = castSignature(unit, now);
    if (!cast) continue;
    signatures.push({ unit: unit.side.id, hero: cast.hero, targets: cast.targets.map((target) => target.side.id) });
    if (cast.seconds > 0) strikes.push({ unit, targets: cast.targets, seconds: cast.seconds });
  }

  for (const unit of engaged) {
    const total = unit.targets.reduce((sum, target) => sum + target.count, 0);
    for (const target of unit.targets) strike(unit, target, target.count / total, now);
  }
  for (const { unit, targets, seconds } of strikes) for (const target of targets) strike(unit, target, seconds, now);

  const damage = new Map<string, number>();
  const lost = new Map<Unit, number>();
  for (const unit of engaged) {
    const removed = applyLosses(unit, secondsInto(unit.side.fight, now));
    lost.set(unit, removed);
    const total = [...unit.from.values()].reduce((sum, n) => sum + n, 0);
    if (total <= 0) continue;
    for (const [attacker, amount] of unit.from) {
      damage.set(attacker.side.id, (damage.get(attacker.side.id) ?? 0) + (removed * amount) / total);
    }
  }

  for (const unit of engaged) {
    const { side, count } = unit;
    const { fight } = side;
    const second = secondsInto(fight, now);
    const removed = lost.get(unit)!;
    const alive = count - removed > 0;
    if (alive) {
      const drain = buffValue(fight, "lifesteal");
      const regen = side.home && side.sect === "thieu_lam" ? fight.initial * config.thieuLamRegen : 0;
      heal(side, (damage.get(side.id) ?? 0) * drain + regen, second);
      if (activeSkill(side)) {
        const gain = config.ragePerSec + (config.ragePerLostShare * removed) / fight.initial;
        fight.rage = Math.min(MAX_RAGE, fight.rage + gain * (1 + (unit.modifiers.rageGain ?? 0)));
      }
    }
  }
  for (const unit of engaged) {
    const over = countTroops(unit.side.troops) === 0 || [...unit.enemies].every((enemy) => countTroops(enemy.side.troops) === 0);
    if (over) logPoint(unit, secondsInto(unit.side.fight, now) + 1, true);
  }
  return { signatures, damage };
}

function secondsInto(fight: FightState, now: number): number {
  return Math.max(0, Math.round((now - fight.startedAt) / 1000));
}

function activeSkill(side: Combatant) {
  const leader = side.heroes[0];
  return leader ? heroSpecs[leader.id].active : undefined;
}

function buffValue(fight: FightState, kind: "guard" | "lifesteal"): number {
  let value = 0;
  for (const buff of fight.buffs) if (buff.kind === kind) value = Math.max(value, buff.value);
  return value;
}

/** Đầy nộ thì tung tuyệt kỹ của chủ tướng. Trả về các đích và số giây đánh thường mà đòn này đáng giá. */
function castSignature(unit: Unit, now: number): { hero: HeroId; targets: Unit[]; seconds: number } | null {
  const { side, modifiers } = unit;
  const { fight } = side;
  const skill = activeSkill(side);
  if (!skill || fight.rage < MAX_RAGE || unit.targets.length === 0) return null;
  const hero = side.heroes[0]!.id;
  const power = fight.signatures === 0 ? 1 + (modifiers.firstSignature ?? 0) : 1;
  fight.rage = 0;
  fight.signatures++;

  const at = secondsInto(fight, now);
  addSignature(fight.log, at, true, hero);
  for (const enemy of unit.enemies) addSignature(enemy.side.fight.log, secondsInto(enemy.side.fight, now), false, hero);

  switch (skill.kind) {
    case "guard":
      fight.buffs.push({ kind: "guard", value: (side.home ? skill.home : skill.field) * power, until: now + skill.durationSec * 1000 });
      return { hero, targets: [], seconds: 0 };
    case "lifesteal":
      fight.buffs.push({ kind: "lifesteal", value: skill.share * power, until: now + skill.durationSec * 1000 });
      return { hero, targets: [], seconds: 0 };
    case "sweep":
      return { hero, targets: [...unit.enemies].filter((enemy) => distance(side, enemy.side) <= skill.radius), seconds: skill.seconds * power };
    case "frontal":
      return { hero, targets: inFront(unit).slice(0, skill.maxTargets), seconds: skill.seconds * power };
  }
}

/** Các địch thủ ở nửa mặt phẳng phía mục tiêu chính: mục tiêu chính trước, rồi từ gần tới xa. */
function inFront(unit: Unit): Unit[] {
  const { side } = unit;
  const main = unit.targets[0]!;
  const fx = main.side.x - side.x;
  const fy = main.side.y - side.y;
  const others = [...unit.enemies].filter(
    (enemy) => enemy !== main && (enemy.side.x - side.x) * fx + (enemy.side.y - side.y) * fy >= 0,
  );
  others.sort((a, b) => distance(side, a.side) - distance(side, b.side) || (a.side.id < b.side.id ? -1 : 1));
  return [main, ...others];
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function counterFactor(attacker: BranchId, target: BranchId): number {
  if (COUNTERS[attacker] === target) return config.counter;
  if (COUNTERS[target] === attacker) return config.countered;
  return 1;
}

/** Ghi sát thương của `seconds` giây đánh thường từ `unit` lên `target`. */
function strike(unit: Unit, target: Unit, seconds: number, now: number): void {
  const { side, modifiers } = unit;
  const { fight } = side;
  let bonus = modifiers.damage ?? 0;
  if (target.side.gathering) bonus += modifiers.damageVsGathering ?? 0;
  if (fight.backstab && now - fight.startedAt < config.backstabSec * 1000) bonus += modifiers.backstab ?? 0;
  bonus += Math.min(config.surroundMax, config.surround * Math.max(0, target.attackers - 1));

  const taken = Math.max(config.minDamageTaken, 1 + (target.modifiers.damageTaken ?? 0)) * (1 - buffValue(target.side.fight, "guard"));
  const wall = 1 + wallDefensePerLevel * target.side.wall;
  const base = (config.k * Math.sqrt(unit.count * fight.initial) * seconds * taken) / (wall * unit.count * target.count);

  let total = 0;
  for (const branch of BRANCHES) {
    let attack = 0;
    for (const id of TROOPS) attack += (side.troops[id] ?? 0) * specs[id].attack * counterFactor(specs[id].branch, branch);
    const factor = base * attack * Math.max(0, 1 + bonus + (modifiers[VERSUS[branch]] ?? 0));
    for (const id of TROOPS) {
      const present = target.side.troops[id] ?? 0;
      if (present <= 0 || specs[id].branch !== branch) continue;
      const amount = (factor * present) / specs[id].defense;
      target.incoming[id] += amount;
      total += amount;
    }
  }
  target.from.set(unit, (target.from.get(unit) ?? 0) + total);
}

/**
 * Ngưỡng làm tròn rải đều trong [0, 1) theo từng giây: `floor(x + ngưỡng)` cộng dồn qua nhiều nhịp thì lệch
 * không quá vài đơn vị so với tổng `x`, mà không cần lưu phần lẻ và không cần số ngẫu nhiên.
 */
function threshold(second: number, step: number, offset: number): number {
  const t = 0.5 + (second + 1) * step + offset * 0.381_966_011_25;
  return t - Math.floor(t);
}
// Hai bước vô tỷ độc lập, để phần tử vong không bám theo nhịp làm tròn của quân mất.
const LOSS_STEP = 0.754_877_666_246_7;
const DEATH_STEP = 0.569_840_290_998_1;
const HEAL_STEP = 0.618_033_988_749_9;

/** Trừ quân, chia thành bị thương và tử vong. Trả về tổng số mất. */
function applyLosses({ side, incoming, from }: Unit, second: number): number {
  let total = 0;
  let gentle = 0;
  for (const [attacker, amount] of from) {
    total += amount;
    if (attacker.side.gentle) gentle += amount;
  }
  const spared = total > 0 ? gentle / total : 0;
  const deadShare = (1 - (side.home ? config.woundedHome : config.woundedField)) * (1 - spared);
  let removed = 0;
  TROOPS.forEach((id, i) => {
    const present = side.troops[id] ?? 0;
    if (present <= 0 || incoming[id] <= 0) return;
    const loss = Math.min(present, Math.floor(incoming[id] + threshold(second, LOSS_STEP, i)));
    if (loss <= 0) return;
    const dead = Math.min(loss, Math.floor(loss * deadShare + threshold(second, DEATH_STEP, i)));
    side.troops[id] = present - loss;
    side.dead[id] = (side.dead[id] ?? 0) + dead;
    side.wounded[id] = (side.wounded[id] ?? 0) + loss - dead;
    removed += loss;
  });
  if (spared > 0) side.fight.stunned = (side.fight.stunned ?? 0) + removed * spared;
  return removed;
}

/** Hết trận với ma đầu: phần lớn người bị đánh ngã đứng dậy, trở lại hàng ngũ. */
export function standUp(side: { troops: Troops; wounded: Troops; fight?: FightState }): void {
  const stunned = side.fight?.stunned ?? 0;
  const wounded = countTroops(side.wounded);
  if (stunned > 0 && wounded > 0) recoverWounded(side, (stunned * config.bossStandUp) / wounded);
}

/** Đưa tối đa `amount` người bị thương trở lại hàng ngũ, không vượt quân số lúc vào trận. */
function heal(side: Combatant, amount: number, second: number): void {
  const wounded = countTroops(side.wounded);
  let room = Math.min(wounded, side.fight.initial - countTroops(side.troops));
  if (amount <= 0 || room <= 0) return;
  TROOPS.forEach((id, i) => {
    const hurt = side.wounded[id] ?? 0;
    const back = Math.min(hurt, room, Math.floor((amount * hurt) / wounded + threshold(second, HEAL_STEP, i)));
    if (back <= 0) return;
    side.wounded[id] = hurt - back;
    side.troops[id] = (side.troops[id] ?? 0) + back;
    room -= back;
  });
}

// ───────────── Diễn biến trận ─────────────

/** Ghi một mốc. Trận càng dài thì bước ghi càng thưa: 1, 2, 4… giây, để tối đa khoảng `MAX_LOG_POINTS` mốc. */
function logPoint(unit: Unit, second: number, last: boolean): void {
  const { points } = unit.side.fight.log;
  let step = 1;
  while (second / step > MAX_LOG_POINTS) step *= 2;
  if (!last && second % step !== 0) return;
  let current = 0;
  let initial = 0;
  for (const { side } of unit.enemies) {
    current += countTroops(side.troops);
    initial += side.fight.initial;
  }
  const kept = points.filter(([at]) => at % step === 0 && at < second);
  kept.push([second, permille(countTroops(unit.side.troops), unit.side.fight.initial), permille(current, initial)]);
  unit.side.fight.log.points = kept;
}

function addSignature(log: BattleLog, at: number, mine: boolean, hero: HeroId): void {
  if (log.signatures.length < MAX_LOG_SIGNATURES) log.signatures.push({ at, mine, hero });
}

function permille(count: number, initial: number): number {
  return initial > 0 ? Math.min(1000, Math.round((count / initial) * 1000)) : 0;
}

/** Trạng thái gửi trình duyệt mỗi giây. */
export function unitTick({ id, troops, fight }: Combatant): UnitTick {
  return [id, permille(countTroops(troops), fight.initial), Math.round(fight.rage)];
}

// ───────────── Tiện ích cho lõi ─────────────

/** `attacker` có đang áp sát từ phía sau lưng `target` (đang đi về hướng `angle`, radian) không. */
export function isBehind(attacker: { x: number; y: number }, target: { x: number; y: number }, angle: number): boolean {
  const dx = attacker.x - target.x;
  const dy = attacker.y - target.y;
  const away = Math.sqrt(dx * dx + dy * dy);
  return away > 0 && -(dx * Math.cos(angle) + dy * Math.sin(angle)) / away >= Math.cos((config.backstabDeg * Math.PI) / 180);
}

/** Huyết Diễm Công: thắng trận thì một phần quân bị thương trở lại đội ngũ. Sửa tại chỗ, trả về số người trở lại. */
export function recoverWounded(side: { troops: Troops; wounded: Troops }, share: number): number {
  let total = 0;
  for (const id of TROOPS) {
    const back = Math.floor((side.wounded[id] ?? 0) * Math.min(1, share));
    if (back <= 0) continue;
    side.wounded[id] = side.wounded[id]! - back;
    side.troops[id] = (side.troops[id] ?? 0) + back;
    total += back;
  }
  return total;
}

// ───────────── Trận tính nhanh ─────────────

export type SimulateOptions = {
  /** Hết chừng này giây mà chưa ngã ngũ thì bên còn nhiều phần quân hơn thắng; bằng nhau thì `me` không thắng. */
  maxSeconds?: number;
  me?: Partial<Pick<Combatant, "home" | "wall" | "gathering" | "morale">> & { backstab?: boolean };
  foe?: Partial<Pick<Combatant, "home" | "wall" | "gathering" | "morale">> & { backstab?: boolean };
};

/** Tính trọn một trận một chọi một bằng đúng `stepCombat`. Không sửa đầu vào. */
export function simulateBattle(me: VirtualSide, foe: VirtualSide, options: SimulateOptions = {}): VirtualResult {
  const { maxSeconds = 600 } = options;
  const mine = virtualCombatant("me", me, options.me);
  const theirs = virtualCombatant("foe", foe, options.foe);
  const sides = new Map([["me", mine], ["foe", theirs]]);
  const pairs = [["me", "foe"], ["foe", "me"]] as const;
  let seconds = 0;
  while (seconds < maxSeconds && countTroops(mine.troops) > 0 && countTroops(theirs.troops) > 0) {
    stepCombat(sides, pairs, seconds * 1000);
    seconds++;
  }
  const left = (side: Combatant) => countTroops(side.troops) / Math.max(1, side.fight.initial);
  const lead = left(mine) - left(theirs);
  const won = lead > 0;
  // Hai bên cùng tan thì không ai thắng, nên cũng không ai được hồi quân.
  if (lead !== 0) {
    const winner = won ? mine : theirs;
    recoverWounded(winner, battleModifiers(winner).woundedRecovery ?? 0);
  }
  return {
    won,
    seconds,
    me: sideReport(me.name, mine, me.troops),
    foe: sideReport(foe.name, theirs, foe.troops),
    left: addTroops(mine.troops, {}),
    log: mine.fight.log,
  };
}

function virtualCombatant(id: string, side: VirtualSide, options: SimulateOptions["me"] = {}): Combatant {
  const { backstab = false, ...rest } = options;
  const fight = newFight(side.initial ?? countTroops(side.troops), 0);
  fight.backstab = backstab;
  return {
    id,
    sect: side.sect,
    heroes: side.heroes,
    troops: addTroops(side.troops, {}),
    wounded: {},
    dead: {},
    fight,
    x: 0,
    y: 0,
    home: false,
    wall: 0,
    gathering: false,
    morale: false,
    ...rest,
    ...(side.extra && { extra: side.extra }),
  };
}

/** Phần của một bên trong báo cáo trận. `entered` là thành phần quân lúc vào trận. */
export function sideReport(name: string, side: Omit<Combatant, "id" | "x" | "y">, entered: Troops): SideReport {
  return {
    name,
    sect: side.sect,
    heroes: side.heroes.map(({ id, level }) => ({ id, level })),
    troops: entered,
    initial: countTroops(entered),
    wounded: countTroops(side.wounded),
    dead: countTroops(side.dead),
    left: countTroops(side.troops),
  };
}
