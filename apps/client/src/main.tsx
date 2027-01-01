import { render } from "preact";
import type { ServerMessage } from "@smtb/protocol";
import { generateTerrain } from "@smtb/sim";
import { ClockSync } from "./net/clock-sync.ts";
import { Connection } from "./net/connection.ts";
import { MapView } from "./render/map-view.ts";
import { clockRunning, debugLine, status, webglFailed, world, worldSeconds } from "./state.ts";
import "./styles.css";
import { Hud } from "./ui/Hud.tsx";

const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const clock = new ClockSync();
let view: MapView | null = null;

function onMessage(message: ServerMessage): void {
  const now = performance.now();
  switch (message.t) {
    case "welcome": {
      clock.reset(message.d.clock, now);
      clockRunning.value = message.d.clock.running;
      const previous = world.value;
      const next = message.d.world;
      if (previous && (previous.seed !== next.seed || previous.mapSize !== next.mapSize)) {
        // Máy chủ đã dựng thế giới khác. Tải lại là cách chắc chắn nhất để bỏ hết dữ liệu cũ.
        location.reload();
        return;
      }
      world.value = next;
      if (!view && !webglFailed.value) openMap(next.seed, next.mapSize);
      break;
    }
    case "pong":
      clock.sample(message.d.clock, message.d.sentAt, now);
      break;
    case "clock":
      clock.reset(message.d, now);
      clockRunning.value = message.d.running;
      break;
    case "error":
      console.warn("máy chủ từ chối:", message.d.code);
      break;
  }
}

function openMap(seed: number, mapSize: number): void {
  const terrain = generateTerrain(seed, mapSize);
  try {
    view = new MapView(canvas, terrain);
  } catch (error) {
    console.error(error);
    webglFailed.value = true;
  }
}

const socketUrl = new URL("/ws", location.href);
socketUrl.protocol = location.protocol === "https:" ? "wss:" : "ws:";
const connection = new Connection(socketUrl.href, {
  onStatus: (next) => {
    status.value = next;
  },
  onMessage,
});

render(<Hud />, document.querySelector("#ui")!);
connection.connect();

// Điện thoại thường ngắt ngầm kết nối của tab bị ẩn, nên kiểm tra ngay khi quay lại.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) connection.check();
});
window.addEventListener("online", () => connection.check());

setInterval(() => {
  const now = clock.now(performance.now());
  worldSeconds.value = now === null ? null : Math.floor(now / 1000);
}, 200);

if (new URLSearchParams(location.search).has("debug")) {
  setInterval(() => {
    if (!view) return;
    const { frames, calls, triangles } = view.takeStats();
    const { x, y } = view.center;
    const rtt = clock.rtt === null ? "–" : Math.round(clock.rtt);
    debugLine.value = `ô ${x.toFixed(1)}, ${y.toFixed(1)} · ${frames} fps · ${calls} lượt vẽ · ${triangles} tam giác · ${rtt} ms`;
  }, 1000);
}
