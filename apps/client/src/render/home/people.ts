import { type HeroId, type SectId, type Troops } from "@smtb/config";
import type { GroundDecals } from "../common/decals.ts";
import { Decal } from "../common/decals.ts";
import { ModelPool } from "../common/batches.ts";
import { paper } from "../common/materials.ts";
import { clamp, hash2, smoothstep } from "../common/noise.ts";
import { SHADOW } from "../common/palette.ts";
import { strongholdSlots } from "../../models/index.ts";
import { branchesOf } from "../map/formation.ts";
import { along, ERRANDS, pathLength, route, type SpotId } from "./paths.ts";

const SCALE = 1.02;
const WALK_SPEED = 0.55;

type Walker = { model: string; phase: number; side: number; speed: number; at: SpotId; path: SpotId[]; length: number; gone: number; wait: number; x: number; y: number; z: number; yaw: number };

/** Số người hiện trong sơn môn theo quân số đang ở nhà. */
export function crowdOf(troops: number): { drill: number; stroll: number } {
  const n = troops <= 0 ? 0 : clamp(Math.round(Math.sqrt(troops) / 5), 2, 24);
  return { drill: clamp(Math.round(n * 0.62), troops > 0 ? 3 : 0, 15), stroll: clamp(2 + Math.round(n * 0.4), 3, 11) };
}

/** Chỗ đứng tập trong sân, so với tâm sân rộng `width`. */
export function drillSlots(count: number, width: number): { x: number; z: number }[] {
  const files = count > 9 ? 5 : count > 4 ? 4 : 3;
  const gap = (width * 0.6) / Math.max(1, files - 1);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / files);
    const inRow = Math.min(files, count - row * files);
    return { x: ((i % files) - (inRow - 1) / 2) * gap, z: width * (0.2 - row * 0.145) };
  });
}

/** Đệ tử luyện võ, đệ tử đi lại giữa các công trình, thợ xây và hiệp khách ở nhà. */
export class HomePeople {
  readonly pool = new ModelPool(paper("march"), { extra: true });
  #walkers: Walker[] = [];
  #drill: { model: string; x: number; y: number; z: number; yaw: number; phase: number }[] = [];
  #heroes: { model: string; x: number; y: number; z: number; yaw: number; phase: number; strike: number }[] = [];
  #key = "";

  /** `trainingScale`: bề rộng sân Diễn Võ Trường lúc này. */
  set(sect: SectId, troops: Troops | undefined, total: number, heroes: readonly HeroId[], yardWidth: number, limit: number): void {
    const { drill, stroll } = crowdOf(total);
    const shown = { drill: Math.min(drill, limit), stroll: Math.min(stroll, limit) };
    const key = `${sect}|${shown.drill}|${shown.stroll}|${heroes.join()}|${yardWidth.toFixed(2)}`;
    if (key === this.#key) return;
    this.#key = key;
    const slot = strongholdSlots.training;
    const [c, s] = [Math.cos(slot.rotation), Math.sin(slot.rotation)];
    const place = (x: number, z: number) => ({ x: slot.x + c * x + s * z, y: slot.y + 0.16, z: slot.z - s * x + c * z, yaw: slot.rotation });
    const branches = branchesOf(shown.drill, troops, 0.5);
    this.#drill = drillSlots(shown.drill, yardWidth).map((at, i) => ({ model: `troop:${sect}:${branches[i]!}`, ...place(at.x, at.z), phase: hash2(i, 3) * 0.035 }));

    this.#heroes = heroes.slice(0, 3).map((hero, i) => {
      const spot =
        i === 0
          ? { x: -0.95, y: 5.86, z: -6.35, yaw: 0.15, strike: 0 }
          : i === 1
            ? { ...place(-yardWidth * 0.27, -yardWidth * 0.16), strike: 0.8 }
            : { x: 1.75, y: 5.86, z: -6.5, yaw: -0.3, strike: 0 };
      return { model: `hero:${hero}`, phase: hash2(i, 4), ...spot };
    });

