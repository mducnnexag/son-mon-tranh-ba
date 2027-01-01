import { combat, type HeroId, HEROES, heroes, SECTS, TECHNIQUES, TROOPS, type Troops, wallDefensePerLevel } from "@smtb/config";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { isBehind, newFight, recoverWounded, simulateBattle, stepCombat, unitTick } from "../src/combat.ts";
import type { Combatant, VirtualSide } from "../src/contract.ts";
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
    morale: false,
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
  morale: fc.boolean(),
});
const battleArb = fc.record({
  units: fc.array(unitArb, { minLength: 2, maxLength: 5 }),
  pairs: fc.array(fc.tuple(fc.nat({ max: 4 }), fc.nat({ max: 4 })), { minLength: 1, maxLength: 12 }),
});
type Battle = typeof battleArb extends fc.Arbitrary<infer T> ? T : never;

function setUp({ units, pairs }: Battle) {
  const sides = map(...units.map((u, i) => unit(`u${i}`, u.troops, { ...u, troops: { ...u.troops }, wounded: { ...u.wounded }, heroes: structuredClone(u.heroes) })));
  return { sides, pairs: pairs.map(([a, b]) => [`u${a}`, `u${b}`] as const) };
}

test("không ai tự sinh ra hay biến mất: còn + bị thương + tử vong không đổi, không số nào âm hay lẻ", async () => {
  await fc.assert(
    fc.property(battleArb, (battle) => {
      const { sides, pairs } = setUp(battle);
      const total = (u: Combatant, id: (typeof TROOPS)[number]) => (u.troops[id] ?? 0) + (u.wounded[id] ?? 0) + (u.dead[id] ?? 0);
      const before = new Map([...sides.values()].map((u) => [u.id, TROOPS.map((id) => total(u, id))]));
      for (let s = 0; s < 150; s++) {
        const counts = new Map([...sides.values()].map((u) => [u.id, countTroops(u.troops)]));
        const fallen = new Map([...sides.values()].map((u) => [u.id, countTroops(u.wounded) + countTroops(u.dead)]));
        const { damage } = stepCombat(sides, pairs, s * 1000);
        for (const u of sides.values()) {
          expect(TROOPS.map((id) => total(u, id))).toEqual(before.get(u.id));
          for (const group of [u.troops, u.wounded, u.dead]) {
            for (const n of Object.values(group)) expect(Number.isInteger(n) && n >= 0).toBe(true);
          }
          // Quân chỉ tăng nhờ người bị thương trở lại, và không vượt quân số lúc vào trận.
          expect(countTroops(u.troops)).toBeLessThanOrEqual(Math.max(counts.get(u.id)!, u.fight.initial));
          expect(u.fight.rage).toBeGreaterThanOrEqual(0);
          expect(u.fight.rage).toBeLessThanOrEqual(100);
        }
        const healed = [...sides.values()].some((u) => u.fight.buffs.length > 0 || u.home);
        if (!healed) {
          const lost = [...sides.values()].reduce((sum, u) => sum + countTroops(u.wounded) + countTroops(u.dead) - fallen.get(u.id)!, 0);
          expect([...damage.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(lost, 6);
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
  await fc.assert(
    fc.property(sideArb, sideArb, (a, b) => {
      const one = simulateBattle(a, b);
      const two = simulateBattle(b, a);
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

test("tường, luật tạm Hoa Sơn, đánh quân thu thập và đánh lén", () => {
  const foe = () => unit("b", { swift1: 20_000 });
  const plain = () => unit("a", { swift1: 4_000 });
  const base = lossOf(plain(), foe());
  expect(lossOf(plain(), { ...foe(), home: true, wall: 10 }) / base).toBeCloseTo(1 / (1 + 10 * wallDefensePerLevel), 2);
  expect(lossOf({ ...plain(), morale: true }, foe()) / base).toBeCloseTo(1 + combat.hoaSonMorale, 2);
  const withHero = (id: HeroId) => lossOf({ ...plain(), ...led(id) }, foe());
  const raider = { ...plain(), ...led("do_tam_dao") };
  expect(lossOf(raider, { ...foe(), gathering: true }) - withHero("do_tam_dao")).toBeCloseTo(base * heroes.do_tam_dao.passive!.damageVsGathering!, -1);

  const sneak = (seconds: number) => {
    const a = { ...plain(), ...led("tham_tieu_lau") };
    a.fight.backstab = true;
    return lossOf(a, foe(), seconds);
  };
  const bonus = heroes.tham_tieu_lau.passive!.backstab!;
  const plainSneak = (seconds: number) => lossOf({ ...plain(), ...led("tham_tieu_lau") }, foe(), seconds);
  expect(sneak(10) - plainSneak(10)).toBeCloseTo(base * bonus, -1);
  // Hết thời gian đánh lén thì không cộng thêm nữa.
  expect(sneak(40) - plainSneak(40)).toBeCloseTo(sneak(combat.backstabSec) - plainSneak(combat.backstabSec), -1);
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
  expect(countTroops(monk.troops) - countTroops(home.troops)).toBeCloseTo(2_000 * combat.thieuLamRegen * 60, -1);
  expect(fight({ sect: "thieu_lam" })).toEqual({ ...field, sect: "thieu_lam" });
});

// ───────────── Tuyệt kỹ ─────────────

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
  expect(casts("tham_tieu_lau")).toEqual([]);
  const deputy = unit("a", { guard1: 2_000 }, { heroes: [{ id: "lao_thiet", level: 1, techniques: [] }, { id: "co_kiem_no", level: 1, techniques: [] }] });
  deputy.fight.rage = 100;
  expect(stepCombat(map(deputy, unit("b", { guard1: 2_000 })), duel, 0).signatures).toEqual([]);
});

test("quét: trúng mọi địch trong tầm, kể cả đạo mình không nhắm tới", () => {
  const skill = heroes.giac_hai.active as { seconds: number; radius: number };
  const near = unit("b", { guard1: 9_000 }, { x: 1 });
  const flank = unit("c", { guard1: 9_000 }, { x: -2 });
  const far = unit("d", { guard1: 9_000 }, { x: skill.radius + 1 });
  const a = ready("giac_hai");
  const { signatures, lost } = damageOf(a, [near, flank, far], [["a", "b"], ["c", "a"], ["d", "a"]] as never);
  expect(signatures).toEqual([{ unit: "a", hero: "giac_hai", targets: ["b", "c"] }]);
  const second = combat.k * 3_000 * 1.02;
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
  expect(signatures[0]!.targets).toEqual(["main", "side", "mid"]);
});

test("che chở: giảm sát thương trong 10 giây, giữ nhà thì mạnh hơn", () => {
  const skill = heroes.vien_dung.active as { home: number; field: number; durationSec: number };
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
  const skill = heroes.da_vo_nguyet.active as { share: number };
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
  expect(unitTick(a)).toEqual(["a", 250, 42]);
});
