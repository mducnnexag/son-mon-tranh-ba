import { expect, test } from "vitest";
import { odds, raidOutlook } from "../src/ui/logic/raid.ts";

const base = { myPower: 1_000, sect: "thieu_lam", wanted: false } as const;

test.each([
  [1_500, "fair", 1, true, 8],
  [800, "fair", 1, true, 8],
  [799, "weak", 0.5, true, 16],
  [500, "weak", 0.5, true, 16],
  [499, "bully", 0, false, 32],
  [0, "bully", 0, false, 32],
] as const)("đối thủ %i lực chiến so với 1.000 của mình", (theirPower, tier, loot, fragment, infamy) => {
  expect(raidOutlook({ ...base, theirPower })).toEqual({ tier, loot, fragment, infamy });
});

test("kẻ bị truy nã: thêm 10% lợi phẩm, không tăng ác danh", () => {
  expect(raidOutlook({ ...base, theirPower: 1_000, wanted: true })).toMatchObject({ loot: 1.1, infamy: 0 });
});

test("Minh Giáo cướp nhiều hơn nhưng ác danh tăng gấp rưỡi", () => {
  expect(raidOutlook({ ...base, theirPower: 1_000, sect: "minh_giao" })).toMatchObject({ loot: 1.2, infamy: 12 });
});

test("mình chưa có lực chiến thì không chia cho 0", () => {
  expect(raidOutlook({ ...base, myPower: 0, theirPower: 10 }).tier).toBe("fair");
});

test("so sức", () => {
  expect([odds(1_300, 1_000), odds(1_000, 1_000), odds(800, 1_000)]).toEqual(["easy", "even", "hard"]);
});
