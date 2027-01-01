import { BUILDINGS, type BuildingId, type SectId } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { type Box3, Group, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { type ModelId, strongholdSlots } from "../../models/index.ts";
import { MixedPool } from "../common/batches.ts";
import { paper } from "../common/materials.ts";
import { modelBounds, modelSize } from "../common/model-size.ts";
import { clamp } from "../common/noise.ts";
import { HOE, PAPER, SECT_COLOR, SON } from "../common/palette.ts";
import type { Particles } from "../common/particles.ts";
import { sizeOf } from "../map/relations.ts";
import { scaffold } from "./scaffold.ts";
import type { Spotted } from "./pick-building.ts";

type Site = { building: BuildingId; id: ModelId; box: Box3; at: Vector3; turn: number; level: number; scale: number; height: number; busy: boolean; popAt: number; popPower: number; dustAt: number };
const CORNERS = [-1, 1] as const;

/** Lớn dần trong cùng một cỡ để mỗi cấp đều thấy khác. */
const scaleOf = (level: number): number => {
  const from = level >= 8 ? 8 : level >= 4 ? 4 : 1;
  return 0.92 + clamp(level - from, 0, 3) * 0.028;
};

const UP = new Vector3(0, 1, 0);
const spin = new Quaternion();
const size = new Vector3();
const matrix = new Matrix4();

export const buildingModel = (building: BuildingId, sect: SectId, level: number) => `building:${building}:${sect}:${sizeOf(level)}` as const;

/** Tám công trình, giàn giáo và hiệu ứng xây cất. Cả tám vẽ bản nhiều chi tiết trong một lượt, bóng đổ bằng bản nhẹ. */
export class Sites {
  readonly group = new Group();
  readonly list: Site[];
  #pool = this.#newPool();
  #sect: SectId | null = null;
  #frames: Mesh[] = [];

  constructor() {
    this.list = BUILDINGS.map((building) => {
      const slot = strongholdSlots[building];
      const id = buildingModel(building, "thieu_lam", 1);
      return { building, id, box: modelBounds(id), at: new Vector3(slot.x, slot.y, slot.z), turn: slot.rotation, level: 0, scale: 1, height: 1, busy: false, popAt: -1e9, popPower: 0, dustAt: 0 };
    });
  }

  #newPool(): MixedPool {
    const pool = new MixedPool(paper("still"), { room: 16, vertices: 120_000 });
    this.group.add(pool.mesh);
    return pool;
  }

  get(building: BuildingId): Site {
    return this.list.find((s) => s.building === building)!;
  }

  /** Đổi model theo phái và cấp. Model dùng chung nên không hủy ở đây. */
  set(sect: SectId, levels: Record<BuildingId, number>, builds: PlayerView["builds"]): void {
    if (this.#sect && this.#sect !== sect) {
      // Đổi phái thì bỏ hết hình cũ khỏi bộ nhớ đồ họa.
      this.#pool.dispose();
      this.#pool = this.#newPool();
    }
    for (const site of this.list) {
      const level = Math.max(1, levels[site.building]);
      site.busy = builds.some((b) => b.building === site.building);
      if (site.level === level && this.#sect === sect) continue;
      const id = buildingModel(site.building, sect, level);
      site.level = level;
      site.id = id;
      site.box = modelBounds(id);
      site.scale = scaleOf(level);
      site.height = modelSize(id).y * site.scale;
    }
    this.#sect = sect;
  }

  /** Nảy lên như giấy bật: nhẹ khi chạm, mạnh khi vừa xây xong. */
  pop(building: BuildingId, now: number, power: number): void {
    const site = this.get(building);
    site.popAt = now;
    site.popPower = power;
  }

  update(now: number, particles: Particles): void {
    let used = 0;
    this.#pool.begin();
    for (const site of this.list) {
      const t = (now - site.popAt) / 1000;
      const wobble = t < 1.6 ? site.popPower * Math.exp(-4.2 * t) * Math.sin(t * 15) : 0;
      const wide = site.scale * (1 - wobble * 0.5);
      this.#pool.place(site.id, "near", matrix.compose(site.at, spin.setFromAxisAngle(UP, site.turn), size.set(wide, site.scale * (1 + wobble), wide)));
      if (!site.busy) continue;
      const frame = this.#frame(used++);
      const { box } = site;
      const w = (box.max.x - box.min.x) * site.scale;
      const d = (box.max.z - box.min.z) * site.scale;
      const { x, y, z } = site.at;
      frame.position.set(x, y, z);
      frame.rotation.y = site.turn;
      // Giàn ôm phần thân nhà, không cần trùm hết sân và ngọn tháp.
      frame.scale.set(w * 0.86, Math.min(site.height * 0.82, 2.6), d * 0.84);
      if (now > site.dustAt) {
        site.dustAt = now + 240 + Math.random() * 260;
        const side = CORNERS[Math.random() < 0.5 ? 0 : 1]!;
        particles.puff({
          x: x + side * w * 0.42 * Math.random(), y: y + 0.1, z: z + d * (0.3 + Math.random() * 0.15),
          vx: side * 0.35, vy: 0.35 + Math.random() * 0.3, vz: 0.3, size: 0.1 + Math.random() * 0.08, grow: 2.4, drag: 1.2, life: 1.5, tint: PAPER,
        });
        if (Math.random() < 0.35) particles.spark(x + (Math.random() - 0.5) * w * 0.6, y + 0.4 + Math.random() * site.height * 0.4, z + d * 0.36, 0.14, HOE, 0.28);
      }
    }
    this.#pool.end();
    for (let i = used; i < this.#frames.length; i++) this.#frames[i]!.visible = false;
  }

  #frame(i: number): Mesh {
    let mesh = this.#frames[i];
    if (!mesh) {
      mesh = new Mesh(scaffold(), paper("still"));
      mesh.castShadow = true;
      this.#frames.push(mesh);
      this.group.add(mesh);
    }
    mesh.visible = true;
    return mesh;
  }

  /** Pháo giấy khi công trình lên cấp. */
  celebrate(building: BuildingId, now: number, particles: Particles): void {
    const site = this.get(building);
    this.pop(building, now, 0.34);
    const { x, y, z } = site.at;
    const colors = [HOE, SON, PAPER, SECT_COLOR[this.#sect ?? "thieu_lam"]];
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 6.28;
      const push = 0.9 + Math.random() * 2.2;
      particles.bit({
        x, y: y + site.height * 0.55, z, vx: Math.cos(a) * push, vy: 2.6 + Math.random() * 2.2, vz: Math.sin(a) * push,
        size: 0.06 + Math.random() * 0.05, spin: 3 + Math.random() * 7, gravity: -2, drag: 1, life: 2.8, tint: colors[i % 4]!,
      });
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.28;
      particles.puff({ x: x + Math.cos(a) * 1.1, y: y + 0.1, z: z + Math.sin(a) * 1.1, vx: Math.cos(a) * 2, vy: 0.4, vz: Math.sin(a) * 2, size: 0.17, grow: 2, drag: 2, life: 1.2, tint: PAPER });
    }
    for (let i = 0; i < 7; i++) particles.spark(x + (Math.random() - 0.5) * 2, y + site.height * (0.5 + Math.random() * 0.6), z + 0.4, 0.3, HOE, 0.5, i * 0.09);
  }

  /** Khung từng công trình trên màn hình. */
  spotted(project: (x: number, y: number, z: number, out: Vector3) => Vector3, out: Vector3): Spotted[] {
    return this.list.map((site) => {
      const { box, at: p } = site;
      const spot: Spotted = { building: site.building, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, depth: 0 };
      const [c, s] = [Math.cos(site.turn), Math.sin(site.turn)];
      for (const bx of [box.min.x, box.max.x]) {
        for (const by of [box.min.y, box.max.y]) {
          for (const bz of [box.min.z, box.max.z]) {
            project(p.x + (c * bx + s * bz) * site.scale * 0.9, p.y + by * site.scale, p.z + (-s * bx + c * bz) * site.scale * 0.9, out);
            spot.x0 = Math.min(spot.x0, out.x);
            spot.x1 = Math.max(spot.x1, out.x);
            spot.y0 = Math.min(spot.y0, out.y);
            spot.y1 = Math.max(spot.y1, out.y);
            spot.depth += out.z / 8;
          }
        }
      }
      return spot;
    });
  }

  dispose(): void {
    this.#pool.dispose();
    this.group.removeFromParent();
  }
}
