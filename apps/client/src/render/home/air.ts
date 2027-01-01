import type { SectId } from "@smtb/config";
import { BufferAttribute, BufferGeometry, Color, Vector2, Vector3, Vector4 } from "three";
import { QuadBatch } from "../common/batches.ts";
import type { Daylight } from "../common/daylight.ts";
import { inkMaterial } from "../common/materials.ts";
import { hash2 } from "../common/noise.ts";

/** Thứ bay trong gió ở một sơn môn. */
type Mote = {
  /** Nửa bề rộng và nửa bề dài, tính bằng ô. */
  shape: [number, number];
  /** Gập quanh sống lá bao nhiêu, 0 là phẳng. */
  fold: number;
  /** Gió đẩy ngang, rơi xuống, đung đưa, lộn vòng. */
  drift: [number, number, number, number];
  /** Phần bay ngược lên và tự sáng: tàn lửa, mạt đồng. */
  glow: number;
  tints: readonly [Color, Color, Color];
  count: number;
};
type Mood = { haze: Color; high: Color; mote: Mote };

const mood = (haze: string, high: string, mote: Omit<Mote, "tints"> & { tints: [string, string, string] }): Mood => ({
  haze: new Color(haze),
  high: new Color(high),
  mote: { ...mote, tints: mote.tints.map((hex) => new Color(hex)) as [Color, Color, Color] },
});

/** Màu trời và vật bay của từng phái. */
export const MOODS: Record<SectId, Mood> = {
  // Lá ngân hạnh, lá phong.
  thieu_lam: mood("#f0d09a", "#d6a46a", { shape: [0.062, 0.075], fold: 0.35, drift: [0.5, 0.34, 0.5, 1.6], glow: 0, tints: ["#e0a53a", "#c9642f", "#e6c04a"], count: 46 }),
  // Mây lam: gần như không có lá, chỉ có hạt sương nhỏ. Mây do `Mist` vẽ.
  vo_dang: mood("#bfdbe8", "#7fa9c8", { shape: [0.022, 0.022], fold: 0, drift: [0.3, -0.04, 0.3, 0.6], glow: 0, tints: ["#e9f4f8", "#bcd9e6", "#ffffff"], count: 40 }),
  // Cánh sen.
  nga_mi: mood("#f6d2d6", "#cf9dbb", { shape: [0.07, 0.1], fold: 0.7, drift: [0.34, 0.26, 0.75, 1.1], glow: 0, tints: ["#f2a9b8", "#fbdcd8", "#e98ea6"], count: 54 }),
  // Tuyết đầu mùa lẫn vài cánh mai.
  hoa_son: mood("#dbe7ea", "#8fb2cb", { shape: [0.03, 0.03], fold: 0.2, drift: [0.6, 0.4, 0.4, 1.4], glow: 0, tints: ["#ffffff", "#e8f0f2", "#e59aa0"], count: 80 }),
  // Cọng rơm.
  cai_bang: mood("#efe0a2", "#b7b673", { shape: [0.0085, 0.13], fold: 0, drift: [0.95, 0.2, 0.5, 2.2], glow: 0, tints: ["#e3c46a", "#c9a548", "#f0dfa0"], count: 60 }),
  // Lá trúc tím.
  duong_mon: mood("#cfc0e2", "#7a68a2", { shape: [0.024, 0.13], fold: 0.5, drift: [0.5, 0.3, 0.6, 1.7], glow: 0, tints: ["#8a6bb5", "#b79ad8", "#5f7f5a"], count: 54 }),
  // Tàn lửa và cánh hoa đỏ.
  minh_giao: mood("#f3b795", "#c5604c", { shape: [0.05, 0.065], fold: 0.5, drift: [0.45, 0.3, 0.6, 1.8], glow: 0.45, tints: ["#d9553a", "#f0b49c", "#ff9a3c"], count: 60 }),
  // Mạt đồng lấp lánh bay lên từ lò.
  mac_gia: mood("#ecd09a", "#a3866a", { shape: [0.026, 0.03], fold: 0.15, drift: [0.35, 0.24, 0.35, 3.4], glow: 0.7, tints: ["#b9793f", "#8c5a30", "#ffcf7a"], count: 84 }),
};

