import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { duelSpot, lineTo, rankSpot, showFace } from "../src/render/map/battle-line.ts";
import { bossBlade, bossMatrices, bossPart, poseBoss } from "../src/render/map/boss-pose.ts";
import { branchesOf, fightSlots, mixOf } from "../src/render/map/formation.ts";
import { fallOf, Squad } from "../src/render/map/squad.ts";
import { Beat, beatPhase, BOSS_IMPACT, bossSwing, swing } from "../src/render/map/tempo.ts";
import { getModel } from "../src/models/index.ts";

const angles = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
const pair = (angle: number) => {
  const a = { x: 50, z: 50 };
  return [a, { x: a.x + Math.cos(angle) * 1.5, z: a.z + Math.sin(angle) * 1.5 }] as const;
};
const slots = fightSlots(mixOf(branchesOf(19, undefined, 0.4)));

describe("tuyến giáp mặt", () => {
  it.each(angles)("hướng đánh %f: hai đạo ở hẳn hai bên tuyến, hai hàng đầu đứng sát nhau mà không đè lên nhau", (angle) => {
    const [a, b] = pair(angle);
    const [la, lb] = [lineTo(a, b), lineTo(b, a)];
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const mine = slots.map((slot) => rankSpot(a, b, la, slot, 0, { x: 0, z: 0 }));
    const theirs = slots.map((slot) => rankSpot(b, a, lb, slot, 0, { x: 0, z: 0 }));
    for (const p of mine) expect((p.x - middle.x) * la.dx + (p.z - middle.z) * la.dz).toBeLessThan(0);
    for (const p of theirs) expect((p.x - middle.x) * la.dx + (p.z - middle.z) * la.dz).toBeGreaterThan(0);
    const gap = Math.min(...mine.flatMap((p) => theirs.map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
    expect(gap).toBeGreaterThan(0.3);
    expect(gap).toBeLessThan(0.75);
  });

  it.each(angles)("hướng đánh %f: hai chủ tướng đối mặt ở đầu tuyến gần camera, chỗ không có đệ tử", (angle) => {
    const [a, b] = pair(angle);
    const [la, lb] = [lineTo(a, b), lineTo(b, a)];
    const mine = duelSpot(a, b, la, 1, { x: 0, z: 0, yaw: 0 });
    const theirs = duelSpot(b, a, lb, 1, { x: 0, z: 0, yaw: 0 });
    expect(Math.hypot(mine.x - theirs.x, mine.z - theirs.z)).toBeCloseTo(0.92, 1);
    expect(Math.cos(mine.yaw - theirs.yaw)).toBeCloseTo(-1, 5);
    // Giữa hai chủ tướng nằm về phía camera (+z) so với giữa trận, hoặc ngang bằng khi tuyến nằm ngang.
    expect((mine.z + theirs.z) / 2).toBeGreaterThan((a.z + b.z) / 2 - 0.01);
    for (const slot of slots) {
      const p = rankSpot(a, b, la, slot, 0, { x: 0, z: 0 });
      expect(Math.hypot(p.x - mine.x, p.z - mine.z)).toBeGreaterThan(0.42);
    }
  });

  it("quay mặt về phía camera nhưng vẫn hướng tới địch", () => {
    for (const yaw of angles) {
      const face = showFace(yaw);
      expect(Math.cos(face)).toBeGreaterThanOrEqual(Math.cos(yaw) - 1e-9);
      expect(Math.cos(face - yaw)).toBeGreaterThan(0.85);
    }
  });
});

describe("nhịp đánh", () => {
  it("nhát đánh chạm đích đúng lúc tin của máy chủ tới", () => {
    expect(swing(0)).toBe(1);
    expect(swing(1)).toBeCloseTo(1, 5);
    expect(swing(0.6)).toBe(0);
    expect(beatPhase(5_000, 5_000)).toBe(0);
    expect(beatPhase(5_400, 5_000)).toBeCloseTo(0.4, 5);
    // Tin tới trễ thì giữ tư thế vừa bổ, không quay lại từ đầu.
    expect(beatPhase(6_300, 5_000)).toBe(1);
  });

  it("đếm đúng số nhát và nhớ được nhát cũ cho người đánh trễ", () => {
    const beat = new Beat();
    for (let t = 0; t <= 3_000; t += 20) beat.push(t, swing((t % 1_000) / 1_000));
    beat.look(3_000);
    expect(beat.turn).toBe(3);
    expect(beat.value).toBeCloseTo(1, 1);
    beat.look(2_600);
    expect(beat.value).toBe(0);
  });

  it("người ngã: đứng, đổ xuống, nằm, rồi chìm", () => {
    expect(fallOf(-1)).toBe(0);
    expect(fallOf(0.01)).toBeGreaterThan(0);
    expect(fallOf(1)).toBe(1);
    expect(fallOf(60)).toBe(2);
  });
});

describe("quân số trong trận", () => {
  it("mất quân thì có người ngã, hồi quân thì có người đứng lại", () => {
    const squad = new Squad("thieu_lam", branchesOf(14, undefined, 0.3), 0.3);
    for (let i = 0; i < 200; i++) squad.reckon(8, 0.05);
    expect(squad.alive).toBe(8);
    expect(Array.from({ length: squad.count }, (_, i) => squad.standing(i)).filter(Boolean)).toHaveLength(8);
    for (let i = 0; i < 400; i++) squad.reckon(12, 0.05);
    expect(squad.alive).toBe(12);
  });
});

describe("ma đầu bổ đao", () => {
  const points = (down: number) => {
    poseBoss(0, 0, 0, 0, 1, { down, fight: 1, power: 0 }, 0);
    const at = bossPart("glaive", "far").getAttribute("position");
    return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(bossMatrices.glaive));
  };

  it("tách đao khỏi tay không mất tam giác nào", () => {
    for (const lod of ["near", "far"] as const) {
      const count = (part: "limb" | "glaive") => bossPart(part, lod).getAttribute("position").count;
      expect(count("limb") + count("glaive")).toBe(getModel("boss:arm", lod).getAttribute("position").count);
      expect(Math.min(count("limb"), count("glaive"))).toBeGreaterThan(90);
    }
  });

  it("đúng lúc chạm, lưỡi đao ở hẳn phía trước và sát đất", () => {
    expect(bossSwing(BOSS_IMPACT)).toBe(1);
    const blade = bossBlade();
    expect(blade.z).toBeGreaterThan(1.2);
    expect(Math.abs(blade.y)).toBeLessThan(0.08);
  });

  it("suốt nhát bổ, đao luôn ở ngoài thân và không đâm xuống đất", () => {
    for (let down = 0; down <= 1; down += 0.05) {
      for (const p of points(down)) {
        expect(p.y).toBeGreaterThan(-0.08);
        // Trục thân chúi tới theo nhát bổ. Vai rộng chừng nửa đơn vị.
        const axis = p.y * (-0.1 + 0.52 * down);
        if (p.y < 2.4) expect(Math.hypot(p.x, p.z - axis)).toBeGreaterThan(0.55);
      }
    }
  });
});
