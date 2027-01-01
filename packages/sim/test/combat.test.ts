import {
  type ActiveSkill,
  army,
  combat,
  elite,
  type HeroId,
  HEROES,
  heroes,
  openingDuel,
  sectRules,
  type SectId,
  SECTS,
  sects,
  type StanceId,
  STANCES,
  type TechniqueId,
  TECHNIQUES,
  techniques as techniqueSpecs,
  TROOPS,
  type Troops,
  troops as troopSpecs,
  wallDefensePerLevel,
} from "@smtb/config";
import { STATUS } from "@smtb/protocol";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { isBehind, isHeld, newFight, recoverWounded, resolveDuel, simulateBattle, stepCombat, unitTick } from "../src/combat.ts";
import type { Combatant, FightState, VirtualSide } from "../src/contract.ts";
import { addTroops, countTroops } from "../src/troops.ts";

function unit(id: string, troops: Troops, rest: Partial<Combatant> = {}): Combatant {
  return {
    id,
    sect: null,
    heroes: [],
    troops: { ...troops },
    wounded: {},
    dead: {},
    fight: newFight(countTroops(troops), 0),
    x: 0,
    y: 0,
    home: false,
    wall: 0,
    gathering: false,
    morale: 0,
    ...rest,
  };
}
const led = (id: HeroId, level = 1): Partial<Combatant> => ({ sect: heroes[id].sect, heroes: [{ id, level, techniques: [] }] });
const map = (...units: Combatant[]) => new Map(units.map((u) => [u.id, u]));
const duel = [["a", "b"], ["b", "a"]] as const;
/** Số quân `b` mất trong `seconds` nhịp đầu khi bị `a` đánh mà không đánh trả. */
function lossOf(a: Combatant, b: Combatant, seconds = 10): number {
  const before = countTroops(b.troops);
  for (let s = 0; s < seconds; s++) stepCombat(map(a, b), [["a", "b"]], s * 1000);
  return before - countTroops(b.troops);
}

// ───────────── Bất biến ─────────────

const troopsArb = fc.record(Object.fromEntries(TROOPS.map((id) => [id, fc.integer({ min: 0, max: 900 })]))) as fc.Arbitrary<Troops>;
const heroArb = fc.record({
  id: fc.constantFrom(...HEROES),
  level: fc.integer({ min: 1, max: 20 }),
  techniques: fc.uniqueArray(fc.constantFrom(...TECHNIQUES), { maxLength: 3 }),
});
const unitArb = fc.record({
  troops: troopsArb,
  wounded: fc.record({ guard1: fc.integer({ min: 0, max: 200 }), ranged2: fc.integer({ min: 0, max: 200 }) }),
  heroes: fc.array(heroArb, { maxLength: 2 }),
  sect: fc.constantFrom(null, ...SECTS),
  x: fc.integer({ min: 0, max: 4 }),
  y: fc.integer({ min: 0, max: 4 }),
  home: fc.boolean(),
  wall: fc.integer({ min: 0, max: 10 }),
  gathering: fc.boolean(),
  morale: fc.constantFrom(0, 0.05, 0.1),
  together: fc.boolean(),
  rally: fc.boolean(),
  bandit: fc.boolean(),
  tower: fc.constantFrom(0, 0.1),
  fight: fc.record({ rage: fc.integer({ min: 0, max: 100 }), ambush: fc.boolean(), pursuit: fc.boolean(), backstab: fc.boolean() }),
});
const battleArb = fc.record({
  units: fc.array(unitArb, { minLength: 2, maxLength: 5 }),
  pairs: fc.array(fc.tuple(fc.nat({ max: 4 }), fc.nat({ max: 4 })), { minLength: 1, maxLength: 12 }),
});
type Battle = typeof battleArb extends fc.Arbitrary<infer T> ? T : never;

function setUp({ units, pairs }: Battle) {
  const sides = map(...units.map((u, i) => unit(`u${i}`, u.troops, { ...structuredClone(u), fight: { ...newFight(countTroops(u.troops), 0), ...u.fight } })));
  return { sides, pairs: pairs.map(([a, b]) => [`u${a}`, `u${b}`] as const) };
}

