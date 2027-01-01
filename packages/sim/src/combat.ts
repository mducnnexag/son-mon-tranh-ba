/**
 * Giao tranh, mỗi nhịp một giây (spec 4.5). Thuần túy: chỉ sửa `troops`, `wounded`, `dead` và `fight` của các bên.
 *
 * Quy ước thêm so với công thức trong spec:
 * - Một đạo đánh nhiều đích cùng lúc thì chia sức theo quân số từng đích, vì vẫn chỉ có chừng ấy người.
 *   Tuyệt kỹ thì đánh đủ lực lên từng đích.
 * - Quân mất của mỗi loại tỷ lệ với đúng sát thương nhắm vào loại đó, nên trong đạo trộn nhánh bị khắc hao trước.
 * - Trong một nhịp mọi bên ra đòn cùng lúc: ai đầy nộ thì đều tung, rồi xóa hiệu ứng xấu, rồi che chở, rồi kìm chân
 *   và hạ độc, cuối cùng mới tính đòn. Nhờ vậy không bên nào được lợi vì đứng trước trong danh sách.
 * - Sát thương dội lại tính theo số quân thật sự mất, và không dội lại lần nữa.
 */
import {
  type ActiveSkill,
  army as armyConfig,
  BRANCHES,
  type BranchId,
  combat as config,
  COUNTERS,
  elite,
  type HeroId,
  heroes as heroSpecs,
  type Modifiers,
  openingDuel,
  type SectId,
  sectRules,
  sects as sectSpecs,
  type StanceId,
  TROOPS,
  type TroopId,
  type Troops,
  troops as specs,
  wallDefensePerLevel,
} from "@smtb/config";
import { type BattleLog, type SideReport, STATUS, type StatusId, type UnitTick } from "@smtb/protocol";
import type { Combatant, FightState, VirtualResult, VirtualSide } from "./contract.ts";
import { battleModifiers } from "./modifiers.ts";
import { addTroops, branchShares, countTroops } from "./troops.ts";

const MAX_RAGE = 100;
const MAX_LOG_POINTS = 40;
const MAX_LOG_SIGNATURES = 40;
/** Chiêu đánh càng lúc càng mạnh (`growth`) chỉ mạnh thêm tối đa chừng này lần. */
const MAX_GROWTH = 3;

const VERSUS: Partial<Record<BranchId, "damageVsGuard" | "damageVsSwift" | "damageVsRanged">> = {
  guard: "damageVsGuard",
  swift: "damageVsSwift",
  ranged: "damageVsRanged",
};

type Buff = FightState["buffs"][number];
type BuffKind = Buff["kind"];
const DEBUFFS: ReadonlySet<BuffKind> = new Set(["poison", "weaken", "mute", "hold"]);

export type SignatureCast = {
  unit: string;
  hero: HeroId;
  /** Các đích trúng đòn và số quân mất do riêng đòn này. Kìm chân và hạ độc cũng có đích ở đây. Chiêu che chở thì rỗng. */
  hits: { unit: string; lost: number }[];
  /** Số quân vừa trở lại hàng ngũ nhờ riêng đòn này, ở mình và ở đồng minh. */
  healed: { unit: string; count: number }[];
};
export type CombatStep = {
  signatures: SignatureCast[];
  /**
   * Số quân địch mỗi bên vừa loại khỏi vòng chiến, kể cả do dội lại và do độc còn ngấm. Cộng lại đúng bằng tổng quân
   * mất của mọi bên. Người hạ độc đã rời trận thì vẫn có tên ở đây.
   */
  damage: Map<string, number>;
  /** Quân mỗi bên vừa mất và vừa hồi trong nhịp này. Chỉ có các bên đang giao chiến. */
  changes: Map<string, { lost: number; healed: number }>;
};

export function newFight(initial: number, now: number): FightState {
  return { startedAt: now, initial, rage: 0, signatures: 0, backstab: false, buffs: [], log: { points: [], signatures: [] } };
}

