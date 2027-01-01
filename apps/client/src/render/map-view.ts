import type { Terrain } from "@smtb/sim/shared";
import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  TOUCH,
  Vector3,
  WebGLRenderer,
} from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { buildTerrainMesh } from "./terrain-mesh.ts";

const SKY = "#d8d3c3";
const NEAR_DISTANCE = 12;
const FAR_DISTANCE = 90;
/** Góc so với phương thẳng đứng: càng lên cao càng nhìn thẳng xuống. */
const NEAR_TILT = MathUtils.degToRad(52);
const FAR_TILT = MathUtils.degToRad(32);
/** Cảnh đứng yên thì vẽ thưa lại để đỡ tốn pin. */
const IDLE_FRAME_MS = 1000 / 15;
const IDLE_AFTER_MS = 500;

/** Cảnh giang hồ: mặt đất, camera và vòng vẽ. Ném lỗi nếu trình duyệt không có WebGL 2. */
export class MapView {
  #renderer: WebGLRenderer;
  #scene = new Scene();
  #camera = new PerspectiveCamera(40, 1, 1, 400);
  #controls: MapControls;
  #mapSize: number;
  #lastActiveAt = 0;
  #lastFrameAt = 0;
  #frames = 0;

  constructor(canvas: HTMLCanvasElement, terrain: Terrain) {
    this.#mapSize = terrain.size;
    this.#renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });

    this.#scene.background = new Color(SKY);
    this.#scene.fog = new Fog(SKY, 90, 210);
    this.#scene.add(new HemisphereLight("#fff8e8", "#6d6a58", 1.6));
    const sun = new DirectionalLight("#fff1d6", 2.2);
    sun.position.set(-0.6, 1, -0.4);
    this.#scene.add(sun, buildTerrainMesh(terrain));

    const controls = new MapControls(this.#camera, canvas);
    controls.enableRotate = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.zoomSpeed = 1.5;
    controls.minDistance = NEAR_DISTANCE;
    controls.maxDistance = FAR_DISTANCE;
    controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN };
    controls.listenToKeyEvents(window);
    controls.addEventListener("change", () => {
      this.#lastActiveAt = performance.now();
    });
    this.#controls = controls;

    controls.target.set(terrain.size / 2, 0, terrain.size / 2);
    this.#camera.position.copy(controls.target).add(new Vector3(0, 40, 30));

    this.#resize();
    window.addEventListener("resize", () => this.#resize());
    // Trình duyệt tự ngừng gọi vòng này khi tab bị ẩn.
    this.#renderer.setAnimationLoop((now) => this.#frame(now));
  }

  /** Ô bản đồ ở giữa màn hình. */
  get center(): { x: number; y: number } {
    return { x: this.#controls.target.x, y: this.#controls.target.z };
  }

  /** Số đo từ lần gọi trước, dùng để đo trên máy thật. */
  takeStats(): { frames: number; calls: number; triangles: number } {
    const { calls, triangles } = this.#renderer.info.render;
    const frames = this.#frames;
    this.#frames = 0;
    return { frames, calls, triangles };
  }

  #frame(now: number): void {
    this.#fixTilt();
    this.#controls.update();
    this.#keepInsideMap();
    const idle = now - this.#lastActiveAt > IDLE_AFTER_MS;
    // Trừ hao 2 ms vì nhịp màn hình không chia hết cho 15.
    if (idle && now - this.#lastFrameAt < IDLE_FRAME_MS - 2) return;
    this.#lastFrameAt = now;
    this.#frames++;
    this.#renderer.render(this.#scene, this.#camera);
  }

  #fixTilt(): void {
    const distance = this.#camera.position.distanceTo(this.#controls.target);
    const t = MathUtils.clamp(MathUtils.inverseLerp(NEAR_DISTANCE, FAR_DISTANCE, distance), 0, 1);
    const tilt = MathUtils.lerp(NEAR_TILT, FAR_TILT, t);
    this.#controls.minPolarAngle = tilt;
    this.#controls.maxPolarAngle = tilt;
  }

  #keepInsideMap(): void {
    const { target } = this.#controls;
    const dx = MathUtils.clamp(target.x, 0, this.#mapSize) - target.x;
    const dz = MathUtils.clamp(target.z, 0, this.#mapSize) - target.z;
    if (dx === 0 && dz === 0) return;
    target.x += dx;
    target.z += dz;
    this.#camera.position.x += dx;
    this.#camera.position.z += dz;
  }

  #resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    const maxRatio = matchMedia("(pointer: coarse)").matches ? 1.5 : 2;
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxRatio));
    this.#renderer.setSize(width, height);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();
    this.#lastActiveAt = performance.now();
  }
}
