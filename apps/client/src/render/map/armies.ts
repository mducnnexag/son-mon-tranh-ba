import type { BranchId } from "@smtb/config";
import type { ArmyView } from "@smtb/protocol";
import { pathLength, positionAt } from "@smtb/sim/shared";
import { Color, Group } from "three";
import { armies, units } from "../../state/game.ts";
import { ModelPool } from "../common/batches.ts";
import { Decal, RELATION_DECAL } from "../common/decals.ts";
import { paper, shared } from "../common/materials.ts";
import { clamp, hashText, lerp, smoothstep, turn } from "../common/noise.ts";
import { HOE, INK, PAPER, RELATION_COLOR, type Relation, SHADOW } from "../common/palette.ts";
import { Flags } from "./flags.ts";
import { type Fighter } from "./fights.ts";
import { branchesOf, escortSlots, fightSlots, marchSlots, ringSlots, type Slot, troopCount } from "./formation.ts";
import type { Candidate } from "./picking.ts";
import { armyRelation } from "./relations.ts";
import { Squad, yawOf } from "./squad.ts";
import type { Surface } from "./surface.ts";
import { type Frame, inRect } from "./view-frame.ts";

const DUST = new Color("#dcc598");
const SPARK = new Color("#ffd98a");
const TORCH = new Color("#ff9b3d");

