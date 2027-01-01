import { expect, test } from "vitest";
import { splitWorldTime } from "../src/ui/kit/format.ts";

test.each([
  [0, 1, "00:00:00"],
  [59, 1, "00:00:59"],
  [3_661, 1, "01:01:01"],
  [86_399, 1, "23:59:59"],
  [86_400, 2, "00:00:00"],
])("%i giây", (seconds, day, time) => {
  expect(splitWorldTime(seconds)).toEqual({ day, time });
});
