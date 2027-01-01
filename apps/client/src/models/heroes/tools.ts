/** Cách đặt vật và đồ nghề dùng chung của Cái Bang, Đường Môn, Minh Giáo, Mặc Gia. */
import { Euler, Matrix4, Vector3 } from "three";
import { C } from "../palette.ts";
import { type At, lerp, mix, type P, type Paint, type Sculpt } from "../sculpt.ts";
import { add, band, between, cross, type Head, loft, type Physique, sub, unit } from "./parts.ts";

/** Điểm ngoài đời thật đổi sang hệ trục bên trong `bend`, để bàn tay với đúng tới vật không nghiêng theo thân. */
export function into(k: Physique, o: { lean?: number; twist?: number; tip?: number }, p: P): P {
  const turn = new Euler(o.lean ?? 0, o.twist ?? 0, -(o.tip ?? 0), "YXZ");
  const v = new Vector3(p[0], p[1] - k.waist, p[2]).applyMatrix4(new Matrix4().makeRotationFromEuler(turn).transpose());
  return [v.x, v.y + k.waist, v.z];
}

/** Như `into` nhưng cho một hướng. */
export function aimed(k: Physique, o: Parameters<typeof into>[1], d: P): P {
  const [x, y, z] = into(k, o, [d[0], d[1] + k.waist, d[2]]);
  return [x, y - k.waist, z];
}

/** Dựng vật đứng dọc theo `up`, mặt trước quay gần về `face`, gốc ở `origin`. */
export function stand(b: Sculpt, origin: P, up: P, face: P, draw: () => void): void {
  b.aim(origin, cross(unit(up), face), up, draw);
}

/** Gậy trúc có đốt, từ `from` tới `to`. */
export function bamboo(b: Sculpt, from: P, to: P, r: number, joints = 5, paint: Paint = C.bamboo, knot: Paint = C.bambooDark): void {
  if (!b.fine) {
    b.tube([from, to], r, 4, paint);
    return;
  }
  const gap = (r * 0.6) / Math.hypot(...sub(to, from));
  const path: P[] = [from];
  const radii = [r];
  const paints: Paint[] = [];
  for (let i = 1; i < joints; i++) {
    const t = i / joints;
    path.push(between(from, to, t - gap), between(from, to, t), between(from, to, t + gap));
    radii.push(r, r * 1.35, r);
    paints.push(paint, knot, knot);
  }
  b.smooth(() => b.tube([...path, to], [...radii, r], r > 0.018 ? 6 : 5, [...paints, paint]), 35);
}

/** Khoen tròn trong mặt phẳng xy. */
export function hoop(b: Sculpt, at: At, r: number, thick: number, paint: Paint, n = 8): void {
  b.at(at, () => b.smooth(() => b.tube(Array.from({ length: n + 1 }, (_, i): P => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, 0]), thick, b.lod(4, 3), paint, false), 100));
}

/** Xích thõng từ `from` tới `to`, mắt xích xoay so le. */
export function chain(b: Sculpt, from: P, to: P, sag: number, links: number, size: number, paint: Paint = C.ironLight): void {
  const at = (t: number): P => add(between(from, to, t), [0, -Math.sin(t * Math.PI) * sag, 0]);
  if (!b.fine) {
    b.tube([at(0), at(0.5), at(1)], size * 0.95, 3, paint);
    return;
  }
  for (let i = 0; i < links; i++) {
    const [p, q] = [at(i / links), at((i + 1) / links)];
    const d = sub(q, p);
    const half = Math.hypot(...d) * 0.66;
    b.aim(between(p, q, 0.5), d, Math.abs(d[1]) > Math.hypot(d[0], d[2]) ? [0, 0, 1] : [0, 1, 0], () =>
      b.at({ rx: (i % 2) * (Math.PI / 2) }, () =>
        b.tube([[-half, 0, 0], [-half * 0.5, size, 0], [half * 0.5, size, 0], [half, 0, 0], [half * 0.5, -size, 0], [-half * 0.5, -size, 0], [-half, 0, 0]], size * 0.36, 4, paint, false),
      ),
    );
  }
}

/** Thanh gỗ hoặc sắt vuông cạnh từ `from` tới `to`, hai đầu to nhỏ khác nhau. `wide` là hướng bề rộng. */
export function beam(b: Sculpt, from: P, to: P, start: number, end: number, wide: P, paint: Paint, deep = 1): void {
  const d = sub(to, from);
  b.aim(from, d, wide, () => b.at({ rz: -Math.PI / 2 }, () => b.box(start, Math.hypot(...d), start * deep, paint, {}, { top: end / start, bevel: b.fine ? start * 0.16 : 0, under: true })));
}

/** Hai mũi giày ló ra dưới váy dài, thay cho cả đôi chân đã khuất. Bản xa chỉ vẽ khi `far`. */
export function toes(b: Sculpt, gap: number, z: number, paint: Paint, step = 0, far = false): void {
  if (!b.fine && !far) return;
  for (const s of [-1, 1]) {
    b.at({ x: s * gap, z: z + s * step, ry: s * 0.25 }, () => b.smooth(() => b.lathe(b.fine ? [[0.03, 0], [0.032, 0.022], [0.014, 0.042], [0, 0.045]] : [[0.034, 0], [0, 0.05]], b.lod(7, 4), paint, { sz: 1.9 }, "none"), 60));
  }
}

