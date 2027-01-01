import type { ArmyView } from "@smtb/protocol";
import { pathLength, positionAt } from "@smtb/sim/shared";
import { Color, Group } from "three";
import { armies, units } from "../../state/game.ts";
import { packStrike, packStyle, packWalk } from "../common/act.ts";
import { type MixedPool, ModelPool } from "../common/batches.ts";
import { Decal, RELATION_DECAL } from "../common/decals.ts";
import { NearPicker } from "../common/lod.ts";
import { paper, shared } from "../common/materials.ts";
import { clamp, hash2, hashText, lerp, smoothstep, turn } from "../common/noise.ts";
import { RELATION_COLOR, type Relation, SHADOW } from "../common/palette.ts";
import type { Spot, UnitPose } from "../fx/battle-fx.ts";
import type { Flags } from "./flags.ts";
import type { Fighter } from "./fights.ts";
import { arcSpot, duelSpot, lineTo, rankSpot, showFace } from "./battle-line.ts";
import { blockCenter, branchesOf, escortSlots, fightSlots, hideSlots, marchSlots, ringSlots, STAND, troopCount } from "./formation.ts";
import { Fray } from "./fray.ts";
import { heroStyle } from "./hero-style.ts";
import type { Candidate } from "./picking.ts";
import { reachOf } from "./placing.ts";
import { armyRelation } from "./relations.ts";
import { Ring, type Rings } from "./rings.ts";
import { Squad, yawOf } from "./squad.ts";
import type { Surface } from "./surface.ts";
import { type Frame, inRect } from "./view-frame.ts";

const DUST = new Color("#dcc598");
const TORCH = new Color("#ff9b3d");
const STILL = packStyle("still", 0);

type Actor = {
  army: ArmyView;
  seed: number;
  squad: Squad | null;
  fray: Fray;
  relation: Relation;
  /** Tâm đạo quân trong cảnh. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Chỗ chủ tướng đang đứng trong cảnh: trước hàng quân, khi đánh thì xông lên. */
  lead: Spot;
  /** Chủ tướng đang quay mặt về đâu trên hình, và đã được đặt vào chỗ lần nào chưa. */
  face: number;
  stepped: boolean;
  /** Phần lệch còn lại so với vị trí thật sau khi đường đi đổi, giảm dần về 0. */
  offX: number;
  offZ: number;
  length: number;
  /** Hai đầu đường có phải cổng sơn môn không: ở đó quân hiện ra và khuất đi dần. */
  gateStart: boolean;
  gateEnd: boolean;
  left: number;
  rage: number;
  next: number;
  seen: number;
};

/** Nơi cho biết một đạo đang phải diễn dáng gì. */
export type Poses = { pose(id: string): UnitPose | null };
/** Lùi tối đa chừng này ô khi cả đạo trúng đòn. */
const RECOIL = 0.25;

/** Người đánh nhà, trại, ma đầu đứng thành vòng cung bán kính này quanh tâm mục tiêu. */
export const SIEGE_RADIUS: Record<Exclude<Fighter["kind"], "army">, number> = { stronghold: 1.98, bandit: 1.28, boss: 1.4 };
/** Hiệp khách xa camera hơn chừng này thì chỉ còn cao vài chục điểm ảnh, bản nhẹ là đủ. */
const FINE_REACH = 29;
/** Chủ tướng cao gấp rưỡi đệ tử: model hiệp khách đã cao hơn model đệ tử một phần ba. */
const HERO_FIGHT = 1.2;
const HERO_MARCH = 1.12;
const WORK_RADIUS = { gather: 0.95, demolish: 0.72 } as const;

/** Đạo đang đứng quây quanh một chỗ để làm việc, không phải đánh nhau. */
const working = (army: ArmyView): army is ArmyView & { state: "gather" | "demolish" } => army.state === "gather" || army.state === "demolish";

/** Mọi đạo quân đang nhìn thấy. */
export class ArmyLayer {
  readonly group = new Group();
  /** Còn đạo nào đang động trong khung nhìn không. */
  moving = false;
  #surface: Surface;
  #crowd: ModelPool;
  #figures: MixedPool;
  #ghosts: ModelPool;
  #rings: Rings;
  #birds: ModelPool;
  #flags: Flags;
  #actors = new Map<string, Actor>();
  #fine = new NearPicker();
  #turn = 0;
  #height: (x: number, z: number) => number;

