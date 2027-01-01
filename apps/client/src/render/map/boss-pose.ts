import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from "three";
import { bossShoulder, getModel, type Lod } from "../../models/index.ts";
import { modelSize } from "../common/model-size.ts";
import { clamp, lerp } from "../common/noise.ts";

const TALL = 2.7;
/** Ma đầu cao chừng này ô khi nhìn gần, nhìn xa thì to hơn một chút cho dễ nhận. */
export const bossScale = (distance: number): number => (TALL / modelSize("boss").y) * clamp(distance / 40, 1, 1.35);

const SHOULDER = new Vector3(...(bossShoulder as [number, number, number]));
/** Chỗ bàn tay nắm cán và hướng cán đao trong `boss:arm`. Đao xoay quanh điểm này như xoay cổ tay. */
const GRIP = new Vector3(-0.44, -0.16, 0.6);
const SHAFT = new Vector3(-0.2, 1, -0.14).normalize();

const middle = new Vector3();
function onGlaive(x: number, y: number, z: number): boolean {
  middle.set(x, y, z).sub(GRIP);
  const along = middle.dot(SHAFT);
  const off = Math.sqrt(Math.max(0, middle.lengthSq() - along * along));
  return off < (Math.abs(along) < 0.2 ? 0.11 : 0.16) || (along > 0.26 && off < 0.56);
}

const parts = new Map<string, BufferGeometry>();
/**
 * `boss:arm` là cánh tay liền đao, chỉ xoay được ở vai. Xoay mỗi vai thì muốn lưỡi chạm đất phía trước, bàn tay phải vòng ra sau lưng,
 * nên tách từng tam giác thành hai phần `limb` và `glaive` để đao còn xoay được ở cổ tay. Chỗ nối nằm trong nắm tay.
 */
export function bossPart(part: "limb" | "glaive", lod: Lod): BufferGeometry {
  const key = `${part}|${lod}`;
  const ready = parts.get(key);
  if (ready) return ready;
  const arm = getModel("boss:arm", lod);
  const at = arm.getAttribute("position");
  const picked: number[] = [];
  for (let i = 0; i < at.count; i += 3) {
    const center = (read: (n: number) => number) => (read(i) + read(i + 1) + read(i + 2)) / 3;
    const glaive = onGlaive(center((n) => at.getX(n)), center((n) => at.getY(n)), center((n) => at.getZ(n)));
    if (glaive === (part === "glaive")) picked.push(i, i + 1, i + 2);
  }
  const geometry = new BufferGeometry();
  for (const [name, source] of Object.entries(arm.attributes)) {
    const { array, itemSize, normalized } = source as BufferAttribute;
    const copy = new (array.constructor as Float32ArrayConstructor)(picked.length * itemSize);
    picked.forEach((from, to) => copy.set(array.subarray(from * itemSize, (from + 1) * itemSize) as Float32Array, to * itemSize));
    geometry.setAttribute(name, new BufferAttribute(copy, itemSize, normalized));
  }
  parts.set(key, geometry);
  return geometry;
}

/** Góc vai, góc cổ tay quanh trục ngang (radian), thân chúi tới (độ dời theo mỗi đơn vị cao), và độ nhún. */
type Stance = readonly [shoulder: number, wrist: number, stoop: number, height: number];
const REST: Stance = [0.06, 0, 0, 1];
const RAISED: Stance = [-1.05, -0.35, -0.1, 1.03];
const DOWN: Stance = [0.9, 1.68, 0.42, 0.9];

export type BossPose = {
  /** Đao đang ở đâu giữa giơ cao (0) và chạm đất (1), lấy từ `bossSwing`. */
  down: number;
  /** Đang đánh tới mức nào: 0 là chống đao thở, 1 là vung hết sức. */
  fight: number;
  /** Đang gồng mình tung chiêu, 0 tới 1. */
  power: number;
};
export const bossMatrices = { body: new Matrix4(), limb: new Matrix4(), glaive: new Matrix4() };

const root = new Matrix4();
const step = new Matrix4();
const spin = new Quaternion();
const at = new Vector3();
const size = new Vector3();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

/** Xếp thân, tay và đao. Thân nghiêng bằng phép xô chứ không xoay, nên đài đá dưới chân vẫn nằm yên trên đất. */
export function poseBoss(x: number, y: number, z: number, yaw: number, scale: number, pose: BossPose, time: number): void {
  const { down, fight, power } = pose;
  // Cổ tay đi sau vai một nhịp: lưỡi đao quất xuống cuối cùng nên nhìn nặng hơn.
  const late = down ** 1.7;
  const mix = (i: 0 | 1 | 2 | 3) => lerp(REST[i], lerp(RAISED[i], DOWN[i], i === 1 ? late : down), fight);
  const breath = Math.sin(time * 1.6) * (1 - 0.7 * fight);
  const shoulder = mix(0) - power * 0.5 + breath * 0.025;
  const wrist = mix(1);
  const stoop = mix(2) - power * 0.12;
  const height = mix(3) * (1 + 0.014 * breath + power * 0.06);

  root.compose(at.set(x, y, z), spin.setFromAxisAngle(Y, yaw), size.setScalar(scale));
  const { body, limb, glaive } = bossMatrices;
  body.copy(root).multiply(step.makeShear(0, 0, 0, stoop, 0, 0)).multiply(step.makeScale(1, height, 1));
  const tall = SHOULDER.y * height;
  limb.copy(root).multiply(step.compose(at.set(SHOULDER.x, tall, SHOULDER.z + tall * stoop), spin.setFromAxisAngle(X, shoulder), ONE));
  glaive
    .copy(limb)
    .multiply(step.compose(GRIP, spin.setFromAxisAngle(X, wrist), ONE))
    .multiply(step.makeTranslation(-GRIP.x, -GRIP.y, -GRIP.z));
}

let tip: Vector3 | null = null;
/** Chỗ lưỡi đao chạm đất, so với tâm ma đầu chưa xoay, cỡ 1. FX đặt vết nứt ở đây (nhân `bossScale`, xoay theo `yaw`). */
export function bossBlade(): { x: number; y: number; z: number } {
  if (tip) return tip;
  poseBoss(0, 0, 0, 0, 1, { down: 1, fight: 1, power: 0 }, 0);
  const points = bossPart("glaive", "far").getAttribute("position");
  let low = new Vector3(0, Infinity, 0);
  for (let i = 0; i < points.count; i++) {
    const point = new Vector3().fromBufferAttribute(points, i).applyMatrix4(bossMatrices.glaive);
    if (point.y < low.y) low = point;
  }
  return (tip = low);
}
