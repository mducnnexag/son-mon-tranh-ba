import { combat, hero, heroes, technique, techniques } from "@smtb/config";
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

test("luật tạm của Hoa Sơn và phần cộng thêm của hoạt động", () => {
  const side = { heroes: [], morale: true, extra: { damage: 0.05, load: 0.1 } };
  expect(battleModifiers(side)).toEqual({ damage: combat.hoaSonMorale + 0.05, load: 0.1 });
  expect(side.extra).toEqual({ damage: 0.05, load: 0.1 });
  expect(battleModifiers({ heroes: [] })).toEqual({});
});
