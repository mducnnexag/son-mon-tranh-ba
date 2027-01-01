import { expect, test } from "vitest";
import { generateTerrain, canPlaceStronghold } from "@smtb/sim/shared";
import { siteProblem } from "../src/ui/logic/site.ts";

const terrain = generateTerrain(7, 64);
const spots = [...Array(64 * 64).keys()].map((i) => ({ x: i % 64, y: Math.floor(i / 64) }));
const good = spots.find((c) => canPlaceStronghold(terrain, c.x, c.y))!;
const bad = spots.find((c) => !canPlaceStronghold(terrain, c.x, c.y))!;

test("đất trống và thoáng thì dựng được", () => {
  expect(siteProblem(terrain, good, [], [])).toBeNull();
});

test("núi, nước, mép bản đồ thì không", () => {
  expect(siteProblem(terrain, bad, [], [])).toEqual({ kind: "ground" });
});

test("đè lên mỏ hay trại trong 3 × 3 ô thì không, sát bên ngoài thì được", () => {
  expect(siteProblem(terrain, good, [], [{ x: good.x + 1, y: good.y - 1 }])).toEqual({ kind: "occupied" });
  expect(siteProblem(terrain, good, [], [{ x: good.x + 2, y: good.y }])).toBeNull();
});

test("cách sơn môn khác đủ 9 ô theo đường chim bay", () => {
  expect(siteProblem(terrain, good, [{ x: good.x + 8, y: good.y, name: "Lạc Nhạn Môn" }], [])).toEqual({ kind: "near", name: "Lạc Nhạn Môn" });
  expect(siteProblem(terrain, good, [{ x: good.x + 9, y: good.y, name: "Lạc Nhạn Môn" }], [])).toBeNull();
  expect(siteProblem(terrain, good, [{ x: good.x + 7, y: good.y + 7, name: "Lạc Nhạn Môn" }], [])).toBeNull();
});
