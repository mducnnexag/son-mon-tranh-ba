import { type HeroId, type SectId, TROOPS, type Troops } from "@smtb/config";
import type { GroundDecals } from "../common/decals.ts";
import { Decal } from "../common/decals.ts";
import { packStrike, packStyle, packWalk, type Style } from "../common/act.ts";
import { MixedPool, ModelPool } from "../common/batches.ts";
import { paper } from "../common/materials.ts";
import { clamp, hash2, smoothstep } from "../common/noise.ts";
import { SHADOW } from "../common/palette.ts";
import { personShade } from "../common/simple-shapes.ts";
import { strongholdSlots } from "../../models/index.ts";
import { branchesOf } from "../map/formation.ts";
import { heroStyle } from "../map/hero-style.ts";
import { swing } from "../map/tempo.ts";
import { along, ERRANDS, pathLength, route, type SpotId } from "./paths.ts";

const SCALE = 1.02;
/** Người có nghề giúp việc nhà thì ra tận nơi làm, khi nơi đó đang có việc. */
export const HOME_TRADES: Partial<Record<HeroId, "heal" | "build">> = { a_linh: "heal", moc_dinh: "build" };
export type Workplace = { x: number; y: number; z: number; yaw: number; reach: number };
const WALK_SPEED = 0.55;

type Walker = { model: string; style: Style; phase: number; side: number; speed: number; at: SpotId; path: SpotId[]; length: number; gone: number; wait: number; x: number; y: number; z: number; yaw: number };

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

/** Đứng chếch bên phải cửa, quay mặt vào việc đang làm nhưng vẫn cho người xem thấy nghiêng mặt. */
export function standAt(job: Workplace, out = { x: 0, y: 0, z: 0, yaw: 0 }): { x: number; y: number; z: number; yaw: number } {
  const [c, s] = [Math.cos(job.yaw), Math.sin(job.yaw)];
  const side = job.reach * 0.92;
  const ahead = job.reach * 0.78;
  out.x = job.x + c * side + s * ahead;
  out.y = job.y + 0.02;
  out.z = job.z - s * side + c * ahead;
  out.yaw = job.yaw - 1.9;
  return out;
}

/** Đệ tử luyện võ, đệ tử đi lại giữa các công trình, thợ xây và hiệp khách ở nhà. */
export class HomePeople {
  readonly pool = new ModelPool(paper("march"), { extra: true, shade: personShade });
  readonly figures = new MixedPool(paper("march"), { room: 8 });
  #walkers: Walker[] = [];
  #drill: { model: string; style: Style; x: number; y: number; z: number; yaw: number; phase: number }[] = [];
  #heroes: { id: HeroId; model: string; style: Style; x: number; y: number; z: number; yaw: number; phase: number; strike: number }[] = [];
  /** Chỗ đứng ở nơi làm việc, dùng lại cho đỡ cấp phát. */
  #post = { x: 0, y: 0, z: 0, yaw: 0 };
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
    // Người tập xếp hàng; có Cơ Quan ở nhà thì một cỗ máy đỗ góc sau sân.
    const branches = branchesOf(shown.drill, troops, 0.5).filter((branch) => branch !== "siege");
    this.#drill = drillSlots(branches.length, yardWidth).map((at, i) => ({ model: `troop:${sect}:${branches[i] ?? "guard"}`, style: branches[i] ?? "guard", ...place(at.x, at.z), phase: hash2(i, 3) * 0.035 }));

    if (troops && TROOPS.some((troop) => troop.startsWith("siege") && (troops[troop] ?? 0) > 0)) {
      this.#drill.push({ model: `troop:${sect}:siege`, style: "siege", ...place(yardWidth * 0.3, -yardWidth * 0.36), phase: 0.4 });
    }

