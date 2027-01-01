import { expect, test } from "vitest";
import { RateLimit } from "../src/rate-limit.ts";

test("cho dồn tới mức tối đa rồi chặn, sau đó hồi dần", () => {
  const limit = new RateLimit(10, 3, 0);
  expect([1, 2, 3, 4].map(() => limit.take(0))).toEqual([true, true, true, false]);
  expect(limit.take(50)).toBe(false);
  expect(limit.take(100)).toBe(true);
  expect(limit.take(100)).toBe(false);
});

test("nghỉ lâu cũng không tích quá mức tối đa", () => {
  const limit = new RateLimit(10, 3, 0);
  expect([1, 2, 3, 4].map(() => limit.take(60_000))).toEqual([true, true, true, false]);
});
