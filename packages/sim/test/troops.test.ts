import { hero, technique, TROOPS, type Troops, troops as specs } from "@smtb/config";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { addTroops, armyPower, branchShares, carryCapacity, countTroops, hasTroops, mainBranch, scaleTroops, scoreTroops, splitTroops, subtractTroops, takeTroops } from "../src/troops.ts";

const army = fc.record(Object.fromEntries(TROOPS.map((id) => [id, fc.integer({ min: 0, max: 3_000 })]))) as fc.Arbitrary<Troops>;

test("cộng rồi trừ trả lại như cũ", async () => {
  await fc.assert(
    fc.property(army, army, (a, b) => {
      const sum = addTroops(a, b);
      expect(countTroops(sum)).toBe(countTroops(a) + countTroops(b));
      expect(hasTroops(sum, a)).toBe(true);
      expect(countTroops(subtractTroops(subtractTroops(sum, b), a))).toBe(0);
      expect(countTroops(subtractTroops(a, sum))).toBe(0);
    }),
  );
});

test("lấy một phần quân đúng số và không quá số đang có", async () => {
  await fc.assert(
    fc.property(army, fc.integer({ min: 0, max: 20_000 }), (troops, count) => {
      const taken = takeTroops(troops, count);
      expect(countTroops(taken)).toBe(Math.min(count, countTroops(troops)));
      expect(hasTroops(troops, taken)).toBe(true);
    }),
  );
});

test("chia quân về cho từng người không mất và không thừa", async () => {
  await fc.assert(
    fc.property(fc.array(army, { minLength: 1, maxLength: 4 }), fc.double({ min: 0, max: 1, noNaN: true }), (parts, left) => {
      const total = scaleTroops(parts.reduce(addTroops), left);
      const shares = splitTroops(total, parts);
      expect(shares.reduce(addTroops)).toEqual(total);
      shares.forEach((share, i) => expect(hasTroops(parts[i]!, share)).toBe(true));
    }),
  );
});

test("lực chiến, sức mang và tỷ lệ nhánh", () => {
  expect(scoreTroops({ guard1: 3, ranged2: 2 })).toBe(3 * specs.guard1.power + 2 * specs.ranged2.power);
  expect(armyPower({ guard1: 1 }, [{ level: 4, techniques: ["van_dai_bo"] }])).toBe(specs.guard1.power + 4 * hero.powerPerLevel + technique.power);
  expect(branchShares({ guard1: 1, guard2: 1, swift1: 2 })).toEqual({ guard: 0.5, swift: 0.5, ranged: 0, siege: 0 });
  expect(branchShares({})).toEqual({ guard: 0, swift: 0, ranged: 0, siege: 0 });
  const own = 10 * specs.guard1.load + 5 * specs.siege1.load;
  expect(carryCapacity({ guard1: 10, siege1: 5 }, { load: 0.2, raidLoad: 0.2 })).toBe(Math.floor(own * 1.2));
  expect(carryCapacity({ guard1: 10, siege1: 5 }, { load: 0.2, raidLoad: 0.2 }, true)).toBe(Math.floor(own * 1.4));
  expect(mainBranch({ guard1: 1, siege2: 1 })).toBe("guard");
  expect(mainBranch({ guard1: 1, swift1: 1, ranged1: 1 })).toBe("mixed");
});
