import type { ArmyView } from "@smtb/protocol";
import { positionAt } from "@smtb/sim";
import { expect, test } from "vitest";
import { covers, hideDestination, toRange } from "../src/sight.ts";

test("vùng nhìn nới thêm một mảnh mỗi phía", () => {
  const range = toRange({ x0: 40, y0: 40, x1: 70, y1: 50 });
  expect(range).toEqual({ x0: 0, y0: 0, x1: 3, y1: 2 });
  expect(covers(range, 127.9, 95.9)).toBe(true);
  expect(covers(range, 128, 10)).toBe(false);
  expect(covers(range, 10, 96)).toBe(false);
  expect(covers(null, 10, 10)).toBe(false);
});

const army = (path: [number, number][], speed = 0.25): ArmyView => ({
  id: "a", owner: "p", ownerName: "", sect: null, guild: null, hero: null, mode: "attack", state: "march", path, start: 0, speed, size: 1, branch: "mixed",
});

test("đường đi bị cắt ở chỗ đạo quân tới sau một phút, vị trí trước đó không đổi", () => {
  const full = army([[0, 0], [10, 0], [10, 100]]);
  const { view, refreshAt } = hideDestination(full, 30_000);
  // 90 giây × 0,25 ô = 22,5 ô.
  expect(view.path).toEqual([[0, 0], [10, 0], [10, 12.5]]);
  expect(refreshAt).toBe(75_000);
  for (let t = 0; t <= 90_000; t += 5_000) expect(positionAt(view, t)).toMatchObject({ x: positionAt(full, t).x, y: positionAt(full, t).y });
});

test("sắp tới nơi hoặc đứng yên thì gửi trọn đường, không cần gửi lại", () => {
  expect(hideDestination(army([[0, 0], [10, 0]]), 0)).toMatchObject({ view: { path: [[0, 0], [10, 0]] }, refreshAt: null });
  expect(hideDestination(army([[3, 3]]), 99_000)).toMatchObject({ view: { path: [[3, 3]] }, refreshAt: null });
});