/** Một bên trong nhịp đang tính, với số liệu chụp lúc đầu nhịp. */
type Unit = {
  side: Combatant;
  count: number;
  modifiers: Modifiers;
  siege: number;
  /** Theo thứ tự cặp đưa vào: đích đầu tiên là mục tiêu chính. */
  targets: Unit[];
  enemies: Set<Unit>;
  /** Đang cùng đánh hoặc cùng giữ với mình, từ gần tới xa. */
  allies: Unit[];
  attackers: number;
  /** Sát thương nhận trong nhịp: theo loại quân, và theo từng đòn. */
  incoming: Record<TroopId, number>;
  blows: Blow[];
};
type Blow = {
  by: string;
  /** Bên ra đòn, `null` nếu đã rời trận (độc còn ngấm). */
  from: Unit | null;
  amount: number;
  kind: "plain" | "skill" | "echo";
  cast: Cast | null;
};
type Cast = { unit: Unit; hero: HeroId; skill: ActiveSkill; power: number; targets: Unit[]; seconds: number };

/** Ma đầu đánh mỗi đạo bằng một bản riêng mang mã `gốc/đạo`, nhưng mọi bản vẫn là một địch thủ. */
const baseId = (id: string): string => id.split("/")[0]!;

/**
 * Tính một nhịp. Mỗi cặp là "bên trước đánh bên sau"; muốn đánh trả thì thêm cặp ngược lại. Cặp trùng chỉ tính một lần.
 * Mọi sát thương tính theo quân số đầu nhịp rồi mới trừ, nên kết quả không phụ thuộc thứ tự các bên.
 * Với mỗi bên, cặp đưa vào đầu tiên là mục tiêu chính (dùng để biết đâu là "phía trước").
 * Đồng minh của một bên là những bên có chung địch thủ với nó mà không đánh nhau với nó.
 */
export function stepCombat(
  sides: ReadonlyMap<string, Combatant>,
  pairs: readonly (readonly [attacker: string, target: string])[],
  now: number,
): CombatStep {
  const engaged = lineUp(sides, pairs);
  for (const unit of engaged) {
    const { fight } = unit.side;
    logPoint(unit, secondsInto(fight, now), false);
    fight.buffs = fight.buffs.filter((buff) => buff.until > now);
    // Đánh úp: vào trận đã đầy nộ.
    if (fight.ambush && unit.modifiers.ambushSignature && fight.signatures === 0) fight.rage = MAX_RAGE;
  }

  const ready = engaged.filter((unit) => activeSkill(unit.side) && unit.side.fight.rage >= MAX_RAGE && unit.targets.length > 0);
  const casts = ready.map((unit) => castSignature(unit, now));
  for (const cast of casts) shelter(cast, now);
  for (const cast of casts) hinder(cast, now);
  for (const cast of casts) poison(cast, now);

  for (const unit of engaged) {
    const total = unit.targets.reduce((sum, target) => sum + target.count, 0);
    for (const target of unit.targets) {
      strike(target, harm(unit, target, target.count / total, "plain", now), { by: unit.side.id, from: unit, kind: "plain", cast: null });
    }
  }
  for (const cast of casts) {
    if (cast.seconds <= 0) continue;
    for (const target of cast.targets) {
      strike(target, harm(cast.unit, target, cast.seconds, "skill", now), { by: cast.unit.side.id, from: cast.unit, kind: "skill", cast });
    }
  }
  for (const unit of engaged) sufferPoison(unit, engaged, casts);
  reflectBack(engaged);

  const damage = new Map<string, number>();
  const changes: CombatStep["changes"] = new Map();
  const signatures = new Map<Cast, SignatureCast>(
    casts.map((cast) => [cast, { unit: cast.unit.side.id, hero: cast.hero, hits: cast.targets.map(({ side }) => ({ unit: side.id, lost: 0 })), healed: [] }]),
  );
  for (const unit of engaged) {
    const lost = applyLosses(unit, secondsInto(unit.side.fight, now));
    changes.set(unit.side.id, { lost, healed: 0 });
    const total = unit.blows.reduce((sum, blow) => sum + blow.amount, 0);
    if (total <= 0) continue;
    for (const { by, amount, cast } of unit.blows) {
      const share = (lost * amount) / total;
      damage.set(by, (damage.get(by) ?? 0) + share);
      if (cast) signatures.get(cast)!.hits.find((hit) => hit.unit === unit.side.id)!.lost = Math.round(share);
    }
  }

  for (const unit of engaged) {
    for (const { amount, cast } of recover(unit, casts, damage, now)) {
      changes.get(unit.side.id)!.healed += amount;
      if (cast) signatures.get(cast)!.healed.push({ unit: unit.side.id, count: amount });
    }
  }

  for (const { side, modifiers } of engaged) {
    const { fight } = side;
    if (countTroops(side.troops) <= 0 || !activeSkill(side)) continue;
    const gain = config.ragePerSec + (config.ragePerLostShare * changes.get(side.id)!.lost) / fight.initial;
    const pace = (1 + (modifiers.rageGain ?? 0)) * (1 - buffValue(fight, "mute"));
    fight.rage = Math.min(MAX_RAGE, fight.rage + gain * pace);
  }
  for (const unit of engaged) {
    const over = countTroops(unit.side.troops) === 0 || [...unit.enemies].every((enemy) => countTroops(enemy.side.troops) === 0);
    if (over) logPoint(unit, secondsInto(unit.side.fight, now) + 1, true);
  }
  return { signatures: [...signatures.values()], damage, changes };
}

