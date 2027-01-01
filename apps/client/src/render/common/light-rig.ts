import { Color, DirectionalLight, Fog, HemisphereLight, type Scene, Vector3 } from "three";
import type { Daylight } from "./daylight.ts";
import { flatLight } from "./daylight.ts";
import { shared } from "./materials.ts";

/** Đèn, sương và bóng đổ của một cảnh. */
export class LightRig {
  #sky = new HemisphereLight("#ffffff", "#ffffff", 1);
  #sun = new DirectionalLight("#ffffff", 1);
  #fog = new Fog("#ffffff", 10, 100);
  #reach = 0;
  #right = new Vector3();
  #up = new Vector3();

  constructor(scene: Scene) {
    scene.add(this.#sky, this.#sun, this.#sun.target);
    scene.fog = this.#fog;
    scene.background = new Color();
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.bias = -0.0006;
    this.#sun.shadow.normalBias = 0.03;
    this.#sun.shadow.intensity = 0.72;
  }

  set shadows(on: boolean) {
    this.#sun.castShadow = on;
  }

  /** Trả lại ảnh bóng đổ trong bộ nhớ đồ họa. */
  dispose(): void {
    this.#sun.dispose();
  }

  /** `focus` và `reach`: vùng cần có bóng đổ. */
  apply(scene: Scene, day: Daylight, focus: Vector3, reach: number, fogNear: number, fogFar: number): void {
    this.#sky.color.copy(day.sky);
    this.#sky.groundColor.copy(day.ground);
    this.#sky.intensity = day.skyPower;
    this.#sun.color.copy(day.sun);
    this.#sun.intensity = day.sunPower;
    this.#fog.color.copy(day.haze);
    this.#fog.near = fogNear;
    this.#fog.far = fogFar;
    (scene.background as Color).copy(day.haze);
    shared.uNight.value = day.night;
    shared.uHaze.value.copy(day.haze);
    shared.uSun.value.copy(day.sunDir);
    flatLight(day, shared.uLight.value);

    const sun = this.#sun;
    if (!sun.castShadow) {
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(day.sunDir, 50);
      return;
    }
    // Giữ khung bóng theo nấc và theo lưới điểm ảnh của nó, nếu không mép bóng sẽ nhấp nháy khi kéo bản đồ.
    const step = Math.max(8, 2 ** Math.ceil(Math.log2(reach * 2)) / 2);
    const size = reach > step * 0.75 ? step : step * 0.75;
    if (size !== this.#reach) {
      this.#reach = size;
      const { camera } = sun.shadow;
      camera.left = camera.bottom = -size;
      camera.right = camera.top = size;
      camera.near = 1;
      camera.far = size * 4 + 60;
      camera.updateProjectionMatrix();
    }
    const texel = (size * 2) / sun.shadow.mapSize.x;
    this.#right.set(day.sunDir.z, 0, -day.sunDir.x).normalize();
    this.#up.crossVectors(day.sunDir, this.#right);
    const snap = (axis: Vector3) => {
      const d = focus.dot(axis);
      return Math.round(d / texel) * texel - d;
    };
    sun.target.position.copy(focus).addScaledVector(this.#right, snap(this.#right)).addScaledVector(this.#up, snap(this.#up));
    sun.position.copy(sun.target.position).addScaledVector(day.sunDir, size * 2 + 30);
  }
}
