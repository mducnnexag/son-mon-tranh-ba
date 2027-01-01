import { expect, test } from "vitest";
import { BONDS, HEROES, heroes, raid, recruit, SECT_HEROES, unlocks, type HeroId } from "@smtb/config";
import { bondEffect, bondsOf, byCalling, CALLINGS, callingOf, dutyOf, hireState } from "../src/ui/logic/inn.ts";

const player = (over: Partial<Parameters<typeof hireState>[0]> = {}) => ({ sect: "thieu_lam" as const, buildings: { main_hall: 5 }, infamy: 0, items: { token: 100 }, heroes: [{ id: "nhat_dau" as HeroId }], ...over });

test("mời được khi đủ Tín Vật, đủ cấp", () => {
  expect(hireState(player(), "lao_thiet")).toEqual({ state: "open", price: recruit.cost[1] });
  expect(hireState(player({ items: { token: 4 } }), "lao_thiet")).toEqual({ state: "short", price: recruit.cost[1], missing: recruit.cost[1] - 4 });
  expect(hireState(player({ items: {} }), "da_vo_nguyet")).toMatchObject({ state: "short", missing: recruit.cost[4] });
  expect(hireState(player({ buildings: { main_hall: recruit.minMainHall - 1 } }), "lao_thiet")).toMatchObject({ state: "shut", why: "hall" });
});

test("bị truy nã thì chỉ chính phái từ chối", () => {
  const wanted = player({ infamy: raid.wantedAt });
  expect(hireState(wanted, "huyen_vi")).toMatchObject({ state: "shut", why: "wanted" });
  expect(hireState(wanted, "lao_thiet").state).toBe("open");
  expect(hireState(wanted, "quy_tieu_that").state).toBe("open");
});

test("người phái mình tự tới, không phải mời", () => {
  expect(hireState(player(), "nhat_dau")).toEqual({ state: "here" });
  SECT_HEROES.thieu_lam.slice(1).forEach((id, i) => expect(hireState(player(), id)).toEqual({ state: "joins", level: unlocks.heroes[i + 1] }));
});

test("mỗi nghề thuộc đúng một nhóm, sáu nhóm gom đủ 40 người", () => {
  for (const id of HEROES) expect(callingOf(id)).toBeTruthy();
  expect(CALLINGS.flatMap((c) => byCalling(player(), c.id)).toSorted()).toEqual([...HEROES].toSorted());
  const states = byCalling(player({ items: { token: 20 } }), "fight").map((id) => hireState(player({ items: { token: 20 } }), id).state);
  expect(states.lastIndexOf("open")).toBeLessThan(states.indexOf("short"));
});

test("quan hệ nhìn từ hai phía như nhau", () => {
  for (const [a, b, kind] of BONDS) {
    expect(bondsOf(a)).toContainEqual({ hero: b, kind });
    expect(bondsOf(b)).toContainEqual({ hero: a, kind });
  }
  expect(bondEffect("foes").good).toBe(false);
  expect(bondEffect("ex").text).toContain("chịu đòn nặng hơn");
  expect(bondEffect("friends").text).not.toContain("chịu đòn");
});

test("lúc nào hiệp khách có ích", () => {
  expect(dutyOf("diep_tinh")).toBe("deputy");
  expect(dutyOf("a_linh")).toBe("home");
  expect(dutyOf("mac_linh")).toBe("owned");
  expect(dutyOf("giac_hai")).toBe("chief");
  // Người vừa đánh vừa do thám giỏi vẫn là người dẫn quân.
  expect(heroes.mac_thien_ly.active && dutyOf("mac_thien_ly")).toBe("chief");
});