    // Chỗ đứng có ba: người biết nghề nhà được giữ chỗ trước, để lúc có việc là thấy họ.
    const staff = [...heroes.slice(0, 3)];
    for (const hero of heroes.slice(3)) if (HOME_TRADES[hero]) staff[staff.findLastIndex((id) => !HOME_TRADES[id])] = hero;
    this.#heroes = staff.map((hero, i) => {
      const spot =
        i === 0
          ? { x: -0.95, y: 5.86, z: -6.35, yaw: 0.15, strike: 0 }
          : i === 1
            ? { ...place(-yardWidth * 0.27, -yardWidth * 0.16), strike: 0.8 }
            : { x: 1.75, y: 5.86, z: -6.5, yaw: -0.3, strike: 0 };
      return { id: hero, model: `hero:${hero}`, style: heroStyle(hero), phase: hash2(i, 4), ...spot };
    });

    // Cỗ máy không leo cầu thang: người đi lại chỉ lấy ba nhánh kia.
    const kinds = branchesOf(shown.stroll, troops, 0.3).filter((branch) => branch !== "siege");
    this.#walkers = Array.from({ length: shown.stroll }, (_, i) => {
      const at = ERRANDS[Math.floor(hash2(i, 11) * ERRANDS.length)]!;
      const walker: Walker = { model: `troop:${sect}:${kinds[i] ?? "guard"}`, style: kinds[i] ?? "guard", phase: hash2(i, 12), side: 0.16 + hash2(i, 13) * 0.22, speed: WALK_SPEED * (0.85 + hash2(i, 14) * 0.35), at, path: [at], length: 0, gone: 0, wait: 0, x: 0, y: 0, z: 0, yaw: 0 };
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

  /** `sites`: công trình đang xây, mỗi nơi có vài người thợ. `clinic`: Dược Lư, khi đang chữa thương. `busy`: đang luyện quân thật. */
  update(time: number, dt: number, night: number, busy: boolean, sites: readonly Workplace[], clinic: Workplace | null, worker: string, decals: GroundDecals | null): void {
    const { pool, figures } = this;
    const shade = (x: number, y: number, z: number, size: number) => decals?.add(Decal.shadow, x, y + 0.03, z, size, SHADOW, 0.34);
    pool.begin();
    figures.begin();
    // Tập một bài chừng mười giây rồi nghỉ; đang luyện quân thì tập liền.
    const beat = busy ? 1 : smoothstep(-0.55, -0.25, Math.sin(time * 0.5));
    const blow = (phase: number) => packStrike(beat, swing((time * 0.9 + phase) % 1));
    const awake = night > 0.7 && !busy ? Math.ceil(this.#drill.length * 0.35) : this.#drill.length;
    for (let i = 0; i < awake; i++) {
      const p = this.#drill[i]!;
      pool.add(p.model, p.x, p.y, p.z, p.yaw, SCALE, packStyle(p.style, p.phase), 0, blow(p.phase));
      shade(p.x, p.y, p.z, 0.2);
    }
    for (const h of this.#heroes) {
      const trade = HOME_TRADES[h.id];
      const job = trade === "build" ? sites[0] : trade === "heal" ? clinic : null;
      const at = job ? standAt(job, this.#post) : h;
      const strike = job ? packStrike(trade === "build" ? 1 : 0.45, swing((time * (trade === "build" ? 1.15 : 0.55)) % 1)) : h.strike > 0 ? blow(0) : 0;
      figures.add(h.model, "near", at.x, at.y, at.z, at.yaw, SCALE, packStyle(h.style, h.phase, true), 0, strike, 0);
      shade(at.x, at.y, at.z, 0.26);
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
      pool.add(w.model, w.x, w.y, w.z, w.yaw, SCALE, packStyle(w.style, w.phase), packWalk(resting ? 0 : 0.8, 0), 0);
      shade(w.x, w.y, w.z, 0.2);
    }
    for (const site of sites) {
      for (let i = 0; i < 3; i++) {
        const side = (i - 1) * site.reach * 0.55;
        const z = site.reach * (i === 1 ? 1.02 : 0.9);
        const [c, s] = [Math.cos(site.yaw), Math.sin(site.yaw)];
        const x = site.x + c * side + s * z;
        const wz = site.z - s * side + c * z;
        pool.add(worker, x, site.y + 0.02, wz, site.yaw + Math.PI + (i - 1) * 0.35, SCALE, packStyle("guard", i * 0.31), 0, packStrike(0.8, swing((time * 0.8 + i * 0.37) % 1)));
        shade(x, site.y, wz, 0.2);
      }
    }
    pool.end();
    figures.end();
  }

  dispose(): void {
    this.pool.dispose();
    this.figures.dispose();
  }
}