/** `expect` quá chậm khi gọi hàng trăm nghìn lần. */
function ok(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

test("không ai tự sinh ra hay biến mất: còn + bị thương + tử vong không đổi, không số nào âm hay lẻ", async () => {
  await fc.assert(
    fc.property(battleArb, (battle) => {
      const { sides, pairs } = setUp(battle);
      const total = (u: Combatant, id: (typeof TROOPS)[number]) => (u.troops[id] ?? 0) + (u.wounded[id] ?? 0) + (u.dead[id] ?? 0);
      const before = new Map([...sides.values()].map((u) => [u.id, TROOPS.map((id) => total(u, id))]));
      for (let s = 0; s < 150; s++) {
        const counts = new Map([...sides.values()].map((u) => [u.id, countTroops(u.troops)]));
        const { damage, changes, signatures } = stepCombat(sides, pairs, s * 1000);
        for (const u of sides.values()) {
          ok(TROOPS.every((id, i) => total(u, id) === before.get(u.id)![i]), "tổng quân đổi");
          for (const group of [u.troops, u.wounded, u.dead]) {
            ok(Object.values(group).every((n) => Number.isInteger(n) && n >= 0), "số quân âm hoặc lẻ");
          }
          const { lost, healed } = changes.get(u.id) ?? { lost: 0, healed: 0 };
          ok(countTroops(u.troops) === counts.get(u.id)! - lost + healed, "báo sai số mất hoặc hồi");
          // Quân chỉ tăng nhờ người bị thương trở lại, và không vượt quân số lúc vào trận.
          ok(countTroops(u.troops) <= Math.max(counts.get(u.id)!, u.fight.initial), "đông hơn lúc vào trận");
          ok(u.fight.rage >= 0 && u.fight.rage <= 100, "nộ ngoài 0–100");
          ok(u.fight.buffs.length < 40, "hiệu ứng dồn đống");
        }
        // Mọi quân mất đều có người nhận công, kể cả do dội lại và do độc.
        const lost = [...changes.values()].reduce((sum, change) => sum + change.lost, 0);
        ok(Math.abs([...damage.values()].reduce((sum, n) => sum + n, 0) - lost) < 1e-6, "quân mất không ai nhận công");
        for (const { hits, healed } of signatures) {
          ok(hits.every((hit) => hit.lost <= changes.get(hit.unit)!.lost), "đòn ghi nhiều hơn số mất thật");
          ok(healed.every(({ unit: id, count }) => count <= changes.get(id)!.healed), "ghi hồi nhiều hơn thật");
        }
      }
    }),
    { numRuns: 60 },
  );
});

test("kết quả không phụ thuộc thứ tự các bên và chạy lại thì y hệt", async () => {
  await fc.assert(
    fc.property(battleArb, (battle) => {
      const first = setUp(battle);
      const again = setUp(battle);
      const shuffled = setUp(battle);
      const reversed = new Map([...shuffled.sides].reverse());
      // Đảo thứ tự giữa các đạo nhưng giữ thứ tự mục tiêu của từng đạo.
      const pairs = [...shuffled.sides.keys()].reverse().flatMap((id) => shuffled.pairs.filter(([a]) => a === id));
      for (let s = 0; s < 80; s++) {
        stepCombat(first.sides, first.pairs, s * 1000);
        stepCombat(again.sides, again.pairs, s * 1000);
        stepCombat(reversed, pairs, s * 1000);
      }
      for (const [id, u] of first.sides) {
        expect(again.sides.get(id)).toEqual(u);
        expect(reversed.get(id)!.troops).toEqual(u.troops);
        expect(reversed.get(id)!.fight.rage).toBeCloseTo(u.fight.rage, 6);
        expect(reversed.get(id)!.fight.buffs.map(({ kind, by, until }) => [kind, by, until])).toEqual(u.fight.buffs.map(({ kind, by, until }) => [kind, by, until]));
      }
    }),
    { numRuns: 40 },
  );
});

test("đối xứng: đổi chỗ hai bên thì kết quả cũng đổi chỗ, hai bên giống hệt thì không ai thắng", async () => {
  const sideArb: fc.Arbitrary<VirtualSide> = fc.record({
    name: fc.constant("x"),
    sect: fc.constantFrom(null, ...SECTS),
    heroes: fc.array(heroArb, { maxLength: 2 }),
    troops: troopsArb.map((troops) => addTroops(troops, { guard1: 1 })),
  });
  const optionArb = fc.record({
    home: fc.boolean(),
    wall: fc.integer({ min: 0, max: 10 }),
    gathering: fc.boolean(),
    rally: fc.boolean(),
    pursuit: fc.boolean(),
    ambush: fc.boolean(),
    stance: fc.constantFrom(null, ...STANCES),
  });
  await fc.assert(
    fc.property(sideArb, sideArb, optionArb, optionArb, (a, b, me, foe) => {
      const one = simulateBattle(a, b, { me, foe });
      const two = simulateBattle(b, a, { me: foe, foe: me });
      expect([one.me, one.foe, one.seconds]).toEqual([two.foe, two.me, two.seconds]);
      expect(one.won && two.won).toBe(false);
      const same = simulateBattle(a, a);
      expect(same.won).toBe(false);
      expect(same.me).toEqual(same.foe);
    }),
    { numRuns: 60 },
  );
});

test("làm tròn không thiên lệch: cộng dồn nhiều nhịp thì sát với công thức", () => {
  for (const count of [7, 90, 1_000]) {
    // Đạo `a` không bị đánh nên sức đánh không đổi; `b` rất đông nên không đổi khắc chế.
    const a = unit("a", { guard1: count });
    const b = unit("b", { guard1: 40_000 });
    const seconds = 400;
    expect(Math.abs(lossOf(a, b, seconds) - combat.k * count * seconds)).toBeLessThan(3);
    expect(Math.abs(countTroops(b.dead) - combat.k * count * seconds * (1 - combat.woundedField))).toBeLessThan(3);
  }
});

// ───────────── Công thức ─────────────

test("sát thương theo √(quân hiện tại × quân ban đầu)", () => {
  const full = unit("a", { guard1: 1_000 });
  const tired = unit("a", { guard1: 250 }, { fight: newFight(1_000, 0) });
  expect(lossOf(full, unit("b", { guard1: 9_000 }))).toBeCloseTo(combat.k * 1_000 * 10, -1);
  expect(lossOf(tired, unit("b", { guard1: 9_000 }))).toBeCloseTo(combat.k * 500 * 10, -1);
});

test("ba nhánh khắc vòng tròn, bậc Nội Môn công thủ đều hơn", () => {
  const base = lossOf(unit("a", { guard1: 2_000 }), unit("b", { guard1: 9_000 }));
  for (const [strong, weak] of [["guard1", "swift1"], ["swift1", "ranged1"], ["ranged1", "guard1"]] as const) {
    expect(lossOf(unit("a", { [strong]: 2_000 }), unit("b", { [weak]: 9_000 })) / base).toBeCloseTo(combat.counter, 1);
    expect(lossOf(unit("a", { [weak]: 2_000 }), unit("b", { [strong]: 9_000 })) / base).toBeCloseTo(combat.countered, 1);
  }
  expect(lossOf(unit("a", { guard2: 2_000 }), unit("b", { guard1: 9_000 })) / base).toBeCloseTo(1.35, 1);
  expect(lossOf(unit("a", { guard1: 2_000 }), unit("b", { guard2: 9_000 })) / base).toBeCloseTo(1 / 1.35, 1);
});

test("trong đạo trộn, nhánh bị khắc hao nhiều hơn", () => {
  const b = unit("b", { guard1: 3_000, swift1: 3_000, ranged1: 3_000 });
  lossOf(unit("a", { guard1: 3_000 }), b, 20);
  expect(b.troops.swift1!).toBeLessThan(b.troops.guard1!);
  expect(b.troops.guard1!).toBeLessThan(b.troops.ranged1!);
});

test("Cơ Quan: không khắc ai và không bị ai khắc, đánh yếu nhưng bỏ qua được tường", () => {
  const loss = (from: Troops, to: Troops, rest: Partial<Combatant> = {}) => lossOf(unit("a", from), unit("b", to, rest));
  const base = combat.k * 2_000 * 10;
  const { attack, defense } = troopSpecs.siege1;
  for (const id of ["guard1", "swift1", "ranged1"] as const) {
    expect(loss({ siege1: 2_000 }, { [id]: 9_000 }) / base).toBeCloseTo(attack, 1);
    expect(loss({ [id]: 2_000 }, { siege1: 9_000 }) / base).toBeCloseTo(1 / defense, 1);
  }
  const wall = { home: true, wall: 10 };
  const effect = (share: number, rest: Partial<Combatant> = {}) => {
    const mix = { guard1: 8_000 * (1 - share), siege1: 8_000 * share };
    const open = lossOf(unit("a", mix, rest), unit("b", { guard1: 40_000 }, { home: true }));
    return open / lossOf(unit("a", mix, rest), unit("b", { guard1: 40_000 }, wall)) - 1;
  };
  expect(effect(0)).toBeCloseTo(10 * wallDefensePerLevel, 2);
  const share = 0.5 / army.siegeWallBreak;
  expect(effect(share)).toBeCloseTo(10 * wallDefensePerLevel * 0.5, 2);
  expect(effect(1)).toBeCloseTo(0, 2);
  // Mặc Diễn phá nhanh hơn.
  const faster = 1 + heroes.mac_dien.passive!.wallBreak!;
  expect(effect(share, led("mac_dien"))).toBeCloseTo(10 * wallDefensePerLevel * Math.max(0, 1 - 0.5 * faster), 2);
});

test("đệ tử đặc biệt mạnh hơn bậc Nội Môn thường, chỉ trong tay đúng phái", () => {
  const loss = (sect: SectId | null, target: SectId | null) => lossOf(unit("a", { ranged2: 9_000 }, { sect }), unit("b", { ranged2: 30_000 }, { sect: target }));
  const base = loss(null, null);
  expect(sects.duong_mon.elite).toBe("ranged2");
  expect(loss("duong_mon", null) / base).toBeCloseTo(1 + elite.bonus, 2);
  expect(loss(null, "duong_mon") / base).toBeCloseTo(1 / (1 + elite.bonus), 2);
  expect(loss("hoa_son", "hoa_son")).toBe(base);
});

/** Sát thương tăng hay giảm bao nhiêu lần khi có `mine` và `theirs`, so với hai đạo trần trụi. */
const SECONDS = 15;
function effectOf(mine: Partial<Combatant>, theirs: Partial<Combatant> = {}, fights: { mine?: Partial<FightState>; theirs?: Partial<FightState> } = {}): number {
  const loss = (a: Partial<Combatant>, b: Partial<Combatant>, fa: Partial<FightState> = {}, fb: Partial<FightState> = {}) => {
    const attacker = unit("a", { swift1: 20_000 }, a);
    const target = unit("b", { swift1: 60_000 }, b);
    Object.assign(attacker.fight, fa);
    Object.assign(target.fight, fb);
    return lossOf(attacker, target, SECONDS);
  };
  return loss(mine, theirs, fights.mine, fights.theirs) / loss({}, {});
}
/** Một đạo có sẵn chừng này chỉ số, không kèm cấp hiệp khách. */
const having = (extra: Combatant["extra"] & {}, rest: Partial<Combatant> = {}): Partial<Combatant> => ({ extra, ...rest });

test("từng chỉ số giao tranh chỉ có tác dụng đúng hoàn cảnh của nó", () => {
  const close = (value: number, expected: number) => expect(value).toBeCloseTo(expected, 2);
  close(effectOf({ morale: 0.1 }), 1.1);
  close(effectOf(having({ damage: 0.2 })), 1.2);
  close(effectOf({}, having({ damageTaken: -0.2 })), 0.8);
  close(effectOf({}, having({ damageTaken: -5 })), combat.minDamageTaken);
  close(effectOf({}, { home: true, wall: 10 }), 1 / (1 + 10 * wallDefensePerLevel));
  close(effectOf({}, having({ wallBonus: 0.5 }, { home: true, wall: 10 })), 1 / (1 + 15 * wallDefensePerLevel));
  close(effectOf({}, { tower: 0.1 }), 0.9);

  const only = (key: "damageVsGathering" | "damageVsBandit" | "damageVsHome", flag: Partial<Combatant>) => {
    close(effectOf(having({ [key]: 0.2 }), flag), 1.2);
    close(effectOf(having({ [key]: 0.2 })), 1);
  };
  only("damageVsGathering", { gathering: true });
  only("damageVsBandit", { bandit: true });
  only("damageVsHome", { home: true });
  close(effectOf(having({ damageAtHome: 0.2 }, { home: true })), 1.2);
  close(effectOf(having({ damageAtHome: 0.2 })), 1);
  close(effectOf(having({ rally: 0.2 }, { rally: true })), 1.2);
  close(effectOf(having({ rally: 0.2 })), 1);
  close(effectOf(having({ pursuit: 0.2 }), {}, { mine: { pursuit: true } }), 1.2);
  close(effectOf(having({ pursuit: 0.2 })), 1);
  close(effectOf({}, having({ togetherGuard: 0.2 }, { together: true })), 0.8);
  close(effectOf({}, having({ togetherGuard: 0.2 })), 1);
  // Càng mất nhiều quân càng đánh mạnh: còn một nửa thì được nửa phần thưởng.
  const worn: Partial<FightState> = { initial: 40_000 };
  close(effectOf(having({ desperation: 0.4 }), {}, { mine: worn }) / effectOf({}, {}, { mine: worn }), 1.2);
  // Địch mất quá nửa quân.
  close(effectOf(having({ damageVsBroken: 0.2 }), {}, { theirs: { initial: 150_000 } }), 1.2);
  close(effectOf(having({ damageVsBroken: 0.2 }), {}, { theirs: { initial: 110_000 } }), 1);
});

test("Lạc Vân Tử: địch đông gấp đôi thì giảm đủ, ngang quân thì không giảm", () => {
  const taken = (crowd: number, yielding: number) => lossOf(unit("a", { guard1: crowd }), unit("b", { guard1: 20_000 }, having({ yielding })), 1);
  expect(taken(20_000, 0.15) / taken(20_000, 0)).toBeCloseTo(1, 2);
  expect(taken(30_000, 0.15) / taken(30_000, 0)).toBeCloseTo(1 - 0.075, 2);
  expect(taken(60_000, 0.15) / taken(60_000, 0)).toBeCloseTo(0.85, 2);
});

test("đánh lén và đánh úp: chỉ mạnh trong những giây đầu, đánh úp được tính là đánh lưng", () => {
  const extra = having({ backstab: 0.5 });
  const loss = (fight: Partial<FightState>, rest: Partial<Combatant>, seconds: number) => {
    const a = unit("a", { swift1: 4_000 }, rest);
    Object.assign(a.fight, fight);
    return lossOf(a, unit("b", { swift1: 60_000 }), seconds);
  };
  const plain = loss({}, {}, combat.backstabSec);
  expect(loss({ backstab: true }, extra, combat.backstabSec) / plain).toBeCloseTo(1.5, 1);
  expect(loss({ backstab: true }, {}, combat.backstabSec) / plain).toBeCloseTo(1, 2);
  expect(loss({ ambush: true }, {}, combat.backstabSec) / plain).toBeCloseTo(1 + sectRules.duong_mon.ambushBonus, 1);
  expect(loss({ ambush: true }, extra, combat.backstabSec) / plain).toBeCloseTo(1.5 + sectRules.duong_mon.ambushBonus, 1);
  const late = (fight: Partial<FightState>, rest: Partial<Combatant>) => loss(fight, rest, 2 * combat.backstabSec) - loss(fight, rest, combat.backstabSec);
  expect(Math.abs(late({ ambush: true }, extra) - late({}, {}))).toBeLessThan(3);
});

test("bị vây thì đau hơn, nhưng đạo mồi không tính", () => {
  const loss = (sizes: number[]) => {
    const b = unit("b", { guard1: 30_000 });
    const attackers = sizes.map((n, i) => unit(`a${i}`, { guard1: n }));
    for (let s = 0; s < 10; s++) stepCombat(map(b, ...attackers), attackers.map((a) => [a.id, "b"] as const), s * 1000);
    return 30_000 - countTroops(b.troops);
  };
  const one = loss([6_000]);
  expect(loss([6_000, 6_000]) / one).toBeCloseTo(2 * (1 + combat.surround), 1);
  expect(loss([6_000, 6_000, 6_000, 6_000, 6_000]) / one).toBeCloseTo(5 * (1 + combat.surroundMax), 1);
  expect(loss([6_000, 1, 1, 1]) / one).toBeCloseTo(1, 2);
});

test("một đạo đánh nhiều đích thì chia sức theo quân số từng đích", () => {
  const a = unit("a", { guard1: 3_000 });
  const big = unit("b", { guard1: 6_000 });
  const small = unit("c", { guard1: 3_000 });
  const { damage } = stepCombat(map(a, big, small), [["a", "b"], ["a", "c"], ["a", "c"], ["a", "khong_co"]], 0);
  expect(damage.get("a")).toBeCloseTo(combat.k * 3_000, -1);
  expect(6_000 - countTroops(big.troops)).toBeCloseTo((combat.k * 3_000 * 2) / 3, -1);
});

test("giữ nhà thì ít tử vong hơn, Thiếu Lâm hồi quân bị thương", () => {
  const fight = (rest: Partial<Combatant>) => {
    const b = unit("b", { guard1: 2_000 }, rest);
    lossOf(unit("a", { guard1: 2_000 }), b, 60);
    return b;
  };
  const field = fight({});
  const home = fight({ home: true });
  const monk = fight({ home: true, sect: "thieu_lam" });
  const share = (b: Combatant) => countTroops(b.dead) / (countTroops(b.dead) + countTroops(b.wounded));
  expect(share(field)).toBeCloseTo(1 - combat.woundedField, 2);
  expect(share(home)).toBeCloseTo(1 - combat.woundedHome, 2);
  expect(countTroops(monk.troops) - countTroops(home.troops)).toBeCloseTo(2_000 * sectRules.thieu_lam.regen * 60, -1);
  expect(fight({ sect: "thieu_lam" })).toEqual({ ...field, sect: "thieu_lam" });
  expect(share(fight({ extra: { mercy: 0.06 } }))).toBeCloseTo(1 - combat.woundedField - 0.06, 2);
  expect(countTroops(fight({ home: true, extra: { mercy: 0.5 } }).dead)).toBe(0);
});

// ───────────── Tuyệt kỹ ─────────────

function skillOf<K extends ActiveSkill["kind"]>(id: HeroId, kind: K): Extract<ActiveSkill, { kind: K }> {
  const skill = heroes[id].active;
  if (skill?.kind !== kind) throw new Error(`${id} không có tuyệt kỹ ${kind}`);
  return skill as Extract<ActiveSkill, { kind: K }>;
}
const ready = (id: HeroId, rest: Partial<Combatant> = {}) => {
  const u = unit("a", { guard1: 3_000 }, { ...led(id), ...rest });
  u.fight.rage = 100;
  return u;
};
const damageOf = (a: Combatant, others: Combatant[], pairs = others.map((o) => ["a", o.id] as const)) => {
  const step = stepCombat(map(a, ...others), pairs, 0);
  return { ...step, lost: others.map((o) => o.fight.initial - countTroops(o.troops)) };
};

test("đầy nộ sau khoảng 30 giây, chỉ chủ tướng có tuyệt kỹ chủ động mới tung", () => {
  const casts = (id: HeroId) => {
    const sides = map(unit("a", { guard1: 2_000 }, led(id)), unit("b", { guard1: 2_000 }, led(id)));
    const at: number[] = [];
    for (let s = 0; s < 100; s++) if (stepCombat(sides, duel, s * 1000).signatures.some((cast) => cast.unit === "a")) at.push(s);
    return at;
  };
  const [first, second] = casts("co_kiem_no");
  expect(first).toBeGreaterThan(24);
  expect(first).toBeLessThan(36);
  expect(second! - first!).toBeGreaterThan(20);
  expect(casts("to_cam_tu")).toEqual([]);
  const deputy = unit("a", { guard1: 2_000 }, { heroes: [{ id: "lao_thiet", level: 1, techniques: [] }, { id: "co_kiem_no", level: 1, techniques: [] }] });
  deputy.fight.rage = 100;
  expect(stepCombat(map(deputy, unit("b", { guard1: 2_000 })), duel, 0).signatures).toEqual([]);
});

test("quét: trúng mọi địch trong tầm, kể cả đạo mình không nhắm tới", () => {
  const skill = skillOf("giac_hai", "sweep");
  const near = unit("b", { guard1: 9_000 }, { x: 1 });
  const flank = unit("c", { guard1: 9_000 }, { x: -2 });
  const far = unit("d", { guard1: 9_000 }, { x: skill.radius + 1 });
  const a = ready("giac_hai");
  const { signatures, lost } = damageOf(a, [near, flank, far], [["a", "b"], ["c", "a"], ["d", "a"]] as never);
  expect(signatures).toMatchObject([{ unit: "a", hero: "giac_hai", hits: [{ unit: "b" }, { unit: "c" }], healed: [] }]);
  const second = combat.k * 3_000 * 1.02;
  // Chỉ tính phần của riêng tuyệt kỹ, không lẫn đòn đánh thường cùng nhịp.
  expect(signatures[0]!.hits[0]!.lost).toBeCloseTo(second * skill.seconds, -1);
  expect(signatures[0]!.hits[1]!.lost).toBe(lost[1]);
  expect(lost[0]).toBeCloseTo(second * (skill.seconds + 1), -1);
  expect(lost[1]).toBeCloseTo(second * skill.seconds, -1);
  expect(lost[2]).toBe(0);
  expect(a.fight.signatures).toBe(1);
});

test("chém trước mặt: mục tiêu chính trước, không trúng đạo sau lưng, tối đa ba đích", () => {
  const at = (id: string, x: number, y: number) => unit(id, { guard1: 9_000 }, { x, y });
  const foes = [at("main", 1, 0), at("behind", -1, 0), at("far", 2, 2), at("mid", 1, 1), at("side", 0, 1)];
  const a = ready("co_kiem_no");
  const { signatures } = damageOf(a, foes);
  expect(signatures[0]!.hits.map((hit) => hit.unit)).toEqual(["main", "side", "mid"]);
});

test("che chở: giảm sát thương trong 10 giây, giữ nhà thì mạnh hơn", () => {
  const skill = skillOf("vien_dung", "guard");
  const loss = (home: boolean, rage: number, seconds: number) => {
    const b = unit("b", { guard1: 20_000 }, { ...led("vien_dung"), home, sect: null });
    b.fight.rage = rage;
    const a = unit("a", { guard1: 3_000 });
    for (let s = 0; s < seconds; s++) stepCombat(map(a, b), duel, s * 1000);
    return countTroops(b.dead) + countTroops(b.wounded);
  };
  // `a` rất nhỏ so với `b` nên bỏ qua phần `a` yếu dần: so hai trận giống hệt, chỉ khác nộ.
  expect(loss(true, 100, 1) / loss(true, 0, 1)).toBeCloseTo(1 - skill.home, 1);
  expect(loss(false, 100, 1) / loss(false, 0, 1)).toBeCloseTo(1 - skill.field, 1);
  const b = unit("b", { guard1: 9_000 }, led("vien_dung"));
  b.fight.rage = 100;
  for (let s = 0; s <= skill.durationSec; s++) {
    stepCombat(map(unit("a", { guard1: 10 }), b), duel, s * 1000);
    expect(b.fight.buffs.length).toBe(s < skill.durationSec ? 1 : 0);
  }
});

test("hút máu: hồi quân bị thương theo sát thương gây ra, không hồi quá số bị thương", () => {
  const skill = skillOf("da_vo_nguyet", "lifesteal");
  const a = ready("da_vo_nguyet", { troops: { guard1: 2_000 }, wounded: { guard1: 500 } });
  const { damage } = damageOf(a, [unit("b", { guard1: 9_000 })]);
  expect(countTroops(a.troops) - 2_000).toBeCloseTo(damage.get("a")! * skill.share, -1);
  const few = ready("da_vo_nguyet", { troops: { guard1: 2_000 }, wounded: { guard1: 2 } });
  damageOf(few, [unit("b", { guard1: 9_000 })]);
  expect(few.troops.guard1! + few.wounded.guard1!).toBe(2_002);
});

test("Liên Phong Kiếm chỉ tăng tuyệt kỹ đầu tiên, Hàn Tùng Quyết tích nộ nhanh hơn", () => {
  const hit = (techniques: Combatant["heroes"][0]["techniques"], signatures: number) => {
    const a = ready("co_kiem_no", { heroes: [{ id: "co_kiem_no", level: 1, techniques }] });
    a.fight.signatures = signatures;
    return damageOf(a, [unit("b", { guard1: 30_000 })]).lost[0]!;
  };
  expect(hit(["lien_phong_kiem"], 0)).toBeGreaterThan(hit([], 0) * 1.3);
  expect(hit(["lien_phong_kiem"], 1)).toBe(hit([], 1));
  const rage = (techniques: Combatant["heroes"][0]["techniques"]) => {
    const a = unit("a", { guard1: 1_000 }, { heroes: [{ id: "co_kiem_no", level: 1, techniques }] });
    stepCombat(map(a, unit("b", { guard1: 1_000 })), [["a", "b"]], 0);
    return a.fight.rage;
  };
  expect(rage(["han_tung_quyet"]) / rage([])).toBeCloseTo(1.2);
});

/** Chạy `seconds` nhịp với các cặp này, bắt đầu từ giây 0. Trả về nhịp cuối. */
function run(units: Combatant[], pairs: readonly (readonly [string, string])[], seconds: number, from = 0) {
  let last = stepCombat(map(...units), pairs, from * 1000);
  for (let s = from + 1; s < from + seconds; s++) last = stepCombat(map(...units), pairs, s * 1000);
  return last;
}
const kinds = (u: Combatant) => u.fight.buffs.map((buff) => buff.kind).sort();

test("chiêu đánh thẳng: sức một đòn tính bằng giây, mạnh dần, theo quân đã mất, theo phần Cơ Quan", () => {
  /** Số giây đánh thường mà lần tung này đáng giá. */
  const worth = (id: HeroId, { fight, troops = { guard1: 3_000 } }: { fight?: Partial<FightState>; troops?: Troops } = {}) => {
    const loss = (rage: number) => {
      const a = unit("a", troops, led(id));
      Object.assign(a.fight, fight, { rage });
      const b = unit("b", { guard1: 90_000 });
      stepCombat(map(a, b), [["a", "b"]], 0);
      return 90_000 - countTroops(b.troops);
    };
    return (loss(100) - loss(0)) / loss(0);
  };
  const near = (value: number, seconds: number) => expect(Math.abs(value - seconds)).toBeLessThan(0.15);
  near(worth("duong_co_hong"), skillOf("duong_co_hong", "frontal").seconds);

  const flow = skillOf("tong_hanh_chu", "frontal");
  [0, 1, 2, 3, 4, 9].forEach((signatures) => near(worth("tong_hanh_chu", { fight: { signatures } }), flow.seconds * (1 + flow.growth! * Math.min(3, signatures))));

  const drunk = skillOf("tieu_bat_y", "frontal");
  near(worth("tieu_bat_y"), drunk.seconds);
  near(worth("tieu_bat_y", { fight: { initial: 4_000 } }), drunk.seconds + drunk.perLost! / 4);

  const engine = skillOf("mac_dien", "frontal");
  near(worth("mac_dien"), engine.seconds);
  near(worth("mac_dien", { troops: { guard1: 1_500, siege1: 1_500 } }), engine.seconds + engine.perSiege! / 2);
});

test("dội lại: mọi sát thương trả về người đánh, hai bên cùng dội cũng không lặp vô hạn", () => {
  const skill = skillOf("huyen_vi", "reflect");
  const a = ready("huyen_vi", { sect: null });
  const b = unit("b", { guard1: 9_000 });
  const c = unit("c", { guard1: 9_000 });
  // `a` không đánh ai ngoài `b`; `b` và `c` cùng đánh `a`.
  const { damage, changes } = stepCombat(map(a, b, c), [["a", "b"], ["b", "a"], ["c", "a"]], 0);
  expect(kinds(a)).toEqual(["reflect"]);
  expect(changes.get("c")!.lost).toBeCloseTo((changes.get("a")!.lost / 2) * skill.share, -1);
  expect(damage.get("a")).toBeCloseTo(changes.get("b")!.lost + changes.get("c")!.lost, 6);

  const mirror = (shares: number[]) => {
    const units = shares.map((reflect, i) => unit(`u${i}`, { guard1: 5_000 }, { extra: { reflect } }));
    const step = stepCombat(map(...units), [["u0", "u1"], ["u1", "u0"]], 0);
    return [...step.changes.values()].reduce((sum, change) => sum + change.lost, 0);
  };
  // Cả hai dội lại toàn bộ thì mỗi bên chịu đúng gấp đôi, không hơn.
  expect(mirror([1, 1]) / mirror([0, 0])).toBeCloseTo(2, 1);
  // Chỉ còn hai chục người thì chỉ dội phần thật sự trúng người, không dội cả đòn thừa.
  const weak = unit("b", { guard1: 20 }, { extra: { reflect: 1 } });
  const strong = unit("a", { guard1: 20_000 });
  stepCombat(map(strong, weak), [["a", "b"]], 0);
  expect(20_000 - countTroops(strong.troops)).toBeLessThanOrEqual(21);
});

test("Võ Đang dội lại một phần tuyệt kỹ, không dội đòn đánh thường; Lưu Vân Công đỡ tuyệt kỹ", () => {
  const back = (sect: SectId | null, rage: number) => {
    const a = ready("duong_co_hong");
    a.fight.rage = rage;
    const b = unit("b", { guard1: 9_000 }, { sect });
    const { signatures } = stepCombat(map(a, b), [["a", "b"]], 0);
    return { back: 3_000 - countTroops(a.troops), hit: signatures[0]?.hits[0]!.lost ?? 0 };
  };
  expect(back("vo_dang", 0).back).toBe(0);
  expect(back(null, 100).back).toBe(0);
  const { back: returned, hit } = back("vo_dang", 100);
  expect(returned / hit).toBeCloseTo(sectRules.vo_dang.reflect, 1);

  const shielded = (extra: Combatant["extra"] & {}) => {
    const b = unit("b", { guard1: 30_000 }, { extra });
    return stepCombat(map(ready("duong_co_hong"), b), [["a", "b"]], 0).signatures[0]!.hits[0]!.lost;
  };
  const cut = techniqueSpecs.luu_van_cong.effect.signatureTaken!;
  expect(shielded({ signatureTaken: cut }) / shielded({})).toBeCloseTo(1 + cut, 1);
});

test("hồi quân: cho mình và một đạo đồng minh gần nhất còn người bị thương, không chữa vượt sức mình", () => {
  const { share, radius } = skillOf("loan_ngoc_dao", "renew");
  const friend = (id: string, x: number, wounded: number, size = 3_000) =>
    unit(id, { guard1: size - wounded }, { x, wounded: { guard1: wounded }, fight: newFight(size, 0) });
  const a = ready("loan_ngoc_dao", { troops: { guard1: 2_000 }, wounded: { guard1: 1_000 } });
  a.fight.initial = 3_000;
  const foe = unit("foe", { guard1: 3_000 });
  const healthy = friend("fit", 1, 0);
  const near = friend("near", 2, 900, 9_000);
  const next = friend("next", 3, 900);
  const pairs = ["a", "fit", "near", "next"].map((id) => [id, "foe"] as const);
  const { signatures, changes } = stepCombat(map(a, foe, healthy, near, next), pairs, 0);
  expect(signatures).toHaveLength(1);
  const count = Math.round(3_000 * share);
  const healed = new Map(signatures[0]!.healed.map((entry) => [entry.unit, entry.count]));
  expect([...healed.keys()].sort()).toEqual(["a", "near"]);
  for (const n of healed.values()) expect(Math.abs(n - count)).toBeLessThanOrEqual(1);
  expect(changes.get("next")!.healed).toBe(0);

  // Ngoài tầm thì thôi; đạo đang đánh nhau với mình không phải đồng minh.
  const far = ready("loan_ngoc_dao", { wounded: { guard1: 500 } });
  far.fight.initial = 3_500;
  const only = stepCombat(map(far, unit("foe", { guard1: 3_000 }, { wounded: { guard1: 99 } }), friend("x", radius + 1, 900)), [["a", "foe"], ["x", "foe"]], 0);
  expect(only.signatures[0]!.healed.map((entry) => entry.unit)).toEqual(["a"]);
  // Không ai bị thương thì không có ai để đưa trở lại.
  expect(stepCombat(map(ready("loan_ngoc_dao"), unit("foe", { guard1: 3_000 })), [["a", "foe"]], 0).signatures[0]!.healed).toEqual([]);
});

test("độc: ngấm đủ lâu, mỗi giây như tính lúc tung, người hạ độc đi rồi vẫn ngấm và vẫn được ghi công", () => {
  const { perSec, durationSec } = skillOf("on_nhuoc_lan", "poison");
  const a = ready("on_nhuoc_lan", { sect: null });
  const b = unit("b", { guard1: 30_000 });
  const first = stepCombat(map(a, b), [["a", "b"]], 0);
  const expected = combat.k * 3_000 * 1.02 * perSec;
  expect(Math.abs(first.signatures[0]!.hits[0]!.lost - expected)).toBeLessThan(2);
  expect(kinds(b)).toEqual(["poison"]);
  // Từ giây sau chỉ còn một đạo rất nhỏ đánh `b`.
  const c = unit("c", { guard1: 1 });
  let total = 0;
  for (let s = 1; s < durationSec + 5; s++) total += stepCombat(map(b, c), [["c", "b"]], s * 1000).damage.get("a") ?? 0;
  expect(Math.abs(total - expected * (durationSec - 1))).toBeLessThan(3);
  expect(b.fight.buffs).toEqual([]);

  // Che chở đỡ được độc, và độc là tuyệt kỹ nên Võ Đang dội lại được.
  const tick = (rest: Partial<Combatant>, buffs: FightState["buffs"] = []) => {
    const mine = unit("a", { guard1: 30_000 });
    const foe = unit("b", { guard1: 30_000 }, rest);
    foe.fight.buffs = [{ kind: "poison", value: 300, until: 9_000, by: "a" }, ...buffs];
    const { changes } = stepCombat(map(mine, foe), [["b", "a"]], 0);
    return { poisoned: changes.get("b")!.lost, back: changes.get("a")!.lost };
  };
  const plain = tick({});
  expect(plain.poisoned).toBe(300);
  expect(tick({}, [{ kind: "guard", value: 0.4, until: 9_000 }]).poisoned).toBe(180);
  expect(tick({ sect: "vo_dang" }).back - plain.back).toBeCloseTo(300 * sectRules.vo_dang.reflect, -1);
});

test("kìm chân: yếu đi, tích nộ chậm hoặc không tích được, khóa không cho rút lui", () => {
  for (const id of HEROES) {
    if (heroes[id].active?.kind !== "hinder") continue;
    const { seconds, durationSec, weaken, rage, hold } = skillOf(id, "hinder");
    const fight = (full: number) => {
      const a = ready(id, { sect: null });
      a.fight.rage = full;
      const b = unit("b", { guard1: 20_000 }, { heroes: led("co_kiem_no").heroes! });
      const step = stepCombat(map(a, b), duel, 0);
      return { a, b, step };
    };
    const { a, b, step } = fight(100);
    const plain = fight(0);
    const expected = ["weaken", "mute", "hold"].filter((_, i) => [weaken > 0, rage > 0, hold][i]).sort();
    expect([id, kinds(b)]).toEqual([id, expected]);
    expect(step.signatures[0]!.hits[0]!.lost).toBeCloseTo(combat.k * 3_000 * 1.02 * seconds, -1);
    expect(step.changes.get("a")!.lost / plain.step.changes.get("a")!.lost).toBeCloseTo(1 - weaken, 1);
    expect(isHeld(b.fight, 0)).toBe(hold === true);
    expect(isHeld(b.fight, durationSec * 1000)).toBe(false);
    // Bị câm hẳn thì nộ đứng yên suốt thời gian đó.
    if (rage === 1) {
      run([a, b], duel, durationSec - 1, 1);
      expect(b.fight.rage).toBe(0);
      run([a, b], duel, 1, durationSec);
      expect(b.fight.rage).toBeGreaterThan(0);
    } else if (rage > 0) expect(b.fight.rage).toBeLessThan(plain.b.fight.rage);
  }
  expect(isHeld(undefined, 0)).toBe(false);
});

test("Tuệ Minh: xóa hiệu ứng xấu và che chở cả đồng minh ở gần", () => {
  const { cleanse, field, home } = skillOf("tue_minh", "guard");
  const sick: FightState["buffs"] = (["poison", "weaken", "mute", "hold"] as const).map((kind) => ({ kind, value: 0.5, until: 99_000, by: "foe" }));
  const friend = (id: string, x: number, rest: Partial<Combatant> = {}) => {
    const u = unit(id, { guard1: 3_000 }, { x, ...rest });
    u.fight.buffs = [...structuredClone(sick), { kind: "lifesteal", value: 0.1, until: 99_000, by: id }];
    return u;
  };
  const a = ready("tue_minh");
  a.fight.buffs = structuredClone(sick);
  const near = friend("near", cleanse!);
  const inside = friend("inside", 1, { home: true });
  const far = friend("far", cleanse! + 1);
  const foe = friend("foe", 0);
  stepCombat(map(a, near, inside, far, foe), ["a", "near", "inside", "far"].map((id) => [id, "foe"] as const), 0);
  expect(kinds(a)).toEqual(["guard"]);
  expect(kinds(near)).toEqual(["guard", "lifesteal"]);
  expect(near.fight.buffs.find((buff) => buff.kind === "guard")!.value).toBe(field);
  expect(inside.fight.buffs.find((buff) => buff.kind === "guard")!.value).toBe(home);
  expect(kinds(far)).toContain("hold");
  expect(kinds(foe)).toContain("hold");

  // Địch kìm chân đúng lúc chuông ngân thì hiệu ứng mới vẫn dính, dù ai đứng trước.
  for (const ids of [["a", "b"], ["b", "a"]] as const) {
    const bell = { ...ready("tue_minh"), id: ids[0] };
    const knot = { ...ready("co_thanh_ly"), id: ids[1] };
    stepCombat(map(bell, knot), duel, 0);
    expect(kinds(bell)).toEqual(["guard", "hold", "weaken"]);
  }
});

test("cả đội đánh ma đầu là đồng minh, dù mỗi đạo gặp một bản riêng của nó", () => {
  const a = ready("tue_minh");
  const b = unit("b", { guard1: 3_000 }, { x: 1 });
  const boss = (by: string) => unit(`m1/${by}`, { guard1: 9_000 }, { gentle: true, bandit: true });
  stepCombat(map(a, b, boss("a"), boss("b")), [["a", "m1/a"], ["b", "m1/b"], ["m1/a", "a"], ["m1/b", "b"]], 0);
  expect(kinds(b)).toEqual(["guard"]);
});

test("lần tung đầu mạnh hơn nhờ thắng tỷ võ hoặc đánh úp; đánh úp thì vào trận đầy nộ", () => {
  const first = (id: HeroId, fight: Partial<FightState>) => {
    const a = ready(id, { sect: null });
    Object.assign(a.fight, fight);
    return stepCombat(map(a, unit("b", { guard1: 60_000 })), [["a", "b"]], 99_000).signatures[0]?.hits[0]!.lost ?? 0;
  };
  const duelWon = { mine: "attack", theirs: "break", result: "win" } as const;
  const won = first("tham_truong_phong", { duel: duelWon });
  const plain = first("tham_truong_phong", {});
  expect(won / plain).toBeCloseTo(1 + heroes.tham_truong_phong.passive!.duelSignature!, 1);
  expect(first("tham_truong_phong", { duel: { ...duelWon, result: "loss" } })).toBe(plain);
  expect(first("tham_truong_phong", { duel: duelWon, signatures: 1 })).toBe(plain);

  const sprung = first("duong_vo_anh", { ambush: true, rage: 0 });
  expect(sprung / first("duong_vo_anh", {})).toBeCloseTo(1 + heroes.duong_vo_anh.passive!.ambushSignature!, 1);
  expect(first("duong_vo_anh", { rage: 0 })).toBe(0);
  expect(first("duong_co_hong", { ambush: true, rage: 0 })).toBe(0);
});

// ───────────── Tỷ võ ─────────────

test("tỷ võ: Công thắng Phá, Phá thắng Thủ, Thủ thắng Công; Hoa Sơn thắng thì được gấp đôi", () => {
  const side = (id: string, stance: StanceId | null, sect: SectId = "minh_giao") => ({ id, sect, hero: "hong_yen" as const, stance });
  for (const [strong, weak] of [["attack", "break"], ["break", "defend"], ["defend", "attack"]] as const) {
    const result = resolveDuel(side("a", strong), side("b", weak))!;
    expect(result).toEqual({
      winner: "a",
      a: { morale: openingDuel.morale, duel: { mine: strong, theirs: weak, result: "win" } },
      b: { morale: 0, duel: { mine: weak, theirs: strong, result: "loss" } },
    });
    const flipped = resolveDuel(side("b", weak), side("a", strong, "hoa_son"))!;
    expect(flipped.winner).toBe("a");
    expect(flipped.b.morale).toBe(openingDuel.morale * sectRules.hoa_son.duelTimes);
  }
  for (const stance of STANCES) expect(resolveDuel(side("a", stance), side("b", stance))).toMatchObject({ winner: null, a: { morale: 0 }, b: { morale: 0 } });
  expect(resolveDuel(side("a", null), side("b", "attack"))).toBeNull();
  expect(resolveDuel(side("a", "attack"), { ...side("b", "attack"), hero: null })).toBeNull();
});

test("trận tính nhanh dùng đúng các luật mới", () => {
  const side = (id: HeroId, techniques: TechniqueId[] = []): VirtualSide => ({
    name: id,
    sect: heroes[id].sect,
    heroes: [{ id, level: 8, techniques }],
    troops: { guard1: 600, swift1: 600, ranged1: 600 },
  });
  const left = (options: Parameters<typeof simulateBattle>[2]) => {
    const { me, foe } = simulateBattle(side("duong_vo_anh"), side("duong_vo_anh"), options);
    return me.left - foe.left;
  };
  expect(left({})).toBe(0);
  expect(left({ me: { stance: "attack" }, foe: { stance: "break" } })).toBeGreaterThan(0);
  expect(left({ me: { stance: "attack" }, foe: { stance: "attack" } })).toBe(0);
  expect(left({ me: { stance: "attack" } })).toBe(0);
  expect(left({ me: { ambush: true } })).toBeGreaterThan(left({ me: { stance: "attack" }, foe: { stance: "break" } }));
  expect(left({ me: { tower: 0.1 } })).toBeGreaterThan(0);
  // Chiêu đánh úp tung ngay giây đầu.
  expect(simulateBattle(side("duong_vo_anh"), side("nhat_dau"), { me: { ambush: true } }).log.signatures[0]).toEqual({ at: 0, mine: true, hero: "duong_vo_anh" });
});

test("mọi hiệp khách đều đánh được trọn một trận, ai cũng hơn hoặc bằng người không có chiêu đánh nhau", () => {
  const side = (id: HeroId): VirtualSide => ({ name: id, sect: null, heroes: [{ id, level: 10, techniques: [] }], troops: { guard1: 500, swift1: 500, ranged1: 500 } });
  for (const id of HEROES) {
    const { me, foe, seconds } = simulateBattle(side(id), side("nhat_dau"));
    expect([id, me.left >= foe.left]).toEqual([id, true]);
    expect(seconds).toBeLessThan(300);
  }
});

// ───────────── Diễn biến và tiện ích ─────────────

test("diễn biến trận: mốc tăng dần, không quá 41 điểm, kết thúc ở quân còn lại", () => {
  for (const seconds of [1, 39, 40, 41, 300, 2_000]) {
    // Hai bên rất lì để trận kéo dài.
    const tough = { extra: { damage: -0.97 } };
    const sides = map(unit("a", { guard1: 2_000 }, tough), unit("b", { guard1: 2_000 }, tough));
    for (let s = 0; s < seconds; s++) stepCombat(sides, duel, s * 1000);
    const { points } = sides.get("a")!.fight.log;
    expect(points.length).toBeLessThanOrEqual(42);
    expect(points[0]).toEqual([0, 1000, 1000]);
    points.forEach(([at], i) => expect(at).toBeGreaterThan(points[i - 1]?.[0] ?? -1));
  }
  const result = simulateBattle(
    { name: "a", sect: "hoa_son", heroes: [{ id: "co_kiem_no", level: 5, techniques: [] }], troops: { guard1: 1_500 } },
    { name: "b", sect: null, heroes: [], troops: { guard1: 1_000 } },
  );
  const last = result.log.points.at(-1)!;
  expect(last[0]).toBe(result.seconds);
  expect(last[1]).toBe(Math.round((result.me.left / result.me.initial) * 1000));
  expect(last[2]).toBe(0);
  expect(result.log.signatures[0]).toMatchObject({ mine: true, hero: "co_kiem_no" });
});

test("trận tính nhanh: không sửa đầu vào, báo cáo khớp, hết giờ thì bên còn nhiều phần hơn thắng", () => {
  const me: VirtualSide = { name: "Ta", sect: "minh_giao", heroes: [{ id: "da_vo_nguyet", level: 3, techniques: [] }], troops: { guard1: 400, swift2: 300 } };
  const foe: VirtualSide = { name: "Địch", sect: null, heroes: [], troops: { ranged1: 300 } };
  const copy = structuredClone([me, foe]);
  const result = simulateBattle(me, foe);
  expect([me, foe]).toEqual(copy);
  expect(result.won).toBe(true);
  expect(countTroops(result.left)).toBe(result.me.left);
  for (const side of [result.me, result.foe]) expect(side.left + side.wounded + side.dead).toBe(side.initial);
  const quick = simulateBattle({ ...me, troops: { guard1: 1_000 } }, { ...foe, troops: { guard1: 700 } }, { maxSeconds: 20 });
  expect(quick.seconds).toBe(20);
  expect(quick.won).toBe(true);
  // Bước vào với quân đã hao thì yếu hơn quân đầy, và phần còn lại tính trên quân số gốc.
  const worn = simulateBattle({ ...me, initial: 1_400 }, foe);
  expect(worn.log.points[0]![1]).toBe(500);
});

test("Huyết Diễm Công đưa người bị thương trở lại khi thắng", () => {
  const side = { troops: { guard1: 10 } as Troops, wounded: { guard1: 101, swift1: 3 } as Troops };
  expect(recoverWounded(side, 0.15)).toBe(15);
  expect(side).toEqual({ troops: { guard1: 25 }, wounded: { guard1: 86, swift1: 3 } });
});

test("đánh từ phía sau: lệch dưới 60° so với sau lưng mục tiêu", () => {
  const target = { x: 10, y: 10 };
  // Mục tiêu đi về +x nên sau lưng là phía −x.
  expect(isBehind({ x: 8, y: 10 }, target, 0)).toBe(true);
  expect(isBehind({ x: 12, y: 10 }, target, 0)).toBe(false);
  expect(isBehind({ x: 10, y: 8 }, target, 0)).toBe(false);
  expect(isBehind({ x: 9, y: 8.4 }, target, 0)).toBe(true);
  expect(isBehind({ x: 9, y: 8 }, target, 0)).toBe(false);
  expect(isBehind(target, target, 0)).toBe(false);
});

test("phần gửi trình duyệt mỗi giây", () => {
  const a = unit("a", { guard1: 250 }, { fight: { ...newFight(1_000, 0), rage: 41.7 } });
  const changes = new Map([["a", { lost: 7, healed: 2 }]]);
  expect(unitTick(a, { changes }, 0)).toEqual(["a", 250, 42, 7, 2, 0]);
  expect(unitTick({ ...a, id: "b" }, { changes }, 0)).toEqual(["b", 250, 42, 0, 0, 0]);
  a.fight.buffs = [
    { kind: "guard", value: 0.2, until: 5_000, by: "a" },
    { kind: "guard", value: 0.4, until: 5_000, by: "b" },
    { kind: "hold", value: 1, until: 3_000, by: "b" },
  ];
  a.morale = 0.05;
  expect(unitTick(a, { changes }, 2_000)[5]).toBe(STATUS.guard + STATUS.hold + STATUS.morale);
  expect(unitTick(a, { changes }, 3_000)[5]).toBe(STATUS.guard + STATUS.morale);
});
