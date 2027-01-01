import { expect, test } from "vitest";
import { countTroops } from "@smtb/sim/shared";
import { balancedTroops, counterOf, counterTroops, mainBranch, mostTroops, restoreTroops } from "../src/ui/logic/force.ts";

const camp = { guard1: 420, swift1: 310, ranged1: 40, guard2: 100 };

test("nhiều nhất: lấy Nội Môn trước và không vượt cỡ đạo", () => {
  expect(mostTroops(camp, 80)).toEqual({ guard2: 80 });
  const picked = mostTroops(camp, 485);
  expect(countTroops(picked)).toBe(485);
  expect(picked.guard2).toBe(100);
  // 385 chỗ còn lại chia theo tỷ lệ 420 : 310 : 40.
  expect(picked.guard1).toBeGreaterThan(picked.swift1!);
});

test("nhiều nhất: ít quân hơn cỡ đạo thì đi hết", () => {
  expect(mostTroops(camp, 5_000)).toEqual(camp);
  expect(mostTroops({}, 5_000)).toEqual({});
});

test("cân đối: ba nhánh bằng nhau, nhánh thiếu thì nhánh khác bù", () => {
  expect(balancedTroops({ guard1: 500, swift1: 500, ranged1: 500 }, 600)).toEqual({ guard1: 200, swift1: 200, ranged1: 200 });
  const picked = balancedTroops(camp, 440);
  expect(picked.ranged1).toBe(40);
  expect(picked.swift1).toBe(200);
  expect(picked.guard2! + picked.guard1!).toBe(200);
});

test("cân đối không bao giờ vượt cỡ đạo hay số quân đang có", () => {
  for (const cap of [0, 1, 2, 7, 333, 870, 9_999]) {
    const picked = balancedTroops(camp, cap);
    expect(countTroops(picked)).toBe(Math.min(cap, countTroops(camp)));
    for (const [id, n] of Object.entries(picked)) expect(n).toBeLessThanOrEqual(camp[id as keyof typeof camp]);
  }
});

test("khắc chế: Hộ Pháp thắng Khinh Công, Khinh Công thắng Ám Khí, Ám Khí thắng Hộ Pháp", () => {
  expect([counterOf("swift"), counterOf("ranged"), counterOf("guard")]).toEqual(["guard", "swift", "ranged"]);
  // Địch đông Hộ Pháp: mang Ám Khí trước, Khinh Công để sau cùng.
  expect(counterTroops({ guard1: 100, swift1: 100, ranged1: 100 }, 150, "guard")).toEqual({ ranged1: 100, guard1: 50 });
});

test("nhánh chính của địch, trộn đều thì không có", () => {
  expect(mainBranch({ guard1: 60, guard2: 20, swift1: 40 })).toBe("guard");
  expect(mainBranch({ guard1: 34, swift1: 33, ranged1: 33 })).toBeNull();
  expect(mainBranch({})).toBeNull();
});

test("đội hình lần trước được cắt cho vừa số quân hiện có", () => {
  expect(restoreTroops({ guard1: 300, swift1: 300 }, { guard1: 100, swift1: 500 }, 1_000)).toEqual({ guard1: 100, swift1: 300 });
  expect(countTroops(restoreTroops({ guard1: 300, swift1: 300 }, camp, 200))).toBe(200);
  expect(restoreTroops({ ranged2: 50 }, camp, 200)).toEqual({});
});
