import { type ActiveSkill, type HeroId, heroes } from "@smtb/config";
import { heroes as names } from "@smtb/text";
import { Color } from "three";
import { QuadBatch } from "../common/batches.ts";
import { Decal } from "../common/decals.ts";
import { inkMaterial, shared } from "../common/materials.ts";
import { hash2, lerp, smoothstep } from "../common/noise.ts";
import { PAPER } from "../common/palette.ts";
import { shard } from "../common/particles.ts";
import type { Frame } from "./view-frame.ts";

type Spot = { x: number; y: number; z: number };
type Kind = ActiveSkill["kind"];
type Cast = { kind: Kind; from: string; targets: string[]; at: number; last: Spot; lastTargets: Spot[]; seed: number };

const GOLD = new Color("#ffc94d");
const STEEL = new Color("#dff1ff");
const BLOOD = new Color("#e02a1c");
const DUST = new Color("#dcc598");
/** Hiệu ứng chính kéo dài bao lâu, tính bằng giây. */
const LASTS: Record<Kind, number> = { guard: 5, sweep: 1.5, frontal: 1.5, lifesteal: 4.2 };
const MAX_CASTS = 12;

/** Hiệu ứng tuyệt kỹ. Mọi kiếm khí, trụ vàng và dải máu là các mảnh thoi trong một lượt vẽ. */
export class SkillLayer {
  #casts: Cast[] = [];
  #shards: QuadBatch;

  constructor(parent: { add(...objects: object[]): unknown }) {
    this.#shards = new QuadBatch(
      shard(),
      { aAt: 3, aDir: 3, aSize: 3, aTint: 4 },
      inkMaterial({
        layer: "glass",
        fog: false,
        vertex: `
          attribute vec3 aAt; attribute vec3 aDir; attribute vec3 aSize; attribute vec4 aTint;
          varying vec4 vTint; varying float vShine;
          void main() {
            vec3 f = normalize(aDir);
            vec3 r = normalize(abs(f.y) > 0.95 ? cross(vec3(0.0, 0.0, 1.0), f) : cross(vec3(0.0, 1.0, 0.0), f));
            vec3 u = cross(f, r);
            vec3 p = position * aSize;
            vTint = aTint;
            vShine = 0.75 + 0.5 * abs(normal.x) + 0.35 * max(0.0, normal.y);
            gl_Position = projectionMatrix * viewMatrix * vec4(aAt + r * p.x + u * p.y + f * p.z, 1.0);
          }`,
        fragment: `
          varying vec4 vTint; varying float vShine;
          void main() {
            vec4 ink = vec4(vTint.rgb * vShine, vTint.a);
            // @out
          }`,
      }),
      320,
    );
    this.#shards.mesh.renderOrder = 6;
    parent.add(this.#shards.mesh);
  }

  get active(): boolean {
    return this.#casts.length > 0;
  }

