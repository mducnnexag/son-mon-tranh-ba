import { BUILDINGS } from "@smtb/config";
import { describe, expect, it } from "vitest";
import { chooseLabels, type Box } from "../src/render/common/label-layout.ts";
import { pickBuilding, type Spotted } from "../src/render/home/pick-building.ts";
import { type Candidate, pickTarget } from "../src/render/map/picking.ts";

const at = (kind: Candidate["target"]["kind"], id: string, x: number, y: number, radius: number, mine = false): Candidate => ({ target: { kind, id }, x, y, radius, mine });

describe("chọn mục tiêu trên bản đồ", () => {
  it("vật nhỏ vẫn chạm được trong vùng 44 điểm, ngoài vùng thì trượt", () => {
    const list = [at("node", "n", 100, 100, 6)];
    expect(pickTarget(list, 121, 100, null)).toEqual({ kind: "node", id: "n" });
    expect(pickTarget(list, 123, 100, null)).toBeNull();
    expect(pickTarget([], 100, 100, null)).toBeNull();
  });

  it("chọn vật gần ngón tay hơn khi cùng loại", () => {
    const list = [at("bandit", "a", 100, 100, 30), at("bandit", "b", 140, 100, 30)];
    expect(pickTarget(list, 112, 100, null)).toEqual({ kind: "bandit", id: "a" });
    expect(pickTarget(list, 128, 100, null)).toEqual({ kind: "bandit", id: "b" });
  });

  it("đạo quân đứng trước cổng được ưu tiên hơn sơn môn to phía sau", () => {
    const list = [at("stronghold", "s", 100, 100, 80), at("army", "a", 110, 120, 20)];
    expect(pickTarget(list, 108, 112, null)).toEqual({ kind: "army", id: "a" });
    expect(pickTarget(list, 60, 70, null)).toEqual({ kind: "stronghold", id: "s" });
  });

  it("chạm lại đúng chỗ thì lần lượt qua từng vật đang chồng nhau", () => {
    const list = [at("stronghold", "s", 100, 100, 80), at("army", "a", 100, 100, 20), at("node", "n", 105, 100, 20)];
    const seen = new Set<string>();
    let current = pickTarget(list, 100, 100, null);
    for (let i = 0; i < 3; i++) {
      seen.add(current!.id);
      current = pickTarget(list, 100, 100, current);
    }
    expect(seen).toEqual(new Set(["s", "a", "n"]));
  });
});

describe("chọn công trình trong sơn môn", () => {
  const box = (i: number, x0: number, y0: number, x1: number, y1: number, depth = 30): Spotted => ({ building: BUILDINGS[i]!, x0, y0, x1, y1, depth });

  it("khung nhỏ được nới tới 44 điểm", () => {
    const list = [box(0, 90, 90, 110, 110)];
    expect(pickBuilding(list, 120, 100)).toBe(BUILDINGS[0]);
    expect(pickBuilding(list, 125, 100)).toBeNull();
  });

  it("hai khung chồng nhau thì lấy khung có tâm gần hơn", () => {
    const list = [box(0, 0, 0, 100, 100), box(1, 60, 0, 160, 100)];
    expect(pickBuilding(list, 70, 50)).toBe(BUILDINGS[0]);
    expect(pickBuilding(list, 95, 50)).toBe(BUILDINGS[1]);
  });
});

describe("chọn nhãn không đè nhau", () => {
  const label = (x: number, priority: number, shown = false): Box => ({ x, y: 0, width: 50, height: 18, priority, shown });

  it("giữ nhãn ưu tiên cao, bỏ nhãn bị đè", () => {
    expect(chooseLabels([label(0, 1), label(30, 5), label(90, 1)], 10)).toEqual(new Set([1, 2]));
  });

  it("không vượt giới hạn số nhãn", () => {
    const many = Array.from({ length: 40 }, (_, i) => label(i * 60, i));
    const chosen = chooseLabels(many, 12);
    expect(chosen.size).toBe(12);
    expect(chosen.has(39)).toBe(true);
  });

  it("nhãn đang hiện được giữ lại khi ngang hàng", () => {
    expect(chooseLabels([label(0, 3), label(30, 3, true)], 10)).toEqual(new Set([1]));
  });
});
