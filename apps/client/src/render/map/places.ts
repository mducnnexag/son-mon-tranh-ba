import type { SectId } from "@smtb/config";
import type { MapObject, StrongholdView } from "@smtb/protocol";
import { Color, Group, IcosahedronGeometry, InstancedMesh } from "three";
import { guild, objects, strongholds, units } from "../../state/game.ts";
import { packStyle } from "../common/act.ts";
import { MixedPool, type ModelPool } from "../common/batches.ts";
import { Decal, RELATION_DECAL } from "../common/decals.ts";
import { NearPicker } from "../common/lod.ts";
import { inkMaterial, paper, shared } from "../common/materials.ts";
import { modelSize } from "../common/model-size.ts";
import { clamp, hash2, hashText, lerp } from "../common/noise.ts";
import { HOE, RELATION_COLOR, SHADOW, SON } from "../common/palette.ts";
import type { Spot } from "../fx/battle-fx.ts";
import { type Poses, SIEGE_RADIUS } from "./armies.ts";
import { bossMatrices, bossScale, poseBoss } from "./boss-pose.ts";
import type { Fighter } from "./fights.ts";
import type { Flags } from "./flags.ts";
import { arcSpot, lineTo } from "./battle-line.ts";
import { branchesOf, fightSlots, PACE } from "./formation.ts";
import { Fray } from "./fray.ts";
import type { Candidate } from "./picking.ts";
import { sizeOf, strongholdModel, strongholdRelation } from "./relations.ts";
import type { Rings } from "./rings.ts";
import { Squad, yawOf } from "./squad.ts";
import type { Surface } from "./surface.ts";
import { beatPhase, bossSwing } from "./tempo.ts";
import { type Frame, inRect, type Rect } from "./view-frame.ts";
import { isWork, type Work, WorkLayer } from "./works.ts";

const YARD = new Color("#cdb283");
const SMOKE = new Color("#5d5654");
const SMOKE_LIGHT = new Color("#a39a92");
const EMBER = new Color("#ff8a3a");
const LANTERN = new Color("#ffb457");
const DOME = new Color("#8fd6c4");
const BOSS_RED = new Color("#a32418");

const NODE_ICON = { food: "node-food", wood: "node-wood", iron: "node-iron", silver: "node-silver" } as const;
/** Bốn góc sân trong sơn môn, chỗ treo đèn. */
const CORNERS = [[-1.55, 1.55], [1.55, 1.55], [1.55, -1.55], [-1.55, -1.55]] as const;

