import { CanvasTexture, type Color, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { QuadBatch, quad } from "./batches.ts";
import { inkMaterial } from "./materials.ts";

/** Biểu tượng vẽ sẵn trên một tấm ảnh chung. Dùng khi nhìn từ xa và làm dấu trên đầu vật. */
const ICONS = [
  "place-mine",
  "place-ally",
  "place-foe",
  "army-mine",
  "army-ally",
  "army-foe",
  "pigeon",
  "cart",
  "node-food",
  "node-wood",
  "node-iron",
  "node-silver",
  "camp",
  "boss",
  "post",
  "wanted",
  "shield",
  "flame",
  "fight",
  "glow",
  "trap",
  "tower",
  "ambush",
  "hourglass",
] as const;
export type IconId = (typeof ICONS)[number];

const CELL = 128;
const COLUMNS = 8;
const ROWS = 4;
const INK = "#2a2320";
const PAPER = "#f6edd8";
const GREEN = "#2f7d57";
const BLUE = "#2f5a94";
const RED = "#b8402a";
const GOLD = "#e0a32e";

type Pen = CanvasRenderingContext2D;

/** Tô một hình có viền giấy rồi viền mực, để nổi trên mọi nền. */
function stamp(pen: Pen, path: Path2D, fill: string): void {
  pen.lineJoin = "round";
  pen.strokeStyle = INK;
  pen.lineWidth = 15;
  pen.stroke(path);
  pen.strokeStyle = PAPER;
  pen.lineWidth = 9;
  pen.stroke(path);
  pen.fillStyle = fill;
  pen.fill(path);
}

const poly = (...points: [number, number][]): Path2D => {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
};
const disc = (x: number, y: number, r: number): Path2D => {
  const path = new Path2D();
  path.arc(x, y, r, 0, Math.PI * 2);
  return path;
};

/** Ngôi chùa nhỏ màu giấy ở giữa biểu tượng sơn môn. */
function pagoda(pen: Pen, y = 0): void {
  pen.fillStyle = PAPER;
  pen.fill(poly([-25, -3 + y], [-15, -12 + y], [0, -27 + y], [15, -12 + y], [25, -3 + y]));
  pen.fill(poly([-13, -3 + y], [13, -3 + y], [13, 5 + y], [-13, 5 + y]));
  pen.fill(poly([-31, 15 + y], [-19, 4 + y], [19, 4 + y], [31, 15 + y]));
  pen.fill(poly([-19, 14 + y], [-7, 14 + y], [-7, 27 + y], [-19, 27 + y]));
  pen.fill(poly([19, 14 + y], [7, 14 + y], [7, 27 + y], [19, 27 + y]));
}

const DRAW: Record<IconId, (pen: Pen) => void> = {
  "place-mine": (pen) => {
    stamp(pen, disc(0, 0, 46), GREEN);
    pagoda(pen, 1);
  },
  "place-ally": (pen) => {
    stamp(pen, poly([-42, -40], [42, -40], [42, 10], [0, 48], [-42, 10]), BLUE);
    pagoda(pen, -5);
  },
  "place-foe": (pen) => {
    stamp(pen, poly([0, -50], [50, 0], [0, 50], [-50, 0]), RED);
    pen.scale(0.82, 0.82);
    pagoda(pen, 2);
  },
  // Mũi tên chỉ lên trên, quay theo hướng đi.
  "army-mine": (pen) => stamp(pen, poly([0, -46], [36, 34], [0, 16], [-36, 34]), "#3aa873"),
  "army-ally": (pen) => {
    stamp(pen, poly([0, -46], [34, -6], [16, -6], [16, 36], [-16, 36], [-16, -6], [-34, -6]), "#3d74bd");
  },
  "army-foe": (pen) => {
    stamp(pen, poly([0, -46], [30, 38], [-30, 38]), "#cf4a30");
    pen.fillStyle = PAPER;
    pen.fill(poly([0, -14], [11, 24], [-11, 24]));
  },
  pigeon: (pen) => stamp(pen, poly([0, -40], [8, -14], [46, 2], [12, 8], [10, 34], [0, 26], [-10, 34], [-12, 8], [-46, 2], [-8, -14]), PAPER),
  cart: (pen) => {
    stamp(pen, poly([-36, -26], [36, -26], [36, 14], [-36, 14]), GOLD);
    stamp(pen, disc(-20, 24, 11), "#8a5f3c");
    stamp(pen, disc(20, 24, 11), "#8a5f3c");
  },
  "node-food": (pen) => {
    stamp(pen, disc(0, 0, 40), "#c98a1b");
    pen.strokeStyle = PAPER;
    pen.lineWidth = 6;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(0, 28);
    pen.lineTo(0, -26);
    for (const y of [-16, -2, 12]) {
      pen.moveTo(-17, y - 10);
      pen.quadraticCurveTo(-15, y + 4, 0, y + 7);
      pen.moveTo(17, y - 10);
      pen.quadraticCurveTo(15, y + 4, 0, y + 7);
    }
    pen.stroke();
  },
  "node-wood": (pen) => {
    stamp(pen, disc(0, 0, 40), "#5f7f35");
    pen.fillStyle = PAPER;
    pen.fill(poly([0, -28], [20, 0], [10, 0], [24, 18], [-24, 18], [-10, 0], [-20, 0]));
    pen.fillRect(-4, 16, 8, 12);
  },
  "node-iron": (pen) => {
    stamp(pen, disc(0, 0, 40), "#47607a");
    pen.fillStyle = PAPER;
    pen.fill(poly([-26, 16], [-18, -6], [18, -6], [26, 16]));
    pen.fill(poly([-14, -10], [-8, -24], [12, -24], [17, -10]));
  },
  "node-silver": (pen) => {
    stamp(pen, disc(0, 0, 40), "#7f858f");
    pen.fillStyle = PAPER;
    pen.beginPath();
    pen.ellipse(0, 6, 28, 14, 0, 0, Math.PI * 2);
    pen.fill();
    pen.beginPath();
    pen.ellipse(0, -5, 14, 13, 0, 0, Math.PI * 2);
    pen.fill();
  },
  camp: (pen) => {
    stamp(pen, poly([-40, 32], [0, -40], [40, 32]), "#6f4a34");
    pen.strokeStyle = PAPER;
    pen.lineWidth = 7;
    pen.lineCap = "round";
    pen.beginPath();
    pen.moveTo(-15, -2);
    pen.lineTo(13, 24);
    pen.moveTo(15, -2);
    pen.lineTo(-13, 24);
    pen.stroke();
  },
  boss: (pen) => {
    stamp(pen, poly([-44, -46], [-22, -28], [22, -28], [44, -46], [40, 4], [20, 44], [-20, 44], [-40, 4]), "#7d2016");
    pen.fillStyle = "#ffd060";
    pen.fill(poly([-28, -8], [-6, 2], [-10, 10], [-26, 4]));
    pen.fill(poly([28, -8], [6, 2], [10, 10], [26, 4]));
    pen.fillStyle = PAPER;
    pen.fill(poly([-18, 20], [18, 20], [12, 34], [6, 24], [0, 34], [-6, 24], [-12, 34]));
  },
  post: (pen) => {
    stamp(pen, poly([-38, -8], [0, -40], [38, -8], [30, -8], [30, 36], [-30, 36], [-30, -8]), "#a8701a");
    pen.fillStyle = PAPER;
    pen.fillRect(-11, 6, 22, 30);
  },
  wanted: (pen) => {
    pen.rotate(-0.08);
    stamp(pen, poly([-32, -44], [32, -44], [32, 44], [-32, 44]), "#f0dcae");
    pen.fillStyle = RED;
    pen.font = '700 56px "Be Vietnam Pro", system-ui, sans-serif';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText("!", 0, 4);
  },
  shield: (pen) => stamp(pen, poly([-30, -36], [0, -44], [30, -36], [26, 14], [0, 42], [-26, 14]), "#5fb2a6"),
  flame: (pen) => {
    stamp(pen, poly([0, -48], [26, -8], [20, -14], [32, 18], [14, 42], [-14, 42], [-32, 18], [-14, -4], [-10, -18]), "#e0632a");
    pen.fillStyle = "#ffd060";
    pen.fill(poly([0, -4], [15, 24], [6, 38], [-8, 38], [-15, 22]));
  },
  fight: (pen) => {
    for (const flip of [1, -1]) {
      pen.save();
      pen.scale(flip, 1);
      pen.rotate(0.72);
      stamp(pen, poly([-6, -46], [0, -54], [6, -46], [6, 22], [16, 22], [16, 31], [5, 31], [5, 46], [-5, 46], [-5, 31], [-16, 31], [-16, 22], [-6, 22]), "#e9e4da");
      pen.restore();
    }
  },
  // Hàm kẹp răng cưa há miệng.
  trap: (pen) => {
    const jaw = (flip: number): Path2D => poly([-42, 4 * flip], [-30, -24 * flip], [-20, -6 * flip], [-10, -30 * flip], [0, -8 * flip], [10, -30 * flip], [20, -6 * flip], [30, -24 * flip], [42, 4 * flip]);
    stamp(pen, jaw(1), "#8b8f96");
    pen.save();
    pen.translate(0, 14);
    stamp(pen, poly([-42, 0], [42, 0], [34, 20], [-34, 20]), "#5d4632");
    pen.restore();
  },
  // Tháp canh bốn chân có mái.
  tower: (pen) => {
    stamp(pen, poly([-34, -20], [0, -48], [34, -20], [22, -20], [22, 2], [30, 44], [14, 44], [9, 14], [-9, 14], [-14, 44], [-30, 44], [-22, 2], [-22, -20]), "#a5673f");
    pen.fillStyle = PAPER;
    pen.fillRect(-13, -14, 26, 11);
  },
  // Con mắt sau kẽ lá.
  ambush: (pen) => {
    stamp(pen, poly([-46, 6], [-30, -30], [-12, -18], [0, -46], [12, -18], [30, -30], [46, 6], [26, 34], [-26, 34]), "#4f7a45");
    pen.fillStyle = PAPER;
    pen.beginPath();
    pen.ellipse(0, 7, 25, 14, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = INK;
    pen.beginPath();
    pen.arc(0, 7, 9, 0, Math.PI * 2);
    pen.fill();
  },
  hourglass: (pen) => {
    stamp(pen, poly([-26, -44], [26, -44], [26, -34], [7, 0], [26, 34], [26, 44], [-26, 44], [-26, 34], [-7, 0], [-26, -34]), GOLD);
    pen.fillStyle = PAPER;
    pen.fill(poly([-15, -28], [15, -28], [2, -6], [-2, -6]));
    pen.fill(poly([-15, 32], [0, 14], [15, 32]));
  },
  glow: (pen) => {
    const light = pen.createRadialGradient(0, 0, 0, 0, 0, 62);
    light.addColorStop(0, "rgba(255,255,255,1)");
    light.addColorStop(0.25, "rgba(255,255,255,.5)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = light;
    pen.fillRect(-64, -64, 128, 128);
  },
};

let drawn: CanvasTexture | null = null;
function atlas(): CanvasTexture {
  if (drawn) return drawn;
  const canvas = document.createElement("canvas");
  canvas.width = CELL * COLUMNS;
  canvas.height = CELL * ROWS;
  const pen = canvas.getContext("2d")!;
  ICONS.forEach((id, i) => {
    pen.save();
    pen.translate(((i % COLUMNS) + 0.5) * CELL, (Math.floor(i / COLUMNS) + 0.5) * CELL);
    DRAW[id](pen);
    pen.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.flipY = false;
  return (drawn = texture);
}

const BAR = -1;

/** Biểu tượng và thanh quân, cỡ tính bằng điểm ảnh CSS, luôn nổi trên cảnh. Một lượt vẽ. */
export class Billboards {
  #batch: QuadBatch;

  constructor(parent: { add(...objects: object[]): unknown }, capacity: number) {
    this.#batch = new QuadBatch(
      quad(),
      { aAt: 3, aShift: 2, aSize: 2, aCell: 2, aTint: 4, aFill: 2 },
      inkMaterial({
        layer: "over",
        fog: false,
        uniforms: { uIcons: { value: atlas() } },
        vertex: `
          attribute vec3 aAt; attribute vec2 aShift; attribute vec2 aSize; attribute vec2 aCell; attribute vec4 aTint; attribute vec2 aFill;
          varying vec2 vUv2; varying vec4 vTint; varying vec2 vP; varying vec2 vFill; varying float vCell; varying vec2 vSize;
          void main() {
            vP = position.xy; vTint = aTint; vFill = aFill; vCell = aCell.x; vSize = aSize;
            vec2 cell = vec2(mod(aCell.x, ${COLUMNS}.0), floor(aCell.x / ${COLUMNS}.0));
            vUv2 = (cell + 0.5 + position.xy * vec2(0.5, -0.5)) / vec2(${COLUMNS}.0, ${ROWS}.0);
            float c = cos(aCell.y), s = sin(aCell.y);
            vec2 corner = vec2(c * position.x + s * position.y, -s * position.x + c * position.y) * aSize * 0.5;
            vec4 clip = projectionMatrix * viewMatrix * vec4(aAt, 1.0);
            clip.xy += (corner + aShift) * uPixel * clip.w;
            gl_Position = clip;
          }`,
        fragment: `
          uniform sampler2D uIcons;
          varying vec2 vUv2; varying vec4 vTint; varying vec2 vP; varying vec2 vFill; varying float vCell; varying vec2 vSize;
          void main() {
            vec4 ink;
            if (vCell < -0.5) {
              // Thanh trên: phần quân còn lại. Thanh dưới mảnh hơn: nộ.
              vec2 p = vP * vSize * 0.5;
              vec2 half_ = vSize * 0.5;
              vec2 gap = half_ - abs(p);
              float x = (p.x + half_.x - 1.5) / (vSize.x - 3.0);
              ink = vec4(0.02, 0.016, 0.013, 0.86);
              if (gap.x > 1.5 && gap.y > 1.5) {
                bool lower = p.y < -half_.y + 4.2;
                if (lower) ink = x < vFill.y ? vec4(0.95, 0.52, 0.06, 1.0) : vec4(0.09, 0.06, 0.03, 1.0);
                else if (p.y > -half_.y + 5.2) {
                  ink = x < vFill.x ? vec4(vTint.rgb * (p.y > half_.y - 3.5 ? 1.35 : 1.0), 1.0) : vec4(0.16, 0.13, 0.10, 1.0);
                  if (x < vFill.x && fract(x * 5.0) < 0.03 && x > 0.05) ink.rgb *= 0.5;
                }
              }
              ink.a *= vTint.a;
            } else {
              ink = texture2D(uIcons, vUv2) * vTint;
            }
            if (ink.a < 0.01) discard;
            // @out
          }`,
      }),
      capacity,
    );
    this.#batch.mesh.renderOrder = 20;
    parent.add(this.#batch.mesh);
  }

  begin(): void {
    this.#batch.begin();
  }

  icon(id: IconId, x: number, y: number, z: number, size: number, shiftX = 0, shiftY = 0, angle = 0, alpha = 1, tint?: Color): void {
    this.#batch.push(x, y, z, shiftX, shiftY, size, size, ICONS.indexOf(id), angle, tint?.r ?? 1, tint?.g ?? 1, tint?.b ?? 1, alpha, 0, 0);
  }

  bar(x: number, y: number, z: number, width: number, shiftY: number, tint: Color, left: number, rage: number, alpha = 1): void {
    this.#batch.push(x, y, z, 0, shiftY, width, 12, BAR, 0, tint.r, tint.g, tint.b, alpha, left, rage);
  }

  end(): void {
    this.#batch.end();
  }

  /** Ảnh biểu tượng dùng chung giữa các cảnh nên giữ lại. */
  dispose(): void {
    this.#batch.dispose();
    this.#batch.mesh.material.dispose();
  }
}
