import type { Signal } from "@preact/signals";
import type { SectId } from "@smtb/config";
import { PerspectiveCamera, Scene } from "three";
import type { LabelLayer } from "../common/labels.ts";
import type { Quality } from "../common/quality.ts";
import type { Pace, SceneView } from "../view.ts";

export class HomeView implements SceneView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 1, 420);
  readonly pace: Pace = "idle";
  constructor(_canvas: HTMLCanvasElement, _labels: LabelLayer, _mode: "play" | "intro", _preview?: Signal<SectId | null>) {}
  enter(): void {}
  leave(): void {}
  resize(_w: number, _h: number): void {}
  setQuality(_q: Quality): void {}
  update(_now: number, _dt: number): void {}
  tap(_x: number, _y: number): void {}
  dispose(): void {}
}