  /** `crowd`: đệ tử. `figures`: hiệp khách và xe. `ghosts`: bản mờ của quân đang nấp. */
  constructor(surface: Surface, pools: { crowd: ModelPool; figures: MixedPool; ghosts: ModelPool; rings: Rings; flags: Flags }) {
    this.#surface = surface;
    this.#crowd = pools.crowd;
    this.#figures = pools.figures;
    this.#ghosts = pools.ghosts;
    this.#rings = pools.rings;
    this.#flags = pools.flags;
    this.#birds = new ModelPool(paper("fly"), { extra: true });
    this.#height = (x, z) => surface.at(x, z);
    this.group.add(this.#birds.group);
  }

  /** Chỗ chủ tướng của một đạo, kể cả khi nó ở ngoài khung nhìn. */
  locate(id: string, now: number): Spot | null {
    const actor = this.#actors.get(id);
    if (actor) return actor.lead;
    const army = armies.get(id);
    if (!army) return null;
    const at = positionAt(army, now);
    return { x: at.x + 0.5, z: at.y + 0.5, y: this.#surface.at(at.x + 0.5, at.y + 0.5) };
  }

  /** Các đạo đang đánh nhau, để tìm xem ai đánh với ai. */
  fighters(now: number): Fighter[] {
    const list: Fighter[] = [];
    for (const army of armies.values()) {
      if (army.state !== "fight") continue;
      const at = positionAt(army, now);
      const target = army.own?.target;
      list.push({ id: army.id, kind: "army", x: at.x, y: at.y, owner: army.owner, guild: army.guild, target: target && "id" in target ? target.id : null });
    }
    return list;
  }

  candidates(out: Candidate[], toScreen: (x: number, y: number, z: number) => { x: number; y: number; scale: number } | null, far: boolean): void {
    for (const actor of this.#actors.values()) {
      const bird = actor.army.mode === "scout";
      const at = toScreen(actor.x, actor.y + (bird ? 2.3 : 0.35), actor.z);
      if (at) out.push({ target: { kind: "army", id: actor.army.id }, x: at.x, y: at.y, radius: far ? 15 : at.scale * 0.8, mine: actor.relation === "mine" });
    }
  }

  update(frame: Frame, foes: ReadonlyMap<string, Fighter>, poses: Poses, gates: (x: number, y: number) => boolean): void {
    this.#turn++;
    this.moving = false;
    this.#birds.begin();
    const visible: Actor[] = [];
    for (const army of armies.values()) {
      const at = positionAt(army, frame.now);
      const x = at.x + 0.5;
      const z = at.y + 0.5;
      if (!inRect(frame.rect, x, z, 4)) continue;
      visible.push(this.#follow(army, x, z, at.angle, frame, foes.get(army.id), poses.pose(army.id), gates));
    }
    for (const [id, actor] of this.#actors) if (actor.seen !== this.#turn) this.#actors.delete(id);

    const { quality, camera } = frame;
    const wanted = visible.reduce((sum, a) => sum + (a.squad?.alive ?? 0), 0);
    const share = Math.min(1, quality.troops / Math.max(1, wanted));
    this.#fine.pick(
      visible.filter((a) => a.army.hero).map((a) => ({ id: a.army.id, distance: Math.hypot(a.x - camera.position.x, a.y - camera.position.y, a.z - camera.position.z) })),
      frame.detail === "near" ? quality.fineHeroes : 0,
      FINE_REACH,
    );
    for (const actor of visible) this.#draw(actor, frame, foes.get(actor.army.id), share);
    this.#birds.end();
  }

  #follow(army: ArmyView, x: number, z: number, angle: number, frame: Frame, foe: Fighter | undefined, pose: UnitPose | null, gates: (x: number, y: number) => boolean): Actor {
    let actor = this.#actors.get(army.id);
    const marching = army.path.length > 1 && (army.state === "march" || army.state === "return");
    let yaw = marching ? yawOf(Math.cos(angle), Math.sin(angle)) : (actor?.yaw ?? 0);
    if (foe) yaw = yawOf(foe.x + 0.5 - x, foe.y + 0.5 - z);
    if (!actor) {
      const unit = units.get(army.id);
      actor = {
        army,
        seed: hashText(army.id),
        squad: null,
        fray: new Fray(),
        relation: armyRelation(army),
        x,
        y: 0,
        z,
        yaw,
        lead: { x, y: 0, z, yaw },
        face: yaw,
        stepped: false,
        offX: 0,
        offZ: 0,
        length: 0,
        gateStart: false,
        gateEnd: false,
        left: (unit?.left ?? 1000) / 1000,
        rage: (unit?.rage ?? 0) / 100,
        next: 0,
        seen: 0,
      };
      this.#actors.set(army.id, actor);
      this.#retrace(actor, gates);
    } else if (actor.army !== army) {
      const jumpX = actor.x - x;
      const jumpZ = actor.z - z;
      const near = Math.hypot(jumpX, jumpZ) < 3;
      actor.offX = near ? jumpX : 0;
      actor.offZ = near ? jumpZ : 0;
      actor.army = army;
      actor.relation = armyRelation(army);
      this.#retrace(actor, gates);
    }
    const fade = Math.exp(-frame.dt * 4);
    actor.offX *= fade;
    actor.offZ *= fade;
    const push = pose ? pose.recoil * RECOIL : 0;
    actor.x = x + actor.offX + (pose?.pushX ?? 0) * push;
    actor.z = z + actor.offZ + (pose?.pushZ ?? 0) * push;
    actor.y = this.#surface.at(actor.x, actor.z);
    actor.yaw += turn(actor.yaw, yaw) * (1 - Math.exp(-frame.dt * 6));
    actor.seen = this.#turn;

    const fighting = army.state === "fight";
    const unit = units.get(army.id);
    actor.fray.update(frame.now, frame.dt, fighting || working(army), fighting ? unit : undefined, pose, actor.seed);
    const standing = fighting ? actor.fray.standing(unit) : 1;
    if (!fighting) actor.fray.reset();

    if (frame.detail === "near" && army.mode !== "scout") {
      const count = troopCount(army.size, frame.quality.troopsPerArmy);
      // Đang đánh thì giữ nguyên nhóm người: quân mất thể hiện bằng người ngã, không phải bằng cách xếp lại đội hình.
      const keep = actor.squad && (fighting || actor.squad.wanted === count) && actor.squad.limit === frame.quality.troopsPerArmy;
      if (!keep) {
        const fresh = actor.squad === null;
        actor.squad = new Squad(army.sect ?? "bandit", branchesOf(count, army.own?.troops, actor.seed, army.branch), actor.seed, actor.squad);
        actor.squad.wanted = count;
        actor.squad.limit = frame.quality.troopsPerArmy;
        if (fresh && standing < 1) actor.squad.settle(Math.round(actor.squad.count * standing));
      }
      const squad = actor.squad!;
      const alive = standing <= 0 ? 0 : Math.max(1, Math.round(squad.count * standing));
      squad.reckon(alive, frame.dt, actor.fray.rush);
      this.#array(actor, squad, frame, marching, foe);
    } else {
      actor.squad = null;
    }
    return actor;
  }

  #retrace(actor: Actor, gates: (x: number, y: number) => boolean): void {
    const { path } = actor.army;
    actor.length = pathLength(path);
    const first = path[0]!;
    const last = path[path.length - 1]!;
    actor.gateStart = path.length > 1 && gates(first[0], first[1]);
    actor.gateEnd = path.length > 1 && gates(last[0], last[1]);
  }

  /** Giao chỗ đứng cho từng đệ tử theo việc đạo quân đang làm. */
  #array(actor: Actor, squad: Squad, frame: Frame, marching: boolean, foe: Fighter | undefined): void {
    const { army } = actor;
    const { count } = squad;
    if (marching) {
      const slots = army.mode === "escort" ? escortSlots(count) : marchSlots(squad.mix);
      const travelled = clamp(((frame.now - army.start) / 1000) * army.speed, 0, actor.length);
      // Hàng sau đi đúng vết chân chủ tướng, nên cả đạo uốn theo đường gấp khúc.
      const trail = { path: army.path, start: 0, speed: 1 };
      for (let i = 0; i < count; i++) {
        const slot = slots[squad.slotOf(i)]!;
        const back = travelled + slot.ahead;
        const at = positionAt(trail, Math.max(0, back) * 1000);
        const cos = Math.cos(at.angle);
        const sin = Math.sin(at.angle);
        const lag = Math.min(0, back);
        squad.place(i, at.x + 0.5 + cos * lag - sin * slot.side + actor.offX, at.y + 0.5 + sin * lag + cos * slot.side + actor.offZ, yawOf(cos, sin), frame.dt);
      }
      return;
    }
    if (working(army) || army.hidden) {
      const slots = working(army) ? ringSlots(count, WORK_RADIUS[army.state]) : hideSlots(count);
      const sin = Math.sin(actor.yaw);
      const cos = Math.cos(actor.yaw);
      for (let i = 0; i < count; i++) {
        const { ahead, side } = slots[squad.slotOf(i)]!;
        const x = actor.x + sin * ahead + cos * side;
        const z = actor.z + cos * ahead - sin * side;
        // Làm việc thì quay vào trong, nấp thì nhìn ra mọi phía.
        squad.place(i, x, z, working(army) ? yawOf(actor.x - x, actor.z - z) : yawOf(x - actor.x, z - actor.z), frame.dt);
      }
      return;
    }
    const slots = fightSlots(squad.mix);
    if (!foe) {
      // Đóng quân: cả khối đứng sau lưng chủ tướng.
      const center = blockCenter(squad.mix);
      const sin = Math.sin(actor.yaw);
      const cos = Math.cos(actor.yaw);
      for (let i = 0; i < count; i++) {
        const slot = slots[squad.slotOf(i)]!;
        const side = slot.side - center;
        squad.place(i, actor.x + sin * (slot.ahead - 0.2) + cos * side, actor.z + cos * (slot.ahead - 0.2) - sin * side, actor.yaw, frame.dt);
      }
      return;
    }
    const to = { x: foe.x + 0.5, z: foe.y + 0.5 };
    const line = lineTo(actor, to);
    const spot = { x: 0, z: 0 };
    for (let i = 0; i < count; i++) {
      const slot = slots[squad.slotOf(i)]!;
      if (foe.kind === "army") {
        rankSpot(actor, to, line, slot, squad.dashOf(i, actor.fray.blows.turn[0]!), spot);
        squad.place(i, spot.x, spot.z, actor.yaw, frame.dt);
      } else {
        arcSpot(to, line, SIEGE_RADIUS[foe.kind], slot.side, -slot.ahead, spot);
        squad.place(i, spot.x, spot.z, yawOf(to.x - spot.x, to.z - spot.z), frame.dt);
      }
    }
  }

