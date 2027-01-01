import type { Terrain } from "@smtb/sim/shared";
import { Color } from "three";
import { me, objects, objectsRev, strongholds, strongholdsRev } from "../../state/game.ts";
import { placing, placingAt } from "../../state/ui.ts";
import { packStyle } from "../common/act.ts";
import type { ModelPool } from "../common/batches.ts";
import { clamp } from "../common/noise.ts";
import { HOE } from "../common/palette.ts";
import { hideSlots } from "./formation.ts";
import { placingProblem, type PlacingKind, type PlacingProblem, reachOf, REACH } from "./placing.ts";
import { strongholdRelation } from "./relations.ts";
import { Ring, type Rings } from "./rings.ts";
import type { Surface } from "./surface.ts";

const OK = new Color("#3fae74");
const BAD = new Color("#d0452b");
/** Chạm trong tầm này (ô) quanh bóng mờ là nắm lấy nó, ngoài ra là kéo bản đồ. */
const GRIP = 1.1;
const STILL = packStyle("still", 0);

type Cell = { x: number; y: number };
type Point = { x: number; z: number };

/**
 * Chế độ đặt bẫy, tháp và chọn chỗ nấp. Bóng mờ nằm ở giữa khung nhìn cho tới khi người chơi chạm một ô hoặc nắm bóng mờ kéo đi.
 * Với chuột, ô dưới con trỏ sáng lên để biết bấm vào thì ra sao.
 */
export class Placer {
  #surface: Surface;
  #kind: PlacingKind | null = null;
  #cell: Cell | null = null;
  /** Ô người chơi đã chọn. Chưa chọn thì bóng mờ theo tâm nhìn. */
  #pinned = false;
  #hover: Cell | null = null;
  /** Đang nắm bóng mờ: lệch bao nhiêu giữa ngón tay và tâm ô lúc bắt đầu nắm. */
  #grip: { pointer: number; dx: number; dz: number } | null = null;
  #problems = new Map<number, PlacingProblem | null>();
  #seen = "";

  constructor(surface: Surface) {
    this.#surface = surface;
  }

  get active(): boolean {
    return this.#kind !== null;
  }

  #cellAt(point: Point): Cell {
    const last = this.#surface.size - 1;
    return { x: clamp(Math.floor(point.x), 0, last), y: clamp(Math.floor(point.z), 0, last) };
  }

  /** Ngón tay hoặc chuột nhấn xuống. Trả về `true` khi nắm trúng bóng mờ: lúc đó bản đồ phải đứng yên. */
  grab(pointer: number, point: Point | null): boolean {
    if (!this.#cell || !point || this.#grip) return false;
    const dx = this.#cell.x + 0.5 - point.x;
    const dz = this.#cell.y + 0.5 - point.z;
    // Thân tháp nhô lên phía trên ô nên nắm cao hơn một chút vẫn tính.
    if (Math.abs(dx) > GRIP || dz < -GRIP || dz > GRIP + (this.#kind === "tower" ? 1.3 : 0)) return false;
    this.#grip = { pointer, dx, dz };
    this.#hover = null;
    return true;
  }

  /** Trả về `true` nếu hình cần vẽ lại. */
  move(pointer: number, point: Point | null, mouse: boolean): boolean {
    if (!this.active || !point) return false;
    if (this.#grip?.pointer === pointer) {
      this.#cell = this.#cellAt({ x: point.x + this.#grip.dx, z: point.z + this.#grip.dz });
      this.#pinned = true;
      return true;
    }
    if (!mouse) return false;
    this.#hover = this.#cellAt(point);
    return true;
  }

  release(pointer: number): boolean {
    if (this.#grip?.pointer !== pointer) return false;
    this.#grip = null;
    return true;
  }

  leave(): void {
    this.#hover = null;
  }

  pick(point: Point): void {
    this.#cell = this.#cellAt(point);
    this.#pinned = true;
  }

  #problem(kind: PlacingKind, cell: Cell, terrain: Terrain): PlacingProblem | null {
    const key = cell.y * terrain.size + cell.x;
    let problem = this.#problems.get(key);
    if (problem === undefined) {
      const homes = [...strongholds.values()].map((s) => ({ x: s.x, y: s.y, friendly: strongholdRelation(s) !== "foe" }));
      problem = placingProblem(kind, terrain, cell, homes, objects.values());
      this.#problems.set(key, problem);
    }
    return problem;
  }

  /** `center`: điểm giữa màn hình trên mặt đất. */
  draw(center: Point, ghosts: ModelPool, rings: Rings): void {
    const kind = placing.peek();
    if (kind !== this.#kind) {
      this.#kind = kind;
      this.#pinned = false;
      this.#grip = null;
      this.#hover = null;
    }
    if (!kind) {
      this.#cell = null;
      if (placingAt.peek()) placingAt.value = null;
      return;
    }
    const seen = `${kind}|${strongholdsRev.peek()}|${objectsRev.peek()}`;
    if (seen !== this.#seen) {
      this.#seen = seen;
      this.#problems.clear();
    }
    if (!this.#pinned || !this.#cell) this.#cell = this.#cellAt(center);
    const cell = this.#cell;
    const problem = this.#problem(kind, cell, this.#surface.terrain);
    const told = placingAt.peek();
    if (told?.x !== cell.x || told.y !== cell.y || told.problem !== problem) placingAt.value = { ...cell, problem };

    const tint = problem ? BAD : OK;
    const x = cell.x + 0.5;
    const z = cell.y + 0.5;
    const y = this.#surface.at(x, z);
    rings.add(Ring.range, x, y + 0.06, z, reachOf(kind), tint, 1);
    rings.add(Ring.cell, x, y + 0.08, z, 0.56, tint, 1);
    // Xa nhà quá thì vẽ luôn vùng dựng được quanh sơn môn mình để biết phải kéo về đâu.
    const home = me.peek();
    if (problem === "far" && home) rings.add(Ring.range, home.x + 0.5, 0.3, home.y + 0.5, REACH, HOE, 0.55);
    if (this.#hover && (this.#hover.x !== cell.x || this.#hover.y !== cell.y)) {
      const at = this.#hover;
      rings.add(Ring.cell, at.x + 0.5, this.#surface.at(at.x + 0.5, at.y + 0.5) + 0.07, at.y + 0.5, 0.52, this.#problem(kind, at, this.#surface.terrain) ? BAD : OK, 0.5);
    }
    const lift = this.#grip ? 0.16 : 0;
    if (kind !== "ambush") {
      ghosts.add(kind, x, y + lift, z, 0, 1, STILL, 0, 0);
      return;
    }
    const sect = home?.sect ?? "duong_mon";
    for (const [i, slot] of hideSlots(7).entries()) {
      const [px, pz] = [x + slot.side, z + slot.ahead];
      ghosts.add(`troop:${sect}:ranged`, px, this.#surface.at(px, pz) + lift, pz, i * 0.9, 0.94, packStyle("ranged", i * 0.37), 0, 0);
    }
  }
}
