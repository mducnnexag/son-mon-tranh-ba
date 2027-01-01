import { world } from "@smtb/config";
import { Color, Vector3 } from "three";
import { smoothstep } from "./noise.ts";

/** Ánh sáng ở một giờ trong ngày giang hồ. */
export type Daylight = {
  /** Hướng từ mặt đất tới nguồn sáng, đã chuẩn hóa. */
  sunDir: Vector3;
  sun: Color;
  sunPower: number;
  sky: Color;
  ground: Color;
  skyPower: number;
  /** Màu sương, cũng là màu nền trời. */
  haze: Color;
  /** 0 là ban ngày, 1 là đêm: đèn lồng và lửa trại sáng theo số này. */
  night: number;
};

type Key = [hour: number, dir: [number, number, number], sun: string, sunPower: number, sky: string, ground: string, skyPower: number, haze: string, night: number];

/** Đêm trăng sáng, hơi ngả lam: người chơi mới vào game đúng lúc nửa đêm nên phải đọc rõ cả khi cầm điện thoại ngoài trời. */
const KEYS: Key[] = [
  [0, [-0.35, 1, 0.45], "#d6dbea", 1.75, "#b0b7cf", "#5b607a", 1.7, "#4c5c86", 1],
  [4.6, [-0.35, 1, 0.45], "#d6dbea", 1.75, "#b0b7cf", "#5b607a", 1.7, "#4c5c86", 1],
  [6, [0.95, 0.62, 0.45], "#ffb58a", 2.1, "#e2cfd6", "#6f6672", 1.35, "#d8b4a2", 0.35],
  [7.6, [0.85, 0.85, 0.5], "#ffdfae", 2.55, "#fff1da", "#857c62", 1.3, "#e6d8ba", 0],
  [12, [0.3, 1.15, 0.5], "#fff3dc", 2.7, "#f3f5ec", "#8b8766", 1.4, "#dfe0cb", 0],
  [16, [-0.7, 0.9, 0.5], "#ffe0a6", 2.65, "#fdeed2", "#887a5e", 1.3, "#e8d6ae", 0],
  [18.2, [-0.95, 0.6, 0.45], "#ff9c6b", 2.2, "#dcbac0", "#6a5b6b", 1.3, "#d09e8c", 0.4],
  [19.6, [-0.35, 1, 0.45], "#d6dbea", 1.75, "#b0b7cf", "#5b607a", 1.7, "#4c5c86", 1],
  [24, [-0.35, 1, 0.45], "#d6dbea", 1.75, "#b0b7cf", "#5b607a", 1.7, "#4c5c86", 1],
];

const PARSED = KEYS.map(([hour, dir, sun, sunPower, sky, ground, skyPower, haze, night]) => ({
  hour,
  dir: new Vector3(...dir).normalize(),
  sun: new Color(sun),
  sunPower,
  sky: new Color(sky),
  ground: new Color(ground),
  skyPower,
  haze: new Color(haze),
  night,
}));

export function createDaylight(): Daylight {
  return { sunDir: new Vector3(0, 1, 0), sun: new Color(), sunPower: 1, sky: new Color(), ground: new Color(), skyPower: 1, haze: new Color(), night: 0 };
}

/** Giờ trong ngày, từ 0 tới dưới 24. */
export function hourOfDay(worldMs: number): number {
  const day = world.dayMs;
  return ((((worldMs % day) + day) % day) / day) * 24;
}

/** Ghi ánh sáng lúc `hour` vào `out`, không cấp phát gì để gọi được mỗi khung hình. */
export function daylightAt(hour: number, out: Daylight): Daylight {
  const h = ((hour % 24) + 24) % 24;
  let i = 1;
  while (PARSED[i]!.hour < h) i++;
  const a = PARSED[i - 1]!;
  const b = PARSED[i]!;
  const t = smoothstep(a.hour, b.hour, h);
  const mix = (x: number, y: number) => x + (y - x) * t;
  out.sunDir.lerpVectors(a.dir, b.dir, t).normalize();
  out.sun.lerpColors(a.sun, b.sun, t);
  out.sunPower = mix(a.sunPower, b.sunPower);
  out.sky.lerpColors(a.sky, b.sky, t);
  out.ground.lerpColors(a.ground, b.ground, t);
  out.skyPower = mix(a.skyPower, b.skyPower);
  out.haze.lerpColors(a.haze, b.haze, t);
  out.night = mix(a.night, b.night);
  return out;
}

/** Phần ánh sáng một mặt phẳng nằm ngang nhận được, để vật liệu tự viết sáng tối cùng với cả cảnh. */
export function flatLight(day: Daylight, out: Color): Color {
  const sun = (day.sunPower * Math.max(0, day.sunDir.y)) / Math.PI;
  const sky = day.skyPower / Math.PI;
  return out.setRGB(day.sun.r * sun + day.sky.r * sky, day.sun.g * sun + day.sky.g * sky, day.sun.b * sun + day.sky.b * sky);
}