  #draw(actor: Actor, frame: Frame, foe: Fighter | undefined, share: number): void {
    const { army, relation } = actor;
    const { decals, icons, particles, night } = frame;
    const tint = RELATION_COLOR[relation];
    const marching = army.path.length > 1 && (army.state === "march" || army.state === "return");
    const fighting = army.state === "fight";
    const scout = army.mode === "scout";
    if (marching || fighting || army.state === "demolish") this.moving = true;

    if (scout || army.hidden || frame.detail === "far") {
      Object.assign(actor.lead, { x: actor.x, y: actor.y, z: actor.z, yaw: actor.yaw });
      actor.stepped = false;
    }
    if (scout) {
      this.#drawPigeon(actor, frame);
      return;
    }

    if (army.hidden) {
      this.#drawHidden(actor, frame, share);
      return;
    }

    if (frame.detail === "far") {
      // Mũi tên chỉ hướng đi trên màn hình: bản đồ không xoay nên chỉ cần góc của đường đi.
      const id = army.mode === "escort" ? "cart" : (`army-${relation}` as const);
      icons.icon(id, actor.x, actor.y + 0.3, actor.z, 27, 0, 0, army.mode === "escort" ? 0 : Math.PI - actor.yaw);
      if (fighting) icons.icon("fight", actor.x, actor.y + 0.3, actor.z, 24, 0, 20);
      return;
    }

