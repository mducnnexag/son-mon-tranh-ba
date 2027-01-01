/**
 * Âm thanh của game, tổng hợp hoàn toàn bằng Web Audio, không tải file nào.
 * Trình duyệt chỉ cho phát tiếng sau khi người chơi chạm màn hình, nên trước đó mọi lời gọi chỉ được ghi nhớ hoặc bỏ qua.
 */
import { SOUND_NAMES, type SoundName } from "./effects.ts";
import { createGraph, type Graph } from "./graph.ts";
import type { MusicMode } from "./music.ts";

export { SOUND_NAMES, type SoundName };
export type { MusicMode } from "./music.ts";

let context: AudioContext | undefined;
let graph: Graph | undefined;
let muted = false;
let wanted: MusicMode | null = null;
let playing: { mode: MusicMode; track: ReturnType<Graph["playMusic"]> } | undefined;

/** Nhạc được xếp trước từng này giây, nhịp kiểm tra lại dày hơn nhiều để không hụt nốt. */
const LOOKAHEAD = 2.5;
const TICK_MS = 700;

/** `volume` 0–1 nhân thêm vào độ lớn sẵn có, `delay` tính bằng giây. */
export function play(name: SoundName, volume = 1, delay = 0): void {
  if (!muted && context?.state === "running") graph!.effect(name, context.currentTime + delay, volume);
}

export function setMusic(mode: MusicMode | null): void {
  wanted = mode;
  syncMusic();
}

export function setMuted(value: boolean): void {
  muted = value;
  graph?.setVolume(value ? 0 : 1);
  syncPower();
}

function syncMusic(): void {
  if (!context || !graph || playing?.mode === (wanted ?? undefined)) return;
  playing?.track.stop();
  playing = wanted ? { mode: wanted, track: graph.playMusic(wanted) } : undefined;
  playing?.track.advance(context.currentTime + LOOKAHEAD);
}

/** Tắt tiếng hoặc ẩn tab thì dừng hẳn bộ xử lý âm thanh cho đỡ pin. Đồng hồ của nó cũng dừng nên nhạc nối lại đúng chỗ. */
function syncPower(): void {
  if (!context) return;
  const run = !muted && document.visibilityState === "visible";
  if (run && context.state !== "running") void context.resume().catch(() => undefined);
  else if (!run && context.state === "running") void context.suspend().catch(() => undefined);
}

const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

function unlock(): void {
  if (!context) {
    context = new AudioContext({ latencyHint: "interactive" });
    graph = createGraph(context);
    if (muted) graph.setVolume(0);
    setInterval(() => {
      if (context?.state === "running") playing?.track.advance(context.currentTime + LOOKAHEAD);
    }, TICK_MS);
    document.addEventListener("visibilitychange", syncPower);
    syncMusic();
    // Dựng dần từng hiệu ứng lúc rảnh, mỗi nhịp một tiếng.
    for (const [i, name] of SOUND_NAMES.entries()) setTimeout(() => graph!.prepare(name), 600 + i * 120);
  }
  syncPower();
  // iOS chỉ nhận lúc nhấc tay, nên nghe tiếp cho tới khi bộ âm thanh chạy thật.
  if (context.state === "running") for (const type of GESTURES) removeEventListener(type, unlock, true);
}

if (typeof AudioContext !== "undefined") for (const type of GESTURES) addEventListener(type, unlock, { capture: true, passive: true });