/** Vòm khiên bằng giấy kính gấp mặt, sáng ở viền. */
function domes(capacity: number): InstancedMesh {
  const geometry = new IcosahedronGeometry(1, 2);
  const mesh = new InstancedMesh(
    geometry,
    inkMaterial({
      layer: "glass",
      vertex: `
        varying vec3 vN; varying vec3 vEye; varying float vY; varying vec3 vFace;
        void main() {
          vec4 world = instanceMatrix * vec4(position, 1.0);
          vN = normalize(position); vFace = normal; vY = position.y;
          vEye = normalize(cameraPosition - world.xyz);
          vec4 mvPosition = viewMatrix * world;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragment: `
        varying vec3 vN; varying vec3 vEye; varying float vY; varying vec3 vFace;
        void main() {
          if (vY < 0.0) discard;
          float rim = pow(1.0 - abs(dot(normalize(vN), vEye)), 2.2);
          float shine = pow(max(0.0, sin(dot(vFace, vec3(3.1, 5.3, 2.3)) + uTime * 1.3)), 14.0);
          float scan = smoothstep(0.03, 0.0, abs(fract(vY - uTime * 0.16) - 0.5) - 0.02) * 0.14;
          vec4 ink = vec4(mix(vec3(0.27, 0.66, 0.55), vec3(0.95, 0.95, 0.78), rim + shine * 0.5), 0.10 + rim * 0.62 + shine * 0.22 + scan);
          // @out
        }`,
    }),
    capacity,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

type Guard = { squad: Squad; fray: Fray; seed: number; yaw: number; left: number; rage: number; seen: number };
/** Người giữ nhà lùi vào trong hàng quân vây chừng này ô. */
const GUARD_GAP = 0.34;
const STILL = packStyle("still", 0);
/** Sơn môn ở quá xa camera thì bản nhẹ cũng đủ chi tiết. */
const FINE_REACH = 29;

/** Sơn môn, mỏ, trại, trạm tiêu cục và ma đầu. */
export class PlaceLayer {
  readonly group = new Group();
  /** Còn khói, giao chiến hay ma đầu trong khung nhìn không. */
  lively = false;
  #surface: Surface;
  #crowd: ModelPool;
  #figures: MixedPool;
  #still = new MixedPool(paper("still"), { room: 128 });
  #fine = new NearPicker();
  #works: WorkLayer;
  #flags: Flags;
  #domes = domes(64);
  #guards = new Map<string, Guard>();
  #turn = 0;
  #strongholds: StrongholdView[] = [];
  #objects: MapObject[] = [];
  #bossYaw = 0;
  #bossFight = 0;
  #poses: Poses = { pose: () => null };

  constructor(surface: Surface, pools: { crowd: ModelPool; figures: MixedPool; rings: Rings; flags: Flags }) {
    this.#surface = surface;
    this.#crowd = pools.crowd;
    this.#figures = pools.figures;
    this.#flags = pools.flags;
    this.#works = new WorkLayer(surface, pools.figures, pools.rings);
    this.group.add(this.#still.mesh, this.#domes);
  }

  /** Ma đầu đang quay mặt về đâu, để FX đặt vết đao đúng chỗ. */
  facing(id: string): Pick<Spot, "yaw"> {
    return objects.get(id)?.kind === "boss" ? { yaw: this.#bossYaw } : {};
  }

  /** Sơn môn đứng trên nền bằng, lấy theo chỗ cao nhất trong 3 × 3 ô. */
  base(x: number, y: number, half = 1): number {
    let top = 0;
    for (const dx of [-half, 0, half]) for (const dz of [-half, 0, half]) top = Math.max(top, this.#surface.at(x + 0.5 + dx, y + 0.5 + dz));
    return top;
  }

  /** Dựng lại các vật đứng yên trong vùng nhìn. Gọi khi vùng nhìn hoặc dữ liệu đổi. `fine`: số sơn môn vẽ nhiều chi tiết. */
  rebuild(rect: Rect, far: boolean, fine: number, eye: { x: number; y: number; z: number }): void {
    this.#strongholds = [...strongholds.values()].filter((s) => inRect(rect, s.x + 0.5, s.y + 0.5, 4));
    this.#objects = [...objects.values()].filter((o) => inRect(rect, o.x + 0.5, o.y + 0.5, 3));
    const pool = this.#still;
    pool.begin();
    if (!far) {
      this.#fine.pick(this.#strongholds.map((s) => ({ id: s.id, distance: Math.hypot(s.x + 0.5 - eye.x, eye.y, s.y + 0.5 - eye.z) })), fine, FINE_REACH);
      for (const s of this.#strongholds) {
        const y = this.base(s.x, s.y);
        pool.add(strongholdModel(s.sect, s.level), this.#fine.has(s.id) ? "near" : "far", s.x + 0.5, y, s.y + 0.5, 0, 1);
        for (const [dx, dz] of s.level >= 4 ? CORNERS : CORNERS.slice(0, 2)) pool.add("lantern", "near", s.x + 0.5 + dx * 1.12, this.#surface.at(s.x + 0.5 + dx * 1.12, s.y + 0.5 + dz * 1.12), s.y + 0.5 + dz * 1.12, 0, 1);
      }
      for (const o of this.#objects) {
        if (o.kind === "boss" || isWork(o)) continue;
        const x = o.x + 0.5;
        const z = o.y + 0.5;
        const turnBy = o.kind === "post" ? 0 : (hash2(o.x, o.y, 31) - 0.5) * 0.9;
        const id = o.kind === "node" ? (`node:${o.resource}` as const) : o.kind === "bandit" ? (`camp:${sizeOf(o.level)}` as const) : o.kind;
        const scale = o.kind === "node" ? 0.92 + o.level * 0.04 : 1;
        pool.add(id, "near", x, this.#surface.at(x, z) - 0.02, z, turnBy, scale);
      }
    }
    pool.end();
  }

  /** Các ô bị vật chiếm, để cây không mọc xuyên qua nhà. */
  static occupied(size: number): Set<number> {
    const cells = new Set<number>();
    for (const s of strongholds.values()) {
      for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x - 2; x <= s.x + 2; x++) if (x >= 0 && y >= 0 && x < size && y < size) cells.add(y * size + x);
    }
    for (const o of objects.values()) {
      const r = o.kind === "node" ? 0 : 1;
      for (let y = o.y - r; y <= o.y + r; y++) for (let x = o.x - r; x <= o.x + r; x++) if (x >= 0 && y >= 0 && x < size && y < size) cells.add(y * size + x);
    }
    return cells;
  }

  /** Nhà và trại đang bị đánh, để ghép cặp với các đạo quân. */
  fighters(): Fighter[] {
    const list: Fighter[] = [];
    for (const s of this.#strongholds) if (s.underAttack) list.push({ id: s.id, kind: "stronghold", x: s.x, y: s.y, owner: s.id, guild: s.guild });
    for (const o of this.#objects) {
      if (o.kind === "bandit" && o.fighting) list.push({ id: o.id, kind: "bandit", x: o.x, y: o.y, owner: null, guild: null });
      if (o.kind === "boss") list.push({ id: o.id, kind: "boss", x: o.x, y: o.y, owner: null, guild: null });
    }
    return list;
  }

  candidates(out: Candidate[], toScreen: (x: number, y: number, z: number) => { x: number; y: number; scale: number } | null, far: boolean): void {
    for (const s of this.#strongholds) {
      const at = toScreen(s.x + 0.5, this.base(s.x, s.y) + (far ? 0 : 0.7), s.y + 0.5);
      if (at) out.push({ target: { kind: "stronghold", id: s.id }, x: at.x, y: at.y, radius: far ? 20 : at.scale * 1.7, mine: strongholdRelation(s) === "mine" });
    }
    for (const o of this.#objects) {
      const at = toScreen(o.x + 0.5, this.#surface.at(o.x + 0.5, o.y + 0.5) + (far ? 0 : 0.4), o.y + 0.5);
      if (at) out.push({ target: { kind: isWork(o) ? "structure" : o.kind, id: o.id }, x: at.x, y: at.y, radius: far ? 13 : at.scale * (o.kind === "boss" ? 1.3 : 0.8) });
    }
  }

  update(frame: Frame, foes: ReadonlyMap<string, Fighter>, poses: Poses): void {
    this.#turn++;
    this.#poses = poses;
    this.lively = false;
    this.#works.begin();
    let dome = 0;
    for (const s of this.#strongholds) {
      if (!inRect(frame.rect, s.x + 0.5, s.y + 0.5, 3)) continue;
      if (this.#drawStronghold(s, frame, foes, dome)) dome++;
    }
    this.#domes.count = dome;
    this.#domes.visible = dome > 0;
    this.#domes.instanceMatrix.needsUpdate = true;
    for (const o of this.#objects) {
      if (isWork(o)) {
        // Tháp che một vùng rộng: thân tháp khuất ngoài khung thì vòng của nó vẫn có thể còn thấy.
        if (inRect(frame.rect, o.x + 0.5, o.y + 0.5, 6)) this.#works.draw(o, frame);
      } else if (inRect(frame.rect, o.x + 0.5, o.y + 0.5, 2)) this.#drawObject(o, frame, foes);
    }
    this.lively ||= this.#works.lively;
    for (const [id, guard] of this.#guards) if (guard.seen !== this.#turn) this.#guards.delete(id);
  }

  #drawStronghold(s: StrongholdView, frame: Frame, foes: ReadonlyMap<string, Fighter>, dome: number): boolean {
    const { decals, icons, labels, night, detail } = frame;
    const relation = strongholdRelation(s);
    const tint = RELATION_COLOR[relation];
    const x = s.x + 0.5;
    const z = s.y + 0.5;
    const y = this.base(s.x, s.y);
    const shielded = s.shieldUntil > frame.now;

    if (detail === "far") {
      const size = relation === "mine" ? 40 : 30;
      icons.icon(`place-${relation}`, x, y, z, size);
      if (s.wanted) icons.icon("wanted", x, y, z, 22, size * 0.52, size * 0.42);
      if (s.underAttack) icons.icon("flame", x, y, z, 22, -size * 0.52, size * 0.42);
      else if (shielded) icons.icon("shield", x, y, z, 20, -size * 0.52, size * 0.42);
      if (relation !== "foe" || s.wanted) {
        labels.put({ id: `s:${s.id}`, kind: "place", tone: relation, badge: String(s.level), text: relation === "ally" ? (s.guild ?? s.name) : s.name, priority: relation === "mine" ? 10 : 6, lift: size * 0.5 + 6 }, x, y, z);
      }
      return false;
    }

    decals.add(Decal.yard, x, y + 0.01, z, 2.02, YARD, 0.85);
    decals.add(RELATION_DECAL[relation], x, y + 0.03, z, 2.5, tint, relation === "foe" ? 0.8 : 0.95);
    if (frame.shade) decals.add(Decal.shadow, x + frame.shade.x * 0.7, y + 0.02, z + frame.shade.z * 0.7, 2, SHADOW, 0.4);
    const seed = hashText(s.id);
    this.#flags.add(x - 1.75, this.#surface.at(x - 1.75, z + 1.75), z + 1.75, 1.15, tint, seed);
    this.#flags.add(x + 1.75, this.#surface.at(x + 1.75, z + 1.75), z + 1.75, 1.15, tint, seed * 0.5);

    if (night > 0.05) {
      decals.add(Decal.glow, x, y + 0.05, z + 0.5, 3.6, LANTERN, 0.5 * night);
      for (const [i, [dx, dz]] of (s.level >= 4 ? CORNERS : CORNERS.slice(0, 2)).entries()) {
        const flicker = 0.85 + 0.15 * Math.sin(shared.uTime.value * 5 + i * 2 + seed * 9);
        icons.icon("glow", x + dx * 1.12, y + modelSize("lantern").y * 0.8, z + dz * 1.12, clamp(900 / frame.distance, 16, 46), 0, 0, 0, 0.75 * night * flicker, LANTERN);
      }
    }

    const top = y + modelSize(strongholdModel(s.sect, s.level)).y;
    if (s.underAttack) this.#siege(s, frame, foes.get(s.id), x, y, z, top);
    if (s.wanted) icons.icon("wanted", x + 1.1, top, z, 26, 0, 12 + Math.sin(shared.uTime.value * 2.4) * 3);
    const sameGuild = guild.peek()?.tag === s.guild;
    labels.put(
      {
        id: `s:${s.id}`,
        kind: "place",
        tone: relation,
        badge: String(s.level),
        text: s.name,
        ...(s.guild && { note: `[${s.guild}]` }),
        priority: relation === "mine" ? 10 : sameGuild ? 7 : 6,
        lift: s.underAttack ? 22 : 4,
      },
      x,
      top + 0.1,
      z,
    );

    if (!shielded) return false;
    const r = 2.35 + Math.sin(shared.uTime.value * 1.4 + seed * 6) * 0.02;
    const tall = Math.max(r * 0.86, (top - y) * 1.04);
    if (dome >= this.#domes.instanceMatrix.count) return false;
    this.#domes.instanceMatrix.array.set([r, 0, 0, 0, 0, tall, 0, 0, 0, 0, r, 0, x, y, z, 1], dome * 16);
    decals.add(Decal.wave, x, y + 0.04, z, 2.42, DOME, 0.55);
    return true;
  }

  /** Nhóm người giữ nhà hoặc giữ trại, xếp hàng về phía kẻ đang đánh tới. */
  #guard(id: string, faction: SectId | "bandit", count: number, frame: Frame, foe: Fighter | undefined, x: number, z: number, radius: number): Guard {
    let guard = this.#guards.get(id);
    if (!guard) {
      const unit = units.get(id);
      const seed = hashText(id);
      guard = { squad: new Squad(faction, branchesOf(count, undefined, seed), seed), fray: new Fray(), seed, yaw: 0, left: (unit?.left ?? 1000) / 1000, rage: (unit?.rage ?? 0) / 100, seen: 0 };
      this.#guards.set(id, guard);
    }
    guard.seen = this.#turn;
    if (foe) guard.yaw = yawOf(foe.x + 0.5 - x, foe.y + 0.5 - z);
    const unit = units.get(id);
    const ease = 1 - Math.exp(-frame.dt * 4);
    guard.left = lerp(guard.left, (unit?.left ?? 1000) / 1000, ease);
    guard.rage = lerp(guard.rage, (unit?.rage ?? 0) / 100, ease);
    const { squad, fray } = guard;
    fray.update(frame.now, frame.dt, true, unit, this.#poses.pose(id), guard.seed);
    const standing = fray.standing(unit);
    if (frame.detail === "near") {
      const wanted = standing <= 0 ? 0 : Math.max(1, Math.round(squad.count * standing));
      if (squad.wanted === 0) squad.settle(wanted);
      squad.wanted = squad.count;
      squad.reckon(wanted, frame.dt, fray.rush);
      // Đứng thành vòng cung sát tường, đối mặt từng người với hàng quân đang vây.
      const slots = fightSlots(squad.mix);
      const line = lineTo(foe ? { x: foe.x + 0.5, z: foe.y + 0.5 } : { x: x + Math.sin(guard.yaw), z: z + Math.cos(guard.yaw) }, { x, z });
      const spot = { x: 0, z: 0 };
      for (let i = 0; i < squad.count; i++) {
        const slot = slots[squad.slotOf(i)]!;
        arcSpot({ x, z }, line, radius, slot.side - PACE / 2, slot.ahead * 0.5, spot);
        squad.place(i, spot.x, spot.z, yawOf(spot.x - x, spot.z - z), frame.dt);
      }
      squad.draw(this.#crowd, (px, pz) => this.#surface.at(px, pz), 1, fray.blows);
    }
    return guard;
  }

  #siege(s: StrongholdView, frame: Frame, foe: Fighter | undefined, x: number, y: number, z: number, top: number): void {
    this.lively = true;
    const guard = this.#guard(s.id, s.sect, Math.min(12, frame.quality.troopsPerArmy), frame, foe, x, z, SIEGE_RADIUS.stronghold - GUARD_GAP);
    frame.icons.bar(x, top, z, 56, 10, RELATION_COLOR[strongholdRelation(s)], guard.left, guard.rage);
    if (Math.random() < frame.dt * (frame.quality.level > 1 ? 6 : 13)) {
      const px = x + (Math.random() - 0.5) * 1.8;
      const pz = z + (Math.random() - 0.5) * 1.4;
      frame.particles.puff({ x: px, y: y + 0.6 + Math.random() * 0.7, z: pz, vx: 0.28 + Math.random() * 0.2, vy: 0.75, vz: -0.1, size: 0.1 + Math.random() * 0.07, grow: 2.7, spin: 0.6, drag: 0.35, life: 2.6, tint: Math.random() < 0.5 ? SMOKE : SMOKE_LIGHT });
      if (Math.random() < 0.6) frame.particles.spark(px, y + 0.5 + Math.random() * 0.5, pz, 0.16, EMBER, 0.5);
    }
    if (frame.night > 0.2) frame.decals.add(Decal.glow, x, y + 0.06, z, 3.4, EMBER, 0.45 * frame.night);
  }

  #drawObject(o: Exclude<MapObject, Work>, frame: Frame, foes: ReadonlyMap<string, Fighter>): void {
    const { decals, icons, labels, detail, night } = frame;
    const x = o.x + 0.5;
    const z = o.y + 0.5;
    const y = this.#surface.at(x, z);
    if (detail === "far") {
      if (o.kind === "node") icons.icon(NODE_ICON[o.resource], x, y, z, 17);
      else if (o.kind === "bandit") icons.icon("camp", x, y, z, 19);
      else if (o.kind === "post") icons.icon("post", x, y, z, 24);
      else if (o.kind === "boss") {
        icons.icon("boss", x, y, z, 42 + Math.sin(shared.uTime.value * 3) * 2);
        labels.put({ id: `o:${o.id}`, kind: "place", tone: "foe", badge: String(o.level), text: "Ma Đầu", priority: 8, lift: 28 }, x, y, z);
      }
      return;
    }
    if (o.kind === "boss") {
      this.#drawBoss(o, frame, foes.get(o.id), x, y, z);
      return;
    }
    const id = o.kind === "node" ? (`node:${o.resource}` as const) : o.kind === "bandit" ? (`camp:${sizeOf(o.level)}` as const) : o.kind;
    const tall = modelSize(id).y;
    if (frame.shade) decals.add(Decal.shadow, x + frame.shade.x * 0.3, y + 0.02, z + frame.shade.z * 0.3, o.kind === "post" ? 1 : 0.72, SHADOW, 0.36);
    if (o.kind === "bandit") {
      decals.add(Decal.yard, x, y + 0.01, z, 1, YARD, 0.7);
      if (night > 0.2) decals.add(Decal.glow, x, y + 0.05, z, 1.9, EMBER, 0.45 * night);
      if (o.fighting) {
        this.lively = true;
        const guard = this.#guard(o.id, "bandit", 5 + Math.min(7, o.level), frame, foes.get(o.id), x, z, SIEGE_RADIUS.bandit - GUARD_GAP);
        icons.bar(x, y + tall, z, 42, 10, SON, guard.left, guard.rage);
      }
    } else if (o.kind === "post") {
      decals.add(Decal.yard, x, y + 0.01, z, 1.25, YARD, 0.75);
      if (night > 0.2) decals.add(Decal.glow, x, y + 0.05, z + 0.3, 2, LANTERN, 0.45 * night);
      labels.put({ id: `o:${o.id}`, kind: "army", text: "Trạm tiêu cục", priority: 4, lift: 4 }, x, y + tall, z);
      return;
    } else if (o.kind !== "node") return;
    const tone = o.kind === "node" ? (o.by ? "busy" : "") : o.level >= 7 ? "danger" : "";
    if (frame.distance < 62) labels.put({ id: `o:${o.id}`, kind: "level", tone, badge: String(o.level), priority: o.kind === "bandit" ? 3 : 2, lift: o.kind === "bandit" && o.fighting ? 20 : 2 }, x, y + tall, z);
  }

  #drawBoss(o: Extract<MapObject, { kind: "boss" }>, frame: Frame, foe: Fighter | undefined, x: number, y: number, z: number): void {
    this.lively = true;
    const { decals, icons, labels, particles, night } = frame;
    const time = shared.uTime.value;
    const fighting = foe?.kind === "army";
    const want = fighting ? yawOf(foe.x + 0.5 - x, foe.y + 0.5 - z) : Math.sin(time * 0.3) * 0.5;
    this.#bossYaw = lerp(this.#bossYaw, want, 1 - Math.exp(-frame.dt * 3));
    const grow = bossScale(frame.distance);
    const tall = modelSize("boss").y;
    const unit = units.get(o.id);
    const pose = this.#poses.pose(o.id);
    // Chưa ai đánh thì chống đao thở, có người đánh thì mỗi nhịp bổ một nhát.
    this.#bossFight += ((fighting ? 1 : 0) - this.#bossFight) * (1 - Math.exp(-frame.dt * 5));
    poseBoss(x, y, z, this.#bossYaw, grow, { down: bossSwing(beatPhase(frame.now, unit?.at)), fight: this.#bossFight, power: pose?.cast ?? 0 }, time);
    const lod = frame.detail === "near" && frame.quality.fineHeroes > 0 ? "near" : "far";
    this.#figures.place("boss:body", lod, bossMatrices.body, STILL, 0, 0, 0);
    this.#figures.place("boss:limb", lod, bossMatrices.limb, STILL, 0, 0, 0);
    this.#figures.place("boss:glaive", lod, bossMatrices.glaive, STILL, 0, 0, 0);
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    decals.add(Decal.foe, x, y + 0.03, z, 1.7, BOSS_RED, 0.95, time * 0.15);
    decals.add(Decal.wave, x, y + 0.03, z, 1.7 + (time % 2.4) * 0.5, BOSS_RED, 0.6 * (1 - (time % 2.4) / 2.4));
    decals.add(Decal.glow, x, y + 0.05, z, 2.6, EMBER, 0.2 + 0.1 * pulse + 0.35 * night);
    if (frame.shade) decals.add(Decal.shadow, x + frame.shade.x * 0.6, y + 0.02, z + frame.shade.z * 0.6, 1, SHADOW, 0.45);
    if (Math.random() < frame.dt * 5) {
      const a = Math.random() * 6.28;
      particles.bit({ x: x + Math.cos(a) * 1.1, y: y + 0.1, z: z + Math.sin(a) * 1.1, vx: 0, vy: 0.9, vz: 0, size: 0.05, spin: 5, life: 2, drag: 0.2, tint: Math.random() < 0.5 ? SON : HOE });
    }
    const top = y + tall * grow;
    icons.bar(x, top, z, 70, 12, BOSS_RED, o.hp / Math.max(1, o.maxHp), 0);
    labels.put({ id: `o:${o.id}`, kind: "place", tone: "foe", badge: String(o.level), text: "Ma Đầu", priority: 9, lift: 24 }, x, top, z);
  }
}