    const kinds = branchesOf(shown.stroll, troops, 0.3);
    this.#walkers = Array.from({ length: shown.stroll }, (_, i) => {
      const at = ERRANDS[Math.floor(hash2(i, 11) * ERRANDS.length)]!;
      const walker: Walker = { model: `troop:${sect}:${kinds[i]!}`, phase: hash2(i, 12), side: 0.16 + hash2(i, 13) * 0.22, speed: WALK_SPEED * (0.85 + hash2(i, 14) * 0.35), at, path: [at], length: 0, gone: 0, wait: 0, x: 0, y: 0, z: 0, yaw: 0 };
      this.#send(walker);
      // Lúc mở cảnh mọi người đã ở dọc đường chứ không cùng xuất phát.
      walker.gone = walker.length * hash2(i, 15);
      return walker;
    });
  }

  #send(walker: Walker): void {
    let to = walker.at;
    while (to === walker.at) to = ERRANDS[Math.floor(Math.random() * ERRANDS.length)]!;
    walker.path = route(walker.at, to);
    walker.length = pathLength(walker.path);
    walker.gone = 0;
    walker.at = to;
    walker.wait = 1.5 + Math.random() * 4;
  }

  /** `sites`: công trình đang xây, mỗi nơi có vài người thợ. `busy`: đang luyện quân thật. */
  update(time: number, dt: number, night: number, busy: boolean, sites: readonly { x: number; y: number; z: number; yaw: number; reach: number }[], worker: string, decals: GroundDecals | null): void {
    const { pool } = this;
    const shade = (x: number, y: number, z: number, size: number) => decals?.add(Decal.shadow, x, y + 0.03, z, size, SHADOW, 0.34);
    pool.begin();
    // Tập một bài chừng mười giây rồi nghỉ; đang luyện quân thì tập liền.
    const beat = busy ? 1 : smoothstep(-0.55, -0.25, Math.sin(time * 0.5));
    const awake = night > 0.7 && !busy ? Math.ceil(this.#drill.length * 0.35) : this.#drill.length;
    for (let i = 0; i < awake; i++) {
      const p = this.#drill[i]!;
      pool.add(p.model, p.x, p.y, p.z, p.yaw, SCALE, p.phase, 0, beat);
      shade(p.x, p.y, p.z, 0.2);
    }
    for (const h of this.#heroes) {
      pool.add(h.model, h.x, h.y, h.z, h.yaw, SCALE, h.phase, 0, h.strike * beat);
      shade(h.x, h.y, h.z, 0.26);
    }
    const out = Math.ceil(this.#walkers.length * (1 - 0.55 * night));
    for (let i = 0; i < out; i++) {
      const w = this.#walkers[i]!;
      w.gone += dt * w.speed;
      const resting = w.gone >= w.length;
      if (resting) {
        w.wait -= dt;
        if (w.wait <= 0) this.#send(w);
      }
      along(w.path, w.gone, w.side, w);
      pool.add(w.model, w.x, w.y, w.z, w.yaw, SCALE, w.phase, resting ? 0 : 0.8, 0);
      shade(w.x, w.y, w.z, 0.2);
    }
    for (const site of sites) {
      for (let i = 0; i < 3; i++) {
        const side = (i - 1) * site.reach * 0.55;
        const z = site.reach * (i === 1 ? 1.02 : 0.9);
        const [c, s] = [Math.cos(site.yaw), Math.sin(site.yaw)];
        const x = site.x + c * side + s * z;
        const wz = site.z - s * side + c * z;
        pool.add(worker, x, site.y + 0.02, wz, site.yaw + Math.PI + (i - 1) * 0.35, SCALE, i * 0.31, 0, 1);
        shade(x, site.y, wz, 0.2);
      }
    }
    pool.end();
  }

  dispose(): void {
    this.pool.dispose();
  }
}
