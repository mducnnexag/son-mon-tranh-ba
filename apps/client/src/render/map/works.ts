import type { MapObject } from "@smtb/protocol";
import { Color, Matrix4, Quaternion, Vector3 } from "three";
import { armies } from "../../state/game.ts";
import { selection } from "../../state/ui.ts";
import { duration } from "../../ui/kit/format.ts";
import { packStyle } from "../common/act.ts";
import type { MixedPool } from "../common/batches.ts";
import { Decal, RELATION_DECAL } from "../common/decals.ts";
import { shared } from "../common/materials.ts";
import { modelSize } from "../common/model-size.ts";
import { hash2, smoothstep } from "../common/noise.ts";
import { HOE, PAPER, RELATION_COLOR, SHADOW } from "../common/palette.ts";
import { builtShare, isExpiring, reachOf } from "./placing.ts";
import { relationOf } from "./relations.ts";
import { Ring, type Rings } from "./rings.ts";
import type { Surface } from "./surface.ts";
import type { Frame } from "./view-frame.ts";

export type Work = Extract<MapObject, { kind: "trap" | "tower" }>;
export const isWork = (o: MapObject): o is Work => o.kind === "trap" || o.kind === "tower";
const NAMES = { trap: "Bẫy", tower: "Tháp canh" } as const;
const WOOD = new Color("#b98a52");
const DUST = new Color("#d9c49a");
const ALARM = new Color("#e0632a");

const at = new Matrix4();
const spot = new Vector3();
const spin = new Quaternion();
const size = new Vector3();
const tilt = new Vector3();
const STILL = packStyle("still", 0);

/** Bẫy và tháp canh: dựng dần trong giàn giáo, vòng phạm vi, lúc sắp hỏng và lúc đang bị phá. */
export class WorkLayer {
  #surface: Surface;
  #figures: MixedPool;
  #rings: Rings;
  #raided = new Set<number>();
  /** Còn thứ đang dựng hoặc đang bị phá trong khung nhìn không. */
  lively = false;

  constructor(surface: Surface, figures: MixedPool, rings: Rings) {
    this.#surface = surface;
    this.#figures = figures;
    this.#rings = rings;
  }

  begin(): void {
    this.lively = false;
    this.#raided.clear();
    for (const army of armies.values()) {
      if (army.state !== "demolish") continue;
      const end = army.path[army.path.length - 1]!;
      this.#raided.add(Math.round(end[1]) * this.#surface.size + Math.round(end[0]));
    }
  }

