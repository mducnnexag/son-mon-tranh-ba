import { Color, Group, Matrix4, Mesh, type PerspectiveCamera, Vector3 } from "three";
import { ModelPool, quad } from "../common/batches.ts";
import type { Daylight } from "../common/daylight.ts";
import { cloudMaterial, inkMaterial, paper, shared } from "../common/materials.ts";
import { hash2, smoothstep } from "../common/noise.ts";
import { cloudGeometry } from "../map/cloud-sea.ts";

const DISC_DAY = new Color("#d4553a");
const DISC_NIGHT = new Color("#f4ecd2");
/** Mặt trời ló ra giữa hai ngọn núi bên trái Chính Điện. */
const DISC_SIDE = -0.05;
const DEEP_DAY = new Color("#a3b8ab");
const DEEP_NIGHT = new Color("#22315a");

/** Nền tranh sau ngọn núi: trời chuyển màu, mặt trời son hoặc trăng, và sao ban đêm. Một hình phủ kín khung. */
class Sky {
  readonly mesh: Mesh;
  #uniforms = {
    uUnproject: { value: new Matrix4() },
    uHaze: { value: new Color() },
    uHigh: { value: new Color() },
    uLow: { value: new Color() },
    uDisc: { value: new Vector3(0, 0, -1) },
    uDiscTint: { value: new Color() },
    /** Ranh giới giữa vực mây bên dưới và trời, tính theo độ dốc của tia nhìn. */
    uLevel: { value: 0 },
  };

  constructor() {
    const material = inkMaterial({
      fog: false,
      uniforms: this.#uniforms,
      vertex: `
        uniform mat4 uUnproject; varying vec3 vDir;
        void main() {
          vec4 far = uUnproject * vec4(position.xy, 1.0, 1.0);
          vDir = far.xyz / far.w - cameraPosition;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragment: `
        uniform vec3 uHaze, uHigh, uLow, uDisc, uDiscTint; uniform float uLevel; varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float around = atan(d.x, -d.z);
          vec3 color = mix(uLow, uHaze, smoothstep(uLevel - 0.34, uLevel, d.y));
          color = mix(color, uHigh, smoothstep(uLevel + 0.1, uLevel + 0.6, d.y));
          float near = acos(clamp(dot(d, uDisc), -1.0, 1.0));
          float soft = fwidth(near) + 0.0005;
          color = mix(color, uDiscTint, 0.28 * (1.0 - smoothstep(0.05, 0.26, near)));
          color = mix(color, uDiscTint, 0.92 * (1.0 - smoothstep(0.062 - soft, 0.062 + soft, near)));
          // Vệt mây ngang kiểu tranh khắc gỗ cắt qua mặt trời.
          float wave = d.y * 46.0 + sin(around * 5.0 + uTime * 0.02) * 1.3 + sin(around * 13.0) * 0.35;
          float streak = smoothstep(0.84, 0.9, sin(wave)) * smoothstep(0.1, 0.6, sin(around * 3.1 + floor(wave / 6.283) * 2.1 + uTime * 0.012));
          color = mix(color, mix(uHaze, vec3(1.0), 0.3), streak * 0.5 * smoothstep(uLevel - 0.05, uLevel + 0.1, d.y));
          vec2 cell = vec2(around, d.y) * 38.0;
          vec2 inCell = fract(cell) - 0.5;
          float star = step(0.9, hash(floor(cell))) * smoothstep(0.055, 0.015, length(inCell));
          color += vec3(0.85, 0.85, 0.7) * star * uNight * smoothstep(uLevel, uLevel + 0.2, d.y) * (0.6 + 0.4 * sin(uTime * 2.0 + cell.x));
          vec4 ink = vec4(color, 1.0);
          // @out
        }`,
    });
    material.depthTest = material.depthWrite = false;
    this.mesh = new Mesh(quad(), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  /** `height`: mặt trời nằm trên hay dưới đường nhìn ngang, radian. */
  update(camera: PerspectiveCamera, day: Daylight, height: number, high: Color): void {
    const u = this.#uniforms;
    u.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    u.uLevel.value = height - 0.06;
    u.uHaze.value.copy(day.haze);
    const own = 1 - 0.8 * day.night;
    u.uHigh.value.copy(day.haze).lerp(day.sky, 0.55).multiplyScalar(0.94).lerp(high, 0.6 * own);
    u.uLow.value.lerpColors(DEEP_DAY, DEEP_NIGHT, day.night).lerp(high, 0.34 * own).lerp(day.haze, 0.38);
    // Chân mây tan vào đúng màu vực sâu này.
    shared.uHaze.value.copy(u.uLow.value);
    u.uDisc.value.set(Math.sin(DISC_SIDE) * Math.cos(height), Math.sin(height), -Math.cos(DISC_SIDE) * Math.cos(height));
    u.uDiscTint.value.lerpColors(DISC_DAY, DISC_NIGHT, day.night);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as ReturnType<typeof inkMaterial>).dispose();
  }
}

type Cloud = { angle: number; radius: number; y: number; size: number; speed: number; kind: string; phase: number };
type Drifter = { y: number; z: number; size: number; speed: number; start: number; kind: string };

/** Mọi thứ quanh ngọn núi của mình: trời, biển mây, núi xa, mây trôi ngang và đàn chim. */
export class Backdrop {
  readonly group = new Group();
  #sky = new Sky();
  #shapes = [cloudGeometry(1), cloudGeometry(2)];
  #clouds = new ModelPool(cloudMaterial(), { cast: false, receive: false, lookup: (id) => this.#shapes[Number(id)]! });
  #peaks = new ModelPool(paper("still"), { cast: false, receive: false });
  #birds = new ModelPool(paper("fly"), { extra: true, cast: false, receive: false });
  #sea: Cloud[] = [];
  #drift: Drifter[] = [];

  constructor() {
    this.group.add(this.#sky.mesh, this.#clouds.group, this.#peaks.group, this.#birds.group);
    for (let ring = 0; ring < 4; ring++) {
      const count = [15, 15, 15, 15][ring]!;
      for (let i = 0; i < count; i++) {
        const r = (salt: number) => hash2(i, ring, salt);
        this.#sea.push({
          angle: ((i + r(1) * 0.7) / count) * Math.PI * 2,
          radius: [8.8, 13, 19, 28][ring]! + r(2) * 3,
          y: -1.3 - ring * 0.5 - r(3) * 0.6,
          size: [3.4, 5, 7.5, 11][ring]! * (0.8 + r(4) * 0.5),
          speed: (0.006 + r(5) * 0.008) * (ring % 2 ? -1 : 1),
          kind: String(i % 2),
          phase: r(6) * 6.28,
        });
      }
    }
    for (let i = 0; i < 7; i++) {
      this.#drift.push({ y: 3.2 + i * 1.45, z: i % 2 ? -12.5 - i * 0.4 : 1.5 - i * 1.4, size: 1 + hash2(i, 31) * 0.9, speed: 0.1 + hash2(i, 32) * 0.1, start: hash2(i, 33), kind: String(i % 2) });
    }
    this.#peaks.begin();
    for (let i = 0; i < 17; i++) {
      const angle = Math.PI + ((i / 16) * 2 - 1) * 1.75;
      const out = 31 + hash2(i, 51) * 26;
      const size = 2.4 + hash2(i, 52) * 2.2 + out * 0.03;
      this.#peaks.add(i % 3 ? "peak:3" : "peak:2", Math.sin(angle) * out, -5, Math.cos(angle) * out, hash2(i, 53) * 6.28, size, 1, 1, 1, 1 + hash2(i, 54) * 0.35);
    }
    this.#peaks.end();
  }

  /** `high`: màu đỉnh trời của phái. */
  update(time: number, camera: PerspectiveCamera, day: Daylight, discHeight: number, high: Color): void {
    this.#sky.update(camera, day, discHeight, high);
    this.#clouds.begin();
    for (const c of this.#sea) {
      const angle = c.angle + time * c.speed;
      this.#clouds.add(c.kind, Math.sin(angle) * c.radius, c.y + Math.sin(time * 0.25 + c.phase) * 0.16, Math.cos(angle) * c.radius * 1.28, angle, c.size);
    }
    for (const d of this.#drift) {
      const t = (d.start + (time * d.speed) / 34) % 1;
      const x = t * 34 - 17;
      // Mây bay trước mặt nhà thì tan dần ở giữa để không che công trình.
      const clear = d.z < -11 ? 1 : smoothstep(6.4, 9.5, Math.abs(x));
      const size = d.size * clear * smoothstep(0, 0.12, t) * smoothstep(1, 0.88, t);
      if (size > 0.05) this.#clouds.add(d.kind, x, d.y, d.z, 0.1, size);
    }
    this.#clouds.end();

    this.#birds.begin();
    const show = 1 - smoothstep(0.3, 0.8, day.night);
    if (show > 0.02) {
      for (let i = 0; i < 7; i++) {
        const wing = i === 0 ? 0 : Math.ceil(i / 2);
        const lag = wing * 0.085;
        const a = time * 0.16 - lag;
        const out = 8.5 + (i % 2 ? 1 : -1) * wing * 0.55;
        this.#birds.add("pigeon", Math.sin(a) * out, 10.6 + Math.sin(time * 0.4 + i) * 0.35, -5 + Math.cos(a) * out * 0.75, a + Math.PI / 2, 0.85 * show, hash2(i, 61), 0, 0);
      }
    }
    this.#birds.end();
  }

  dispose(): void {
    this.#sky.dispose();
    for (const pool of [this.#clouds, this.#peaks, this.#birds]) pool.dispose();
    for (const shape of this.#shapes) shape.dispose();
  }
}
