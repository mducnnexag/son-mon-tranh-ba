import { Ground } from "@smtb/sim/shared";
import { Group, Matrix4, Quaternion, Vector3 } from "three";
import { getModel, type ModelId } from "../../models/index.ts";
import { ModelPool } from "../common/batches.ts";
import { paper } from "../common/materials.ts";
import { modelSize } from "../common/model-size.ts";
import { clamp, hash2, noise2 } from "../common/noise.ts";
import { farTree, treeShade, tuft } from "../common/simple-shapes.ts";
import { deck } from "./deck.ts";
import { ARCH_MAX, bridgeSpan, type Surface } from "./surface.ts";
import { inRect, type Rect } from "./view-frame.ts";

/** Cảnh vật chia thành từng cụm nhỏ để chỉ chép phần trong khung nhìn. */
const BUCKET = 8;
const PEAK_GAP = 3;

type Bucket = { trees: Map<string, Float32Array>; rest: Map<string, Float32Array> };
type Draft = Map<string, number[]>;

const matrix = new Matrix4();
const spot = new Vector3();
const spin = new Quaternion();
const scale = new Vector3();
const UP = new Vector3(0, 1, 0);

function put(draft: Draft, id: string, x: number, y: number, z: number, angle: number, sx: number, sy = sx, sz = sx): void {
  matrix.compose(spot.set(x, y, z), spin.setFromAxisAngle(UP, angle), scale.set(sx, sy, sz));
  let list = draft.get(id);
  if (!list) draft.set(id, (list = []));
  list.push(...matrix.elements);
}

/** Xáo thứ tự để khi chỉ vẽ một phần thì cây thưa đều, không mất theo hàng. */
function freeze(draft: Draft): Map<string, Float32Array> {
  const result = new Map<string, Float32Array>();
  for (const [id, list] of draft) {
    const order = Array.from({ length: list.length / 16 }, (_, i) => i).sort((a, b) => hash2(a, 1) - hash2(b, 1));
    const out = new Float32Array(list.length);
    order.forEach((from, to) => {
      for (let k = 0; k < 16; k++) out[to * 16 + k] = list[from * 16 + k]!;
    });
    result.set(id, out);
  }
  return result;
}

/** Cây, đá, đỉnh núi, cổng đèo và cầu. */
export class Scenery {
  readonly group = new Group();
  #surface: Surface;
  #buckets = new Map<number, Bucket>();
  #across: number;
  #taken = new Set<number>();
  #trees: ModelPool;
  #rest: ModelPool;

