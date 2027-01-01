import { STAGES } from "@smtb/config";
import { expect, test } from "vitest";
import { openStage } from "../src/ui/logic/stage.ts";

type Me = Parameters<typeof openStage>[0];
const me = (main_hall: number, stars: number[], level = 5, armySize = 600): Me =>
  ({ buildings: { main_hall, training: 3 }, armySize, campaign: { stars, sweeps: 0 }, sect: "thieu_lam", heroes: [{ id: "giac_hai", level, xp: 0, slots: {}, armyId: null }] }) as unknown as Me;

test("mời đánh ải kế tiếp khi Chính Điện đủ cấp và có cửa thắng", () => {
  expect(openStage(me(3, [3, 3, 3]))).toBe(3);
  expect(openStage(me(2, [3, 3, 3]))).toBeNull();
  expect(openStage(me(3, [3, 3, 3], 1, 150))).toBeNull();
  expect(openStage(me(10, STAGES.map(() => 3)))).toBeNull();
});
