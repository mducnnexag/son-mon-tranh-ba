import { bondEffects, bondOf, BONDS, hero, heroes, technique, techniques } from "@smtb/config";
import { expect, test } from "vitest";
import { battleModifiers, heroModifiers } from "../src/modifiers.ts";

test("cấp của phó tướng tính một nửa", () => {
  const { damage, damageTaken } = heroModifiers([
    { id: "co_kiem_no", level: 10, techniques: [] },
    { id: "lao_thiet", level: 6, techniques: [] },
  ]);
  expect(damage).toBeCloseTo((10 + 6 * hero.deputyShare) * hero.damagePerLevel);
  expect(damageTaken).toBeCloseTo(-(10 + 6 * hero.deputyShare) * hero.toughnessPerLevel);
});

test("bị động chỉ có khi làm chủ tướng", () => {
  const thiet = { id: "lao_thiet", level: 1, techniques: [] } as const;
  const kiem = { id: "co_kiem_no", level: 1, techniques: [] } as const;
  expect(heroModifiers([thiet, kiem]).gatherIron).toBe(heroes.lao_thiet.passive!.gatherIron);
  expect(heroModifiers([kiem, thiet]).gatherIron).toBeUndefined();
});

test("võ công của cả hai đều tính, khác phái hưởng 60%, trùng chiêu chỉ tính một lần", () => {
  const march = techniques.van_dai_bo.effect.marchSpeed!;
  const swift = techniques.moc_con_phap.effect.damageVsSwift!;
  const both = heroModifiers([
    { id: "co_kiem_no", level: 1, techniques: ["van_dai_bo"] },
    { id: "lao_thiet", level: 1, techniques: ["moc_con_phap"] },
  ]);
  expect(both.marchSpeed).toBeCloseTo(march);
  expect(both.damageVsSwift).toBeCloseTo(swift * technique.foreignShare);
  const twice = heroModifiers([
    { id: "co_kiem_no", level: 1, techniques: ["moc_con_phap"] },
    { id: "giac_hai", level: 1, techniques: ["moc_con_phap"] },
  ]);
  expect(twice.damageVsSwift).toBeCloseTo(swift);
});

test("phần hỗ trợ có hiệu lực cả khi làm phó tướng, và không cộng hai lần", () => {
  const tinh = { id: "diep_tinh", level: 1, techniques: [] } as const;
  const kiem = { id: "co_kiem_no", level: 1, techniques: [] } as const;
  const { rageGain } = heroes.diep_tinh.support!;
  expect(heroModifiers([kiem, tinh]).rageGain).toBe(rageGain);
  expect(heroModifiers([tinh, kiem]).rageGain).toBe(rageGain);
  expect(heroModifiers([kiem]).rageGain).toBeUndefined();
});

test("quan hệ giữa chủ tướng và phó tướng, ai đứng trước cũng vậy", () => {
  for (const [a, b, kind] of BONDS) {
    expect(bondOf(b, a)).toBe(kind);
    for (const [leader, deputy] of [[a, b], [b, a]] as const) {
      const pair = [leader, deputy].map((id) => ({ id, level: 1, techniques: [] }));
      const own = heroes[leader].passive?.damageTaken ?? 0;
      const level = 1 + hero.deputyShare;
      const total = heroModifiers(pair);
      expect(total.damage).toBeCloseTo(level * hero.damagePerLevel + (bondEffects[kind].damage ?? 0));
      expect(total.damageTaken).toBeCloseTo(own - level * hero.toughnessPerLevel + (bondEffects[kind].damageTaken ?? 0));
    }
  }
  expect(bondOf("nhat_dau", "hong_yen")).toBeNull();
});

test("sĩ khí tỷ võ và phần cộng thêm của hoạt động", () => {
  const side = { heroes: [], morale: 0.1, extra: { damage: 0.05, load: 0.1 } };
  const total = battleModifiers(side);
  expect(total.damage).toBeCloseTo(0.15);
  expect(total.load).toBe(0.1);
  expect(side.extra).toEqual({ damage: 0.05, load: 0.1 });
  expect(battleModifiers({ heroes: [], morale: 0 })).toEqual({});
});