  constructor(surface: Surface) {
    this.#surface = surface;
    this.#across = Math.ceil(surface.size / BUCKET);
    this.#trees = new ModelPool(paper("sway"), {
      extra: false,
      receive: false,
      // Bóng cây lấy từ bản ít mặt: trên mặt đất không ai đếm được lá. Cây ở xa thì một chóp bốn mặt là đủ.
      shade: (id) => (id.startsWith("far:") ? treeShade() : farTree(id.slice(5))),
      lookup: (id) => (id.startsWith("far:") ? farTree(id.slice(4)) : getModel(id as ModelId)),
    });
    this.#rest = new ModelPool(paper("still"), {
      lookup: (id) => (id === "tuft" ? tuft() : id.startsWith("deck") ? deck(id === "deck:end") : getModel(id as ModelId)),
    });
    this.group.add(this.#trees.group, this.#rest.group);
  }

  /** Các ô đã có sơn môn, mỏ hay trại: không mọc cây ở đó. Trả về `true` nếu cảnh phải dựng lại. */
  occupy(cells: Set<number>): boolean {
    const { size } = this.#surface;
    let changed = false;
    const touch = (cell: number) => {
      const key = Math.floor(Math.floor(cell / size) / BUCKET) * this.#across + Math.floor((cell % size) / BUCKET);
      if (this.#buckets.delete(key)) changed = true;
    };
    for (const cell of cells) if (!this.#taken.has(cell)) touch(cell);
    for (const cell of this.#taken) if (!cells.has(cell)) touch(cell);
    this.#taken = cells;
    return changed;
  }

  /** Chép lại mọi vật trong vùng nhìn. Cây từ hàng `farLine` trở lên phía trên màn hình vẽ bản ít mặt. `share` là phần cây được giữ. */
  show(rect: Rect, farLine: number, tufts: boolean, share: number): void {
    const { x0, z0, x1, z1 } = rect;
    const range = (v: number) => clamp(Math.floor(v / BUCKET), 0, this.#across - 1);
    this.#trees.begin();
    this.#rest.begin();
    for (let by = range(z0); by <= range(z1); by++) {
      const far = (by + 0.5) * BUCKET < farLine;
      for (let bx = range(x0); bx <= range(x1); bx++) {
        if (!inRect(rect, (bx + 0.5) * BUCKET, (by + 0.5) * BUCKET, BUCKET / 2)) continue;
        const key = by * this.#across + bx;
        let bucket = this.#buckets.get(key);
        if (!bucket) this.#buckets.set(key, (bucket = this.#build(bx, by)));
        for (const [kind, list] of bucket.trees) {
          const count = Math.ceil((list.length / 16) * share);
          this.#trees.copy(far ? `far:${kind}` : `tree:${kind}`, list, count);
        }
        for (const [id, list] of bucket.rest) {
          // Bụi cỏ chỉ thấy được khi nhìn gần.
          if (id === "tuft" && !tufts) continue;
          this.#rest.copy(id, list, list.length / 16);
        }
      }
    }
    this.#trees.end();
    this.#rest.end();
  }

  #build(bx: number, by: number): Bucket {
    const { size } = this.#surface;
    const trees: Draft = new Map();
    const rest: Draft = new Map();
    const startX = bx * BUCKET;
    const startY = by * BUCKET;
    for (let y = startY; y < Math.min(size, startY + BUCKET); y++) {
      for (let x = startX; x < Math.min(size, startX + BUCKET); x++) this.#fillCell(x, y, trees, rest);
    }
    const inside = (c: { x: number; y: number }) => Math.floor(c.x / BUCKET) === bx && Math.floor(c.y / BUCKET) === by;
    for (const bridge of this.#surface.bridges) {
      if (!inside(bridge)) continue;
      const turned = bridge.along === "x" ? Math.PI / 2 : 0;
      const wide = Math.min(bridge.width, 3);
      if (bridge.length <= ARCH_MAX) {
        const model = modelSize("bridge");
        put(rest, "bridge", bridge.x, 0, bridge.y, turned, (wide * 0.9) / model.x, 1, bridgeSpan(bridge) / model.z);
        continue;
      }
      for (let i = 0; i < bridge.length; i++) {
        const t = i + 0.5 - bridge.length / 2;
        const [x, z] = bridge.along === "x" ? [bridge.x + t, bridge.y] : [bridge.x, bridge.y + t];
        const end = i === 0 || i === bridge.length - 1;
        put(rest, end ? "deck:end" : "deck", x, 0, z, turned + (i === 0 ? Math.PI : 0), wide / 3, 1, 1);
      }
    }
    for (const pass of this.#surface.passes) {
      if (!inside(pass)) continue;
      const wide = 3.1 / Math.max(0.1, modelSize("gate").x);
      put(rest, "gate", pass.x, this.#surface.at(pass.x, pass.y), pass.y, pass.along === "x" ? Math.PI / 2 : 0, wide);
    }
    return { trees: freeze(trees), rest: freeze(rest) };
  }

  #fillCell(x: number, y: number, trees: Draft, rest: Draft): void {
    const surface = this.#surface;
    const kind = surface.kind(x, y);
    const roll = hash2(x, y, 11);
    const at = (salt: number) => [x + 0.04 + hash2(x, y, salt) * 0.92, y + 0.04 + hash2(x, y, salt + 1) * 0.92] as const;
    const tree = (salt: number, species: string, low: number, high: number) => {
      const [tx, tz] = at(salt);
      const grow = low + hash2(x, y, salt + 2) * (high - low);
      put(trees, species, tx, surface.at(tx, tz) - 0.03, tz, hash2(x, y, salt + 3) * 6.28, grow);
    };

    if (kind === Ground.mountain) {
      this.#fillMountain(x, y, roll, tree, rest);
      return;
    }
    if (kind === Ground.pass || kind === Ground.bridge || kind === Ground.water || this.#taken.has(y * surface.size + x)) return;
    if (kind === Ground.forest) {
      const count = roll < 0.3 ? 1 : roll < 0.85 ? 2 : 3;
      for (let i = 0; i < count; i++) tree(20 + i * 7, this.#species(x, y, i), 0.7, 1.15);
      return;
    }
    const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => surface.kind(x + dx!, y + dy!) === Ground.water);
    if (hash2(x, y, 70) < 0.55) {
      const [tx, tz] = at(71);
      put(rest, "tuft", tx, surface.at(tx, tz) - 0.01, tz, hash2(x, y, 73) * 6.28, 0.8 + hash2(x, y, 74) * 0.7);
    }
    if (roll < (shore ? 0.1 : 0.022)) tree(20, shore ? "bamboo" : this.#species(x, y, 0), 0.75, 1.05);
    else if (roll > 0.984 || (shore && roll > 0.94)) {
      const [rx, rz] = at(50);
      const size = 1 + Math.floor(hash2(x, y, 52) * 3);
      put(rest, `rock:${size}`, rx, surface.at(rx, rz) - 0.03, rz, hash2(x, y, 53) * 6.28, 0.5 + hash2(x, y, 54) * 0.5);
    }
  }

  #fillMountain(x: number, y: number, roll: number, tree: (salt: number, species: string, low: number, high: number) => void, rest: Draft): void {
    const surface = this.#surface;
    let inner = true;
    let soft = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const near = surface.kind(x + dx, y + dy);
        if (near !== Ground.mountain && near !== -1) inner = false;
        if (near === Ground.pass) soft = true;
      }
    }
    for (let d = 2; d <= 3; d++) {
      if ([[d, 0], [-d, 0], [0, d], [0, -d], [d - 1, d - 1], [1 - d, d - 1], [d - 1, 1 - d], [1 - d, 1 - d]].some(([dx, dy]) => surface.kind(x + dx!, y + dy!) === Ground.pass)) soft = true;
    }
    if (inner && !soft && x % PEAK_GAP === 1 && y % PEAK_GAP === 1) {
      const px = x + 0.5 + (hash2(x, y, 60) - 0.5) * 1.3;
      const pz = y + 0.5 + (hash2(x, y, 61) - 0.5) * 1.3;
      const ground = surface.at(px, pz);
      const size = ground > 1.9 ? 3 : ground > 1.35 ? 2 : 1;
      const id = `peak:${size}` as ModelId;
      const wide = (3.3 + size * 0.45 + hash2(x, y, 62) * 0.9) / Math.max(modelSize(id).x, modelSize(id).z);
      const tall = (1.2 + size * 0.75 + hash2(x, y, 64) * 0.9) / modelSize(id).y;
      put(rest, id, px, Math.max(0.4, ground - 0.6), pz, hash2(x, y, 63) * 6.28, wide, tall);
      return;
    }
    if (!inner && roll < 0.5) tree(20, "pine", 0.6, 1);
    else if (inner && roll < 0.14) tree(20, "pine", 0.55, 0.9);
    else if (roll > 0.9) {
      const rx = x + 0.5;
      const rz = y + 0.5;
      put(rest, `rock:${1 + Math.floor(hash2(x, y, 52) * 3)}`, rx, surface.at(rx, rz) - 0.1, rz, hash2(x, y, 53) * 6.28, 0.8 + hash2(x, y, 54) * 0.7);
    }
  }

  /** Mỗi vùng có một loại cây chính, pha ít loại khác. */
  #species(x: number, y: number, i: number): string {
    const zone = noise2(x / 15, y / 15, 21) + (hash2(x, y, 22 + i) - 0.5) * 0.22;
    return zone < 0.27 ? "maple" : zone < 0.56 ? "pine" : zone < 0.76 ? "bamboo" : "plum";
  }
}
