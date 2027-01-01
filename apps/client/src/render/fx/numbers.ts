import { CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter } from "three";
import { quad } from "../common/batches.ts";
import { shared } from "../common/materials.ts";
import { FxPool } from "./pool.ts";
import { numberMaterial } from "./shaders.ts";

const CHARS = "0123456789.+−";
const HEIGHT = 128;
const WIDTH = 2048;
const SMEAR = 640;
const FONT = `400 104px "Yeseva One", "Be Vietnam Pro", serif`;

export type NumberStyle = {
  tint: Color;
  light: Color;
  edge: Color;
  /** Vệt mực lót dưới số của tuyệt kỹ. */
  smear?: Color;
};
export const NUMBER_STYLE = {
  /** Quân mình mất: son trên viền giấy, có dấu trừ. */
  mine: { tint: new Color("#c8301c"), light: new Color("#f0694a"), edge: new Color("#fff4dc") },
  /** Địch mất: giấy vàng trên viền mực. */
  foe: { tint: new Color("#f6c445"), light: new Color("#fffbe6"), edge: new Color("#2a2320") },
  ally: { tint: new Color("#3f74bb"), light: new Color("#86b2e6"), edge: new Color("#f6edd8") },
  other: { tint: new Color("#cdbf9f"), light: new Color("#f6edd8"), edge: new Color("#4a4038") },
  heal: { tint: new Color("#2f9e63"), light: new Color("#8fe0a8"), edge: new Color("#f6fff0") },
} satisfies Record<string, NumberStyle>;

/** Con số bay lên trên cảnh, chữ nét ở mọi khoảng nhìn. Một lượt vẽ. */
export class NumberLayer {
  #pool: FxPool;
  #texture: CanvasTexture;
  #canvas: HTMLCanvasElement;
  #advance = new Float32Array(CHARS.length);
  #left = new Float32Array(CHARS.length);

  constructor(parent: { add(...objects: object[]): unknown }) {
    this.#canvas = document.createElement("canvas");
    this.#canvas.width = WIDTH;
    this.#canvas.height = HEIGHT;
    this.#draw();
    this.#texture = new CanvasTexture(this.#canvas);
    this.#texture.premultiplyAlpha = true;
    this.#texture.minFilter = LinearMipmapLinearFilter;
    this.#texture.magFilter = LinearFilter;
    this.#texture.flipY = false;
    // Phông của game tải sau trang, tải xong thì vẽ lại.
    void document.fonts.load(FONT, CHARS).then(() => {
      this.#draw();
      this.#texture.needsUpdate = true;
    });
    this.#pool = new FxPool(quad(), { aAt: 4, aBox: 4, aRect: 4, aTint: 4, aLight: 4, aEdge: 4, aLife: 4 }, numberMaterial({ value: this.#texture }), 360, 0);
    this.#pool.mesh.renderOrder = 30;
    parent.add(this.#pool.mesh);
  }

  #draw(): void {
    const pen = this.#canvas.getContext("2d")!;
    pen.clearRect(0, 0, WIDTH, HEIGHT);
    pen.font = FONT;
    pen.textBaseline = "alphabetic";
    pen.lineJoin = "round";
    let x = SMEAR + 12;
    for (let i = 0; i < CHARS.length; i++) {
      const char = CHARS[i]!;
      const width = Math.ceil(pen.measureText(char).width);
      this.#advance[i] = width;
      this.#left[i] = x;
      // Kênh lục là viền, kênh đỏ là sắc độ: trên sáng, dưới đậm.
      pen.strokeStyle = "rgb(0,255,0)";
      pen.lineWidth = 19;
      pen.strokeText(char, x, 98);
      const fade = pen.createLinearGradient(0, 24, 0, 98);
      fade.addColorStop(0.3, "rgb(255,0,0)");
      fade.addColorStop(0.62, "rgb(128,0,0)");
      pen.fillStyle = fade;
      pen.fillText(char, x, 98);
      x += width + 26;
    }
    // Vệt cọ lót: nhiều sợi lông bút, hở về cuối.
    let state = 7;
    const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 8) / 0x1000000;
    pen.lineCap = "round";
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      const edge = Math.abs(t - 0.5) * 2;
      const y = 20 + t * 88;
      pen.strokeStyle = `rgb(${Math.round(100 + rand() * 60)},0,0)`;
      pen.lineWidth = 2.4 + rand() * 2.4;
      pen.beginPath();
      pen.moveTo(14 + rand() * 60 * edge + edge * edge * 40, y + 8);
      pen.quadraticCurveTo(SMEAR / 2, y - 9, SMEAR - 12 - rand() * 200 * (0.3 + edge * 0.7), y + 2);
      pen.stroke();
    }
  }

  /**
   * @param size cao của chữ số, điểm ảnh CSS
   * @param kick 0–1: nảy mạnh tới đâu
   * @param drift trôi ngang bao nhiêu điểm ảnh, để hai bên tách ra
   */
  show(text: string, x: number, y: number, z: number, size: number, style: NumberStyle, kick: number, drift: number, delay: number, life: number): void {
    const scale = size / 74;
    let width = 0;
    for (const char of text) width += this.#advance[CHARS.indexOf(char)] ?? 0;
    const birth = shared.uTime.value + delay;
    if (style.smear) {
      const half = (width / 2) * scale + size * 0.75;
      this.#put(x, y, z, 0, size * 0.02, half, size * 0.78, 0, 0, SMEAR / WIDTH, 1, style.smear, style.smear, style.edge, kick, drift, birth, life, size);
    }
    let pen = -width / 2;
    for (const char of text) {
      const i = CHARS.indexOf(char);
      if (i < 0) continue;
      const w = this.#advance[i]!;
      const pad = 12;
      this.#put(x, y, z, (pen + w / 2) * scale, 0, (w / 2 + pad) * scale, 64 * scale, (this.#left[i]! - pad) / WIDTH, 0, (w + pad * 2) / WIDTH, 1, style.tint, style.light, style.edge, kick, drift, birth, life, size);
      pen += w;
    }
  }

  #put(x: number, y: number, z: number, px: number, py: number, hw: number, hh: number, u: number, v: number, w: number, h: number, tint: Color, light: Color, edge: Color, kick: number, drift: number, birth: number, life: number, size: number): void {
    const { data } = this.#pool;
    const o = this.#pool.slot(birth, life);
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = kick;
    data[o + 4] = px;
    data[o + 5] = py;
    data[o + 6] = hw;
    data[o + 7] = hh;
    data[o + 8] = u;
    data[o + 9] = v;
    data[o + 10] = w;
    data[o + 11] = h;
    data[o + 12] = tint.r;
    data[o + 13] = tint.g;
    data[o + 14] = tint.b;
    data[o + 15] = drift;
    data[o + 16] = light.r;
    data[o + 17] = light.g;
    data[o + 18] = light.b;
    data[o + 19] = size;
    data[o + 20] = edge.r;
    data[o + 21] = edge.g;
    data[o + 22] = edge.b;
    data[o + 23] = 1;
    data[o + 24] = birth;
    data[o + 25] = life;
    data[o + 26] = 0.3;
    data[o + 27] = life * 0.35;
  }

  flush(): boolean {
    return this.#pool.flush();
  }
  clear(): void {
    this.#pool.clear();
  }
  dispose(): void {
    this.#pool.dispose();
    this.#texture.dispose();
  }
}

/** Chữ số có chấm ngăn nghìn kiểu Việt. */
export const plainNumber = (value: number): string => String(Math.max(1, Math.round(value))).replace(/\B(?=(\d{3})+$)/g, ".");
