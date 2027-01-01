import { effect } from "@preact/signals";
import { generateTerrain } from "@smtb/sim/shared";
import { clock, world } from "../state/game.ts";
import { debugLine, webglFailed } from "../state/ui.ts";
import { MapView } from "./map-view.ts";

/** Gắn cảnh 3D vào canvas. Cảnh tự đọc trạng thái trong `state/` và tự dựng khi biết thế giới. */
export function mountScenes(canvas: HTMLCanvasElement): void {
  let view: MapView | null = null;
  effect(() => {
    const info = world.value;
    if (!info || view || webglFailed.peek()) return;
    try {
      view = new MapView(canvas, generateTerrain(info.seed, info.mapSize));
    } catch (error) {
      console.error(error);
      webglFailed.value = true;
    }
  });

  if (new URLSearchParams(location.search).has("debug")) {
    setInterval(() => {
      if (!view) return;
      const { frames, calls, triangles } = view.takeStats();
      const { x, y } = view.center;
      const rtt = clock.rtt === null ? "–" : Math.round(clock.rtt);
      debugLine.value = `ô ${x.toFixed(1)}, ${y.toFixed(1)} · ${frames} fps · ${calls} lượt vẽ · ${triangles} tam giác · ${rtt} ms`;
    }, 1000);
  }
}