type Actor = {
  army: ArmyView;
  seed: number;
  squad: Squad | null;
  relation: Relation;
  /** Chỗ chủ tướng đang đứng trong cảnh. */
  x: number;
  y: number;
  z: number;
  yaw: number;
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

/** Khoảng trống giữa tâm đối thủ và hàng đầu quân mình. */
const FRONT: Record<Fighter["kind"], number> = { army: 0, stronghold: 1.85, bandit: 1.15, boss: 1.25 };

/** Mọi đạo quân đang nhìn thấy. */
export class ArmyLayer {
  readonly group = new Group();
  /** Còn đạo nào đang động trong khung nhìn không. */
  moving = false;
  #surface: Surface;
  #people: ModelPool;
  #things: ModelPool;
  #birds: ModelPool;
  #flags: Flags;
  #actors = new Map<string, Actor>();
  #turn = 0;
  #height: (x: number, z: number) => number;

  constructor(surface: Surface, people: ModelPool, flags: Flags) {
    this.#surface = surface;
    this.#people = people;
    this.#flags = flags;
    this.#things = new ModelPool(paper("still"));
    this.#birds = new ModelPool(paper("fly"), { extra: true });
    this.#height = (x, z) => surface.at(x, z);
    this.group.add(this.#things.group, this.#birds.group);
  }

  /** Vị trí một đạo trong cảnh, kể cả khi nó ở ngoài khung nhìn. */
  locate(id: string, now: number): { x: number; y: number; z: number } | null {
    const actor = this.#actors.get(id);
    if (actor) return actor;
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

  update(frame: Frame, foes: ReadonlyMap<string, Fighter>, gates: (x: number, y: number) => boolean): void {
    this.#turn++;
    this.moving = false;
    this.#things.begin();
    this.#birds.begin();
    const visible: Actor[] = [];
    for (const army of armies.values()) {
      const at = positionAt(army, frame.now);
      const x = at.x + 0.5;
      const z = at.y + 0.5;
      if (!inRect(frame.rect, x, z, 4)) continue;
      visible.push(this.#follow(army, x, z, at.angle, frame, foes.get(army.id), gates));
    }
    for (const [id, actor] of this.#actors) if (actor.seen !== this.#turn) this.#actors.delete(id);

    const wanted = visible.reduce((sum, a) => sum + (a.squad?.count ?? 0), 0);
    const share = Math.min(1, frame.quality.troops / Math.max(1, wanted));
    for (const actor of visible) this.#draw(actor, frame, foes.get(actor.army.id), share);
    this.#things.end();
    this.#birds.end();
  }

  #follow(army: ArmyView, x: number, z: number, angle: number, frame: Frame, foe: Fighter | undefined, gates: (x: number, y: number) => boolean): Actor {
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
        relation: armyRelation(army),
        x,
        y: 0,
        z,
        yaw,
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
    actor.x = x + actor.offX;
    actor.z = z + actor.offZ;
    actor.y = this.#surface.at(actor.x, actor.z);
    actor.yaw += turn(actor.yaw, yaw) * (1 - Math.exp(-frame.dt * 6));
    actor.seen = this.#turn;

    if (frame.detail === "near" && army.mode !== "scout") {
      const count = troopCount(army.size, frame.quality.troopsPerArmy);
      if (actor.squad?.count !== count) {
        const branches: BranchId[] = branchesOf(count, army.own?.troops, actor.seed);
        actor.squad = new Squad(army.sect ?? "bandit", branches, actor.seed);
      }
      this.#array(actor, actor.squad, frame, marching, foe);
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
      const slots = army.mode === "escort" ? escortSlots(count) : marchSlots(count);
      const travelled = clamp(((frame.now - army.start) / 1000) * army.speed, 0, actor.length);
      // Hàng sau đi đúng vết chân chủ tướng, nên cả đạo uốn theo đường gấp khúc.
      const trail = { path: army.path, start: 0, speed: 1 };
      for (let i = 0; i < count; i++) {
        const slot = slots[i]!;
        const back = travelled + slot.ahead;
        const at = positionAt(trail, Math.max(0, back) * 1000);
        const cos = Math.cos(at.angle);
        const sin = Math.sin(at.angle);
        const lag = Math.min(0, back);
        squad.place(i, at.x + 0.5 + cos * lag - sin * slot.side + actor.offX, at.y + 0.5 + sin * lag + cos * slot.side + actor.offZ, yawOf(cos, sin), frame.dt);
      }
      return;
    }
    let slots: readonly Slot[];
    let front = 0.35;
    if (army.state === "gather") {
      slots = ringSlots(count, 0.95);
      front = 0;
    } else {
      slots = fightSlots(count);
      if (foe) {
        const gap = Math.hypot(foe.x + 0.5 - actor.x, foe.y + 0.5 - actor.z);
        front = foe.kind === "army" ? Math.min(gap / 2 - 0.46, 0.75) : gap - FRONT[foe.kind];
      } else if (army.state !== "fight") {
        front = -0.35;
      }
    }
    const forwardX = Math.sin(actor.yaw);
    const forwardZ = Math.cos(actor.yaw);
    for (let i = 0; i < count; i++) {
      const slot = slots[i]!;
      const ahead = slot.ahead + front;
      const x = actor.x + forwardX * ahead + forwardZ * slot.side;
      const z = actor.z + forwardZ * ahead - forwardX * slot.side;
      const yaw = army.state === "gather" ? yawOf(actor.x - x, actor.z - z) : actor.yaw;
      squad.place(i, x, z, yaw, frame.dt);
    }
  }

  #draw(actor: Actor, frame: Frame, foe: Fighter | undefined, share: number): void {
    const { army, relation } = actor;
    const { decals, icons, particles, night } = frame;
    const tint = RELATION_COLOR[relation];
    const marching = army.path.length > 1 && (army.state === "march" || army.state === "return");
    const fighting = army.state === "fight";
    const scout = army.mode === "scout";
    if (marching || fighting) this.moving = true;

    if (scout) {
      this.#drawPigeon(actor, frame);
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
    const strike = fighting ? 1 : army.state === "gather" ? 0.45 : 0;

    // Chủ tướng đứng trước hàng quân. Khi giao chiến thì xông lên ngang hàng đầu.
    let lead = marching ? 0 : army.state === "gather" ? 0.1 : 0.42;
    if (fighting && foe) {
      const gap = Math.hypot(foe.x + 0.5 - actor.x, foe.y + 0.5 - actor.z);
      lead = foe.kind === "army" ? Math.min(gap / 2 - 0.26, 1) : gap - FRONT[foe.kind] + 0.15;
    }
    const hx = actor.x + Math.sin(actor.yaw) * lead;
    const hz = actor.z + Math.cos(actor.yaw) * lead;
    const hy = this.#surface.at(hx, hz);
    const hero = army.hero ? `hero:${army.hero}` : "hero:bandit";
    const walk = marching ? 1 : 0;
    if (out > 0.05) this.#people.add(hero, hx, hy, hz, actor.yaw, grow * out * (fighting ? 1.3 : 1.15), actor.seed, walk, strike);

    const ring = (marching ? 0.56 : 0.66) * grow;
    decals.add(RELATION_DECAL[relation], hx, hy + 0.03, hz, ring * Math.max(0.4, out), tint, 0.95);
    if (frame.shade) decals.add(Decal.shadow, hx + frame.shade.x * 0.2, hy + 0.02, hz + frame.shade.z * 0.2, 0.3 * grow, SHADOW, 0.34 * out);

    // Cờ đi ngay sau chủ tướng, tô màu theo quan hệ.
    const fx = actor.x - Math.sin(actor.yaw) * 0.32 * grow + Math.cos(actor.yaw) * 0.3 * grow;
    const fz = actor.z - Math.cos(actor.yaw) * 0.32 * grow - Math.sin(actor.yaw) * 0.3 * grow;
    if (out > 0.5) this.#flags.add(fx, this.#surface.at(fx, fz), fz, grow * 0.78, tint, actor.seed);

    if (army.mode === "escort") this.#drawCart(actor, frame, grow, out);

    if (actor.squad) {
      const shown = Math.ceil(actor.squad.count * share);
      const gateAt = (edge: readonly [number, number]) => (x: number, z: number) => smoothstep(0.9, 1.7, Math.hypot(x - edge[0] - 0.5, z - edge[1] - 0.5));
      const size = actor.gateStart && travelled < 8 ? gateAt(army.path[0]!) : actor.gateEnd && actor.length - travelled < 3 ? gateAt(army.path[army.path.length - 1]!) : undefined;
      actor.squad.draw(this.#people, this.#height, shown, 1, strike, size);
      if (frame.shade && out > 0.4) {
        const { shade } = frame;
        actor.squad.each(shown, (x, z) => decals.add(Decal.shadow, x + shade.x * 0.13, this.#surface.at(x, z) + 0.015, z + shade.z * 0.13, 0.2, SHADOW, 0.3));
      }
    }

    if (night > 0.3) {
      decals.add(Decal.glow, hx, hy + 0.05, hz, 1.5 * grow, TORCH, 0.34 * night);
      icons.icon("glow", hx, hy + 0.75 * grow, hz, 24, 0, 0, 0, 0.5 * night, TORCH);
    }
    if (fighting) this.#fightFx(actor, frame, foe, hx, hy, hz);
    else if (marching && out > 0.8 && shared.uTime.value > actor.next) {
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
      // Thanh quân lùi về phía sau hàng quân, nếu không thanh của hai bên đè lên nhau.
      const bx = hx - Math.sin(actor.yaw) * 1.05 * grow;
      const bz = hz - Math.cos(actor.yaw) * 1.05 * grow;
      icons.bar(bx, hy + 0.95 * grow, bz, 46, 10, tint, actor.left, actor.rage);
    }
    if (relation === "mine" && out > 0.5) {
      const total = army.own ? Object.values(army.own.troops).reduce((sum, n) => sum + n, 0) : 0;
      if (total > 0) {
        frame.labels.put(
          { id: `a:${army.id}`, kind: "army", tone: "mine", text: `${total.toLocaleString("vi-VN")} quân`, priority: 9, lift: fighting ? 34 : 14 },
          hx,
          hy + 0.95 * grow,
          hz,
        );
      }
    }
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
      this.#things.add("cart", x, y, z, yaw, grow * out);
      if (frame.shade) frame.decals.add(Decal.shadow, x + frame.shade.x * 0.2, y + 0.02, z + frame.shade.z * 0.2, 0.5 * grow, SHADOW, 0.32);
    }
  }

  /** Tia lửa chạm binh khí, bụi dưới chân và giấy vụn tung lên ở tuyến giao tranh. */
  #fightFx(actor: Actor, frame: Frame, foe: Fighter | undefined, x: number, y: number, z: number): void {
    const time = shared.uTime.value;
    if (time < actor.next) return;
    const near = frame.detail === "near";
    actor.next = time + (near ? 0.13 : 0.4) * (0.7 + Math.random() * 0.6) * (frame.quality.level > 1 ? 1.8 : 1);
    const { particles } = frame;
    const spread = actor.squad ? 1.1 : 0.4;
    const side = (Math.random() - 0.5) * 2 * spread;
    const ahead = foe ? 0.22 : 0.35;
    const px = x + Math.sin(actor.yaw) * ahead + Math.cos(actor.yaw) * side;
    const pz = z + Math.cos(actor.yaw) * ahead - Math.sin(actor.yaw) * side;
    const scale = near ? 1 : 1.8;
    particles.spark(px, y + (0.3 + Math.random() * 0.3) * scale, pz, (0.13 + Math.random() * 0.14) * scale, SPARK, 0.22);
    if (Math.random() < 0.55) {
      const up = Math.random();
      particles.bit({
        x: px,
        y: y + 0.3,
        z: pz,
        vx: (Math.random() - 0.5) * 1.3,
        vy: 1.1 + up,
        vz: (Math.random() - 0.5) * 1.3,
        size: 0.05 + Math.random() * 0.035,
        spin: 4 + Math.random() * 7,
        gravity: -1.5,
        drag: 1.4,
        life: 1.5,
        tint: up > 0.66 ? RELATION_COLOR[actor.relation] : up > 0.3 ? PAPER : HOE,
      });
    }
    if (Math.random() < 0.5) {
      particles.puff({ x: px, y: y + 0.04, z: pz, vx: (Math.random() - 0.5) * 0.5, vy: 0.25, vz: (Math.random() - 0.5) * 0.5, size: 0.1 * scale, grow: 2.2, life: 0.9, spin: 1, tint: Math.random() < 0.15 ? INK : DUST });
    }
  }
}
