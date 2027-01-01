import { Mesh, PCFShadowMap, type ShaderMaterial, type Texture, type WebGLRenderer } from "three";
import type { LabelLayer } from "./common/labels.ts";
import { shared } from "./common/materials.ts";
import { QualityGovernor } from "./common/quality.ts";
import type { SceneView } from "./view.ts";

/** Cảnh đứng yên thì vẽ thưa lại để đỡ tốn pin. Cảnh tự chuyển động trên điện thoại chỉ cần 30 khung hình mỗi giây. */
const IDLE_FRAME_MS = 1000 / 15;
const LIVE_FRAME_MS = 1000 / 30;
/** Giờ của shader quay vòng để số thực 32 bit không mất độ chính xác khi mở trang nhiều giờ. */
const TIME_WRAP = 7_200;
/** Chừng này khung hình vẽ hết tốc độ, tức khoảng vài giây kéo bản đồ, là đủ để biết sức máy. */
const PACE_SAMPLES = 240;

/** Giữ `WebGLRenderer` duy nhất, vòng vẽ, chất lượng và việc đổi cảnh. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly governor: QualityGovernor;
  #view: SceneView | null = null;
  #labels: LabelLayer;
  #mobile = matchMedia("(pointer: coarse)").matches;
  #lastFrameAt = 0;
  #frames = 0;
  #calls = 0;
  #triangles = 0;
  #onFrame: (() => void) | null = null;
  #paces: number[] = [];
  /** Gọi một lần với fps trung vị, chỉ tính lúc vẽ hết tốc độ. */
  onPace: ((fps: number) => void) | null = null;

  constructor(renderer: WebGLRenderer, labels: LabelLayer) {
    const canvas = renderer.domElement;
    this.renderer = renderer;
    this.#labels = labels;
    this.governor = new QualityGovernor(this.#mobile);
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    canvas.addEventListener("webglcontextlost", () => {
      labels.visible = false;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      // Three.js tự nạp lại mọi hình và ảnh từ bộ nhớ của trang, chỉ cần vẽ tiếp.
      labels.visible = true;
      this.#lastFrameAt = 0;
    });
    this.#watchTaps(canvas);
    window.addEventListener("resize", () => this.#resize());
    this.#resize();
    // Trình duyệt tự ngừng gọi vòng này khi tab bị ẩn.
    this.renderer.setAnimationLoop((now) => this.#frame(now));
  }

  get view(): SceneView | null {
    return this.#view;
  }

  show(view: SceneView): void {
    if (this.#view === view) return;
    this.#view?.leave();
    this.#labels.clear();
    this.#view = view;
    view.resize(window.innerWidth, window.innerHeight);
    view.setQuality(this.governor.quality);
    view.enter();
    this.governor.rest();
    this.#lastFrameAt = 0;
  }

  /** Dịch shader và nạp ảnh của cảnh sắp mở khi người chơi còn ở cảnh khác, để lúc đổi cảnh không bị đứng hình. */
  async warm(view: SceneView): Promise<void> {
    // Mỗi việc nặng làm trong một khung hình riêng để cảnh đang hiện không khựng.
    const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 40));
    view.resize(window.innerWidth, window.innerHeight);
    view.setQuality(this.governor.quality);
    await view.rehearse?.(breathe);
    for (const part of [...view.scene.children]) {
      await breathe();
      this.renderer.compile(part, view.camera, view.scene);
    }
    const textures = new Set<Texture>();
    view.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      for (const material of [object.material].flat() as ShaderMaterial[]) {
        for (const { value } of Object.values(material.uniforms ?? {})) if ((value as Texture | null)?.isTexture) textures.add(value);
      }
    });
    for (const texture of textures) {
      await breathe();
      this.renderer.initTexture(texture);
    }
  }

  /** Chạy một lần sau khung hình kế tiếp của cảnh đang hiện. */
  afterFrame(callback: () => void): void {
    this.#onFrame = callback;
  }

  setQuality(setting: "auto" | "low" | "high"): void {
    this.governor.choose(setting);
    this.#applyQuality();
  }

  #applyQuality(): void {
    const { quality } = this.governor;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio));
    this.#labels.limit = this.#mobile ? Math.min(quality.labels, 34) : quality.labels;
    this.#view?.setQuality(quality);
  }

  #resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    shared.uPixel.value.set(2 / width, 2 / height);
    this.renderer.setSize(width, height);
    this.#applyQuality();
    this.#view?.resize(width, height);
  }

  #frame(now: number): void {
    const view = this.#view;
    const { pace } = view ?? { pace: "idle" };
    const gap = pace === "full" ? 0 : pace === "live" && !this.#mobile ? 0 : pace === "live" ? LIVE_FRAME_MS : IDLE_FRAME_MS;
    // Trừ hao 2 ms vì nhịp màn hình không chia hết cho 15 hay 30.
    if (!view || now - this.#lastFrameAt < gap - 2 || this.renderer.getContext().isContextLost()) return;
    const elapsed = now - this.#lastFrameAt;
    const dt = this.#lastFrameAt === 0 ? 0 : Math.min(elapsed, 250) / 1000;
    this.#lastFrameAt = now;
    shared.uTime.value = (shared.uTime.value + dt * (view.timeScale ?? 1)) % TIME_WRAP;
    this.renderer.info.reset();
    view.update(now, dt);
    this.renderer.render(view.scene, view.camera);
    this.#frames++;
    this.#calls = this.renderer.info.render.calls;
    this.#triangles = this.renderer.info.render.triangles;
    if (pace === "full") this.#measure(elapsed);
    if (pace === "idle") this.governor.rest();
    else if (this.governor.sample(elapsed)) this.#applyQuality();
    const callback = this.#onFrame;
    this.#onFrame = null;
    callback?.();
  }

  #measure(elapsed: number): void {
    if (!this.onPace || elapsed > 500) return;
    if (this.#paces.push(elapsed) < PACE_SAMPLES) return;
    const median = this.#paces.sort((a, b) => a - b)[PACE_SAMPLES / 2]!;
    this.onPace(Math.round(1000 / median));
    this.onPace = null;
    this.#paces = [];
  }

  /** Số đo từ lần gọi trước, dùng để đo trên máy thật. */
  takeStats(): { frames: number; calls: number; triangles: number; geometries: number; textures: number; level: number } {
    const frames = this.#frames;
    this.#frames = 0;
    const { geometries, textures } = this.renderer.info.memory;
    return { frames, calls: this.#calls, triangles: this.#triangles, geometries, textures, level: this.governor.level };
  }

  /** Nhận ra cú chạm: một ngón, không kéo đi đâu, nhấc lên nhanh. */
  #watchTaps(canvas: HTMLCanvasElement): void {
    const down = new Map<number, { x: number; y: number; at: number }>();
    let spoiled = false;
    canvas.addEventListener("pointerdown", (event) => {
      if (down.size === 0) spoiled = false;
      down.set(event.pointerId, { x: event.clientX, y: event.clientY, at: event.timeStamp });
      if (down.size > 1 || event.button !== 0) spoiled = true;
    });
    canvas.addEventListener("pointermove", (event) => {
      const start = down.get(event.pointerId);
      const slop = event.pointerType === "mouse" ? 5 : 11;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > slop) spoiled = true;
    });
    const up = (event: PointerEvent) => {
      const start = down.get(event.pointerId);
      down.delete(event.pointerId);
      if (!start || spoiled || event.type !== "pointerup" || event.timeStamp - start.at > 600) return;
      this.#view?.tap(event.clientX, event.clientY);
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
  }
}
