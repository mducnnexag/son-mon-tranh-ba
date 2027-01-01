import { expect, test } from "vitest";
import { odds, raidOutlook } from "../src/ui/logic/raid.ts";

const mine = { level: 6, power: 1_000, sect: "thieu_lam" } as const;
const theirs = { npc: false, level: 6, power: 1_000, wanted: false };

test.each([
  [1_500, "fair", 1, true, 8],
  [800, "fair", 1, true, 8],
  [799, "weak", 0.5, true, 16],
  [500, "weak", 0.5, true, 16],
  [499, "bully", 0, false, 32],
  [0, "bully", 0, false, 32],
] as const)("đối thủ %i lực chiến so với 1.000 của mình", (power, tier, loot, fragment, infamy) => {
  expect(raidOutlook(mine, { ...theirs, power })).toMatchObject({ tier, loot, fragment, infamy });
});

test("ngang sức thì lấy 30% phần kho không giấu", () => {
  expect(raidOutlook(mine, theirs).share).toBeCloseTo(0.3);
});

test("môn phái máy tính theo cấp chứ không theo lực chiến, ác danh chỉ bằng nửa", () => {
  expect(raidOutlook(mine, { ...theirs, npc: true, level: 5, power: 10 })).toMatchObject({ tier: "fair", infamy: 4 });
  expect(raidOutlook(mine, { ...theirs, npc: true, level: 2, power: 9_000 })).toMatchObject({ tier: "bully", infamy: 16 });
});

test("kẻ bị truy nã: thêm 10% lợi phẩm, không tăng ác danh", () => {
  expect(raidOutlook(mine, { ...theirs, wanted: true })).toMatchObject({ loot: 1.1, infamy: 0 });
});

test("Minh Giáo cướp nhiều hơn nhưng ác danh tăng gấp rưỡi", () => {
  expect(raidOutlook({ ...mine, sect: "minh_giao" }, theirs)).toMatchObject({ loot: 1.2, infamy: 12 });
});

test("mình chưa có lực chiến thì không chia cho 0", () => {
  expect(raidOutlook({ ...mine, power: 0 }, { ...theirs, power: 10 }).tier).toBe("fair");
});

test("so sức", () => {
  expect([odds(1_300, 1_000), odds(1_000, 1_000), odds(800, 1_000)]).toEqual(["easy", "even", "hard"]);
});
