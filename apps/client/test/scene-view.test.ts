import { SECTS, structures } from "@smtb/config";
import { Ground, type Terrain } from "@smtb/sim/shared";
import { describe, expect, it } from "vitest";
import { NearPicker } from "../src/render/common/lod.ts";
import { MOODS } from "../src/render/home/air.ts";
import { builtShare, isExpiring, placingProblem, reachOf } from "../src/render/map/placing.ts";
import { grown, inRect } from "../src/render/map/view-frame.ts";

const SIZE = 64;
function land(paint: Record<string, number> = {}): Terrain {
  const ground = new Uint8Array(SIZE * SIZE).fill(Ground.plain);
  for (const [cell, kind] of Object.entries(paint)) {
    const [x, y] = cell.split(",").map(Number) as [number, number];
    ground[y * SIZE + x] = kind;
  }
  return { size: SIZE, ground } as Terrain;
}
const home = { x: 20, y: 20, friendly: true };

describe("chỗ đặt bẫy, tháp, quân nấp", () => {
  it("dựng được trên đất trống gần sơn môn mình hoặc đồng bang", () => {
    expect(placingProblem("trap", land(), { x: 24, y: 20 }, [home], [])).toBeNull();
    expect(placingProblem("tower", land(), { x: 24, y: 20 }, [{ ...home, friendly: false }], [])).toBe("far");
    expect(placingProblem("tower", land(), { x: 20 + structures.reach + 1, y: 20 }, [home], [])).toBe("far");
    expect(placingProblem("tower", land(), { x: 20 + structures.reach, y: 20 }, [home], [])).toBeNull();
  });

  it("không dựng trên núi, nước, sát sơn môn hay sát vật khác", () => {
    expect(placingProblem("trap", land({ "24,20": Ground.water }), { x: 24, y: 20 }, [home], [])).toBe("ground");
    expect(placingProblem("trap", land(), { x: 22, y: 21 }, [home], [])).toBe("occupied");
    expect(placingProblem("trap", land(), { x: 26, y: 20 }, [home], [{ x: 27, y: 21 }])).toBe("occupied");
    expect(placingProblem("trap", land(), { x: 26, y: 20 }, [home], [{ x: 28, y: 21 }])).toBeNull();
  });

  it("quân chỉ nấp được trong rừng và đèo, gần xa đều được", () => {
    expect(placingProblem("ambush", land(), { x: 50, y: 50 }, [home], [])).toBe("ground");
    expect(placingProblem("ambush", land({ "50,50": Ground.forest }), { x: 50, y: 50 }, [home], [])).toBeNull();
    expect(placingProblem("ambush", land({ "50,50": Ground.pass }), { x: 50, y: 50 }, [], [])).toBeNull();
  });

  it("phần đã dựng và lúc sắp hết hạn", () => {
    const sec = structures.tower.buildSec * 1_000;
    expect(builtShare("tower", sec, 0)).toBe(0);
    expect(builtShare("tower", sec, sec / 2)).toBeCloseTo(0.5, 5);
    expect(builtShare("tower", sec, sec * 3)).toBe(1);
    expect(isExpiring("trap", structures.trap.lifeMs, 0)).toBe(false);
    expect(isExpiring("trap", structures.trap.lifeMs, structures.trap.lifeMs * 0.95)).toBe(true);
    for (const kind of ["trap", "tower", "ambush"] as const) expect(reachOf(kind)).toBeGreaterThan(0);
  });
});

describe("mức chi tiết theo khoảng cách", () => {
  it("chọn vật gần nhất, trong tầm và đúng số lượng", () => {
    const picker = new NearPicker();
    picker.pick([{ id: "a", distance: 10 }, { id: "b", distance: 20 }, { id: "c", distance: 15 }, { id: "d", distance: 90 }], 2, 40);
    expect(["a", "b", "c", "d"].filter((id) => picker.has(id))).toEqual(["a", "c"]);
    picker.pick([{ id: "d", distance: 90 }], 2, 40);
    expect(picker.has("d")).toBe(false);
  });

  it("hai vật xấp xỉ nhau không giành chỗ qua lại", () => {
    const picker = new NearPicker();
    picker.pick([{ id: "a", distance: 20 }, { id: "b", distance: 20.5 }], 1, 40);
    for (const shake of [1, -1, 1.5, -0.5]) {
      picker.pick([{ id: "a", distance: 20 + shake }, { id: "b", distance: 20.5 }], 1, 40);
      expect(picker.has("a")).toBe(true);
    }
    picker.pick([{ id: "a", distance: 26 }, { id: "b", distance: 20.5 }], 1, 40);
    expect(picker.has("b")).toBe(true);
  });
});

describe("vùng nhìn hình thang", () => {
  const view = { x0: -20, x1: 20, z0: 0, z1: 20, near: 8 };
  it("bỏ vật ở góc dưới mà camera không thấy", () => {
    expect(inRect(view, 18, 1)).toBe(true);
    expect(inRect(view, 18, 19)).toBe(false);
    expect(inRect(view, 7, 19)).toBe(true);
    expect(inRect({ x0: -20, x1: 20, z0: 0, z1: 20 }, 18, 19)).toBe(true);
  });

  it("nới rộng thì chứa mọi điểm của vùng cũ và một vành quanh nó", () => {
    const wide = grown(view, 4);
    for (let x = -24; x <= 24; x += 2) for (let z = -4; z <= 24; z += 2) if (inRect(view, x, z)) expect(inRect(wide, x, z)).toBe(true);
    expect(inRect(wide, 11, 20)).toBe(true);
  });
});

it("mỗi phái một màu trời và một thứ bay trong gió", () => {
  expect(Object.keys(MOODS).sort()).toEqual([...SECTS].sort());
  expect(new Set(SECTS.map((sect) => MOODS[sect].haze.getHex())).size).toBe(SECTS.length);
  expect(new Set(SECTS.map((sect) => JSON.stringify([MOODS[sect].mote.shape, MOODS[sect].mote.drift]))).size).toBe(SECTS.length);
});
