import { type PerspectiveCamera, Vector3 } from "three";
import { type Box, chooseLabels, spreadLabels } from "./label-layout.ts";

/** Nội dung một nhãn. `kind` chọn kiểu trong `labels.css`. */
export type LabelSpec = {
  id: string;
  kind: "place" | "level" | "army" | "building";
  tone?: string;
  /** Số trong ô tròn phía trước. */
  badge?: string;
  text?: string;
  /** Dòng nhỏ phía trên, ví dụ tên bang. */
  note?: string;
  /** Tiến độ 0–1 và chữ đi kèm. */
  progress?: { share: number; text: string };
  /** Có dấu mũi tên lên. */
  arrow?: boolean;
  priority: number;
  /** Lệch lên trên so với điểm neo, điểm ảnh CSS. */
  lift?: number;
};

type Live = {
  root: HTMLElement;
  note: HTMLElement;
  badge: HTMLElement;
  text: HTMLElement;
  bar: HTMLElement;
  fill: HTMLElement;
  time: HTMLElement;
  key: string;
  progress: string;
  width: number;
  height: number;
  x: number;
  y: number;
  /** Biển tên công trình: cái nào cũng phải thấy, đè nhau thì nhích ngang chừng `aside`. */
  steady: boolean;
  aside: number;
  /** Lần dựng gần nhất có nhãn này. */
  seen: number;
  shown: boolean;
  priority: number;
  used: string;
};

const LAYOUT_EVERY_MS = 180;
const SHOUT_HEIGHT = 28;
const point = new Vector3();

/** Số lần phông chữ tải xong. Nhãn đo lúc chữ còn dùng phông thay thế thì sai bề rộng, phải đo lại. */
let fontLoads = 0;
if (typeof document !== "undefined") document.fonts?.addEventListener("loadingdone", () => fontLoads++);