const MOST = 90;
/** Khối không khí quanh núi mà vật bay quẩn trong đó. */
const BOX = new Vector3(19, 11, 19);

/** Lá gập đôi quanh sống: hai tam giác. */
function leaf(): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([0, -1, 0, 1, -0.15, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0, -1, -0.15, 0]), 3));
  return geometry;
}

/** Lá, hoa, rơm, tàn lửa. Một lượt vẽ, đường bay tính hết trong shader nên không tốn gì mỗi khung hình. */
export class Motes {
  #uniforms = { uShape: { value: new Vector3() }, uDrift: { value: new Vector4() }, uGlowShare: { value: 0 }, uTints: { value: [new Color(), new Color(), new Color()] } };
  #batch: QuadBatch;

  constructor() {
    this.#batch = new QuadBatch(
      leaf(),
      { aSeed: 4 },
      inkMaterial({
        doubleSided: true,
        uniforms: this.#uniforms,
        vertex: `
          attribute vec4 aSeed; uniform vec3 uShape; uniform vec4 uDrift; uniform float uGlowShare; uniform vec3 uTints[3];
          varying vec3 vTint; varying float vLit; varying float vSelf;
          void main() {
            vec3 box = vec3(${BOX.x.toFixed(1)}, ${BOX.y.toFixed(1)}, ${BOX.z.toFixed(1)});
            float self = step(aSeed.w, uGlowShare);
            float pace = 0.7 + 0.6 * fract(aSeed.w * 7.3);
            float t = uTime * pace;
            vec3 go = vec3(uDrift.x, mix(-uDrift.y, abs(uDrift.y) * 1.5, self), uDrift.x * 0.35);
            vec3 at = fract(aSeed.xyz + go * t / box);
            vec3 edge = smoothstep(vec3(0.0), vec3(0.1), at) * smoothstep(vec3(1.0), vec3(0.9), at);
            at = at * box - vec3(box.x * 0.5, 0.6, box.z * 0.5);
            at.xz += uDrift.z * vec2(sin(t * 0.9 + aSeed.x * 40.0), cos(t * 0.7 + aSeed.y * 40.0));
            at.y += uDrift.z * 0.3 * sin(t * 1.6 + aSeed.z * 30.0);
            // Núi cao dần về phía sau: đẩy vật bay lên trên mặt thềm.
            at.y += clamp((6.0 - at.z) * 0.42, 0.0, 5.6);
            float size = edge.x * edge.y * edge.z * (0.75 + 0.5 * fract(aSeed.x * 13.7));
            // Nhìn cả ngọn núi thì vật bay to lên cho còn thấy.
            size *= clamp(distance(cameraPosition, at) / 15.0, 1.0, 2.6);
            vec3 p = vec3(position.x * uShape.x, position.y * uShape.y, abs(position.x) * uShape.x * uShape.z) * size;
            vec3 n = normalize(vec3(-sign(position.x) * uShape.z, 0.0, 1.0));
            float a = uDrift.w * t + aSeed.y * 6.28, b = uDrift.w * 0.61 * t + aSeed.z * 6.28;
            mat3 turn = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)) * mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
            p = turn * p; n = turn * n;
            float pick = fract(aSeed.w * 23.0);
            vTint = self > 0.5 ? uTints[2] : pick < 0.45 ? uTints[0] : pick < 0.85 ? uTints[1] : uTints[2];
            vLit = 0.72 + 0.34 * abs(n.y);
            // Mạt kim loại chỉ loé khi mặt nó hướng đúng phía người xem.
            vSelf = self * (0.35 + 1.1 * pow(abs(n.z), 6.0));
            vec4 mvPosition = viewMatrix * vec4(at + p, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragment: `
          varying vec3 vTint; varying float vLit; varying float vSelf;
          void main() {
            vec4 ink = vec4(vTint * (uLight * vLit + vSelf), 1.0);
            // @out
          }`,
      }),
      MOST,
    );
    this.#batch.begin();
    for (let i = 0; i < MOST; i++) this.#batch.push(hash2(i, 1, 71), hash2(i, 2, 71), hash2(i, 3, 71), hash2(i, 4, 71));
    this.#batch.end();
  }

  get mesh() {
    return this.#batch.mesh;
  }

  /** `share`: phần được vẽ theo sức máy, 0 là tắt. */
  wear(sect: SectId, share: number): void {
    const { shape, fold, drift, glow, tints, count } = MOODS[sect].mote;
    this.#uniforms.uShape.value.set(shape[0], shape[1], fold);
    this.#uniforms.uDrift.value.set(...drift);
    this.#uniforms.uGlowShare.value = glow;
    tints.forEach((tint, i) => this.#uniforms.uTints.value[i]!.copy(tint));
    this.#batch.show(Math.round(count * share));
  }

  dispose(): void {
    this.#batch.dispose();
    this.#batch.mesh.material.dispose();
  }
}

/** Dải mây lam vắt ngang sườn núi của Võ Đang. Một lượt vẽ, chỉ có khi cần. */
export class Mist {
  #batch: QuadBatch;

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.#batch = new QuadBatch(
      geometry,
      { aAt: 4, aSize: 3 },
      inkMaterial({
        layer: "glass",
        uniforms: { uSpan: { value: new Vector2(13, 0.05) } },
        vertex: `
          attribute vec4 aAt; attribute vec3 aSize; uniform vec2 uSpan; varying vec2 vP; varying float vSeed; varying float vEdge;
          void main() {
            float t = fract(aAt.w + uTime * uSpan.y * aSize.z / uSpan.x);
            vec3 at = aAt.xyz + vec3((t * 2.0 - 1.0) * uSpan.x, sin(uTime * 0.3 + aAt.w * 20.0) * 0.15, 0.0);
            vP = position.xy; vSeed = aAt.w; vEdge = smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.8, t);
            vec4 mvPosition = viewMatrix * vec4(at, 1.0);
            mvPosition.xy += position.xy * aSize.xy;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragment: `
          varying vec2 vP; varying float vSeed; varying float vEdge;
          void main() {
            // Mép cuộn kiểu mây giấy: ba lớp sóng lệch nhau, trong đặc ngoài nhạt.
            float wave = 0.12 * sin(vP.x * 7.0 + vSeed * 30.0 + uTime * 0.15) + 0.07 * sin(vP.x * 15.0 - vSeed * 17.0);
            float body = 1.0 - length(vec2(vP.x, (vP.y + wave * 0.6) * 1.25));
            float mask = smoothstep(0.0, 0.5, body) * 0.38 + smoothstep(0.28, 0.34, body + wave * 0.5) * 0.14;
            vec4 ink = vec4(mix(vec3(0.42, 0.62, 0.76), vec3(0.86, 0.94, 0.97), smoothstep(-0.5, 0.6, vP.y)) * uLight, mask * vEdge);
            if (ink.a < 0.004) discard;
            // @out
          }`,
      }),
      12,
    );
    this.#batch.mesh.material.depthWrite = false;
    this.#batch.begin();
    for (let i = 0; i < 12; i++) {
      const back = (i % 4) * 3.4;
      this.#batch.push(0, 0.7 + back * 0.52 + hash2(i, 5, 72) * 0.9, 7.4 - back + hash2(i, 6, 72), hash2(i, 7, 72), 2.1 + hash2(i, 8, 72) * 2.2, 0.34 + hash2(i, 9, 72) * 0.3, 4 + hash2(i, 10, 72) * 5);
    }
    this.#batch.end();
    this.#batch.show(0);
  }

  get mesh() {
    return this.#batch.mesh;
  }

  wear(sect: SectId, share: number): void {
    this.#batch.show(sect === "vo_dang" ? Math.round(12 * share) : 0);
  }

  dispose(): void {
    this.#batch.dispose();
    this.#batch.mesh.material.dispose();
  }
}

/** Màu trời đang chuyển dần sang màu của phái. */
export class SkyMood {
  readonly haze = new Color();
  readonly high = new Color();
  #set = false;

  /** Kéo sương và trời của giờ này về phía màu của phái. Ban đêm thì nhạt đi để vẫn ra đêm. */
  blend(sect: SectId, day: Daylight, dt: number): void {
    const goal = MOODS[sect];
    const step = this.#set ? 1 - Math.exp(-dt * 2.4) : 1;
    this.#set = true;
    this.haze.lerp(goal.haze, step);
    this.high.lerp(goal.high, step);
    day.haze.lerp(this.haze, 0.62 * (1 - 0.78 * day.night));
  }
}
