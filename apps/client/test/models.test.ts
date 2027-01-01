import { BRANCHES, BUILDINGS, HEROES, SECTS } from "@smtb/config";
import { describe, expect, it } from "vitest";
import { budget } from "../src/models/budget.ts";
import { bossShoulder, getModel, type Lod, MODEL_IDS, strongholdSlots, type ModelId } from "../src/models/index.ts";

const of = (kind: string) => MODEL_IDS.filter((id) => id.startsWith(kind));

describe("bộ model", () => {
  it("đủ mã của mọi nhóm, không trùng", () => {
    expect(new Set(MODEL_IDS).size).toBe(MODEL_IDS.length);
    const sects = SECTS.length;
    expect(of("troop:")).toHaveLength((sects + 1) * BRANCHES.length);
    expect(of("hero:")).toHaveLength(HEROES.length + 1);
    expect(of("stronghold:")).toHaveLength(sects * 3);
    expect(of("building:")).toHaveLength(BUILDINGS.length * sects * 3);
    expect(of("mountain:")).toHaveLength(sects);
  });

  const versions = MODEL_IDS.flatMap((id) => (getModel(id, "far") === getModel(id) ? [[id, "near"]] : [[id, "near"], [id, "far"]]) as [ModelId, Lod][]);

  it.each(versions)("%s (%s) dựng đúng hợp đồng", (id, lod) => {
    const model = getModel(id, lod);
    const position = model.getAttribute("position");
    const normal = model.getAttribute("normal");
    const color = model.getAttribute("color");
    expect(model.index).toBeNull();
    expect(position.count % 3).toBe(0);
    expect([normal.count, color.count]).toEqual([position.count, position.count]);
    expect(position.count / 3).toBeGreaterThan(10);
    expect(position.count / 3).toBeLessThanOrEqual(budget(id, lod));

    // Gom lỗi rồi mới so một lần: gọi `expect` trên từng đỉnh thì rất chậm.
    const faults = { invalid: 0, notUnit: 0, wrongWay: 0, color: 0, empty: 0 };
    const at = (attribute: typeof position, i: number) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)] as const;
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = [at(position, i), at(position, i + 1), at(position, i + 2)];
      const normals = [at(normal, i), at(normal, i + 1), at(normal, i + 2)];
      if (![...a, ...b, ...c, ...normals.flat()].every(Number.isFinite)) faults.invalid++;
      if (normals.some((n) => Math.abs(Math.hypot(...n) - 1) > 1e-4)) faults.notUnit++;
      const cross = [
        (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
      ] as const;
      if (Math.hypot(...cross) < 1e-9) faults.empty++;
      // Chỗ bo mượt thì pháp tuyến nghiêng khỏi mặt, nhưng không bao giờ quay ngược.
      else if (normals.some((n) => cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] <= 0)) faults.wrongWay++;
      for (const k of [0, 1, 2]) if (at(color, i + k).some((v) => !(v >= 0 && v <= 1))) faults.color++;
    }
    expect(faults).toEqual({ invalid: 0, notUnit: 0, wrongWay: 0, color: 0, empty: 0 });
    // Tay ma đầu treo ở khớp vai nên không có đáy.
    if (id !== "boss:arm") expect(model.boundingBox!.min.y).toBeCloseTo(0, 5);
  });

  it("gọi lại trả về đúng đối tượng đã nhớ, mã lạ thì báo lỗi", () => {
    expect(getModel("cart")).toBe(getModel("cart"));
    expect(() => getModel("cai_ghe" as ModelId)).toThrow("cai_ghe");
  });

  it("công trình nằm gọn trong khuôn 4 × 4", () => {
    for (const id of of("building:")) {
      const { min, max } = getModel(id).boundingBox!;
      expect(Math.max(-min.x, max.x, -min.z, max.z), id).toBeLessThanOrEqual(2);
    }
  });

  it("sơn môn trên bản đồ nằm gọn trong 3 × 3 ô", () => {
    for (const id of of("stronghold:")) {
      for (const lod of ["near", "far"] as const) {
        const { min, max } = getModel(id, lod).boundingBox!;
        expect(Math.max(-min.x, max.x, -min.z, max.z), `${id} ${lod}`).toBeLessThanOrEqual(1.5);
      }
    }
  });

  it("thân và tay ma đầu ghép lại đúng bằng bản đủ", () => {
    for (const lod of ["near", "far"] as const) {
      const count = (id: ModelId) => getModel(id, lod).getAttribute("position").count;
      expect(count("boss:body") + count("boss:arm")).toBe(count("boss"));
      const [whole, body, arm] = (["boss", "boss:body", "boss:arm"] as const).map((id) => getModel(id, lod).boundingBox!);
      expect(Math.max(body!.max.y, arm!.max.y + bossShoulder[1])).toBeCloseTo(whole!.max.y, 4);
    }
  });
});

describe("chỗ đặt công trình trên núi", () => {
  /** Độ cao mặt đất cao nhất (mặt ngửa) ngay tại một điểm. */
  function groundAt(id: ModelId, x: number, z: number): number {
    const p = getModel(id).getAttribute("position");
    let top = -Infinity;
    for (let i = 0; i < p.count; i += 3) {
      const side = (k: number) => {
        const [a, b] = [i + k, i + ((k + 1) % 3)];
        return (p.getX(b) - p.getX(a)) * (z - p.getZ(a)) - (p.getZ(b) - p.getZ(a)) * (x - p.getX(a));
      };
      const s = [side(0), side(1), side(2)];
      if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) top = Math.max(top, p.getY(i));
    }
    return top;
  }

  it.each(SECTS)("thềm núi %s đỡ đúng chân công trình", (sect) => {
    for (const building of BUILDINGS) {
      const slot = strongholdSlots[building];
      expect(groundAt(`mountain:${sect}`, slot.x, slot.z), building).toBeCloseTo(slot.y, 1);
    }
  });

  it("các công trình cỡ lớn nhất không đè lên nhau", () => {
    for (const [i, a] of BUILDINGS.entries()) {
      for (const b of BUILDINGS.slice(i + 1)) {
        const [p, q] = [strongholdSlots[a], strongholdSlots[b]];
        if (p.y === q.y) expect(Math.hypot(p.x - q.x, p.z - q.z), `${a} và ${b}`).toBeGreaterThan(3.2);
      }
    }
  });
});