/** Khối hông nối thân với hai đùi, cho người mặc quần không có váy che. `grow`: nở ra cho kín gốc đùi khi dạng chân rộng. */
export function pelvis(b: Sculpt, k: Physique, paint: Paint, grow = 1): void {
  const sides = b.lod(10, 6);
  const ring = (y: number, size: number): P[] =>
    Array.from({ length: sides }, (_, i) => {
      const [x, , z] = k.around((i / sides) * 360, k.waist - 0.02);
      return [x * size, y, z * size];
    });
  b.smooth(() => loft(b, [ring(k.waist - 0.15, 0.5), ring(k.waist - 0.08, grow), ring(k.waist, 0.98)], paint, "start"), 60);
}

/** Chỏm đùi tròn bịt gốc ống quần khi chân dang xa. `baggy` lấy đúng số đã đưa cho `leg`. */
export function thighs(b: Sculpt, k: Physique, paint: Paint, baggy = 1): void {
  const r = k.limb * 1.55 * baggy;
  for (const s of [-1, 1]) {
    const at = { x: s * k.around(90, k.waist - 0.06)[0] * 0.5, y: k.waist - 0.05 };
    b.smooth(() => b.lathe(b.fine ? [[0, -r], [r * 0.87, -r * 0.5], [r * 0.87, r * 0.5], [0, r]] : [[0, -r * 1.1], [r * 1.2, 0], [0, r]], b.lod(9, 5), paint, at), 90);
  }
}

/** Mảng ngực trần hoặc áo lót hở giữa hai vạt áo. `rows`: [cao độ, nửa bề rộng] đi từ trên xuống. */
export function chest(b: Sculpt, k: Physique, rows: readonly (readonly [number, number])[], paint: Paint, lift = 0.008): void {
  b.smooth(() => {
    for (let i = 0; i < rows.length - 1; i++) {
      const [[y0, w0], [y1, w1]] = [rows[i]!, rows[i + 1]!];
      for (const [u, v] of [[-1, 0], [0, 1]] as const) b.face([k.front(u * w1, y1, lift), k.front(v * w1, y1, lift), k.front(v * w0, y0, lift), k.front(u * w0, y0, lift)], paint);
    }
  }, 60);
}

/**
 * Vỏ ôm đầu (hệ trục đầu): khăn trùm, mũ vải, hoặc mái tóc nhẹ khi phần lớn đã khuất dưới mũ. `edge`: cao độ mép theo góc,
 * 0 là trước trán. `open` bỏ phần đỉnh đã có mũ che. `deep`: vỏ trùm xuống tận cổ nên bản xa cần thêm một vòng,
 * không thì lòi gáy. `rim` là màu viền mép.
 */
export function shell(b: Sculpt, h: Head, o: { paint: Paint; edge: (angle: number) => number; lift?: number; sides?: number; open?: boolean; deep?: boolean; dark?: Paint; rim?: Paint }): void {
  const { paint, edge, rim, open = false, deep = false, dark = mix(paint, C.ink, 0.12) } = o;
  // Bản xa ít cạnh hơn nên phải phồng thêm cho khỏi lòi da đầu; có mũ che thì thôi.
  const lift = (o.lift ?? 0.06) * (open ? 1 : b.lod(1, 1.35));
  const sides = b.lod(o.sides ?? 14, 8);
  const rows = b.fine ? [[0, lift * 0.3], [rim ? 0 : 0.06, lift], [0.45, lift * 1.1], [0.78, lift]] : deep ? [[0, lift], [0.5, lift], [0.85, lift]] : [[0, lift], [open ? 0.9 : 0.55, lift]];
  const rings = rows.map(([t, up], row) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * 360;
      // Viền đều cả chỗ mép dốc đứng: lùi theo góc rồi mới nhích lên.
      const low = rim && row ? edge(Math.max(0, Math.min(a, 360 - a) - 11)) + 0.045 : edge(a);
      return h.around(a, lerp(low, 1, t!), up!);
    }),
  );
  b.smooth(() => {
    loft(b, rings, (row, i) => (rim && b.fine && row === 0 ? rim : b.fine && i % 2 ? dark : paint));
    if (!open) rings.at(-1)!.forEach((p, i, list) => b.face([p, list[(i + 1) % sides]!, [0, 1 + lift, -0.04]], paint));
  }, 60);
}

/** Mép vỏ đầu cao `front` trước trán, hạ dần xuống `back` sau gáy. */
export const slope =
  (front: number, back: number, hold = 1.3) =>
  (angle: number): number =>
    lerp(front, back, ((1 - Math.cos((angle * Math.PI) / 180)) / 2) ** hold);

/** Mép tóc: ngang trán, xuống tóc mai trước tai, vòng lên trên tai rồi xuống gáy. */
export const hairline =
  (front = 0.78, burn = 0.36, nape = 0.06) =>
  (angle: number): number => {
    const a = angle > 180 ? 360 - angle : angle;
    if (a < 50) return front;
    if (a < 78) return lerp(front, burn, (a - 50) / 28);
    return a < 110 ? 0.52 : nape + (180 - a) * 0.003;
  };

/** Ria mỏng vẽ sát mép, nhẹ hơn `whiskers`. `curl`: đuôi ria vểnh lên (+) hay rủ xuống (-). */
export function mustache(b: Sculpt, h: Head, paint: Paint, curl = 0.05, long = 1): void {
  if (!b.fine) return;
  for (const s of [-1, 1]) {
    band(b, h.front, [[s * 0.01, 0.226, 0.011], [s * 0.065, 0.216, 0.016], [s * 0.125 * long, 0.212 + curl * 0.4, 0.01], [s * 0.168 * long, 0.216 + curl, 0.004]], 0.026, paint);
  }
}
