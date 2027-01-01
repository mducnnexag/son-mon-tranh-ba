import { expect, test } from "vitest";
import { ClockSync } from "../src/net/clock-sync.ts";

const running = (worldMs: number) => ({ worldMs, running: true });

test("chưa kết nối thì chưa có giờ", () => {
  expect(new ClockSync().now(0)).toBeNull();
});

test("bù nửa vòng đi về của mạng", () => {
  const sync = new ClockSync();
  sync.reset(running(10_000), 0);
  // Gửi lúc 0, nhận lúc 200: lúc nhận, máy chủ đã ở 10.100 + 100.
  sync.sample(running(10_100), 0, 200);
  expect(sync.now(10_000)).toBeCloseTo(20_000, 0);
});

test("tin lần đo có độ trễ thấp nhất", () => {
  const sync = new ClockSync();
  sync.reset(running(0), 0);
  sync.sample(running(20), 0, 40); // đúng: lệch 0
  sync.sample(running(1_000), 100, 1_000); // mạng nghẽn chiều về: tính ra lệch 450
  expect(sync.now(60_000)).toBeCloseTo(60_000, 0);
});

test("chỉnh dần, không giật và không chạy lùi", () => {
  const sync = new ClockSync();
  sync.reset(running(0), 0);
  sync.sample(running(-500), 0, 0); // đang nhanh hơn máy chủ 500 ms
  let previous = sync.now(0)!;
  for (let t = 16; t < 15_000; t += 16) {
    const now = sync.now(t)!;
    expect(now - previous).toBeGreaterThan(15);
    expect(now - previous).toBeLessThan(17);
    previous = now;
  }
  expect(sync.now(15_000)).toBeCloseTo(14_500, 0);
});

test("lệch nhiều thì nhảy thẳng tới giờ đúng", () => {
  const sync = new ClockSync();
  sync.reset(running(0), 0);
  sync.sample(running(60_000), 100, 100);
  expect(sync.now(116)).toBeCloseTo(60_016, 0);
});

test("máy chủ dừng giờ thì giờ đứng yên, chạy lại thì đi tiếp", () => {
  const sync = new ClockSync();
  sync.reset(running(0), 0);
  sync.reset({ worldMs: 5_000, running: false }, 5_000);
  expect(sync.now(99_000)).toBe(5_000);
  sync.reset(running(5_000), 100_000);
  expect(sync.now(101_000)).toBe(6_000);
});

test("nối lại sau khi máy chủ khởi động lại thì theo giờ máy chủ", () => {
  const sync = new ClockSync();
  sync.reset(running(100_000), 0);
  // Máy chủ tắt 30 giây, giờ thế giới không trôi.
  sync.reset(running(100_500), 30_500);
  expect(sync.now(31_500)).toBe(101_500);
});