  draw(o: Work, frame: Frame): void {
    const { decals, icons, labels, particles, detail, now } = frame;
    const relation = relationOf(o.owner, o.guild);
    const tint = RELATION_COLOR[relation];
    const x = o.x + 0.5;
    const z = o.y + 0.5;
    const y = this.#surface.at(x, z);
    const built = builtShare(o.kind, o.readyAt, now);
    const ready = built >= 1;
    const friendly = relation !== "foe";
    const expiring = friendly && ready && isExpiring(o.kind, o.expiresAt, now);
    const chosen = selection.peek();
    const picked = chosen?.kind === "structure" && chosen.id === o.id;
    if (picked || (friendly && detail !== "far")) this.#rings.add(Ring.range, x, y + 0.04, z, reachOf(o.kind), tint, picked ? 1 : o.kind === "tower" ? 0.4 : 0.75);

    if (detail === "far") {
      icons.icon(o.kind, x, y, z, 20);
      if (expiring) icons.icon("hourglass", x, y, z, 16, 11, 9);
      return;
    }

    const raided = this.#raided.has(o.y * this.#surface.size + o.x);
    const seed = hash2(o.x, o.y, 91);
    const time = shared.uTime.value;
    const model = modelSize(o.kind);
    const grow = detail === "mid" ? 1.12 : 1;
    // Lúc dựng thì mọc dần từ dưới lên; bị phá thì run bần bật và nghiêng đi.
    const rise = ready ? 1 : 0.18 + 0.82 * smoothstep(0, 0.96, built);
    const shake = raided ? 1 : 0;
    spin.setFromAxisAngle(tilt.set(Math.sin(time * 21), 0, Math.cos(time * 17)).normalize(), shake * (0.035 + 0.02 * Math.sin(time * 27)));
    at.compose(spot.set(x + shake * Math.sin(time * 43) * 0.015, y - 0.01, z), spin, size.set(grow, grow * rise, grow));
    this.#figures.place(o.kind, "near", at, STILL, 0, 0, 0);
    const wide = Math.max(model.x, model.z);
    if (frame.shade) decals.add(Decal.shadow, x + frame.shade.x * 0.25, y + 0.02, z + frame.shade.z * 0.25, wide * 0.75, SHADOW, o.kind === "tower" ? 0.38 : 0.2);
    decals.add(RELATION_DECAL[relation], x, y + 0.03, z, o.kind === "tower" ? 0.82 : 0.66, tint, 0.9);

    const top = y + model.y * grow;
    if (!ready) {
      this.lively = true;
      if (o.kind === "tower") {
        at.compose(spot.set(x, y, z), spin.identity(), size.set(wide * 1.25, model.y * 0.94, wide * 1.25));
        this.#figures.place("scaffold", "near", at, STILL, 0, 0, 0);
      }
      this.#rings.add(Ring.progress, x, y + 0.06, z, o.kind === "tower" ? 1.05 : 0.86, HOE, 1, built);
      if (Math.random() < frame.dt * 2.4) {
        const a = Math.random() * 6.28;
        particles.puff({ x: x + Math.cos(a) * 0.4, y: y + 0.06, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * 0.25, vy: 0.3, vz: Math.sin(a) * 0.25, size: 0.06, grow: 2.2, drag: 1, life: 1.1, tint: DUST });
      }
      if (Math.random() < frame.dt * 1.2) particles.spark(x + (Math.random() - 0.5) * 0.5, y + Math.random() * model.y * built, z + 0.3, 0.13, PAPER, 0.25);
      if (friendly) labels.put({ id: `o:${o.id}`, kind: "army", text: `${NAMES[o.kind]} · ${duration(Math.max(0, Math.ceil((o.readyAt - now) / 1000)))}`, priority: 5, lift: 6 }, x, top, z);
      return;
    }

    if (raided) {
      this.lively = true;
      // Mỗi nhịp nện một lần: bụi dưới chân, mảnh gỗ văng ra.
      if (Math.random() < frame.dt * 7) {
        const a = Math.random() * 6.28;
        particles.puff({ x: x + Math.cos(a) * 0.35, y: y + 0.1 + Math.random() * 0.5, z: z + Math.sin(a) * 0.35, vx: Math.cos(a) * 0.5, vy: 0.35, vz: Math.sin(a) * 0.5, size: 0.08, grow: 2.4, drag: 1.3, life: 1.3, tint: DUST });
        particles.bit({ x, y: y + 0.4 + Math.random() * model.y * 0.5, z, vx: Math.cos(a) * 1.5, vy: 1.4 + Math.random(), vz: Math.sin(a) * 1.5, size: 0.045, spin: 9, gravity: -4, life: 0.9, tint: WOOD });
      }
      icons.icon("fight", x, top, z, 26, 0, 14 + Math.sin(time * 6) * 2);
      this.#rings.add(Ring.alarm, x, y + 0.05, z, 1.5, ALARM, 0.9);
    } else if (expiring) {
      this.#rings.add(Ring.alarm, x, y + 0.05, z, 1.15, HOE, 0.7);
      icons.icon("hourglass", x, top, z, 22, 0, 12 + Math.sin(time * 2.2 + seed * 6) * 2.5);
    } else if (o.kind === "trap") {
      // Bẫy nằm sát đất, dễ lẫn vào cỏ: treo một dấu nhỏ cho người nhận ra nó.
      icons.icon("trap", x, y + 0.35, z, 18, 0, 6, 0, 0.92);
    }
    if (friendly && o.kind === "tower" && detail === "near") labels.put({ id: `o:${o.id}`, kind: "army", text: NAMES.tower, priority: 2, lift: raided || expiring ? 30 : 4 }, x, top, z);
    if (frame.night > 0.2 && o.kind === "tower") {
      decals.add(Decal.glow, x, y + 0.05, z, 1.7, HOE, 0.4 * frame.night);
      icons.icon("glow", x, top - 0.25, z, 22, 0, 0, 0, 0.5 * frame.night, HOE);
    }
  }
}