/** Nhãn HTML nổi trên cảnh: chữ nét ở mọi tỷ lệ điểm ảnh, đủ dấu tiếng Việt, và đọc được bằng trình đọc màn hình. */
export class LabelLayer {
  readonly root: HTMLElement;
  #live = new Map<string, Live>();
  #spare: Live[] = [];
  #turn = 0;
  #laidOutAt = 0;
  #width = 1;
  #height = 1;
  #camera: PerspectiveCamera | null = null;
  #dirty = false;
  #fontLoads = 0;
  #shouts = new Set<{ x: number; y: number; half: number }>();
  limit = 30;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "w3-labels";
    parent.append(this.root);
  }

  set visible(on: boolean) {
    this.root.hidden = !on;
  }

  begin(camera: PerspectiveCamera, width: number, height: number): void {
    this.#turn++;
    this.#camera = camera;
    this.#width = width;
    this.#height = height;
  }

  put(spec: LabelSpec, x: number, y: number, z: number): void {
    point.set(x, y, z).project(this.#camera!);
    if (point.z > 1 || Math.abs(point.x) > 1.15 || Math.abs(point.y) > 1.15) return;
    let label = this.#live.get(spec.id);
    if (!label) {
      label = this.#spare.pop() ?? create();
      this.#live.set(spec.id, label);
      label.shown = false;
      label.root.classList.remove("on");
      this.root.append(label.root);
      this.#dirty = true;
    }
    this.#fill(label, spec);
    label.seen = this.#turn;
    label.priority = spec.priority;
    label.steady = spec.kind === "building";
    label.x = (point.x * 0.5 + 0.5) * this.#width;
    label.y = (0.5 - point.y * 0.5) * this.#height - (spec.lift ?? 0);
  }

  #fill(label: Live, spec: LabelSpec): void {
    const key = `${spec.kind}|${spec.tone ?? ""}|${spec.badge ?? ""}|${spec.text ?? ""}|${spec.note ?? ""}|${spec.arrow ? 1 : 0}|${spec.progress ? 1 : 0}`;
    if (label.key !== key) {
      label.key = key;
      label.root.className = `w3-label ${spec.kind} ${spec.tone ?? ""}${spec.arrow ? " arrow" : ""}${label.shown ? " on" : ""}`;
      label.badge.textContent = spec.badge ?? "";
      label.text.textContent = spec.text ?? "";
      label.note.textContent = spec.note ?? "";
      label.bar.hidden = !spec.progress;
      label.width = 0;
      this.#dirty = true;
    }
    if (spec.progress) {
      const progress = `${Math.round(spec.progress.share * 200)}|${spec.progress.text}`;
      if (label.progress !== progress) {
        label.progress = progress;
        label.fill.style.transform = `scaleX(${spec.progress.share.toFixed(3)})`;
        label.time.textContent = spec.progress.text;
      }
    }
  }

  end(now: number): void {
    for (const [id, label] of this.#live) {
      if (label.seen === this.#turn) continue;
      this.#live.delete(id);
      label.root.remove();
      if (this.#spare.length < 40) this.#spare.push(label);
    }
    if (this.#dirty || now - this.#laidOutAt > LAYOUT_EVERY_MS) this.#layout(now);
    for (const label of this.#live.values()) {
      if (!label.shown) continue;
      const at = `translate(${(label.x + label.aside - label.width / 2).toFixed(1)}px,${(label.y - label.height).toFixed(1)}px)`;
      if (label.used !== at) label.root.style.transform = label.used = at;
    }
  }

  #layout(now: number): void {
    this.#laidOutAt = now;
    this.#dirty = false;
    const list = [...this.#live.values()];
    if (this.#fontLoads !== fontLoads) {
      this.#fontLoads = fontLoads;
      for (const label of [...list, ...this.#spare]) label.width = 0;
    }
    // Đọc hết kích thước trước rồi mới ghi, để trình duyệt chỉ phải tính bố cục một lần.
    for (const label of list) {
      if (label.width > 0) continue;
      label.width = label.root.offsetWidth;
      label.height = label.root.offsetHeight;
    }
    const boxes: Box[] = list.map((l) => ({
      x: l.x - l.width / 2,
      y: l.y - l.height,
      width: l.width,
      height: l.height,
      priority: l.priority,
      shown: l.shown,
    }));
    const steady = boxes.filter((_, i) => list[i]!.steady);
    const aside = spreadLabels(steady);
    list.forEach((label, i) => {
      label.aside = label.steady ? aside[steady.indexOf(boxes[i]!)]! : 0;
      boxes[i]!.x += label.aside;
    });
    const chosen = chooseLabels(boxes, this.limit);
    list.forEach((label, i) => {
      const on = chosen.has(i);
      if (on === label.shown) return;
      label.shown = on;
      label.root.classList.toggle("on", on);
    });
  }

  clear(): void {
    for (const label of this.#live.values()) label.root.remove();
    this.#live.clear();
  }

  /** Chữ bay lên rồi tan, dùng cho tên tuyệt kỹ. */
  shout(text: string, tone: string, x: number, y: number, z: number): void {
    if (!this.#camera) return;
    point.set(x, y, z).project(this.#camera);
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return;
    const element = document.createElement("div");
    element.className = `w3-shout ${tone}`;
    element.textContent = text;
    const at = { x: (point.x * 0.5 + 0.5) * this.#width, y: (0.5 - point.y * 0.5) * this.#height, half: 0 };
    element.addEventListener("animationend", () => {
      element.remove();
      this.#shouts.delete(at);
    });
    this.root.append(element);
    at.half = element.offsetWidth / 2;
    at.x = Math.min(Math.max(at.x, at.half + 6), this.#width - at.half - 6);
    // Hai chiêu tung cùng lúc ở gần nhau thì chữ sau nhích lên trên chữ trước.
    while ([...this.#shouts].some((s) => Math.abs(s.x - at.x) < s.half + at.half && Math.abs(s.y - at.y) < SHOUT_HEIGHT)) at.y -= SHOUT_HEIGHT;
    this.#shouts.add(at);
    element.style.left = `${at.x}px`;
    element.style.top = `${at.y}px`;
  }
}

function create(): Live {
  const root = document.createElement("div");
  const part = (tag: string, parent: HTMLElement = root) => parent.appendChild(document.createElement(tag));
  const note = part("small");
  const badge = part("b");
  const text = part("span");
  const bar = part("i");
  const fill = part("u", bar);
  const time = part("em", bar);
  return { root, note, badge, text, bar, fill, time, key: "", progress: "", width: 0, height: 0, x: 0, y: 0, steady: false, aside: 0, seen: 0, shown: false, priority: 0, used: "" };
}
