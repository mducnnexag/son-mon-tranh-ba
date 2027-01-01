import type { Signal } from "@preact/signals";
import { BUILDINGS, type BuildingId, type HeroId, SECT_HEROES, TROOPS, type SectId } from "@smtb/config";
import { buildings as buildingText } from "@smtb/text";
import { Color, Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { getModel, type Lod, type ModelId, strongholdSlots } from "../../models/index.ts";
import { effects, me, resources, worldNow } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { duration } from "../../ui/kit/format.ts";
import { upgradeBlock } from "../../ui/logic/buildings.ts";
import { ModelPool } from "../common/batches.ts";
import { createDaylight, daylightAt, hourOfDay } from "../common/daylight.ts";
import { Decal, GroundDecals } from "../common/decals.ts";
import { Billboards } from "../common/icons.ts";
import type { LabelLayer } from "../common/labels.ts";
import { LightRig } from "../common/light-rig.ts";
import { paper, shared } from "../common/materials.ts";
import { clamp, lerp, smoothstep } from "../common/noise.ts";
import { PAPER, SHADOW } from "../common/palette.ts";
import { Particles } from "../common/particles.ts";
import type { Quality } from "../common/quality.ts";
import { forcedHour, type Pace, type SceneView } from "../view.ts";
import { Mist, Motes, SkyMood } from "./air.ts";
import { Backdrop } from "./backdrop.ts";
import { clampPose, farPitch, fitMountain, FOV, focusAt, pitchAt, type Pose, type Range } from "./orbit.ts";
import { HomePeople, standAt, type Workplace } from "./people.ts";
import { pickBuilding } from "./pick-building.ts";
import { buildingModel, Sites } from "./sites.ts";

const FULL_AFTER_MS = 450;
/** Không ai chạm vào lâu chừng này thì vẽ thưa lại cho đỡ tốn pin. */
const DROWSY_AFTER_MS = 60_000;
const NEAREST = 11;
const FOCUS_DISTANCE = 16;
const LANTERN = new Color("#ffc56b");
/** Đèn đá hai bên lối đi. */
const LAMPS: readonly (readonly [number, number, number])[] = [
  [-0.85, 0.7, 6.3], [0.85, 0.7, 6.3], [-0.95, 0.7, 3.0], [-0.95, 3.1, -0.75], [0.95, 3.1, -0.95], [-0.95, 3.1, -2.7], [0.95, 3.1, -3.3], [-1.1, 5.8, -6.2], [0.95, 5.8, -6.25],
];
/** Mỗi khung hình dành chừng này mili giây dựng model cho phái sắp hiện ra. */
const BUILD_MS = 7;
/** Phần lá hoa được vẽ ở từng mức chất lượng. */
const MOTE_SHARE = [1, 0.8, 0.5, 0] as const;
const TOTAL_LEVELS = Object.fromEntries(BUILDINGS.map((b) => [b, 9])) as Record<BuildingId, number>;

/**
 * Sơn môn của mình (`play`) và cảnh nền của màn hình chào (`intro`).
 * Cùng một ngọn núi: `intro` không có nhãn, không nhận chạm, camera tự trôi chậm trong sương.
 */
export class HomeView implements SceneView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 1, 220);
  #canvas: HTMLCanvasElement;
  #labels: LabelLayer;
  #intro: boolean;
  #preview: Signal<SectId | null> | undefined;
  #rig = new LightRig(this.scene);
  #day = createDaylight();
  #backdrop = new Backdrop();
  #mountain = new Mesh(undefined, paper("still"));
  #sites = new Sites();
  #people = new HomePeople();
  #lamps = new ModelPool(paper("still"));
  #decals = new GroundDecals(this.scene, 80, 40);
  #icons = new Billboards(this.scene, 24);
  #particles = new Particles(this.scene, 320);
  #motes = new Motes();
  #mist = new Mist();
  #mood = new SkyMood();
  /** Model của phái đang chờ hiện, dựng dần trong lúc sương còn che. */
  #queue: { sect: SectId; left: [ModelId, Lod][] } | null = null;
  #quality!: Quality;
  #sect: SectId | null = null;
  #active = false;
  #width = 1;
  #height = 1;
  #portrait = true;
  /** Điện thoại xoay ngang: núi nhỏ lại mà nhãn vẫn cỡ ấy. */
  #short = false;
  #range: Range = { near: NEAREST, far: 40 };
  /** Hình dời xuống bao nhiêu điểm ảnh để núi nằm dưới thanh tài nguyên. */
  #lower = 0;
  #touchedAt = 0;
  #pose: Pose = { yaw: 0, climb: 0.5, distance: 40 };
  /** Camera đang ở đâu. Mỗi khung hình nó trượt dần về chỗ `#pose` hoặc công trình đang mở. */
  #eye = { x: 0, y: 3, z: 0, yaw: 0.3, pitch: 0.6, distance: 60, shiftX: 0, shiftY: 0 };
  #settled = false;
  #pointers = new Map<number, { x: number; y: number }>();
  #pinch = 0;
  #spin = 0;
  #veil = 0;
  #openable = new Set<BuildingId>();
  #checkedAt = 0;
  #craftAt = 0;
  #smokeAt = 0;
  #seen: unknown = null;
  #cleanups: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, labels: LabelLayer, mode: "play" | "intro", preview?: Signal<SectId | null>) {
    this.#canvas = canvas;
    this.#labels = labels;
    this.#intro = mode === "intro";
    this.#preview = preview;
    canvas.style.touchAction = "none";
    this.#mountain.castShadow = this.#mountain.receiveShadow = true;
    // Vẽ núi trước để hình vẽ trên mặt đất đè lên được.
    this.#mountain.renderOrder = -4;
    this.scene.add(this.#backdrop.group, this.#mountain, this.#sites.group, this.#people.pool.group, this.#people.figures.mesh, this.#lamps.group, this.#motes.mesh, this.#mist.mesh);
    this.#lamps.begin();
    for (const [x, y, z] of LAMPS) this.#lamps.add("lantern", x, y, z, 0, 0.72);
    this.#lamps.end();
    if (this.#intro) return;
    const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      canvas.addEventListener(type, handler, options);
      this.#cleanups.push(() => canvas.removeEventListener(type, handler, options));
    };
    listen("pointerdown", (e) => this.#down(e));
    listen("pointermove", (e) => this.#move(e));
    for (const type of ["pointerup", "pointercancel"] as const) listen(type, (e) => this.#up(e));
    listen("wheel", (e) => this.#wheel(e), { passive: false });
    const key = (event: KeyboardEvent) => this.#key(event);
    window.addEventListener("keydown", key);
    this.#cleanups.push(() => window.removeEventListener("keydown", key));
    this.#cleanups.push(
      effects.on((effect) => {
        if (this.#active && effect.kind === "build_done" && effect.stronghold === me.peek()?.id) this.#sites.celebrate(effect.building, performance.now(), this.#particles);
      }),
    );
  }

  get pace(): Pace {
    const quiet = performance.now() - this.#touchedAt;
    if (!this.#intro && (quiet < FULL_AFTER_MS || !this.#settled)) return "full";
    return this.#intro || quiet < DROWSY_AFTER_MS ? "live" : "idle";
  }

  enter(): void {
    this.#active = true;
    this.#touchedAt = performance.now();
    this.#pointers.clear();
    this.#pose = { yaw: 0, climb: 0.5, distance: this.#range.far };
    // Mở cảnh từ xa và hơi lệch rồi lướt vào chỗ.
    Object.assign(this.#eye, { ...focusAt(0.5), yaw: 0.32, pitch: 0.5, distance: this.#range.far * 1.35, shiftX: 0, shiftY: 0 });
  }

  leave(): void {
    this.#active = false;
    this.#pointers.clear();
    this.camera.clearViewOffset();
  }

  resize(width: number, height: number): void {
    const full = Math.abs(this.#pose.distance - this.#range.far) < 0.5;
    this.#width = width;
    this.#height = height;
    this.#portrait = width / height < 0.85;
    this.#short = !this.#portrait && height < 480;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // Trên điện thoại, thanh tài nguyên và việc đang chờ chiếm gần một phần ba phía trên, hàng đợi và thanh chuyển mục chiếm phía dưới.
    const [top, bottom] = this.#portrait ? [0.315, 0.16] : this.#short ? [0.18, 0.17] : [0.1, 0.12];
    const fit = fitMountain(width / height, farPitch(this.#portrait), top!, bottom!);
    this.#range = { near: NEAREST, far: fit.distance };
    this.#lower = fit.shift * height;
    this.#pose = clampPose(full ? { ...this.#pose, distance: this.#range.far } : this.#pose, this.#range);
    this.#touchedAt = performance.now();
  }

  setQuality(quality: Quality): void {
    this.#quality = quality;
    this.#rig.shadows = quality.shadows;
    this.#seen = null;
    if (this.#sect) this.#dress(this.#sect);
  }

  // ───────────── Điều khiển ─────────────

  #down(event: PointerEvent): void {
    if (!this.#active || event.button !== 0) return;
    this.#canvas.setPointerCapture(event.pointerId);
    this.#pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.#pinch = this.#gap();
    this.#spin = 0;
    this.#touchedAt = performance.now();
  }

  #gap(): number {
    const [a, b] = [...this.#pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  #move(event: PointerEvent): void {
    const last = this.#pointers.get(event.pointerId);
    if (!this.#active || !last) return;
    const dx = (event.clientX - last.x) / this.#pointers.size;
    const dy = (event.clientY - last.y) / this.#pointers.size;
    last.x = event.clientX;
    last.y = event.clientY;
    const reach = this.#pose.distance / this.#range.far;
    const turned = -dx * (1.9 / Math.min(this.#width, 900)) * lerp(0.6, 1, reach);
    this.#spin = turned;
    this.#pose.yaw += turned;
    this.#pose.climb += (dy / this.#height) * this.#pose.distance * 0.036;
    if (this.#pointers.size >= 2) {
      const gap = this.#gap();
      if (this.#pinch > 0 && gap > 0) this.#pose.distance *= this.#pinch / gap;
      this.#pinch = gap;
    }
    this.#pose = clampPose(this.#pose, this.#range);
    this.#touchedAt = performance.now();
  }

  #up(event: PointerEvent): void {
    if (!this.#pointers.delete(event.pointerId)) return;
    // Thả tay khi đang quay thì núi còn trôi thêm một chút.
    if (this.#pointers.size === 0) this.#pose = clampPose({ ...this.#pose, yaw: this.#pose.yaw + clamp(this.#spin * 7, -0.22, 0.22) }, this.#range);
    this.#pinch = this.#gap();
    this.#touchedAt = performance.now();
  }

  #wheel(event: WheelEvent): void {
    if (!this.#active) return;
    event.preventDefault();
    this.#pose = clampPose({ ...this.#pose, distance: this.#pose.distance * Math.exp(clamp(event.deltaY, -120, 120) * 0.0012) }, this.#range);
    this.#touchedAt = performance.now();
  }

  #key(event: KeyboardEvent): void {
    if (!this.#active || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable], [role=tablist]")) return;
    const move = { ArrowLeft: [0.14, 0], ArrowRight: [-0.14, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[event.key];
    if (!move) return;
    event.preventDefault();
    this.#pose = clampPose({ ...this.#pose, yaw: this.#pose.yaw + move[0]!, climb: this.#pose.climb + move[1]! }, this.#range);
    this.#touchedAt = performance.now();
  }

  tap(x: number, y: number): void {
    if (this.#intro) return;
    this.#touchedAt = performance.now();
    const building = pickBuilding(this.#sites.spotted(this.#toScreen, new Vector3()), x, y);
    if (!building) return;
    this.#sites.pop(building, performance.now(), 0.12);
    panel.value = { kind: "building", building };
  }

  #toScreen = (x: number, y: number, z: number, out: Vector3): Vector3 => {
    out.set(x, y, z);
    const depth = out.distanceTo(this.camera.position);
    out.project(this.camera);
    return out.set((out.x * 0.5 + 0.5) * this.#width, (0.5 - out.y * 0.5) * this.#height, depth);
  };

  // ───────────── Camera ─────────────

  #moveCamera(now: number, dt: number): void {
    const eye = this.#eye;
    const open = this.#intro ? null : panel.peek();
    let goal: typeof eye;
    if (this.#intro) {
      const wide = this.#width >= 900;
      goal = {
        x: 0, y: this.#portrait ? 0.5 : 4.4, z: -3, yaw: Math.sin(now * 0.00007) * 0.5, pitch: 0.2 + Math.sin(now * 0.00011) * 0.03,
        distance: this.#portrait ? 62 : 40, shiftX: wide ? -this.#width * 0.19 : 0, shiftY: this.#portrait ? this.#height * 0.045 : 0,
      };
    } else if (open?.kind === "building" && this.#pointers.size === 0) {
      // Đưa công trình đang mở vào phần màn hình mà bảng không che.
      const slot = strongholdSlots[open.building];
      const site = this.#sites.get(open.building);
      const wide = this.#width >= 900;
      goal = {
        x: slot.x, y: slot.y + site.height * 0.45, z: slot.z, yaw: clamp(slot.rotation - slot.x * 0.05, -0.5, 0.5), pitch: 0.5,
        distance: this.#portrait ? FOCUS_DISTANCE * 1.6 : FOCUS_DISTANCE, shiftX: wide ? 228 : 0, shiftY: wide ? 0 : this.#height * 0.11,
      };
    } else {
      const { yaw, climb, distance } = this.#pose;
      goal = { ...focusAt(climb), yaw, pitch: pitchAt(distance, this.#range, this.#portrait), distance, shiftX: 0, shiftY: this.#lower * smoothstep(this.#range.near, this.#range.far, distance) };
    }
    const ease = 1 - Math.exp(-dt * (this.#pointers.size > 0 ? 18 : this.#intro ? 1.5 : 5.5));
    let left = 0;
    for (const key of ["x", "y", "z", "yaw", "pitch", "distance", "shiftX", "shiftY"] as const) {
      const gap = goal[key] - eye[key];
      left = Math.max(left, Math.abs(gap) * (key === "yaw" || key === "pitch" ? 20 : key.startsWith("shift") ? 0.03 : 1));
      eye[key] += gap * ease;
    }
    this.#settled = left < 0.03;
    const { camera } = this;
    const flat = Math.cos(eye.pitch) * eye.distance;
    camera.position.set(eye.x + Math.sin(eye.yaw) * flat, eye.y + Math.sin(eye.pitch) * eye.distance, eye.z + Math.cos(eye.yaw) * flat);
    camera.lookAt(eye.x, eye.y, eye.z);
    camera.setViewOffset(this.#width, this.#height, eye.shiftX, eye.shiftY, this.#width, this.#height);
    camera.updateMatrixWorld();
  }

  // ───────────── Mỗi khung hình ─────────────

  #sync(dt: number): void {
    if (this.#intro) {
      const wanted = this.#preview?.value ?? this.#sect ?? "thieu_lam";
      // Đổi phái: sương dâng kín, đổi núi, rồi sương tan.
      const swap = wanted !== this.#sect;
      if (this.#sect === null) this.#veil = 1;
      this.#veil = clamp(this.#veil + (swap ? dt * 3.2 : -dt * 1.3), 0, 1);
      if (!swap) {
        this.#queue = null;
        return;
      }
      if (!this.#prepare(wanted) || this.#veil < 1) return;
      const old = this.#sect;
      this.#setSect(wanted);
      this.#sites.set(wanted, TOTAL_LEVELS, []);
      // Ba hiệp khách đầu bảng của phái ra đón.
      this.#people.set(wanted, undefined, 1_400, SECT_HEROES[wanted].slice(-3).reverse(), 3.7, this.#quality.troopsPerArmy);
      // Ba ngọn núi cùng nằm trong bộ nhớ đồ họa thì phí: bỏ ngọn vừa rời đi.
      if (old) getModel(`mountain:${old}`).dispose();
      return;
    }
    const player = me.peek();
    if (!player || player === this.#seen) return;
    this.#seen = player;
    this.#setSect(player.sect);
    this.#sites.set(player.sect, player.buildings, player.builds);
    const total = TROOPS.reduce((sum, troop) => sum + (player.troops[troop] ?? 0), 0);
    const home = player.heroes.filter((h) => h.armyId === null).map((h) => h.id);
    const yard = this.#sites.get("training");
    const { box } = yard;
    this.#people.set(player.sect, player.troops, total, home, (box.max.x - box.min.x) * yard.scale * 0.95, this.#quality.troopsPerArmy);
  }

  /** Dựng dần model của phái sắp hiện, mỗi khung hình một ít để chữ và nút vẫn mượt. Trả về `true` khi đã đủ. */
  #prepare(sect: SectId): boolean {
    if (this.#queue?.sect !== sect) {
      const left: [ModelId, Lod][] = [[`mountain:${sect}`, "near"]];
      for (const building of BUILDINGS) for (const lod of ["near", "far"] as const) left.push([buildingModel(building, sect, TOTAL_LEVELS[building]), lod]);
      for (const hero of SECT_HEROES[sect].slice(-3)) for (const lod of ["near", "far"] as const) left.push([`hero:${hero}`, lod]);
      this.#queue = { sect, left };
    }
    const { left } = this.#queue;
    const start = performance.now();
    while (left.length > 0 && performance.now() - start < BUILD_MS) getModel(...left.pop()!);
    return left.length === 0;
  }

  #dress(sect: SectId): void {
    const share = MOTE_SHARE[this.#quality.level] ?? 0;
    this.#motes.wear(sect, share);
    this.#mist.wear(sect, share);
  }

  #setSect(sect: SectId): void {
    if (this.#sect === sect) return;
    this.#sect = sect;
    this.#mountain.geometry = getModel(`mountain:${sect}`);
    this.#dress(sect);
  }

  update(now: number, dt: number): void {
    this.#sync(dt);
    this.#moveCamera(now, dt);
    const time = shared.uTime.value;
    const day = daylightAt(forcedHour ?? (this.#intro ? 7.2 : hourOfDay(worldNow())), this.#day);
    this.#mood.blend(this.#sect ?? "thieu_lam", day, dt);
    const eye = this.#eye;
    const near = this.#intro ? eye.distance - 6 : eye.distance + 8;
    const far = eye.distance + 44;
    const veil = smoothstep(0, 1, this.#veil);
    this.#rig.apply(this.scene, day, FOCUS, 15.5, lerp(near, -8, veil), lerp(far, eye.distance * 0.55, veil));
    this.#backdrop.update(time, this.camera, day, this.#intro ? 0.13 : -eye.pitch + (this.#portrait ? 0.19 : 0.205), this.#mood.high);

    const fake = !this.#quality.shadows;
    const { night } = day;
    this.#decals.begin();
    this.#icons.begin();
    this.#sites.update(now, this.#particles);
    const busy = this.#sites.list.filter((s) => s.busy);
    const player = me.peek();
    const sites = busy.map(workplace);
    const clinic = !this.#intro && player?.healing ? workplace(this.#sites.get("clinic")) : null;
    if (!this.#intro && player) this.#craft(now, time, sites[0] ?? null, clinic);
    this.#people.update(
      time, dt, night, !this.#intro && player?.training != null,
      sites, clinic,
      `troop:${this.#sect ?? "thieu_lam"}:guard`, fake ? this.#decals : null,
    );
    if (fake) for (const s of this.#sites.list) this.#decals.add(Decal.shadow, s.at.x - 0.3, s.at.y + 0.03, s.at.z + 0.1, 2.1, SHADOW, 0.3);
    if (night > 0.1) this.#light(time, night);
    this.#smoke(now, time);
    this.#decals.end();
    this.#icons.end();
    this.#particles.flush();
    if (!this.#intro) this.#label(now);
  }

  #light(time: number, night: number): void {
    LAMPS.forEach(([x, y, z], i) => {
      const flicker = 0.9 + 0.1 * Math.sin(time * 7 + i * 2.4);
      this.#decals.add(Decal.glow, x, y + 0.05, z, 1.5, LANTERN, 0.5 * night);
      this.#icons.icon("glow", x, y + 0.36, z, clamp(700 / this.#eye.distance, 14, 48), 0, 0, 0, 0.7 * night * flicker, LANTERN);
    });
    for (const site of this.#sites.list) {
      const slot = strongholdSlots[site.building];
      this.#decals.add(Decal.glow, slot.x + Math.sin(slot.rotation) * 0.8, slot.y + 0.06, slot.z + Math.cos(slot.rotation) * 0.8, 2.3, LANTERN, 0.42 * night);
    }
  }

  /** A Linh sắc thuốc, Mộc Đinh đục đẽo: hơi thuốc và dăm gỗ bay lên khi họ rảnh ở nhà và nhà đang có việc cho họ. */
  #craft(now: number, time: number, site: Workplace | null, clinic: Workplace | null): void {
    if (now < this.#craftAt) return;
    this.#craftAt = now + 130;
    const idle = (id: HeroId) => me.peek()!.heroes.some((h) => h.id === id && h.armyId === null);
    const spin = Math.sin(time * 7.3);
    if (site && idle("moc_dinh")) {
      const at = standAt(site);
      const [x, z] = [at.x + Math.sin(at.yaw) * 0.42, at.z + Math.cos(at.yaw) * 0.42];
      for (const side of [-1, 1]) this.#particles.bit({ x, y: at.y + 0.42, z, vx: side * 0.5 + spin * 0.3, vy: 1.5 + spin * 0.4, vz: 0.5 * Math.cos(time * 5), gravity: -3.4, size: 0.06, life: 0.95, spin: 7, tint: side > 0 ? CHIP : PAPER });
    }
    if (clinic && idle("a_linh")) {
      const at = standAt(clinic);
      const [x, z] = [at.x + Math.sin(at.yaw) * 0.45, at.z + Math.cos(at.yaw) * 0.45];
      this.#particles.puff({ x, y: at.y + 0.3, z, vx: 0.1 * spin, vy: 0.55, vz: 0, size: 0.06, grow: 3, drag: 0.2, life: 2.1, spin: 0.6, tint: HERB });
      if (spin > 0.35) this.#particles.bit({ x: x + spin * 0.3, y: at.y + 0.9, z, vx: -spin * 0.35, vy: -0.25, vz: 0, size: 0.07, life: 1.3, spin: 3, tint: LEAF });
    }
  }

  /** Khói hương và khói sắc thuốc. */
  #smoke(now: number, time: number): void {
    if (now > this.#smokeAt) {
      this.#smokeAt = now + 620;
      for (const [id, dx, dy, dz] of [["clinic", 0.8, 1, 0.45], ["main_hall", 0, 0.9, 1.35]] as const) {
        const slot = strongholdSlots[id];
        const site = this.#sites.get(id);
        this.#particles.puff({
          x: slot.x + dx * site.scale, y: slot.y + dy * site.scale, z: slot.z + dz * site.scale, vx: 0.12 + Math.sin(time * 0.3) * 0.08, vy: 0.42, vz: 0,
          size: 0.055, grow: 3.4, drag: 0.15, life: 3.4, spin: 0.5, tint: PAPER,
        });
      }
    }
  }

  #label(now: number): void {
    const player = me.peek();
    if (!player) return;
    if (now - this.#checkedAt > 500) {
      this.#checkedAt = now;
      const have = resources.peek();
      this.#openable.clear();
      if (have) for (const building of BUILDINGS) if (upgradeBlock(player, have, building) === null) this.#openable.add(building);
    }
    const at = worldNow();
    const open = panel.peek();
    this.#labels.begin(this.camera, this.#width, this.#height);
    for (const site of this.#sites.list) {
      const { building } = site;
      const slot = strongholdSlots[building];
      const job = player.builds.find((b) => b.building === building);
      const progress = job && { share: clamp((at - job.start) / Math.max(1, job.end - job.start), 0, 1), text: duration(Math.max(0, Math.ceil((job.end - at) / 1000))) };
      // Trên điện thoại, nhãn của hai nhà trên đỉnh treo dưới thềm để không chui vào dưới thanh hàng đợi.
      // Trúc Lâm đứng ngay trước Khoáng Động nên cũng treo dưới thềm, nếu không nhãn che mất nóc nhà sau.
      const below = (building === "lumber" && !this.#short) || (this.#portrait && SUMMIT[building] !== undefined);
      // Xoay ngang thì hai bên núi trống, nên nhãn của nhà bên nào dạt ra bên ấy. Bên trái có thẻ nhiệm vụ nên dạt ít hơn.
      const aside = this.#portrait ? (SUMMIT[building] ?? 0) : this.#short && slot.x !== 0 ? (slot.x > 0 ? 3.6 : -2.6) : 0;
      // Dược Lư đứng ngay dưới Tàng Kinh Các. Nhà lên cấp thì cao thêm, không hạ nhãn xuống thì nó đẩy mất nhãn Tàng Kinh Các.
      const height = this.#portrait && building === "clinic" ? Math.min(site.height, 1.2) : site.height;
      const focused = open?.kind === "building" && open.building === building;
      this.#labels.put(
        {
          id: building, kind: "building", badge: String(player.buildings[building]), text: buildingText[building].name,
          arrow: this.#openable.has(building), priority: focused ? 9 : job ? 6 : this.#openable.has(building) ? 4 : building === "main_hall" ? 3.5 : 3, lift: !below ? (this.#short && building === "wall" ? -8 : 4) : building === "lumber" ? -30 : -26, ...(progress && { progress }),
        },
        slot.x + aside, slot.y + (below ? 0 : height), slot.z + (below ? 1.5 * site.scale : 0),
      );
    }
    this.#labels.end(now);
  }

  dispose(): void {
    for (const cleanup of this.#cleanups) cleanup();
    this.#backdrop.dispose();
    this.#sites.dispose();
    this.#people.dispose();
    this.#lamps.dispose();
    this.#decals.dispose();
    this.#icons.dispose();
    this.#particles.dispose();
    this.#motes.dispose();
    this.#mist.dispose();
    this.#rig.dispose();
    this.scene.clear();
  }
}

const FOCUS = new Vector3(0, 3, -1.2);
const CHIP = new Color("#d9a35c");
const HERB = new Color("#cfe3b4");
const LEAF = new Color("#6f9a4a");
const workplace = ({ building, scale }: { building: BuildingId; scale: number }): Workplace => ({ ...strongholdSlots[building], yaw: strongholdSlots[building].rotation, reach: 1.35 * scale });
/** Hai nhà trên đỉnh, và độ dịch ngang của nhãn. Trên điện thoại hai nhãn này đè nhau, không dịch thì Tàng Kinh Các mất tên. */
const SUMMIT: Partial<Record<BuildingId, number>> = { main_hall: -0.6, library: 0.8 };
