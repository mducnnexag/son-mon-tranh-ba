import { describe, expect, it } from "vitest";
import { along, ERRANDS, pathLength, route, SPOTS } from "../src/render/home/paths.ts";
import { crowdOf, drillSlots } from "../src/render/home/people.ts";
import { branchesOf, escortSlots, fightSlots, marchSlots, ringSlots, type Slot, troopCount } from "../src/render/map/formation.ts";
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

  it.each([5, 9, 14, 19, 24])("%i người: không ai đứng đè lên ai", (count) => {
    for (const slots of [marchSlots(count), fightSlots(count), ringSlots(count, 0.95), escortSlots(count)]) {
      expect(slots).toHaveLength(count);
      expect(closest(slots)).toBeGreaterThan(0.15);
    }
  });

  it("hành quân thì mọi người đi sau chủ tướng, giao chiến thì chừa chỗ giữa hàng đầu cho chủ tướng", () => {
    expect(Math.max(...marchSlots(24).map((s) => s.ahead))).toBeLessThan(-0.3);
    const front = fightSlots(24).slice(0, 4);
    expect(Math.min(...front.map((s) => Math.abs(s.side)))).toBeGreaterThan(0.2);
  });

  it("tỷ lệ nhánh giống quân số thật", () => {
    const list = branchesOf(20, { guard1: 300, ranged1: 100 }, 0);
    expect(list.filter((b) => b === "guard")).toHaveLength(15);
    expect(list.filter((b) => b === "ranged")).toHaveLength(5);
    expect(branchesOf(12, undefined, 0.5)).toHaveLength(12);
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
