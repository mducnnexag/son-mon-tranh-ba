import { expect, test } from "vitest";
import { army } from "@smtb/config";
import { carryCapacity, countTroops } from "@smtb/sim/shared";
import { balancedTroops, counterOf, counterTroops, habitTroops, haulTroops, loadTroops, mainBranch, mostTroops, raidTroops, restoreTroops, tookAll, wallIgnored } from "../src/ui/logic/force.ts";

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

test("lần trước đem hết thì lần này cũng đem hết, kể cả người mới luyện; chọn tay thì giữ đúng số ấy", () => {
  const first = { guard1: 60, swift1: 60, ranged1: 60 };
  const grown = { guard1: 210, swift1: 40, ranged1: 40 };
  const next = (sent: typeof first, cap = 400) => habitTroops({ troops: sent, all: tookAll(sent, first, cap) }, grown, cap);
  // `null` là để bảng xuất quân gợi ý lại từ đầu, tức là đem đi hết.
  expect(next(first)).toBeNull();
  expect(next(first, 180)).toBeNull();
  expect(next({ ...first, guard1: 20 })).toEqual({ guard1: 20, swift1: 40, ranged1: 40 });
  expect(habitTroops(null, grown, 400)).toBeNull();
  expect(habitTroops({ troops: { ranged2: 50 } } as never, grown, 400)).toBeNull();
});

const engineers = { ...camp, siege1: 200, siege2: 60 };
const siegeIn = (troops: { siege1?: number; siege2?: number }) => (troops.siege1 ?? 0) + (troops.siege2 ?? 0);

test("phá cổng: mang chừng một phần tư Cơ Quan, còn lại là quân đánh, không vượt cỡ đạo", () => {
  for (const foe of [null, "guard", "swift", "ranged"] as const) {
    const picked = raidTroops(engineers, 800, foe);
    expect(countTroops(picked)).toBe(800);
    expect(siegeIn(picked)).toBe(200);
    for (const [id, n] of Object.entries(picked)) expect(n).toBeLessThanOrEqual(engineers[id as keyof typeof engineers]);
  }
  // Không có Cơ Quan thì vẫn ra một đạo đủ người.
  expect(countTroops(raidTroops(camp, 500, "guard"))).toBe(500);
});

test("chở nhiều: hết Cơ Quan rồi mới tới quân khác", () => {
  const picked = haulTroops(engineers, 300);
  expect([siegeIn(picked), countTroops(picked)]).toEqual([260, 300]);
  expect(siegeIn(haulTroops(engineers, 100))).toBe(100);
});

test("vừa đủ người gánh: đủ số còn thiếu cộng chút dư, và bớt một người là hụt phần dư", () => {
  for (const [troops, need, modifiers] of [
    [camp, 600, {}],
    [camp, 600, { load: 0.2 }],
    [engineers, 600, {}],
    [engineers, 3_000, {}],
    [camp, 1, {}],
  ] as const) {
    const picked = loadTroops(troops, 800, need, modifiers);
    expect(carryCapacity(picked, modifiers)).toBeGreaterThanOrEqual(need * 1.15);
    expect(carryCapacity(haulTroops(troops, countTroops(picked) - 1), modifiers)).toBeLessThan(need * 1.15);
  }
  // Mỗi người gánh 10: 600 đơn vị cần 60 người, dư thêm vài người.
  expect(countTroops(loadTroops(camp, 800, 600))).toBe(69);
});

test("không đủ người gánh thì lấy hết những ai đi được, và không vượt cỡ đạo", () => {
  expect(countTroops(loadTroops({ guard1: 20 }, 200, 600))).toBe(20);
  expect(countTroops(loadTroops(camp, 50, 600))).toBe(50);
  expect(countTroops(loadTroops({}, 200, 600))).toBe(0);
});

test("phần tường bị bỏ qua tăng theo tỷ lệ Cơ Quan và không quá toàn bộ", () => {
  expect(wallIgnored({ guard1: 95, siege1: 5 })).toBeCloseTo(0.05 * army.siegeWallBreak);
  expect(wallIgnored({ guard1: 95, siege1: 5 }, 0.5)).toBeCloseTo(0.05 * army.siegeWallBreak * 1.5);
  expect(wallIgnored({ siege2: 10 })).toBe(1);
  expect([wallIgnored({}), wallIgnored({ guard1: 10 })]).toEqual([0, 0]);
});
