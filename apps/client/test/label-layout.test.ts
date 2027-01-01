import { expect, test } from "vitest";
import { type Box, chooseLabels, spreadLabels } from "../src/render/common/label-layout.ts";

const box = (x: number, y: number, width: number): Box => ({ x, y, width, height: 28, priority: 3, shown: false });
const moved = (boxes: Box[]) => {
  const aside = spreadLabels(boxes);
  return boxes.map((b, i) => ({ ...b, x: b.x + aside[i]! }));
};

test("chữ rộng hơn vài điểm ảnh thì hai biển nhích ra, không biển nào bị giấu", () => {
  // Chính Điện và Tàng Kinh Các trên máy ép nét chữ vào lưới điểm ảnh.
  const boxes = [box(554, 102, 110), box(662, 83, 135)];
  expect(chooseLabels(boxes, 30).size).toBe(1);
  const after = moved(boxes);
  expect(chooseLabels(after, 30).size).toBe(2);
  expect(after[0]!.x).toBeLessThan(554);
  expect(after[1]!.x).toBeGreaterThan(662);
});

test("nhích ra rồi chạm biển thứ ba thì cả ba cùng dàn", () => {
  const after = moved([box(0, 0, 100), box(96, 5, 100), box(199, 0, 100)]);
  expect(chooseLabels(after, 30).size).toBe(3);
});

test("không đè nhau, hoặc đè gần hết, thì đứng yên", () => {
  expect(spreadLabels([box(0, 0, 100), box(110, 0, 100), box(0, 40, 100)])).toEqual([0, 0, 0]);
  expect(spreadLabels([box(0, 0, 100), box(10, 0, 100)])).toEqual([0, 0]);
});
