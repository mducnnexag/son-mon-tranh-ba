import { BRANCHES, type SectId } from "@smtb/config";
import type { Target } from "@smtb/protocol";
import type { Terrain } from "@smtb/sim/shared";
import { Color, MathUtils, PerspectiveCamera, Plane, Raycaster, Scene, TOUCH, Vector2, Vector3 } from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { getModel, type ModelId } from "../../models/index.ts";
import { setView } from "../../net/link.ts";
import { armies, armiesRev, guild, me, objects, objectsRev, strongholds, strongholdsRev, worldNow } from "../../state/game.ts";
import { cameraAt, cameraTo, pickingCell, selection } from "../../state/ui.ts";
import { siteProblem } from "../../ui/logic/site.ts";
import { MixedPool, ModelPool } from "../common/batches.ts";
import { createDaylight, daylightAt, hourOfDay } from "../common/daylight.ts";
import { Decal, GroundDecals } from "../common/decals.ts";
import { Billboards } from "../common/icons.ts";
import { LabelLayer } from "../common/labels.ts";
import { LightRig } from "../common/light-rig.ts";
import { paper } from "../common/materials.ts";
import { personShade, tuft } from "../common/simple-shapes.ts";
import { clamp } from "../common/noise.ts";
import { HOE, RELATION_COLOR } from "../common/palette.ts";
import { Particles } from "../common/particles.ts";
import type { Quality } from "../common/quality.ts";
import { BattleFx, type Spot } from "../fx/battle-fx.ts";
import { scaffold } from "../home/scaffold.ts";
import { forcedHour, type Pace, type SceneView } from "../view.ts";
import { ArmyLayer } from "./armies.ts";
import { bossPart } from "./boss-pose.ts";
import { CloudSea } from "./cloud-sea.ts";
import { type Fighter, pairFoes } from "./fights.ts";
import { Flags } from "./flags.ts";
import { type Candidate, pickTarget } from "./picking.ts";
import { PlaceLayer } from "./places.ts";
import { Placer } from "./placer.ts";
import { armyRelation } from "./relations.ts";
import { Rings } from "./rings.ts";
import { Routes } from "./routes.ts";
import { Scenery } from "./scenery.ts";
import { Surface } from "./surface.ts";
import { TerrainMesh } from "./terrain-mesh.ts";
import { type Detail, type Frame, grown, type Rect } from "./view-frame.ts";

const NEAR_DISTANCE = 12;
const FAR_DISTANCE = 90;
/** Góc so với phương thẳng đứng: càng lên cao càng nhìn thẳng xuống. */
const NEAR_TILT = MathUtils.degToRad(52);
const FAR_TILT = MathUtils.degToRad(32);
/** Ngưỡng đổi mức chi tiết, có khoảng đệm để không nhấp nháy khi dừng đúng ngưỡng. */
const MID_FROM = 37;
const FAR_FROM = 60;
const SLACK = 1.5;
const ZOOM = { near: 21, mid: 34 } as const;
const OPENING_DISTANCE = 30;
const IDLE_AFTER_MS = 500;
const REPORT_EVERY_MS = 250;
const PAIR_EVERY_MS = 400;
/** Vùng nhìn báo lên máy chủ được làm tròn theo bội số này để không gửi liên tục khi kéo. */
const VIEW_STEP = 4;
/** Trên màn hình dọc, ô đang đặt nằm cao hơn giữa chừng này (1 là mép trên), vì nửa dưới là bảng xác nhận. */
const PLACING_LIFT = 0.24;
/** Nhích xa hơn chừng này ô thì chép lại cây, nhà trong vùng nhìn. */
const REFILL_STEP = 2;
const REFILL_MARGIN = 4;
/** Cây cách camera hơn chừng này ô (tính theo mặt đất, từ trên màn hình xuống) thì vẽ bản ít mặt. */
const FAR_TREES = 30;

const OK = new Color("#3fae74");
const BAD = new Color("#d0452b");

