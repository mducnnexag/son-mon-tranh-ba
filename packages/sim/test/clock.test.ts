import * as fc from "fast-check";
import { expect, test } from "vitest";
import { WorldClock } from "../src/clock.ts";

test("đứng yên cho tới khi được bật", () => {
  const clock = new WorldClock(5_000);
  expect(clock.now(0)).toBe(5_000);
  expect(clock.now(99_999)).toBe(5_000);
});

test("chạy cùng tốc độ với đồng hồ thật", () => {
  const clock = new WorldClock(5_000);
  clock.start(100);
  expect(clock.now(1_100)).toBe(6_000);
});

test("bỏ qua khoảng thời gian bị dừng", () => {
  const clock = new WorldClock(0);
  clock.start(0);
  clock.stop(1_000);
  expect(clock.now(50_000)).toBe(1_000);
  clock.start(50_000);
  expect(clock.now(50_500)).toBe(1_500);
});

test("bật hai lần liên tiếp không làm mất thời gian", () => {
  const clock = new WorldClock(0);
  clock.start(0);
  clock.start(700);
  expect(clock.now(1_000)).toBe(1_000);
});

test("không bao giờ chạy lùi và chỉ cộng thời gian đang chạy", async () => {
  const step = fc.record({ run: fc.boolean(), ms: fc.integer({ min: 0, max: 10_000 }) });
  await fc.assert(
    fc.property(fc.array(step), (steps) => {
      const clock = new WorldClock(0);
      let real = 0;
      let expected = 0;
      for (const { run, ms } of steps) {
        if (run) clock.start(real);
        else clock.stop(real);
        real += ms;
        if (run) expected += ms;
        expect(clock.now(real)).toBe(expected);
      }
    }),
  );
});