/** Dựng các bên từ các cặp đánh nhau, xếp theo mã để thứ tự đưa vào không đổi kết quả. */
function lineUp(sides: ReadonlyMap<string, Combatant>, pairs: readonly (readonly [string, string])[]): Unit[] {
  const units = new Map<string, Unit>();
  const unitOf = (id: string): Unit | null => {
    const known = units.get(id);
    if (known) return known;
    const side = sides.get(id);
    const count = side ? countTroops(side.troops) : 0;
    if (!side || count <= 0) return null;
    const unit: Unit = {
      side,
      count,
      modifiers: battleModifiers(side),
      siege: branchShares(side.troops).siege,
      targets: [],
      enemies: new Set(),
      allies: [],
      attackers: 0,
      incoming: noHarm(),
      blows: [],
    };
    units.set(id, unit);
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
  const engaged = [...units.values()].filter((unit) => unit.enemies.size > 0).sort((a, b) => (a.side.id < b.side.id ? -1 : 1));
  const foes = new Map(engaged.map((unit) => [unit, new Set([...unit.enemies].map(({ side }) => baseId(side.id)))]));
  for (const unit of engaged) {
    const mine = foes.get(unit)!;
    unit.allies = engaged
      .filter((other) => other !== unit && !unit.enemies.has(other) && [...foes.get(other)!].some((id) => mine.has(id)))
      .sort((a, b) => distance(unit.side, a.side) - distance(unit.side, b.side));
  }
  return engaged;
}

const noHarm = (): Record<TroopId, number> => ({ guard1: 0, swift1: 0, ranged1: 0, siege1: 0, guard2: 0, swift2: 0, ranged2: 0, siege2: 0 });

function secondsInto(fight: FightState, now: number): number {
  return Math.max(0, Math.round((now - fight.startedAt) / 1000));
}

function activeSkill(side: Combatant) {
  const leader = side.heroes[0];
  return leader ? heroSpecs[leader.id].active : undefined;
}

// ───────────── Tuyệt kỹ và hiệu ứng ─────────────

/** Nhiều hiệu ứng cùng loại thì chỉ cái mạnh nhất có tác dụng. */
function buffValue(fight: FightState, kind: Exclude<BuffKind, "poison">): number {
  let value = 0;
  for (const buff of fight.buffs) if (buff.kind === kind) value = Math.max(value, buff.value);
  return value;
}

/** Đặt một hiệu ứng lên `target`. Cùng một người tung lại thì thay cái cũ. */
function grant(target: Unit, kind: BuffKind, value: number, { unit, skill }: Cast, now: number): void {
  const { fight } = target.side;
  const by = unit.side.id;
  const until = now + ("durationSec" in skill ? skill.durationSec : 0) * 1000;
  fight.buffs = [...fight.buffs.filter((old) => old.kind !== kind || old.by !== by), { kind, value, until, by }];
}

/** Tung tuyệt kỹ của chủ tướng: tiêu nộ, chọn đích và tính sức của đòn. Hiệu ứng thì để ba bước sau. */
function castSignature(unit: Unit, now: number): Cast {
  const { side, modifiers } = unit;
  const { fight } = side;
  const skill = activeSkill(side)!;
  const hero = side.heroes[0]!.id;
  const before = fight.signatures;
  let power = 1;
  if (before === 0) {
    power += modifiers.firstSignature ?? 0;
    if (fight.duel?.result === "win") power += modifiers.duelSignature ?? 0;
    if (fight.ambush) power += modifiers.ambushSignature ?? 0;
  }
  fight.rage = 0;
  fight.signatures++;
  addSignature(fight.log, secondsInto(fight, now), true, hero);
  for (const enemy of unit.enemies) addSignature(enemy.side.fight.log, secondsInto(enemy.side.fight, now), false, hero);

  const cast: Cast = { unit, hero, skill, power, targets: [], seconds: 0 };
  switch (skill.kind) {
    case "sweep":
      cast.targets = within(unit, [...unit.enemies], skill.radius);
      cast.seconds = skill.seconds;
      break;
    case "frontal": {
      const { growth = 0, perLost = 0, perSiege = 0 } = skill;
      cast.targets = inFront(unit).slice(0, skill.maxTargets);
      cast.seconds = (skill.seconds + perLost * lostShare(unit) + perSiege * unit.siege) * (1 + growth * Math.min(MAX_GROWTH, before));
      break;
    }
    case "hinder":
      cast.targets = [unit.targets[0]!];
      cast.seconds = skill.seconds;
      break;
    case "poison":
      cast.targets = [unit.targets[0]!];
      break;
  }
  cast.seconds *= power;
  return cast;
}

/** Bước một: xóa hiệu ứng xấu đang có, che chở, hút máu, dội lại. */
function shelter(cast: Cast, now: number): void {
  const { unit, skill, power } = cast;
  if (skill.kind === "lifesteal" || skill.kind === "reflect") grant(unit, skill.kind, Math.min(1, skill.share * power), cast, now);
  if (skill.kind !== "guard") return;
  const { cleanse } = skill;
  for (const friend of cleanse === undefined ? [unit] : [unit, ...within(unit, unit.allies, cleanse)]) {
    const { fight, home } = friend.side;
    if (cleanse !== undefined) fight.buffs = fight.buffs.filter((buff) => !DEBUFFS.has(buff.kind));
    grant(friend, "guard", (home ? skill.home : skill.field) * power, cast, now);
  }
}

/** Bước hai: kìm chân. */
function hinder(cast: Cast, now: number): void {
  const { skill, power } = cast;
  const target = cast.targets[0];
  if (skill.kind !== "hinder" || !target) return;
  if (skill.weaken > 0) grant(target, "weaken", Math.min(1, skill.weaken * power), cast, now);
  if (skill.rage > 0) grant(target, "mute", skill.rage, cast, now);
  if (skill.hold) grant(target, "hold", 1, cast, now);
}

/** Bước ba: hạ độc. Mỗi giây mất bao nhiêu thì tính ngay lúc tung, theo sức đánh lúc ấy. */
function poison(cast: Cast, now: number): void {
  const { unit, skill, power } = cast;
  const target = cast.targets[0];
  if (skill.kind !== "poison" || !target) return;
  const perSecond = sumOf(harm(unit, target, skill.perSec * power, "poison", now));
  if (perSecond > 0) grant(target, "poison", perSecond, cast, now);
}

const within = (unit: Unit, others: Unit[], radius: number): Unit[] => others.filter((other) => distance(unit.side, other.side) <= radius);

/** Phần quân đã mất so với lúc vào trận. */
const lostShare = ({ side, count }: Unit): number => Math.max(0, 1 - count / side.fight.initial);

/** Đạo này đang bị khóa, không rút lui hay đổi hướng được. */
export function isHeld(fight: FightState | undefined, now: number): boolean {
  return fight !== undefined && fight.buffs.some((buff) => buff.kind === "hold" && buff.until > now);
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

/** Đệ tử đặc biệt của phái mạnh hơn bậc Nội Môn thường, cả công lẫn thủ. */
const prowess = (side: Combatant, id: TroopId): number => (side.sect && sectSpecs[side.sect].elite === id ? 1 + elite.bonus : 1);
const defenseOf = (side: Combatant, id: TroopId): number => specs[id].defense * prowess(side, id);

/** Phần cộng thêm vào sức đánh của `unit` khi đánh `target`, chưa tính theo nhánh. */
function attackBonus(unit: Unit, target: Unit, now: number): number {
  const { side, modifiers: m } = unit;
  const { fight } = side;
  let bonus = m.damage ?? 0;
  if (target.side.gathering) bonus += m.damageVsGathering ?? 0;
  if (target.side.bandit) bonus += m.damageVsBandit ?? 0;
  if (target.side.home) bonus += m.damageVsHome ?? 0;
  if (side.home) bonus += m.damageAtHome ?? 0;
  if (side.rally) bonus += m.rally ?? 0;
  if (fight.pursuit) bonus += m.pursuit ?? 0;
  if (target.count * 2 < target.side.fight.initial) bonus += m.damageVsBroken ?? 0;
  bonus += (m.desperation ?? 0) * lostShare(unit);
  if (now - fight.startedAt < config.backstabSec * 1000) {
    if (fight.ambush) bonus += sectRules.duong_mon.ambushBonus;
    if (fight.ambush || fight.backstab) bonus += m.backstab ?? 0;
  }
  return bonus + Math.min(config.surroundMax, config.surround * Math.max(0, target.attackers - 1));
}

/** Phần sát thương mà `unit` phải nhận. Độc thì chưa trừ che chở tạm thời, vì che chở có thể đổi khi độc còn ngấm. */
function takenShare({ side, count, modifiers: m, enemies }: Unit, kind: HarmKind): number {
  let change = m.damageTaken ?? 0;
  if (kind !== "plain") change += m.signatureTaken ?? 0;
  if (side.together) change -= m.togetherGuard ?? 0;
  if (m.yielding) {
    const crowd = [...enemies].reduce((sum, enemy) => sum + enemy.count, 0);
    change -= m.yielding * Math.min(1, Math.max(0, crowd / count - 1));
  }
  const shelter = kind === "poison" ? 0 : buffValue(side.fight, "guard");
  return Math.max(config.minDamageTaken, (1 + change) * (1 - (side.tower ?? 0)) * (1 - shelter));
}

/** Tác dụng của Sơn Môn lên quân giữ nhà. Cơ Quan trong đạo công bỏ qua được một phần. */
function wallOf(unit: Unit, { side, modifiers }: Unit): number {
  if (side.wall <= 0) return 1;
  const broken = Math.min(1, unit.siege * armyConfig.siegeWallBreak * (1 + (unit.modifiers.wallBreak ?? 0)));
  return 1 + wallDefensePerLevel * side.wall * (1 + (modifiers.wallBonus ?? 0)) * (1 - broken);
}

type HarmKind = "plain" | "skill" | "poison";
/** Sát thương của `seconds` giây đánh từ `unit` lên từng loại quân của `target`. */
function harm(unit: Unit, target: Unit, seconds: number, kind: HarmKind, now: number): Record<TroopId, number> {
  const { side, modifiers } = unit;
  const bonus = attackBonus(unit, target, now);
  const base =
    (config.k * Math.sqrt(unit.count * side.fight.initial) * seconds * takenShare(target, kind) * (1 - buffValue(side.fight, "weaken"))) /
    (wallOf(unit, target) * unit.count * target.count);
  const out = noHarm();
  for (const branch of BRANCHES) {
    let attack = 0;
    for (const id of TROOPS) attack += (side.troops[id] ?? 0) * specs[id].attack * prowess(side, id) * counterFactor(specs[id].branch, branch);
    const versus = VERSUS[branch];
    const factor = base * attack * Math.max(0, 1 + bonus + (versus ? (modifiers[versus] ?? 0) : 0));
    for (const id of TROOPS) {
      const present = target.side.troops[id] ?? 0;
      if (present > 0 && specs[id].branch === branch) out[id] = (factor * present) / defenseOf(target.side, id);
    }
  }
  return out;
}

const sumOf = (amounts: Record<TroopId, number>): number => TROOPS.reduce((sum, id) => sum + amounts[id], 0);

function strike(target: Unit, amounts: Record<TroopId, number>, blow: Omit<Blow, "amount">): void {
  for (const id of TROOPS) target.incoming[id] += amounts[id];
  target.blows.push({ ...blow, amount: sumOf(amounts) });
}

/** Chia một lượng sát thương không nhắm vào ai cho các loại quân: đông thì mất nhiều, bậc cao thì mất ít. */
function spread({ side }: Unit, amount: number): Record<TroopId, number> {
  const weights = noHarm();
  for (const id of TROOPS) weights[id] = (side.troops[id] ?? 0) / defenseOf(side, id);
  const total = sumOf(weights);
  for (const id of TROOPS) weights[id] *= amount / total;
  return weights;
}

/** Độc đang ngấm trong người. Người hạ độc rời trận rồi thì độc vẫn ngấm. */
function sufferPoison(unit: Unit, engaged: readonly Unit[], casts: readonly Cast[]): void {
  const { fight } = unit.side;
  for (const buff of fight.buffs) {
    if (buff.kind !== "poison") continue;
    const from = engaged.find(({ side }) => side.id === buff.by) ?? null;
    const fresh = casts.find((cast) => cast.unit === from && cast.targets.includes(unit) && cast.skill.kind === "poison");
    const amount = buff.value * (1 - buffValue(fight, "guard"));
    strike(unit, spread(unit, amount), { by: buff.by ?? "", from, kind: "skill", cast: fresh ?? null });
  }
}

/** Dội lại: một phần mọi sát thương (Huyền Vi, Hồi Lưu Kiếm), và một phần sát thương tuyệt kỹ (luật Võ Đang). */
function reflectBack(engaged: readonly Unit[]): void {
  const echoes: [Unit, number, Unit][] = [];
  for (const unit of engaged) {
    const { side, modifiers, incoming, blows } = unit;
    const any = (modifiers.reflect ?? 0) + buffValue(side.fight, "reflect");
    const skill = side.sect === "vo_dang" ? sectRules.vo_dang.reflect : 0;
    const total = sumOf(incoming);
    if (any + skill <= 0 || total <= 0) continue;
    // Chỉ dội phần thật sự trúng người, không dội phần đòn thừa khi quân sắp hết.
    const real = TROOPS.reduce((sum, id) => sum + Math.min(incoming[id], side.troops[id] ?? 0), 0) / total;
    for (const { from, amount, kind } of blows) {
      const share = Math.min(1, any + (kind === "skill" ? skill : 0));
      if (from && share > 0) echoes.push([from, amount * real * share, unit]);
    }
  }
  for (const [attacker, amount, by] of echoes) {
    strike(attacker, spread(attacker, amount), { by: by.side.id, from: by, kind: "echo", cast: null });
  }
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
function applyLosses({ side, incoming, blows, modifiers }: Unit, second: number): number {
  let total = 0;
  let gentle = 0;
  for (const { from, amount } of blows) {
    total += amount;
    if (from?.side.gentle) gentle += amount;
  }
  const spared = total > 0 ? gentle / total : 0;
  const wounded = Math.min(1, (side.home ? config.woundedHome : config.woundedField) + (modifiers.mercy ?? 0));
  const deadShare = (1 - wounded) * (1 - spared);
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

/**
 * Quân bị thương trở lại hàng ngũ trong trận: hút máu, luật Thiếu Lâm, và chiêu hồi quân của mình hay của đồng minh.
 * Trả về số người hồi nhờ từng nguồn; `cast` là chiêu vừa tung, `null` nếu là hồi dần.
 */
function recover(unit: Unit, casts: readonly Cast[], damage: ReadonlyMap<string, number>, now: number): { amount: number; cast: Cast | null }[] {
  const { side } = unit;
  const { fight } = side;
  const sources: { amount: number; cast: Cast | null }[] = [];
  if (countTroops(side.troops) <= 0) return sources;
  const drain = (damage.get(side.id) ?? 0) * buffValue(fight, "lifesteal");
  if (drain > 0) sources.push({ amount: drain, cast: casts.find((cast) => cast.unit === unit && cast.skill.kind === "lifesteal") ?? null });
  if (side.home && side.sect === "thieu_lam") sources.push({ amount: fight.initial * sectRules.thieu_lam.regen, cast: null });
  for (const cast of casts) {
    if (cast.skill.kind !== "renew") continue;
    // Đạo nhỏ không chữa được cả một đạo lớn: phần hồi cho đồng minh tính theo bên ít quân hơn.
    const size = cast.unit === unit ? fight.initial : nearestWounded(cast.unit, cast.skill.radius) === unit ? Math.min(fight.initial, cast.unit.side.fight.initial) : 0;
    if (size > 0) sources.push({ amount: size * cast.skill.share * cast.power, cast });
  }
  const wanted = sources.reduce((sum, source) => sum + source.amount, 0);
  const back = heal(side, wanted, secondsInto(fight, now));
  let given = 0;
  let seen = 0;
  return sources.flatMap(({ amount, cast }) => {
    seen += amount;
    const mine = Math.round((back * seen) / wanted) - given;
    given += mine;
    return mine > 0 ? [{ amount: mine, cast }] : [];
  });
}

function nearestWounded(unit: Unit, radius: number): Unit | null {
  return within(unit, unit.allies, radius).find(({ side }) => countTroops(side.troops) > 0 && countTroops(side.wounded) > 0) ?? null;
}

/** Đưa tối đa `amount` người bị thương trở lại hàng ngũ, không vượt quân số lúc vào trận. Trả về số người trở lại. */
function heal(side: Combatant, amount: number, second: number): number {
  const wounded = countTroops(side.wounded);
  const limit = Math.max(0, Math.min(wounded, side.fight.initial - countTroops(side.troops)));
  if (amount <= 0 || limit <= 0) return 0;
  let room = limit;
  TROOPS.forEach((id, i) => {
    const hurt = side.wounded[id] ?? 0;
    const back = Math.min(hurt, room, Math.floor((amount * hurt) / wounded + threshold(second, HEAL_STEP, i)));
    if (back <= 0) return;
    side.wounded[id] = hurt - back;
    side.troops[id] = (side.troops[id] ?? 0) + back;
    room -= back;
  });
  return limit - room;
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

/**
 * Trạng thái gửi trình duyệt mỗi giây, gọi ngay sau `stepCombat` với đúng kết quả và mốc thời gian của nhịp ấy.
 * Bên không nằm trong cặp nào của nhịp thì quân vừa mất và vừa hồi bằng 0.
 */
export function unitTick({ id, troops, fight, morale }: Combatant, step: Pick<CombatStep, "changes">, now: number): UnitTick {
  const { lost, healed } = step.changes.get(id) ?? { lost: 0, healed: 0 };
  const active = new Set<StatusId>(fight.buffs.filter((buff) => buff.until > now).map((buff) => buff.kind));
  if (morale > 0) active.add("morale");
  const status = [...active].reduce((sum, key) => sum + STATUS[key], 0);
  return [id, permille(countTroops(troops), fight.initial), Math.round(fight.rage), lost, healed, status];
}

// ───────────── Tỷ võ đầu trận ─────────────

const BEATS: Record<StanceId, StanceId> = { attack: "break", break: "defend", defend: "attack" };

export type Duelist = { id: string; sect: SectId | null; hero: HeroId | null; stance: StanceId | null };
/** Ghép thẳng vào `FightState` của từng bên: `Object.assign(fight, result.a)`. */
export type DuelShare = { morale: number; duel: NonNullable<FightState["duel"]> };

/**
 * Hai chủ tướng so thế: Công thắng Phá, Phá thắng Thủ, Thủ thắng Công, cùng thế là hòa. `null` là không có tỷ võ,
 * vì một bên không có hiệp khách hoặc từ chối. Bên thắng thuộc Hoa Sơn (theo phái của người chơi) thì sĩ khí tăng
 * gấp `duelTimes`. Gọi một lần lúc vào trận; không gọi khi đánh sơn tặc và ma đầu.
 */
export function resolveDuel(a: Duelist, b: Duelist): { winner: string | null; a: DuelShare; b: DuelShare } | null {
  if (!a.hero || !b.hero || !a.stance || !b.stance) return null;
  const share = (me: Duelist, foe: Duelist): DuelShare => {
    const won = BEATS[me.stance!] === foe.stance;
    const result = won ? "win" : BEATS[foe.stance!] === me.stance ? "loss" : "tie";
    const morale = won ? openingDuel.morale * (me.sect === "hoa_son" ? sectRules.hoa_son.duelTimes : 1) : 0;
    return { morale, duel: { mine: me.stance!, theirs: foe.stance!, result } };
  };
  const shares = { a: share(a, b), b: share(b, a) };
  return { winner: shares.a.duel.result === "win" ? a.id : shares.b.duel.result === "win" ? b.id : null, ...shares };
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

export type SideOptions = Partial<Pick<Combatant, "home" | "wall" | "gathering" | "morale" | "together" | "rally" | "bandit" | "tower">> &
  Partial<Pick<FightState, "backstab" | "pursuit" | "ambush">> & {
    /** Hai bên cùng có thế và hiệp khách thì tỷ võ đầu trận. */
    stance?: StanceId | null;
  };
export type SimulateOptions = {
  /** Hết chừng này giây mà chưa ngã ngũ thì bên còn nhiều phần quân hơn thắng; bằng nhau thì `me` không thắng. */
  maxSeconds?: number;
  me?: SideOptions;
  foe?: SideOptions;
};

/** Tính trọn một trận một chọi một bằng đúng `stepCombat`. Không sửa đầu vào. */
export function simulateBattle(me: VirtualSide, foe: VirtualSide, options: SimulateOptions = {}): VirtualResult {
  const { maxSeconds = 600 } = options;
  const mine = virtualCombatant("me", me, options.me);
  const theirs = virtualCombatant("foe", foe, options.foe);
  const duelist = (side: Combatant, stance: StanceId | null = null): Duelist => ({ id: side.id, sect: side.sect, hero: side.heroes[0]?.id ?? null, stance });
  const duel = resolveDuel(duelist(mine, options.me?.stance), duelist(theirs, options.foe?.stance));
  if (duel) {
    for (const [side, share] of [[mine, duel.a], [theirs, duel.b]] as const) {
      Object.assign(side.fight, share);
      side.morale += share.morale;
    }
  }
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

/** Dựng một bên từ dữ liệu của trận tính nhanh. */
export function virtualCombatant(id: string, side: VirtualSide, options: SideOptions = {}): Combatant {
  const { backstab = false, pursuit = false, ambush = false, stance: _, ...rest } = options;
  const fight: FightState = { ...newFight(side.initial ?? countTroops(side.troops), 0), backstab, pursuit, ambush };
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
    morale: 0,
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