    const travelled = clamp(((frame.now - army.start) / 1000) * army.speed, 0, actor.length);
    const fromGate = actor.gateStart ? smoothstep(0.9, 1.7, travelled) : 1;
    const toGate = actor.gateEnd && marching ? smoothstep(0.8, 1.6, actor.length - travelled) : 1;
    const out = fromGate * toGate;
    const grow = frame.detail === "mid" ? clamp(frame.distance / 26, 1.15, 1.9) : 1;
    const { fray } = actor;

    // Chủ tướng đi đầu hàng quân, đào mỏ hay phá tháp thì đứng ngoài vòng. Giao chiến thì ra đầu tuyến gần camera tỷ thí,
    // quay nghiêng cho thấy mặt. `lead.yaw` vẫn là hướng thật tới địch để FX bắn cho đúng.
    const big = grow * (fighting ? HERO_FIGHT : HERO_MARCH);
    const lead = { x: 0, z: 0, yaw: actor.yaw };
    let face = actor.yaw;
    if (fighting && foe) {
      const to = { x: foe.x + 0.5, z: foe.y + 0.5 };
      const line = lineTo(actor, to);
      if (foe.kind === "army") duelSpot(actor, to, line, grow, lead);
      else {
        arcSpot(to, line, SIEGE_RADIUS[foe.kind] + 0.06, STAND, 0, lead);
        lead.yaw = yawOf(to.x - lead.x, to.z - lead.z);
      }
      face = showFace(lead.yaw);
    } else {
      const ahead = marching ? 0 : working(army) ? -WORK_RADIUS[army.state] - 0.16 : 0.42;
      lead.x = actor.x + Math.sin(actor.yaw) * ahead;
      lead.z = actor.z + Math.cos(actor.yaw) * ahead;
    }
    // Chủ tướng cũng bước tới chỗ đánh chứ không nhảy vụt ra.
    const step = actor.stepped ? 1 - Math.exp(-frame.dt * 7) : 1;
    const keep = !marching && Math.hypot(lead.x - actor.lead.x, lead.z - actor.lead.z) < 3 ? step : 1;
    const hx = lerp(actor.lead.x, lead.x, keep);
    const hz = lerp(actor.lead.z, lead.z, keep);
    const moved = Math.hypot(hx - actor.lead.x, hz - actor.lead.z) / Math.max(0.001, frame.dt);
    const walk = marching ? 1 : smoothstep(0.15, 0.5, moved);
    actor.face += turn(actor.face, face) * step;
    actor.stepped = true;
    const hy = this.#surface.at(hx, hz);
    Object.assign(actor.lead, { x: hx, y: hy, z: hz, yaw: lead.yaw });
    const hero = army.hero ? `hero:${army.hero}` : "hero:bandit";
    if (out > 0.05) {
      const striking = fighting || army.state === "demolish";
      this.#figures.add(
        hero, this.#fine.has(army.id) ? "near" : "far", hx, hy, hz, actor.face, big * out,
        packStyle(heroStyle(army.hero), actor.seed, true), packWalk(walk, 0), packStrike(striking ? fray.blows.stance : 0, striking ? fray.strike : 0), fray.cast,
      );
    }

    const ring = (marching ? 0.56 : 0.66) * grow;
    decals.add(RELATION_DECAL[relation], hx, hy + 0.03, hz, ring * Math.max(0.4, out), tint, 0.95);
    if (frame.shade) decals.add(Decal.shadow, hx + frame.shade.x * 0.2, hy + 0.02, hz + frame.shade.z * 0.2, 0.3 * grow, SHADOW, 0.34 * out);

    // Cờ đi ngay sau chủ tướng; khi đánh thì cắm giữa khối đệ tử. Tô màu theo quan hệ.
    let fx = actor.x - Math.sin(actor.yaw) * 0.32 * grow + Math.cos(actor.yaw) * 0.3 * grow;
    let fz = actor.z - Math.cos(actor.yaw) * 0.32 * grow - Math.sin(actor.yaw) * 0.3 * grow;
    if (fighting && foe) {
      fx = actor.x - Math.sin(actor.yaw) * 0.25 - (hx - actor.x) * 0.3;
      fz = actor.z - Math.cos(actor.yaw) * 0.25 - (hz - actor.z) * 0.3;
    }
    if (out > 0.5) this.#flags.add(fx, this.#surface.at(fx, fz), fz, grow * 0.78, tint, actor.seed);

    if (army.mode === "escort") this.#drawCart(actor, frame, grow, out);

    if (actor.squad) {
      const gateAt = (edge: readonly [number, number]) => (x: number, z: number) => smoothstep(0.9, 1.7, Math.hypot(x - edge[0] - 0.5, z - edge[1] - 0.5));
      const size = actor.gateStart && travelled < 8 ? gateAt(army.path[0]!) : actor.gateEnd && actor.length - travelled < 3 ? gateAt(army.path[army.path.length - 1]!) : undefined;
      const { shade } = frame;
      actor.squad.draw(this.#crowd, this.#height, share, fighting || working(army) ? fray.blows : null, {
        size,
        ...(shade && out > 0.4 && { visit: (x, y, z) => decals.add(Decal.shadow, x + shade.x * 0.13, y + 0.015, z + shade.z * 0.13, 0.2, SHADOW, 0.3) }),
      });
    }

    if (night > 0.3) {
      decals.add(Decal.glow, hx, hy + 0.05, hz, 1.5 * grow, TORCH, 0.34 * night);
      icons.icon("glow", hx, hy + 0.75 * grow, hz, 24, 0, 0, 0, 0.5 * night, TORCH);
    }
    if (marching && out > 0.8 && shared.uTime.value > actor.next) {
      actor.next = shared.uTime.value + 0.55;
      particles.puff({
        x: actor.x - Math.sin(actor.yaw) * 0.5,
        y: hy + 0.05,
        z: actor.z - Math.cos(actor.yaw) * 0.5,
        vx: (Math.random() - 0.5) * 0.25,
        vy: 0.12,
        vz: (Math.random() - 0.5) * 0.25,
        size: 0.07,
        grow: 2,
        life: 1,
        tint: DUST,
      });
    }

    if (fighting || army.own) {
      const unit = units.get(army.id);
      const ease = 1 - Math.exp(-frame.dt * 4);
      actor.left = lerp(actor.left, (unit?.left ?? 1000) / 1000, ease);
      actor.rage = lerp(actor.rage, (unit?.rage ?? 0) / 100, actor.rage > (unit?.rage ?? 0) / 100 + 0.3 ? 1 : ease);
    }
    if (fighting) {
      // Thanh quân treo trên đầu chủ tướng, dạt về phía quân mình để thanh của hai bên không đè lên nhau.
      const bx = hx - Math.sin(lead.yaw) * 0.42 * grow;
      const bz = hz - Math.cos(lead.yaw) * 0.42 * grow;
      icons.bar(bx, hy + 1.15 * grow, bz, 46, 10, tint, actor.left, actor.rage);
    }
    if (relation === "mine" && out > 0.5) {
      const total = army.own ? Object.values(army.own.troops).reduce((sum, n) => sum + n, 0) : 0;
      if (total > 0) {
        // Đang đánh thì nhãn nằm dưới vòng chân: chỗ trên đầu dành cho thanh quân, dấu trạng thái và số quân mất.
        frame.labels.put(
          { id: `a:${army.id}`, kind: "army", tone: "mine", text: `${total.toLocaleString("vi-VN")} quân`, priority: 9, lift: fighting ? -21 : 14 },
          hx,
          hy + (fighting ? 0 : 0.95 * grow),
          hz + (fighting ? ring : 0),
        );
      }
    }
  }

  /** Quân đang nấp: bóng mờ thấp người giữa bụi cỏ. Chỉ chủ, đồng bang và ai nhận ra được mới nhận tin về đạo này. */
  #drawHidden(actor: Actor, frame: Frame, share: number): void {
    const { army, relation, x, y, z } = actor;
    const { icons, labels } = frame;
    const tint = RELATION_COLOR[relation];
    const far = frame.detail === "far";
    this.#rings.add(Ring.range, x, y + 0.04, z, reachOf("ambush"), tint, far ? 0.6 : 0.85);
    icons.icon("ambush", x, y + (far ? 0 : 0.95), z, far ? 24 : 26, 0, far ? 0 : 6 + Math.sin(shared.uTime.value * 1.8 + actor.seed * 6) * 2);
    if (far) return;
    const grow = frame.detail === "mid" ? clamp(frame.distance / 26, 1.15, 1.9) : 1;
    const bush = (bx: number, bz: number, size: number) => this.#figures.add("tuft", "near", bx, this.#surface.at(bx, bz) - 0.01, bz, size * 9, size, STILL, 0, 0, 0);
    const hero = army.hero ? `hero:${army.hero}` : "hero:bandit";
    this.#ghosts.add(hero, x, y, z, actor.yaw, grow * 1.1, packStyle(heroStyle(army.hero), actor.seed, true), 0, packStrike(1, 0), 0.8);
    for (let i = 0; i < 5; i++) bush(x + Math.cos(i * 1.26 + 0.5) * 0.26 * grow, z + Math.sin(i * 1.26 + 0.5) * 0.26 * grow, (1.7 + hash2(i, 77) * 0.9) * grow);
    actor.squad?.draw(this.#ghosts, this.#height, share, null, {
      crouch: 0.72,
      visit: (px, _, pz) => {
        bush(px + 0.1, pz + 0.13, 1.9);
        bush(px - 0.13, pz + 0.07, 1.5);
      },
    });
    if (relation === "mine") labels.put({ id: `a:${army.id}`, kind: "army", tone: "mine", text: "Đang nấp", priority: 9, lift: 34 }, x, y + 0.95, z);
  }

  #drawPigeon(actor: Actor, frame: Frame): void {
    const { army, relation } = actor;
    const travelled = clamp(((frame.now - army.start) / 1000) * army.speed, 0, actor.length);
    const climb = smoothstep(0, 3, travelled) * smoothstep(0, 2, actor.length - travelled);
    const y = actor.y + 0.5 + climb * 1.9 + Math.sin(shared.uTime.value * 2.2 + actor.seed * 9) * 0.1;
    if (frame.detail === "far") {
      frame.icons.icon("pigeon", actor.x, actor.y + 1, actor.z, 24, 0, 0, Math.PI - actor.yaw);
      return;
    }
    const grow = clamp(frame.distance / 17, 1.3, 3.2);
    this.#birds.add("pigeon", actor.x, y, actor.z, actor.yaw, grow, actor.seed, 1, 0);
    frame.decals.add(Decal.shadow, actor.x, actor.y + 0.02, actor.z, 0.22 * grow, SHADOW, 0.3);
    frame.decals.add(Decal.wave, actor.x, actor.y + 0.02, actor.z, 0.3 * grow, RELATION_COLOR[relation], 0.7);
  }

  #drawCart(actor: Actor, frame: Frame, grow: number, out: number): void {
    const { army } = actor;
    const marching = army.path.length > 1 && army.state !== "fight";
    for (let i = 0; i < (army.size > 3 ? 2 : 1); i++) {
      const back = 0.95 + i * 1.05;
      const travelled = clamp(((frame.now - army.start) / 1000) * army.speed, 0, actor.length) - back * grow;
      let x = actor.x - Math.sin(actor.yaw) * back * grow;
      let z = actor.z - Math.cos(actor.yaw) * back * grow;
      let yaw = actor.yaw;
      if (marching && travelled > 0) {
        const at = positionAt({ path: army.path, start: 0, speed: 1 }, travelled * 1000);
        x = at.x + 0.5 + actor.offX;
        z = at.y + 0.5 + actor.offZ;
        yaw = yawOf(Math.cos(at.angle), Math.sin(at.angle));
      }
      if (out < 0.3) continue;
      const y = this.#surface.at(x, z) + (marching ? Math.abs(Math.sin(shared.uTime.value * 7 + i)) * 0.02 : 0);
      this.#figures.add("cart", "near", x, y, z, yaw, grow * out, STILL, 0, 0, 0);
      if (frame.shade) frame.decals.add(Decal.shadow, x + frame.shade.x * 0.2, y + 0.02, z + frame.shade.z * 0.2, 0.5 * grow, SHADOW, 0.32);
    }
  }

}
