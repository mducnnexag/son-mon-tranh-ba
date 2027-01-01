import { effect, signal } from "@preact/signals";
import type { SectId } from "@smtb/config";
import { generateTerrain } from "@smtb/sim/shared";
import { WebGLRenderer } from "three";
import { reportDevice } from "../net/session.ts";
import { clock, me, phase, world } from "../state/game.ts";
import { debugLine, scene, settings, showStats, webglFailed } from "../state/ui.ts";
import "./common/labels.css";
import { LabelLayer } from "./common/labels.ts";
import { HomeView } from "./home/home-view.ts";
import { MapView } from "./map/map-view.ts";
import { Stage } from "./stage.ts";

/** Phái đang được ngắm ở màn hình tạo nhân vật. Cảnh nền đổi sang núi của phái đó. */
export const previewSect = signal<SectId | null>(null);

const WIPE_MS = 260;
/** Vào sơn môn chừng này rồi mới chuẩn bị bản đồ, để không giành máy với lúc trang vừa mở. */
const WARM_AFTER_MS = 1_500;
type Name = "intro" | "home" | "map";

/** Gắn cảnh 3D vào canvas. Cảnh tự đọc trạng thái trong `state/`. */
export function mountScenes(canvas: HTMLCanvasElement): void {
  const layer = document.createElement("div");
  canvas.after(layer);
  const labels = new LabelLayer(layer);
  const mist = document.createElement("div");
  mist.className = "w3-mist on";
  layer.append(mist);

  let renderer: WebGLRenderer;
  try {
    // Ném lỗi nếu trình duyệt không có WebGL 2.
    renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (error) {
    console.error(error);
    webglFailed.value = true;
    layer.remove();
    return;
  }
  const stage = new Stage(renderer, labels);
  let loadMs = 0;
  // Bản giả không có máy chủ để gửi tới.
  const mocked = import.meta.env.DEV && new URLSearchParams(location.search).has("mock");

  let map: MapView | null = null;
  let home: HomeView | null = null;
  let intro: HomeView | null = null;
  const buildMap = (): MapView => {
    const info = world.peek()!;
    return (map ??= new MapView(canvas, labels, generateTerrain(info.seed, info.mapSize)));
  };
  const open = (name: Name): void => {
    if (name === "map") {
      stage.show(buildMap());
    } else if (name === "home") {
      home ??= new HomeView(canvas, labels, "play");
      stage.show(home);
      // Màn hình chào không mở lại nữa, trả bộ nhớ của nó.
      intro?.dispose();
      intro = null;
    } else {
      intro ??= new HomeView(canvas, labels, "intro", previewSect);
      stage.show(intro);
    }
  };

  let shown: Name | null = null;
  let wanted: Name = "intro";
  let wiping = false;
  const warmMap = (): void => {
    if (map || !world.peek()) return;
    stage.warm(buildMap()).catch((error: unknown) => console.error(error));
  };
  const unveil = (): void => {
    loadMs ||= Math.round(performance.now());
    mist.classList.remove("on");
    wiping = false;
    follow();
    if (shown === "home" && !map) setTimeout(warmMap, WARM_AFTER_MS);
  };
  /** Đổi cảnh sau một màn sương giấy: phủ kín, đổi, rồi tan ra. */
  const follow = (): void => {
    if (wiping || shown === wanted) return;
    wiping = true;
    const first = shown === null;
    if (shown === "map" && wanted === "home") map?.diveHome(WIPE_MS + 160);
    mist.classList.add("on");
    setTimeout(
      () => {
        const from = shown;
        shown = wanted;
        try {
          open(shown);
        } catch (error) {
          // Lỗi dựng một cảnh không phải lỗi WebGL: giữ cảnh cũ để người chơi còn quay lại được.
          console.error(error);
          unveil();
          return;
        }
        if (shown === "map" && from === "home") map?.riseFromHome(900);
        // Khung hình đầu phải nạp hình và dịch shader, chờ vẽ xong mới tan sương.
        stage.afterFrame(unveil);
      },
      first ? 0 : WIPE_MS,
    );
  };
  effect(() => {
    wanted = phase.value !== "playing" || !world.value || !me.value ? "intro" : scene.value;
    follow();
  });
  effect(() => stage.setQuality(settings.value.quality));
  let measured = mocked;
  effect(() => {
    if (measured || phase.value !== "playing") return;
    measured = true;
    stage.onPace = (fps) => reportDevice(fps, loadMs);
  });

  effect(() => {
    if (!showStats.value) return void (debugLine.value = "");
    const timer = setInterval(() => {
      const { frames, calls, triangles, geometries, textures, level } = stage.takeStats();
      const { x, y } = map?.center ?? me.peek() ?? { x: 0, y: 0 };
      const rtt = clock.rtt === null ? "–" : Math.round(clock.rtt);
      debugLine.value = `ô ${x.toFixed(1)}, ${y.toFixed(1)} · ${frames} fps · ${calls} lượt vẽ · ${triangles} tam giác · ${rtt} ms · mức ${level} · ${geometries} hình · ${textures} ảnh`;
    }, 1000);
    return () => clearInterval(timer);
  });
}