  cast(unit: string, hero: HeroId, targets: string[], frame: Frame, locate: (id: string) => Spot | null, tone: string): void {
    const skill = heroes[hero].active;
    const from = locate(unit);
    if (!skill || !from) return;
    if (this.#casts.length >= MAX_CASTS) this.#casts.shift();
    const now = shared.uTime.value;
    const cast: Cast = {
      kind: skill.kind,
      from: unit,
      targets,
      at: now,
      last: { x: from.x, y: from.y, z: from.z },
      lastTargets: targets.map(locate).filter((t) => t !== null).map(({ x, y, z }) => ({ x, y, z })),
      seed: Math.floor(now * 1000) % 9973,
    };
    this.#casts.push(cast);
    if (frame.detail !== "far") frame.labels.shout(names[hero].skill, tone, from.x, from.y + 1.5, from.z);
    this.#burst(cast, frame);
  }

  /** Hạt bụi và tia lửa chỉ cần ghi một lần lúc tung chiêu. */
  #burst(cast: Cast, { particles }: Frame): void {
    const { last, lastTargets, kind } = cast;
    if (kind === "sweep") {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        particles.puff({ x: last.x + Math.cos(a) * 1.4, y: last.y + 0.08, z: last.z + Math.sin(a) * 1.4, vx: Math.cos(a) * 3, vy: 0.5, vz: Math.sin(a) * 3, size: 0.16, grow: 2.2, drag: 2.4, life: 1, tint: DUST, delay: (i / 26) * 0.5 });
      }
    } else if (kind === "frontal") {
      for (const target of lastTargets) {
        for (let i = 0; i < 10; i++) {
          const delay = 0.5 + i * 0.06;
          particles.spark(target.x + (Math.random() - 0.5) * 1.2, target.y + 0.2 + Math.random() * 0.6, target.z + (Math.random() - 0.5) * 1.2, 0.3, STEEL, 0.3, delay);
          particles.bit({ x: target.x, y: target.y + 0.4, z: target.z, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, size: 0.07, spin: 8, gravity: -3, life: 1.4, tint: PAPER, delay });
        }
      }
    } else if (kind === "guard") {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        particles.puff({ x: last.x + Math.cos(a) * 1.3, y: last.y + 0.05, z: last.z + Math.sin(a) * 1.3, vx: Math.cos(a) * 0.6, vy: 0.4, vz: Math.sin(a) * 0.6, size: 0.13, grow: 2, life: 0.9, tint: DUST });
      }
    }
  }

  update(frame: Frame, locate: (id: string) => Spot | null): void {
    const now = shared.uTime.value;
    this.#casts = this.#casts.filter((cast) => now - cast.at < LASTS[cast.kind] && now >= cast.at);
    this.#shards.begin();
    for (const cast of this.#casts) {
      const spot = locate(cast.from);
      if (spot) Object.assign(cast.last, { x: spot.x, y: spot.y, z: spot.z });
      cast.targets.forEach((id, i) => {
        const at = locate(id);
        if (at) cast.lastTargets[i] = { x: at.x, y: at.y, z: at.z };
      });
      const age = now - cast.at;
      const fade = smoothstep(0, 0.2, age) * (1 - smoothstep(LASTS[cast.kind] - 0.6, LASTS[cast.kind], age));
      this.#draw(cast, age, fade, frame);
    }
    this.#shards.end();
  }

  #piece(x: number, y: number, z: number, dx: number, dy: number, dz: number, wide: number, thick: number, long: number, tint: Color, alpha: number): void {
    this.#shards.push(x, y, z, dx, dy, dz, wide, thick, long, tint.r, tint.g, tint.b, alpha);
  }

  #draw(cast: Cast, age: number, fade: number, { decals }: Frame): void {
    const { x, y, z } = cast.last;
    const targets = cast.lastTargets;
    if (cast.kind === "guard") {
      // Trụ vàng mọc lên quanh quân, xoay chậm.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + age * 0.5;
        const rise = smoothstep(0, 0.25, age - i * 0.03) * fade;
        this.#piece(x + Math.cos(a) * 1.35, y + 0.42 * rise, z + Math.sin(a) * 1.35, 0, 1, 0, 0.16, 0.3, 0.55 * rise, GOLD, 0.95 * fade);
      }
      decals.add(Decal.mine, x, y + 0.05, z, 1.6, GOLD, fade, age * 0.6);
      decals.add(Decal.glow, x, y + 0.06, z, 2.1, GOLD, 0.6 * fade);
      return;
    }
    if (cast.kind === "sweep") {
      const spin = -age * 9.5;
      decals.add(Decal.sweep, x, y + 0.07, z, 2.5 * smoothstep(0, 0.35, age), GOLD, 0.8 * fade, spin);
      decals.add(Decal.wave, x, y + 0.06, z, 1 + age * 1.7, PAPER, 0.45 * fade);
      for (let i = 0; i < 5; i++) {
        const a = -spin - i * 0.16;
        const r = 2.1 * smoothstep(0, 0.35, age);
        this.#piece(x + Math.cos(a) * r, y + 0.55 - i * 0.05, z + Math.sin(a) * r, -Math.sin(a), 0, Math.cos(a), 0.22 - i * 0.03, 0.3, 0.6 - i * 0.07, GOLD, fade * (1 - i * 0.17));
      }
      return;
    }
    const aims = targets.length > 0 ? targets : [{ x: x + Math.sin(cast.seed) * 1.6, y, z: z + Math.cos(cast.seed) * 1.6 }];
    if (cast.kind === "frontal") {
      // Kiếm hiện thành hàng trên đầu quân rồi lao tới từng mục tiêu.
      const blades = 18;
      for (let i = 0; i < blades; i++) {
        const aim = aims[i % aims.length]!;
        const start = 0.3 + (i / blades) * 0.55;
        const t = smoothstep(start, start + 0.28, age);
        if (t >= 1) continue;
        const dx = aim.x - x;
        const dz = aim.z - z;
        const far = Math.hypot(dx, dz) || 1;
        const side = (hash2(i, cast.seed) - 0.5) * 2.2;
        const sx = x - (dz / far) * side - (dx / far) * 0.5;
        const sz = z + (dx / far) * side - (dz / far) * 0.5;
        const sy = y + 1.3 + hash2(i, cast.seed, 2) * 0.7;
        const ex = aim.x + (hash2(i, cast.seed, 3) - 0.5) * 0.9;
        const ez = aim.z + (hash2(i, cast.seed, 4) - 0.5) * 0.9;
        const ey = aim.y + 0.15;
        const show = smoothstep(0, 0.2, age - i * 0.01);
        this.#piece(lerp(sx, ex, t), lerp(sy, ey, t), lerp(sz, ez, t), ex - sx, ey - sy, ez - sz, 0.11 * show, 0.16, 0.42 * show, STEEL, 1);
      }
      decals.add(Decal.wave, x, y + 0.05, z, 0.7 + age * 0.9, STEEL, 0.38 * fade);
      for (const aim of aims) decals.add(Decal.glow, aim.x, aim.y + 0.06, aim.z, 1.5, STEEL, 0.6 * smoothstep(0.5, 0.8, age) * fade);
      return;
    }
    // Hút máu: dải đỏ uốn từ mỗi mục tiêu về, trăng máu treo trên đầu.
    for (const [k, aim] of aims.entries()) {
      for (let i = 0; i < 16; i++) {
        const t = (i / 16 + age * 0.75) % 1;
        const bend = Math.sin(t * Math.PI);
        const sway = Math.sin(t * 6 + k * 2 + age * 2) * 0.22 * bend;
        const dx = x - aim.x;
        const dz = z - aim.z;
        const far = Math.hypot(dx, dz) || 1;
        const size = (0.4 + 0.6 * bend) * fade;
        const slope = Math.cos(t * Math.PI) * 1.1;
        this.#piece(aim.x + dx * t - (dz / far) * sway, aim.y + 0.35 + bend * 0.95, aim.z + dz * t + (dx / far) * sway, dx, slope * far, dz, 0.17 * size, 0.2 * size, 0.3 * size, BLOOD, 0.95);
      }
      decals.add(Decal.wave, aim.x, aim.y + 0.05, aim.z, 0.8 + ((age * 1.2) % 1) * 0.5, BLOOD, 0.7 * fade * (1 - ((age * 1.2) % 1)));
    }
    decals.add(Decal.glow, x, y + 0.06, z, 2, BLOOD, 0.8 * fade);
    decals.add(Decal.mine, x, y + 0.05, z, 1.35, BLOOD, 0.8 * fade, -age * 0.8);
  }
}
