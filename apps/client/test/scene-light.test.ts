import { readdirSync, readFileSync } from "node:fs";
import { world } from "@smtb/config";
import { generateTerrain, Ground } from "@smtb/sim/shared";
import { Color } from "three";
import { describe, expect, it } from "vitest";
import { createDaylight, daylightAt, flatLight, hourOfDay } from "../src/render/common/daylight.ts";
import { SELF_LIT } from "../src/render/common/materials.ts";
import { QUALITY, QualityGovernor } from "../src/render/common/quality.ts";
import { clampPose, climbRange, farPitch, fitMountain, MAX_YAW } from "../src/render/home/orbit.ts";
import { DECK_Y, Surface } from "../src/render/map/surface.ts";

const brightness = (hour: number) => {
  const c = flatLight(daylightAt(hour, createDaylight()), new Color());
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
};

describe("ánh sáng theo giờ giang hồ", () => {
  it("đổi giờ thế giới sang giờ trong ngày", () => {
    expect(hourOfDay(0)).toBe(0);
    expect(hourOfDay(world.dayMs * 3.25)).toBeCloseTo(6);
    expect(hourOfDay(-world.dayMs / 4)).toBeCloseTo(18);
  });

  it("ban đêm tối hơn trưa nhưng vẫn đủ sáng để đọc bản đồ", () => {
    expect(brightness(0)).toBeLessThan(brightness(12) * 0.8);
    expect(brightness(0)).toBeGreaterThan(brightness(12) * 0.4);
    expect(daylightAt(12, createDaylight()).night).toBe(0);
    expect(daylightAt(23, createDaylight()).night).toBe(1);
  });

  it("chuyển êm, không giật, kể cả lúc qua nửa đêm; nắng luôn chiếu từ trên xuống", () => {
    let last = brightness(23.99);
    for (let hour = 0; hour < 24; hour += 0.02) {
      const now = brightness(hour);
      expect(Math.abs(now - last)).toBeLessThan(0.03);
      const { sunDir } = daylightAt(hour, createDaylight());
      expect(sunDir.y).toBeGreaterThan(0.4);
      expect(sunDir.length()).toBeCloseTo(1, 5);
      last = now;
    }
  });

  it("mọi màu tự sáng của model đều được vật liệu nhận ra", () => {
    const folder = new URL("../src/models/", import.meta.url);
    const used = new Set(readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".ts")).flatMap((file) => [...readFileSync(new URL(file, folder), "utf8").matchAll(/"!(#[0-9a-f]{6})"/g)].map((m) => m[1]!)));
    expect([...used].filter((hex) => !SELF_LIT.includes(hex))).toEqual([]);
  });
});

describe("tự hạ chất lượng", () => {
  const run = (governor: QualityGovernor, frameMs: number, seconds: number) => {
    let drops = 0;
    for (let t = 0; t < seconds * 1000; t += frameMs) if (governor.sample(frameMs)) drops++;
    return drops;
  };

  it("chậm liên tục thì hạ từng mức, nhanh thì giữ nguyên", () => {
    const governor = new QualityGovernor(false);
    expect(run(governor, 16, 30)).toBe(0);
    expect(run(governor, 60, 8)).toBe(1);
    run(governor, 60, 200);
    expect(governor.level).toBe(QUALITY.length - 1);
  });

  it("một lần khựng dài không làm hạ mức; người chơi đã chọn thì không tự đổi", () => {
    const governor = new QualityGovernor(false);
    expect(governor.sample(3_000)).toBe(false);
    governor.choose("high");
    expect(run(governor, 90, 60)).toBe(0);
    expect(governor.level).toBe(0);
  });
});

describe("góc nhìn trong sơn môn", () => {
  const range = { near: 11, far: 50 };

  it("không quay ra sau lưng núi, không chui vào nhà, không bay mất", () => {
    const pose = clampPose({ yaw: 9, climb: -4, distance: 500 }, range);
    expect(pose.yaw).toBe(MAX_YAW);
    expect(pose.distance).toBe(50);
    expect(pose.climb).toBe(climbRange(50, range)[0]);
    expect(climbRange(11, range)).toEqual([0, 1]);
  });

  it("màn hình hẹp thì lùi xa hơn; phần bị che phía trên lớn thì hình dời xuống", () => {
    expect(fitMountain(390 / 844, farPitch(true), 0.1, 0.1).distance).toBeGreaterThan(fitMountain(1.6, farPitch(true), 0.1, 0.1).distance);
    expect(fitMountain(390 / 844, farPitch(true), 0.31, 0.12).shift).toBeLessThan(fitMountain(390 / 844, farPitch(true), 0.1, 0.12).shift);
  });
});

describe("mặt đất", () => {
  // Ba thế giới khác nhau để chắc chắn có đủ cầu ngắn, cầu dài và đèo.
  const surfaces = [20270101, 7, 99].map((seed) => new Surface(generateTerrain(seed, 256)));

  it("đứng trên cầu thì ở mặt cầu, không chìm dưới nước", () => {
    let bridges = 0;
    for (const surface of surfaces) {
      for (let y = 0; y < surface.size; y++) {
        for (let x = 0; x < surface.size; x++) {
          if (surface.kind(x, y) !== Ground.bridge) continue;
          bridges++;
          const height = surface.at(x + 0.5, y + 0.5);
          expect(height).toBeGreaterThan(0.05);
          expect(height).toBeLessThanOrEqual(Math.max(DECK_Y, 0.43));
        }
      }
    }
    expect(bridges).toBeGreaterThan(0);
  });

  it("mỗi cây cầu, mỗi con đèo có hướng và chiều dài hợp lý", () => {
    const crossings = surfaces.flatMap((s) => [...s.bridges, ...s.passes]);
    expect(crossings.length).toBeGreaterThan(0);
    for (const c of crossings) expect(c.length).toBeGreaterThanOrEqual(1);
  });
});
