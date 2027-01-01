import { expect, test } from "vitest";
import { shortDuration, splitWorldTime } from "../src/ui/kit/format.ts";

test.each([
  [0, 1, "00:00:00"],
  [59, 1, "00:00:59"],
  [3_661, 1, "01:01:01"],
  [86_399, 1, "23:59:59"],
  [86_400, 2, "00:00:00"],
])("%i giây", (seconds, day, time) => {
  expect(splitWorldTime(seconds)).toEqual({ day, time });
});

test.each([
  [0, "0:00"],
  [245, "4:05"],
  [3_599, "59:59"],
  [3_600, "1g00"],
  [15_834, "4g23"],
  [90_000, "1 ngày"],
])("giờ rút gọn: %i giây", (seconds, text) => {
  expect(shortDuration(seconds)).toBe(text);
});
