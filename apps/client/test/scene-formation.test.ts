import type { BranchId } from "@smtb/config";
import { describe, expect, it } from "vitest";
import { along, ERRANDS, pathLength, route, SPOTS } from "../src/render/home/paths.ts";
import { crowdOf, drillSlots } from "../src/render/home/people.ts";
import { branchesOf, escortSlots, fightSlots, hideSlots, marchSlots, mixOf, ringSlots, type Slot, STAND, troopCount } from "../src/render/map/formation.ts";
import { type Fighter, pairFoes } from "../src/render/map/fights.ts";

const closest = (slots: readonly Slot[]) => Math.min(...slots.flatMap((a, i) => slots.slice(i + 1).map((b) => Math.hypot(a.ahead - b.ahead, a.side - b.side))));

describe("đội hình đạo quân", () => {
  it("số đệ tử tăng theo độ lớn và không vượt mức chất lượng cho phép", () => {
    const counts = [1, 2, 3, 4, 5].map((size) => troopCount(size, 24));
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(new Set(counts).size).toBe(5);
    expect(troopCount(5, 8)).toBe(8);
    expect(troopCount(99, 24)).toBe(24);
  });

  it.each([5, 9, 14, 19, 24])("%i người đủ kiểu nhánh: không ai đứng đè lên ai, mỗi người một chỗ", (count) => {
    for (const main of ["mixed", "guard", "swift", "ranged", "siege"] as const) {
      const branches = branchesOf(count, undefined, 0.4, main);
      const mix = mixOf(branches);
      for (const slots of [marchSlots(mix), fightSlots(mix), ringSlots(branches.length, 0.95), escortSlots(branches.length), hideSlots(branches.length)]) {
        expect(slots).toHaveLength(branches.length);
        if (slots.length > 1) expect(closest(slots)).toBeGreaterThan(0.15);
      }
    }
  });

  it("hành quân thì mọi người đi sau chủ tướng, giao chiến thì chừa trống đầu tuyến cho chủ tướng", () => {
    const mix = mixOf(branchesOf(24, undefined, 0.4));
    expect(Math.max(...marchSlots(mix).map((s) => s.ahead))).toBeLessThan(-0.3);
    const fight = fightSlots(mix);
    expect(Math.min(...fight.map((s) => Math.hypot(s.ahead, s.side - STAND)))).toBeGreaterThan(0.5);
  });

  it("Cơ Quan đứng sau cùng và thưa nhất, Ám Khí đứng sau người cận chiến", () => {
    const branches = branchesOf(24, { guard1: 400, swift1: 200, ranged1: 300, siege1: 400 }, 0);
    for (const slots of [marchSlots(mixOf(branches)), fightSlots(mixOf(branches))]) {
      const of = (branch: BranchId) => slots.filter((_, i) => branches[i] === branch);
      const most = (list: readonly Slot[]) => Math.max(...list.map((s) => s.ahead));
      const least = (list: readonly Slot[]) => Math.min(...list.map((s) => s.ahead));
      expect(most(of("siege"))).toBeLessThan(least(of("ranged")));
      // Mỗi người lệch hàng một chút cho tự nhiên.
      expect(most(of("ranged"))).toBeLessThan(least([...of("guard"), ...of("swift")]) + 0.1);
      expect(closest(of("siege"))).toBeGreaterThan(0.6);
    }
  });

  it("tỷ lệ nhánh giống quân số thật", () => {
    const list = branchesOf(20, { guard1: 300, ranged1: 100 }, 0);
    expect(list.filter((b) => b === "guard")).toHaveLength(15);
    expect(list.filter((b) => b === "ranged")).toHaveLength(5);
    expect(branchesOf(12, undefined, 0.5)).toHaveLength(12);
    // Cỗ máy chiếm chỗ của nhiều người nên đạo nhiều máy có ít bóng người hơn, nhưng không bao giờ trống.
    const machines = branchesOf(24, { siege1: 900 }, 0);
    expect(machines.length).toBeGreaterThan(0);
    expect(new Set(machines)).toEqual(new Set(["siege"]));
  });
});

describe("đoán ai đang đánh ai", () => {
  const army = (id: string, x: number, owner: string, extra: Partial<Fighter> = {}): Fighter => ({ id, kind: "army", x, y: 0, owner, guild: null, ...extra });

  it("lấy đối thủ gần nhất, bỏ qua quân cùng chủ và cùng bang", () => {
    const foes = pairFoes([army("a", 0, "p"), army("b", 0.5, "p"), army("c", 2, "q")]);
    expect(foes.get("a")?.id).toBe("c");
    const allies = pairFoes([army("a", 0, "p", { guild: "G" }), army("b", 1, "q", { guild: "G" })]);
    expect(allies.size).toBe(0);
  });

  it("mục tiêu đã biết thắng khoảng cách, ở quá xa thì không ghép", () => {
    const foes = pairFoes([army("a", 0, "p", { target: "far" }), army("near", 1, "q"), army("far", 3, "r")]);
    expect(foes.get("a")?.id).toBe("far");
    expect(pairFoes([army("a", 0, "p"), army("b", 9, "q")]).size).toBe(0);
  });
});

describe("người trong sơn môn", () => {
  it("nơi nào cũng có đường tới nơi khác, đi hết đường thì tới đúng chỗ", () => {
    const out = { x: 0, y: 0, z: 0, yaw: 0 };
    for (const from of ERRANDS) {
      for (const to of ERRANDS) {
        if (from === to) continue;
        const path = route(from, to);
        expect([path[0], path.at(-1)]).toEqual([from, to]);
        along(path, pathLength(path), 0, out);
        expect(Math.hypot(out.x - SPOTS[to].x, out.y - SPOTS[to].y, out.z - SPOTS[to].z)).toBeLessThan(1e-6);
      }
    }
  });

  it("đi nửa cầu thang thì ở lưng chừng", () => {
    const out = { x: 0, y: 0, z: 0, yaw: 0 };
    const path = route("lowerStairs", "lowerTop");
    along(path, pathLength(path) / 2, 0, out);
    expect(out.y).toBeCloseTo((SPOTS.lowerStairs.y + SPOTS.lowerTop.y) / 2, 5);
  });

  it("đông quân thì sân tập đông người hơn, và ai cũng có chỗ riêng trong sân", () => {
    expect(crowdOf(0).drill).toBe(0);
    expect(crowdOf(4_000).drill).toBeGreaterThan(crowdOf(200).drill);
    const slots = drillSlots(crowdOf(1e6).drill, 3.7);
    for (const s of slots) expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeLessThan(3.7 / 2);
    expect(closest(slots.map((s) => ({ ahead: s.z, side: s.x })))).toBeGreaterThan(0.3);
  });
});