/** Cảnh giang hồ. */
export class MapView implements SceneView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 1, 420);
  #labels: LabelLayer;
  #surface: Surface;
  #controls: MapControls;
  #rig = new LightRig(this.scene);
  #day = createDaylight();
  #terrain: TerrainMesh;
  #scenery: Scenery;
  #clouds: CloudSea;
  /** Đệ tử: đông mà ít loại. Hiệp khách, ma đầu, tháp, xe: nhiều loại, mỗi loại vài bản, gộp vào một lượt vẽ. */
  #crowd = new ModelPool(paper("march"), { extra: true, shade: personShade });
  #figures = new MixedPool(paper("march"), {
    lookup: (id, lod) => (id === "tuft" ? tuft() : id === "scaffold" ? scaffold() : id === "boss:limb" || id === "boss:glaive" ? bossPart(id === "boss:limb" ? "limb" : "glaive", lod) : getModel(id as ModelId, lod)),
    shade: (id) => (id.startsWith("hero:") ? personShade(id) : null),
  });
  #ghosts = new ModelPool(paper("march", true), { extra: true, cast: false, order: 3, lookup: (id) => getModel(id as ModelId, "far") });
  #rings = new Rings(this.scene, 90);
  #flags = new Flags(160);
  #places: PlaceLayer;
  #armies: ArmyLayer;
  #routes: Routes;
  #fx: BattleFx;
  #placer: Placer;
  #decals = new GroundDecals(this.scene, 1_600, 160);
  #icons = new Billboards(this.scene, 700);
  #particles = new Particles(this.scene, 1_600);
  #quality!: Quality;
  #detail: Detail = "near";
  #width = 1;
  #height = 1;
  #active = false;
  #movedAt = 0;
  #reportedAt = 0;
  #pairedAt = 0;
  #foes = new Map<string, Fighter>();
  #rect: Rect = { x0: 0, z0: 0, x1: 1, z1: 1 };
  #filled: (Rect & { key: string }) | null = null;
  #seen = { strongholds: -1, objects: -1, armies: -1, selection: null as Target | null, incoming: 0 };
  #flight: { fromX: number; fromZ: number; fromD: number; toX: number; toZ: number; toD: number; start: number; ms: number } | null = null;
  #chunksLeft = true;

  constructor(canvas: HTMLCanvasElement, labels: LabelLayer, terrain: Terrain) {
    this.#labels = labels;
    this.#surface = new Surface(terrain);
    this.#terrain = new TerrainMesh(this.#surface);
    this.#scenery = new Scenery(this.#surface);
    this.#clouds = new CloudSea(terrain.size);
    const pools = { crowd: this.#crowd, figures: this.#figures, ghosts: this.#ghosts, rings: this.#rings, flags: this.#flags };
    this.#places = new PlaceLayer(this.#surface, pools);
    this.#armies = new ArmyLayer(this.#surface, pools);
    this.#routes = new Routes(this.#surface);
    this.#placer = new Placer(this.#surface, (cell) => this.#showPlacing(cell));
    this.#watchPlacing(canvas);
    this.#fx = new BattleFx(this.scene, (x, z) => this.#surface.at(x, z));
    this.scene.add(this.#terrain.group, this.#scenery.group, this.#clouds.group, this.#crowd.group, this.#figures.mesh, this.#ghosts.group, this.#flags.group, this.#places.group, this.#armies.group, this.#routes.mesh);

    const controls = new MapControls(this.camera, canvas);
    controls.enableRotate = false;
    controls.enableDamping = true;
    controls.zoomSpeed = 1.5;
    controls.minDistance = NEAR_DISTANCE;
    controls.maxDistance = FAR_DISTANCE;
    controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN };
    controls.addEventListener("change", () => {
      this.#movedAt = performance.now();
    });
    controls.addEventListener("start", () => {
      this.#flight = null;
      this.#placer.letGo();
    });
    controls.enabled = false;
    this.#controls = controls;
    window.addEventListener("keydown", (event) => this.#key(event));

    const home = me.peek();
    this.#place(home ? home.x + 0.5 : terrain.size / 2, home ? home.y + 0.5 : terrain.size / 2, OPENING_DISTANCE);
  }

  /** Nắm bóng mờ thì kéo bóng mờ, nắm chỗ khác thì vẫn kéo bản đồ. Phải nghe trước bộ điều khiển camera. */
  #watchPlacing(canvas: HTMLCanvasElement): void {
    const ground = (event: PointerEvent) => this.#groundAt((event.clientX / this.#width) * 2 - 1, 1 - (event.clientY / this.#height) * 2, 0.3);
    canvas.addEventListener(
      "pointerdown",
      (event) => {
        if (!this.#active || !this.#placer.active || event.button !== 0 || !this.#placer.grab(event.pointerId, ground(event))) return;
        this.#controls.enabled = false;
        canvas.setPointerCapture(event.pointerId);
      },
      { capture: true },
    );
    canvas.addEventListener("pointermove", (event) => {
      if (this.#active && this.#placer.active && this.#placer.move(event.pointerId, ground(event), event.pointerType === "mouse")) this.#movedAt = performance.now();
    });
    for (const type of ["pointerup", "pointercancel"] as const) {
      canvas.addEventListener(type, (event) => {
        if (this.#placer.release(event.pointerId)) this.#controls.enabled = this.#active;
      });
    }
    canvas.addEventListener("pointerleave", () => this.#placer.leave());
  }

  get center(): { x: number; y: number } {
    return { x: this.#controls.target.x, y: this.#controls.target.z };
  }

  get pace(): Pace {
    if (performance.now() - this.#movedAt < IDLE_AFTER_MS || this.#flight || this.#chunksLeft) return "full";
    return this.#placer.active || this.#armies.moving || this.#places.lively || this.#fx.active || this.#particles.active ? "live" : "idle";
  }

  /** Đồng hồ của cảnh chậm lại trong tích tắc trúng đòn nặng. */
  get timeScale(): number {
    return this.#fx.timeScale;
  }

  enter(): void {
    this.#active = true;
    this.#controls.enabled = true;
    this.#filled = null;
    this.#movedAt = performance.now();
    this.#fx.enter();
  }

  leave(): void {
    this.#active = false;
    this.#controls.enabled = false;
    this.#fx.leave();
  }

  resize(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.#movedAt = performance.now();
  }

  setQuality(quality: Quality): void {
    this.#quality = quality;
    this.#rig.shadows = quality.shadows;
    this.#filled = null;
  }

  /** Phóng nhanh vào sơn môn trước khi chuyển sang cảnh trong núi. */
  diveHome(ms: number): void {
    const home = me.peek();
    if (home) this.#fly(home.x + 0.5, home.y + 0.5, NEAR_DISTANCE, ms);
  }
  /** Mở bản đồ từ sơn môn: bắt đầu sát đất rồi lùi ra. */
  riseFromHome(ms: number): void {
    const home = me.peek();
    if (!home || cameraTo.peek()) return;
    this.#place(home.x + 0.5, home.y + 0.5, NEAR_DISTANCE + 2);
    this.#fly(home.x + 0.5, home.y + 0.5, OPENING_DISTANCE, ms);
  }

  // ───────────── Camera ─────────────

  #tilt(distance: number): number {
    const t = clamp(MathUtils.inverseLerp(NEAR_DISTANCE, FAR_DISTANCE, distance), 0, 1);
    return MathUtils.lerp(NEAR_TILT, FAR_TILT, t);
  }

  #place(x: number, z: number, distance: number): void {
    const tilt = this.#tilt(distance);
    this.#controls.target.set(x, 0, z);
    this.camera.position.set(x, Math.cos(tilt) * distance, z + Math.sin(tilt) * distance);
  }

  #fly(x: number, z: number, distance: number, ms?: number): void {
    const { target } = this.#controls;
    const fromD = this.camera.position.distanceTo(target);
    const far = Math.hypot(x - target.x, z - target.z);
    this.#flight = { fromX: target.x, fromZ: target.z, fromD, toX: x, toZ: z, toD: distance, start: performance.now(), ms: ms ?? clamp(420 + far * 9, 450, 1_300) };
  }

  #key(event: KeyboardEvent): void {
    if (!this.#active || event.altKey || event.ctrlKey || event.metaKey) return;
    const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName));
    if (typing) return;
    const step = this.camera.position.distanceTo(this.#controls.target) * 0.14;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!move) return;
    event.preventDefault();
    this.#placer.letGo();
    const { target } = this.#controls;
    const goal = this.#flight ?? { toX: target.x, toZ: target.z, toD: this.camera.position.distanceTo(target) };
    this.#fly(goal.toX + move[0]!, goal.toZ + move[1]!, goal.toD, 220);
  }

  #moveCamera(now: number, dt: number): void {
    const wanted = cameraTo.peek();
    if (wanted) {
      cameraTo.value = null;
      this.#placer.letGo();
      const distance = this.camera.position.distanceTo(this.#controls.target);
      this.#fly(wanted.x + 0.5, wanted.y + 0.5, wanted.zoom ? ZOOM[wanted.zoom] : Math.min(distance, ZOOM.mid));
    }
    const flight = this.#flight;
    if (flight) {
      const t = clamp((now - flight.start) / flight.ms, 0, 1);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      // Bay xa thì nhấc camera lên giữa đường để thấy mình đang đi qua đâu.
      const hop = Math.sin(t * Math.PI) * Math.min(22, Math.hypot(flight.toX - flight.fromX, flight.toZ - flight.fromZ) * 0.3);
      const distance = clamp(MathUtils.lerp(flight.fromD, flight.toD, ease) + hop, NEAR_DISTANCE, FAR_DISTANCE);
      this.#place(MathUtils.lerp(flight.fromX, flight.toX, ease), MathUtils.lerp(flight.fromZ, flight.toZ, ease), distance);
      if (t >= 1) this.#flight = null;
      this.#movedAt = now;
    }
    const tilt = this.#tilt(this.camera.position.distanceTo(this.#controls.target));
    this.#controls.minPolarAngle = tilt;
    this.#controls.maxPolarAngle = tilt;
    // Đà trôi tính theo thời gian để máy chậm vẫn bám ngón tay như máy nhanh (bằng 0,12 mỗi khung ở 60 hình/giây).
    this.#controls.dampingFactor = 1 - Math.exp(-dt * 7.67);
    this.#controls.update();
    const { target } = this.#controls;
    const dx = clamp(target.x, 0, this.#surface.size) - target.x;
    const dz = clamp(target.z, 0, this.#surface.size) - target.z;
    if (dx !== 0 || dz !== 0) {
      target.x += dx;
      target.z += dz;
      this.camera.position.x += dx;
      this.camera.position.z += dz;
    }
    this.camera.updateMatrixWorld();
  }

  #ray = new Raycaster();
  #ground = new Plane(new Vector3(0, 1, 0), 0);
  #hit = new Vector3();
  #corner = new Vector2();

  #groundAt(ndcX: number, ndcY: number, height = 0): Vector3 | null {
    this.#ray.setFromCamera(this.#corner.set(ndcX, ndcY), this.camera);
    this.#ground.constant = -height;
    return this.#ray.ray.intersectPlane(this.#ground, this.#hit);
  }

  #measure(): void {
    const rect: Rect = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const hit = this.#groundAt(x, y);
      if (!hit) continue;
      if (x === 1 && y === -1) rect.near = hit.x - this.camera.position.x;
      rect.x0 = Math.min(rect.x0, hit.x);
      rect.x1 = Math.max(rect.x1, hit.x);
      rect.z0 = Math.min(rect.z0, hit.z);
      rect.z1 = Math.max(rect.z1, hit.z);
    }
    this.#rect = rect;
  }

  #screen = new Vector3();
  #toScreen = (x: number, y: number, z: number): { x: number; y: number; scale: number } | null => {
    const p = this.#screen.set(x, y, z).project(this.camera);
    if (p.z > 1 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.2) return null;
    const depth = this.camera.position.distanceTo(this.#hit.set(x, y, z));
    // `scale`: một ô rộng bao nhiêu điểm ảnh ở khoảng cách này.
    return { x: (p.x * 0.5 + 0.5) * this.#width, y: (0.5 - p.y * 0.5) * this.#height, scale: this.#height / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)) * depth) };
  };

  // ───────────── Mỗi khung hình ─────────────

  update(now: number, dt: number): void {
    this.#moveCamera(now, dt);
    this.#compose(now, dt, this.#labels);
    this.#report(now);
  }

  /** Dựng thử ngay trên sơn môn nhà với lớp nhãn bỏ đi, không đụng tới camera người chơi chọn và không báo máy chủ. */
  async rehearse(breathe: () => Promise<void>): Promise<void> {
    const home = me.peek();
    if (!home) return;
    for (const { id } of home.heroes) {
      for (const lod of ["near", "far"] as const) {
        await breathe();
        getModel(`hero:${id}`, lod);
      }
    }
    await breathe();
    if (this.#active) return;
    this.#place(home.x + 0.5, home.y + 0.5, OPENING_DISTANCE);
    this.camera.updateMatrixWorld();
    this.#compose(performance.now(), 0, new LabelLayer(document.createElement("div")), home);
  }

  /** `cast`: nơi đặt thêm một toán quân và một hiệp khách, chỉ dùng khi dựng thử. */
  #compose(now: number, dt: number, labels: LabelLayer, cast?: { x: number; y: number; sect: SectId; heroes: { id: string }[] }): void {
    this.#measure();
    const distance = this.camera.position.distanceTo(this.#controls.target);
    this.#setDetail(distance);
    const worldTime = worldNow();
    daylightAt(forcedHour ?? hourOfDay(worldTime), this.#day);
    this.#rig.apply(this.scene, this.#day, this.#controls.target, Math.min(distance * 0.95, 70), distance * 1.15, distance * 2.5);
    this.#refill();

    const { sunDir } = this.#day;
    const frame: Frame = {
      now: worldTime,
      dt,
      camera: this.camera,
      distance,
      detail: this.#detail,
      rect: this.#rect,
      night: this.#day.night,
      shade: this.#quality.shadows ? null : { x: -sunDir.x / sunDir.y, z: -sunDir.z / sunDir.y },
      quality: this.#quality,
      decals: this.#decals,
      icons: this.#icons,
      labels,
      particles: this.#particles,
    };
    labels.begin(this.camera, this.#width, this.#height);
    this.#decals.begin();
    this.#icons.begin();
    this.#rings.begin();
    for (const pool of [this.#crowd, this.#figures, this.#ghosts]) pool.begin();
    this.#flags.begin();
    if (cast) {
      const at = [cast.x, this.#surface.at(cast.x, cast.y), cast.y, 0, 1] as const;
      for (const branch of BRANCHES) this.#crowd.add(`troop:${cast.sect}:${branch}`, ...at);
      for (const { id } of cast.heroes) for (const lod of ["near", "far"] as const) this.#figures.add(`hero:${id}`, lod, ...at);
      this.#ghosts.add(`hero:${cast.heroes[0]!.id}`, ...at);
    }
    if (now - this.#pairedAt > PAIR_EVERY_MS) {
      this.#pairedAt = now;
      this.#foes = pairFoes([...this.#armies.fighters(worldTime), ...this.#places.fighters()]);
    }
    this.#places.update(frame, this.#foes, this.#fx);
    this.#armies.update(frame, this.#foes, this.#fx, (x, y) => this.#gates.has(y * this.#surface.size + x));
    const locate = (id: string) => this.#locate(id, worldTime);
    this.#fx.update(frame, this.#foes, locate);
    this.#drawRoutes(frame);
    this.#drawSelection(frame, locate);
    this.#placer.draw(this.#placingCenter(), this.#ghosts, this.#rings);
    this.#clouds.update(this.#rect);
    for (const pool of [this.#crowd, this.#figures, this.#ghosts]) pool.end();
    this.#rings.end();
    this.#flags.end();
    this.#decals.end();
    this.#icons.end();
    this.#particles.flush();
    labels.end(now);
  }

  /** Tâm các sơn môn, để quân hiện dần ra từ cổng. */
  #gates = new Set<number>();

  #setDetail(distance: number): void {
    const slack = (edge: number, inside: boolean) => edge + (inside ? SLACK : -SLACK);
    if (distance > slack(FAR_FROM, this.#detail !== "far")) this.#detail = "far";
    else if (distance > slack(MID_FROM, this.#detail === "near")) this.#detail = "mid";
    else this.#detail = "near";
  }

  /** Chép lại các vật đứng yên khi vùng nhìn hoặc dữ liệu đổi. */
  #refill(): void {
    const rect = this.#rect;
    const margin = REFILL_MARGIN;
    this.#chunksLeft = this.#terrain.show(rect.x0 - 2, rect.z0 - 2, rect.x1 + 2, rect.z1 + 2, this.#filled ? 2 : 40);
    const moved = strongholdsRev.peek() !== this.#seen.strongholds || objectsRev.peek() !== this.#seen.objects;
    if (moved) {
      this.#seen.strongholds = strongholdsRev.peek();
      this.#seen.objects = objectsRev.peek();
      this.#scenery.occupy(PlaceLayer.occupied(this.#surface.size));
      this.#gates = new Set([...strongholds.values()].map((s) => s.y * this.#surface.size + s.x));
    }
    const far = this.#detail === "far";
    const key = `${this.#detail}|${this.#quality.level}|${guild.peek()?.tag ?? ""}`;
    const last = this.#filled;
    const inside =
      last && rect.x0 > last.x0 - REFILL_STEP && rect.z0 > last.z0 - REFILL_STEP && rect.x1 < last.x1 + REFILL_STEP && rect.z1 < last.z1 + REFILL_STEP;
    // Phóng gần lại thì vùng cũ rộng hơn cần thiết: cũng chép lại để bớt tam giác.
    const loose = last && (last.x1 - last.x0 > (rect.x1 - rect.x0) * 1.25 || last.z1 - last.z0 > (rect.z1 - rect.z0) * 1.25);
    if (inside && !loose && !moved && last.key === key) return;
    this.#filled = { ...rect, key };
    // Cây ở xa vẽ bản ít mặt ngay từ mức vừa: lúc đó chúng chỉ còn cao chừng mười điểm ảnh. Nhìn gần thì nửa trên màn hình cũng vậy.
    const farLine = this.#detail === "near" ? this.#controls.target.z + (this.camera.position.distanceTo(this.#controls.target) - FAR_TREES) : Infinity;
    const wide = grown(rect, margin);
    this.#scenery.show({ ...wide, z1: wide.z1 + 2 }, farLine, this.#detail === "near", this.#quality.trees);
    this.#places.rebuild(wide, far, this.#detail === "near" ? this.#quality.finePlaces : 0, this.camera.position);
  }

  #locate(id: string, now: number): Spot | null {
    const army = this.#armies.locate(id, now);
    if (army) return army;
    const place = strongholds.get(id) ?? objects.get(id);
    return place ? { x: place.x + 0.5, y: this.#surface.at(place.x + 0.5, place.y + 0.5), z: place.y + 0.5, ...this.#places.facing(id) } : null;
  }

  #drawRoutes(frame: Frame): void {
    const player = me.peek();
    const chosen = selection.peek();
    const incoming = player?.incoming ?? [];
    if (armiesRev.peek() !== this.#seen.armies || chosen !== this.#seen.selection || incoming.length !== this.#seen.incoming) {
      this.#seen.armies = armiesRev.peek();
      this.#seen.selection = chosen;
      this.#seen.incoming = incoming.length;
      const list: { army: NonNullable<ReturnType<typeof armies.get>>; tint: Color }[] = [];
      const threats = new Set(incoming.map((i) => i.army));
      for (const army of armies.values()) {
        if (army.path.length < 2) continue;
        const picked = chosen?.kind === "army" && chosen.id === army.id;
        if (threats.has(army.id)) list.push({ army, tint: BAD });
        else if (army.own || picked || army.owner === player?.id) list.push({ army, tint: RELATION_COLOR[armyRelation(army)] });
      }
      this.#routes.set(list, frame.now);
    }
    this.#routes.update(frame.now, clamp(frame.distance * 0.0042, 0.06, 0.34));
  }

  #drawSelection(frame: Frame, locate: (id: string) => Spot | null): void {
    if (this.#placer.active) return;
    const chosen = selection.peek();
    if (pickingCell.peek()) {
      const at = chosen?.kind === "cell" ? chosen : { x: Math.floor(this.#controls.target.x), y: Math.floor(this.#controls.target.z) };
      const free = this.#canSettle(at.x, at.y);
      const y = this.#places.base(at.x, at.y);
      frame.decals.add(Decal.frame, at.x + 0.5, y + 0.05, at.y + 0.5, 1.5, free ? OK : BAD, chosen?.kind === "cell" ? 0.95 : 0.55);
      return;
    }
    if (!chosen) return;
    if (chosen.kind === "cell") {
      frame.decals.add(Decal.selected, chosen.x + 0.5, this.#surface.at(chosen.x + 0.5, chosen.y + 0.5) + 0.05, chosen.y + 0.5, 0.8, HOE);
      return;
    }
    const at = locate(chosen.id);
    if (!at) return;
    const base = { stronghold: 2.85, army: 0.95, node: 1.05, bandit: 1.3, boss: 2.1, post: 1.5, structure: 0.95 }[chosen.kind];
    const radius = frame.detail === "far" ? Math.max(base, frame.distance * 0.03) : chosen.kind === "army" ? base * clamp(frame.distance / 26, 1, 1.9) : base;
    const y = chosen.kind === "stronghold" ? this.#places.base(Math.floor(at.x), Math.floor(at.z)) : at.y;
    frame.decals.add(Decal.selected, at.x, y + 0.06, at.z, radius, HOE);
  }

  /** Điểm giữa phần bản đồ còn nhìn thấy khi bảng xác nhận đang mở. */
  #placingCenter(): { x: number; z: number } {
    const hit = this.#groundAt(0, this.#height > this.#width ? PLACING_LIFT : 0);
    return hit ? { x: hit.x, z: hit.z } : this.#controls.target;
  }

  /** Đưa ô bắt đầu vào giữa phần màn hình không bị bảng che. Đã nằm gần đó rồi thì để yên cho khỏi chóng mặt. */
  #showPlacing(cell: { x: number; y: number }): void {
    const tall = this.#height > this.#width;
    const at = this.#screen.set(cell.x + 0.5, this.#surface.at(cell.x + 0.5, cell.y + 0.5), cell.y + 0.5).project(this.camera);
    if (at.z < 1 && Math.abs(at.x) < (tall ? 0.35 : 0.08) && Math.abs(at.y - (tall ? PLACING_LIFT : 0)) < (tall ? 0.2 : 0.35)) return;
    const distance = Math.min(this.camera.position.distanceTo(this.#controls.target), ZOOM.mid);
    const tilt = this.#tilt(distance);
    const up = Math.atan(PLACING_LIFT * Math.tan(MathUtils.degToRad(this.camera.fov / 2)));
    const ahead = tall ? distance * (Math.cos(tilt) * Math.tan(tilt + up) - Math.sin(tilt)) : 0;
    this.#fly(cell.x + 0.5, cell.y + 0.5 + ahead, distance);
  }

  /** Đặt được sơn môn ở ô này không. Máy chủ vẫn kiểm tra lại. */
  #canSettle(x: number, y: number): boolean {
    const mine = me.peek()?.id;
    const others = [...strongholds.values()].filter((s) => s.id !== mine);
    return siteProblem(this.#surface.terrain, { x, y }, others, objects.values()) === null;
  }

  tap(x: number, y: number): void {
    this.#movedAt = performance.now();
    if (pickingCell.peek()) {
      const hit = this.#groundAt((x / this.#width) * 2 - 1, 1 - (y / this.#height) * 2, 0.3);
      if (!hit) return;
      const last = this.#surface.size - 1;
      selection.value = { kind: "cell", x: clamp(Math.floor(hit.x), 0, last), y: clamp(Math.floor(hit.z), 0, last) };
      return;
    }
    if (this.#placer.active) {
      const hit = this.#groundAt((x / this.#width) * 2 - 1, 1 - (y / this.#height) * 2, 0.3);
      if (hit) this.#placer.pick(hit);
      return;
    }
    const list: Candidate[] = [];
    const far = this.#detail === "far";
    this.#places.candidates(list, this.#toScreen, far);
    this.#armies.candidates(list, this.#toScreen, far);
    selection.value = pickTarget(list, x, y, selection.peek());
  }

  /** Báo vùng nhìn cho giao diện và máy chủ. */
  #report(now: number): void {
    if (now - this.#reportedAt < REPORT_EVERY_MS) return;
    this.#reportedAt = now;
    const { x0, z0, x1, z1 } = this.#rect;
    const { target } = this.#controls;
    const at = { x: Math.round(target.x * 10) / 10, y: Math.round(target.z * 10) / 10, width: Math.round(x1 - x0), height: Math.round(z1 - z0) };
    const last = cameraAt.peek();
    if (at.x !== last.x || at.y !== last.y || at.width !== last.width || at.height !== last.height) cameraAt.value = at;
    const end = this.#surface.size - 1;
    const down = (v: number) => clamp(Math.floor((v - 2) / VIEW_STEP) * VIEW_STEP, 0, end);
    const up = (v: number) => clamp(Math.ceil((v + 2) / VIEW_STEP) * VIEW_STEP, 0, end);
    setView({ x0: down(x0), y0: down(z0), x1: up(x1), y1: up(z1) });
  }
}
