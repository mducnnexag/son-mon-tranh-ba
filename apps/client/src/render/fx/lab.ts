/**
 * Xưởng hiệu ứng, chỉ dùng khi phát triển: mở `/fx.html` trên máy chủ Vite. Không nằm trong bản đóng gói vì không trang nào dẫn tới.
 * Dùng đúng cảnh bản đồ của game (đất, quân, ánh sáng), chỉ thay máy chủ bằng dữ liệu bày sẵn và tự cầm đồng hồ.
 *
 * Trên thanh địa chỉ: `?play=signature&hero=on_nhuoc_lan&ground=forest&hour=21`. Trong bảng điều khiển hoặc script chụp:
 * `await fxLab.film({ play: "signature", hero: "on_nhuoc_lan", marks: [0, 120, 240, 400, 700, 1100] })` trả về ảnh PNG (data URL) ghép các mốc.
 */
import { BRANCHES, heroes, HEROES, SECT_HEROES, type BranchId, type HeroId, type StanceId } from "@smtb/config";
import { STATUS, type ArmyView, type Effect, type MapObject, type StatusId, type StrongholdView } from "@smtb/protocol";
import { generateTerrain, Ground, type Terrain } from "@smtb/sim/shared";
import { heroes as heroText } from "@smtb/text";
import { Color, Mesh, MeshBasicMaterial, PCFShadowMap, PlaneGeometry, Vector3, WebGLRenderer } from "three";
import "@fontsource/yeseva-one/latin-400.css";
import "@fontsource/yeseva-one/vietnamese-400.css";
import { armies, armiesRev, clock, effects, me, objects, objectsRev, strongholds, strongholdsRev, units, worldNow } from "../../state/game.ts";
import { cameraTo, settings } from "../../state/ui.ts";
import "../../ui/kit/tokens.css";
import "../common/labels.css";
import { LabelLayer } from "../common/labels.ts";
import { shared } from "../common/materials.ts";
import { QUALITY } from "../common/quality.ts";
import { MapView } from "../map/map-view.ts";
import { BattleFx } from "./battle-fx.ts";
import { drawGlyphs, GLYPHS, rectOf } from "./glyphs.ts";

const PLAYS = ["signature", "hits", "branch", "status", "rage", "duel", "ambush", "trap", "tower", "aid", "battle_start", "victory", "rout", "boss", "boss_down", "siege", "trade"] as const;
export type Play = (typeof PLAYS)[number];
export type Shot = {
  play: Play;
  hero?: HeroId;
  branch?: BranchId;
  ground?: "plain" | "forest" | "snow";
  targets?: number;
  gap?: number;
  camera?: number;
  weight?: number;
  mine?: boolean;
  calm?: boolean;
  status?: StatusId[];
  rage?: number;
  /** Hướng của trận: 0 là hai bên đứng ngang màn hình. */
  angle?: number;
  quality?: number;
  /** Các mốc chụp, mili giây kể từ lúc hiệu ứng bắt đầu. */
  marks?: number[];
  /** Phần ảnh giữ lại quanh giữa màn hình, tính theo chiều cao và chiều rộng. */
  crop?: number;
  columns?: number;
  /** Số điểm ảnh thật trên mỗi điểm ảnh CSS, mặc định 2 như điện thoại. */
  dpr?: number;
  label?: string;
};

const SIZE = 128;
const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const host = document.querySelector<HTMLElement>("#stage")!;
const bar = document.querySelector<HTMLFormElement>("#bar")!;
const canvas = document.createElement("canvas");
const layer = document.createElement("div");
host.append(canvas, layer);

const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.info.autoReset = false;
const labels = new LabelLayer(layer);
const terrain = generateTerrain(20270101, SIZE);
clock.reset({ worldMs: 30 * 3_600_000, running: true }, performance.now());

/** Chỗ rộng nhất toàn một loại đất. */
function clearing(map: Terrain, kind: Ground): { x: number; y: number } {
  let best = { x: 64, y: 64 };
  let top = -1;
  for (let y = 16; y < SIZE - 16; y += 2) {
    for (let x = 16; x < SIZE - 16; x += 2) {
      let n = 0;
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) n += map.ground[(y + j) * SIZE + x + i] === kind ? 1 : 0;
      if (n > top) [top, best] = [n, { x, y }];
    }
  }
  return best;
}
const SPOTS = { plain: clearing(terrain, Ground.plain), forest: clearing(terrain, Ground.forest), snow: clearing(terrain, Ground.plain) };

// Cảnh giữ kín lớp hiệu ứng của nó, xưởng bắt lấy lúc cảnh gọi tới.
let fx!: BattleFx;
const { enter } = BattleFx.prototype;
BattleFx.prototype.enter = function (this: BattleFx) {
  fx = this;
  enter.call(this);
};

me.value = { id: "me", x: SPOTS.plain.x, y: SPOTS.plain.y, incoming: [], blocked: [] } as never;
const view = new MapView(canvas, labels, terrain);
const snow = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: new Color("#eef1f4") }));
snow.renderOrder = -2.5;
snow.visible = false;
view.scene.add(snow);

/** Giờ của xưởng, mili giây. Cảnh chỉ thấy giờ này nên tua và chụp đúng từng mốc. */
let clockMs = performance.now() + 60_000;
// Giờ thế giới chạy theo từng bước tua tay, để nhịp của cảnh khớp với nhịp của hiệu ứng.
Object.assign(clock, { now: () => 30 * 3_600_000 + clockMs });

function resize(dpr = Math.min(2, devicePixelRatio)): void {
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  shared.uPixel.value.set(2 / innerWidth, 2 / innerHeight);
  view.resize(innerWidth, innerHeight);
}
function step(dt: number, draw: boolean): void {
  clockMs += dt * 1000;
  shared.uTime.value += dt * view.timeScale;
  view.update(clockMs, dt);
  if (!draw) return;
  renderer.info.reset();
  renderer.render(view.scene, view.camera);
}

const TOTAL = 900;
let serial = 0;
let script: { at: number; run: () => void }[] = [];
let elapsed = 0;
let fighters: { id: string; left: number; rage: number; status: number; rate: number; total: number }[] = [];

/** Một nhịp đánh thường của máy chủ. */
function tick(rate = 1): void {
  for (const f of fighters) {
    const lost = Math.round(f.total * f.rate * rate);
    f.left = Math.max(0, f.left - (lost / f.total) * 1000);
    units.set(f.id, { left: Math.round(f.left), rage: f.rage, at: worldNow(), lost, healed: 0, status: f.status });
  }
}
const emit = (effect: Effect): void => effects.emit(effect);

/** Bày trận rồi xếp lịch cho một lần diễn. */
function setup(shot: Shot): void {
  const { play, hero = "giac_hai", branch, ground = "plain", targets = 1, gap = 1.5, weight = 0.035, mine = true, calm = false, angle = 0.35 } = shot;
  const spot = SPOTS[ground];
  const sect = heroes[hero].sect;
  settings.value = { ...settings.value, calm };
  for (const map of [armies, strongholds, objects, units]) map.clear();
  view.leave();
  view.enter();
  view.setQuality(QUALITY[shot.quality ?? 0]!);
  snow.visible = ground === "snow";
  serial++;
  const army = (id: string, x: number, y: number, owner: string | null, who: HeroId, target?: string): ArmyView => {
    const s = heroes[who].sect;
    const view: ArmyView = {
      id, owner, ownerName: "Thử", sect: s, guild: null, hero: who, mode: "attack", state: "fight", path: [[x, y]], start: 0, speed: 0.25, size: 5, branch: branch ?? "mixed",
      ...(owner === "me" && { own: { heroes: [], troops: branch ? { [`${branch}1`]: TOTAL } : { guard1: 400, swift1: 300, ranged1: 200 }, initial: TOTAL, target: target ? { kind: "army", id: target } : null, cargo: { food: 0, wood: 0, iron: 0, silver: 0 }, gatherEndsAt: null, arriveAt: null, stance: null } as ArmyView["own"] }),
    } as ArmyView;
    armies.set(id, view);
    return view;
  };
  const a = `a${serial}`;
  const b = `b${serial}`;
  const cx = spot.x;
  const cy = spot.y;
  const dx = (Math.cos(angle) * gap) / 2;
  const dy = (Math.sin(angle) * gap) / 2;
  const rival: HeroId = sect === "minh_giao" ? SECT_HEROES.hoa_son[0] : SECT_HEROES.minh_giao[1];
  fighters = [];
  const join = (id: string, rate: number, status = 0, rage = shot.rage ?? 30) => fighters.push({ id, left: 1000, rage, status, rate, total: TOTAL });
  const bits = (shot.status ?? []).reduce((sum, id) => sum | STATUS[id], 0);
  const rivals: string[] = [];
  const stronghold = play === "siege";
  const bossy = play === "boss" || play === "boss_down";
  army(a, cx - dx, cy - dy, mine ? "me" : "p2", hero, b);
  join(a, play === "hits" ? weight * 0.5 : 0.006, bits, play === "rage" ? 96 : undefined);
  if (stronghold) {
    strongholds.set(b, { id: b, name: "Thử", sect: "hoa_son", x: cx + 3, y: cy, level: 7, guild: null, shieldUntil: 0, wanted: false, power: 1, underAttack: true, npc: true } as StrongholdView);
    join(b, weight);
    rivals.push(b);
  } else if (bossy) {
    objects.set(b, { id: b, kind: "boss", x: cx + 2, y: cy, level: 5, hp: 700, maxHp: 1000 } as MapObject);
    join(b, 0.008);
    rivals.push(b);
  } else {
    for (let i = 0; i < targets; i++) {
      const id = i ? `${b}-${i}` : b;
      const spread = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2;
      army(id, cx + dx - Math.sin(angle) * spread + i * 0.15, cy + dy + Math.cos(angle) * spread, "p3", i % 2 ? "giac_khong" : rival);
      join(id, play === "hits" ? weight : 0.008);
      rivals.push(id);
    }
  }
  me.value = { id: "me", x: SPOTS.plain.x, y: SPOTS.plain.y, incoming: [], blocked: [], heroes: [], structures: [] } as never;
  if (play === "trade") {
    // Bày đúng việc mà nghề riêng của người này giúp được.
    const lead = armies.get(a)!;
    armies.clear();
    fighters = [];
    const own = (heroes: HeroId[], cargo: number) => ({ ...lead.own!, heroes, cargo: { food: cargo, wood: 0, iron: 0, silver: 0 }, target: null });
    const gather = (id: string, who: HeroId, x: number, y: number, resource: "food" | "wood" | "iron") => {
      objects.set(`n${id}`, { id: `n${id}`, kind: "node", resource, level: 3, x, y, left: 900, by: "me" });
      armies.set(id, { ...lead, id, hero: who, sect: heroes[who].sect, mode: "gather", state: "gather", path: [[x, y]], own: own([who], 0) });
    };
    const walk = (over: Partial<ArmyView>) => armies.set(a, { ...lead, path: [[cx - 2, cy + 1], [cx + 9, cy - 4]], start: worldNow(), speed: 0.45, size: 3, ...over });
    if (hero === "giac_khong") {
      objects.set(b, { id: b, kind: "bandit", level: 4, x: cx + 2, y: cy, fighting: true });
      armies.set(a, { ...lead, path: [[cx, cy]], own: { ...own([hero], 0), target: { kind: "bandit", id: b } } });
      join(a, 0.006);
      join(b, weight);
    } else if (hero === "diep_tinh") {
      armies.set(a, { ...lead, hero: "huyen_vi", own: own(["huyen_vi", hero], 0) });
      army(b, cx + dx, cy + dy, "p3", rival, a);
      join(a, 0.006, 0, shot.rage ?? 62);
      join(b, 0.008);
    } else if (hero === "bach_thach") gather(a, hero, cx, cy, "food");
    else if (hero === "lao_thiet") gather(a, hero, cx, cy, "iron");
    else if (hero === "ha_ban_thanh") {
      gather(a, hero, cx, cy, "wood");
      gather(`${a}-2`, "co_kiem_no", cx + 3, cy - 2, "food");
    } else if (hero === "to_cam_tu") {
      walk({ owner: "p2", hero: rival, sect: heroes[rival].sect, state: "march", own: undefined as never });
      me.value = { ...me.peek()!, garrisonHero: hero, incoming: [{ army: a, target: { kind: "stronghold" } }] } as never;
    } else if (hero === "hac_nha") {
      walk({ mode: "scout", state: "march", hero: null });
      me.value = { ...me.peek()!, heroes: [{ id: hero, armyId: null }] } as never;
    } else if (hero === "mac_linh") {
      const trap = { id: b, kind: "trap" as const, x: cx, y: cy, readyAt: 0, expiresAt: 9e12 };
      objects.set(b, { ...trap, owner: "me", ownerName: "Thử", guild: null });
      me.value = { ...me.peek()!, heroes: [{ id: hero, armyId: null }], structures: [trap] } as never;
    } else walk({ mode: hero === "quy_tieu_that" ? "attack" : "gather", state: "return", own: own([hero], 500) });
  }
  strongholdsRev.value++;
  objectsRev.value++;
  armiesRev.value++;

  const spec = heroes[hero].active;
  const own = !!spec && ["guard", "reflect", "renew"].includes(spec.kind);
  const at = { x: cx, y: cy };
  const STANCES: [StanceId, StanceId] = ["attack", "break"];
  const scripts: Record<Play, () => void> = {
    signature: () =>
      emit({
        kind: "signature", unit: a, hero, x: Math.round(cx - dx), y: Math.round(cy - dy),
        hits: own && spec?.kind !== "reflect" ? [] : rivals.map((id, i) => ({ unit: id, lost: Math.round(TOTAL * weight * (1 - i * 0.18)) })),
        ...((spec?.kind === "renew" || spec?.kind === "lifesteal") && { healed: [{ unit: a, count: Math.round(TOTAL * 0.03) }] }),
      }),
    hits: () => tick(),
    branch: () => tick(),
    status: () => tick(0.4),
    rage: () => tick(0.4),
    siege: () => tick(),
    boss: () => tick(),
    trade: () => tick(),
    boss_down: () => {
      emit({ kind: "boss_down", ...at, x: cx + 2 });
      objects.delete(b);
      objectsRev.value++;
      armies.set(a, { ...armies.get(a)!, state: "return" });
    },
    duel: () => emit({ kind: "duel", ...at, a: { unit: a, hero, stance: STANCES[0] }, b: { unit: b, hero: rival, stance: STANCES[1] }, winner: a }),
    ambush: () => emit({ kind: "ambush", ...at, unit: a, target: b }),
    trap: () => emit({ kind: "trap", ...at, unit: a, lost: Math.round(TOTAL * 0.08) }),
    tower: () => emit({ kind: "structure_down", x: cx, y: cy + 2, structure: "tower" }),
    aid: () => emit({ kind: "aid", x: cx, y: cy, stronghold: "h", count: 60 }),
    battle_start: () => emit({ kind: "battle_start", ...at }),
    victory: () => emit({ kind: "battle_end", ...at, winner: a }),
    rout: () => {
      const loser = fighters.find((f) => f.id === b)!;
      loser.left = 0;
      tick(0);
      emit({ kind: "battle_end", ...at, winner: a });
      armies.delete(b);
    },
  };
  // Hai nhịp mồi để quân đứng vào chỗ và các bên ghép cặp; hiệu ứng bắt đầu ở giây 0.
  script = [{ at: -1.5, run: () => tick(0) }, { at: 0, run: scripts[play] }];
  if (["hits", "branch", "siege", "boss", "status", "rage", "trade"].includes(play)) for (let i = 1; i < 12; i++) script.push({ at: i, run: () => tick(play === "status" || play === "rage" ? 0.4 : 1) });
  elapsed = -2.2;
  place(cx + (stronghold ? 1.2 : bossy || (play === "trade" && hero === "giac_khong") ? 0.9 : 0) + 0.5, cy + 0.5, shot.camera ?? 24);
  snow.position.set(cx, 0, cy);
  for (let i = 0; i < 12; i++) step(0, false);
  snow.position.y = fx.context!.ground(cx + 0.5, cy + 0.5) + 0.02;
}

/** Đưa camera tới một chỗ ngay lập tức, đúng khoảng cách. Góc nghiêng do bản đồ tự giữ. */
function place(x: number, z: number, distance: number): void {
  cameraTo.value = { x: x - 0.5, y: z - 0.5, zoom: "near" };
  step(0, false);
  clockMs += 3_000;
  step(0, false);
  const { camera } = view;
  const from = new Vector3(view.center.x, 0, view.center.y);
  camera.position.sub(from).setLength(distance).add(from);
}

function advance(dt: number, draw: boolean): void {
  elapsed += dt * view.timeScale;
  while (script.length && script[0]!.at <= elapsed) script.shift()!.run();
  step(dt, draw);
}

/** Chụp các mốc thời gian rồi ghép thành một ảnh. */
async function film(shot: Shot): Promise<string> {
  running = false;
  await document.fonts.load('104px "Yeseva One"', "0123456789");
  const marks = shot.marks ?? [0, 120, 240, 400, 700, 1100];
  setup(shot);
  const dpr = shot.dpr ?? 2;
  resize(dpr);
  const w = Math.round(Math.min(innerWidth, innerHeight) * (shot.crop ?? 0.66) * dpr);
  const h = Math.round(w * 1.05);
  const columns = shot.columns ?? Math.min(3, marks.length);
  const sheet = document.createElement("canvas");
  sheet.width = w * columns;
  sheet.height = (h + 18) * Math.ceil(marks.length / columns);
  const pen = sheet.getContext("2d")!;
  pen.fillStyle = "#f6edd8";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.font = "13px system-ui";
  for (const [i, mark] of marks.entries()) {
    while (elapsed + STEP < mark / 1000) advance(STEP, false);
    advance(Math.max(0, mark / 1000 - elapsed), true);
    const x = (i % columns) * w;
    const y = Math.floor(i / columns) * (h + 18);
    pen.drawImage(canvas, (innerWidth * dpr - w) / 2, (innerHeight * dpr - h) / 2 - h * 0.08, w, h, x, y + 18, w, h);
    pen.fillStyle = "#2a2320";
    pen.fillText(`${mark} ms  ${i ? "" : (shot.label ?? "")}`, x + 4, y + 13);
  }
  return sheet.toDataURL("image/png");
}

/** Tấm hoa văn, tô màu để nhìn hình vẽ. */
function glyphSheet(): string {
  const source = drawGlyphs(0.5);
  const CELL = 120;
  const columns = 12;
  const sheet = document.createElement("canvas");
  sheet.width = CELL * columns;
  sheet.height = CELL * Math.ceil(GLYPHS.length / columns);
  const pen = sheet.getContext("2d")!;
  pen.fillStyle = "#8fae6a";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  const pixels = source.getContext("2d")!.getImageData(0, 0, source.width, source.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const ink = d[i + 1]! / 255;
    const tone = d[i]! / 255;
    const mix = (dark: number, mid: number, light: number, inked: number) => (tone < 0.5 ? dark + (mid - dark) * tone * 2 : mid + (light - mid) * (tone * 2 - 1)) * (1 - ink) + inked * ink;
    [d[i], d[i + 1], d[i + 2]] = [mix(120, 222, 250, 42), mix(60, 140, 240, 35), mix(50, 60, 210, 32)];
  }
  const tinted = document.createElement("canvas");
  tinted.width = source.width;
  tinted.height = source.height;
  tinted.getContext("2d")!.putImageData(pixels, 0, 0);
  GLYPHS.forEach((id, i) => {
    const { u, v, w, h, wide } = rectOf(id);
    const scale = Math.min(1, 1 / wide) * (CELL - 22);
    const x = (i % columns) * CELL;
    const y = Math.floor(i / columns) * CELL;
    pen.drawImage(tinted, u * source.width, v * source.height, w * source.width, h * source.height, x + (CELL - scale * wide) / 2, y + 2, scale * wide, scale);
    pen.fillStyle = "#1c2a14";
    pen.fillText(id, x + 4, y + CELL - 6);
  });
  return sheet.toDataURL("image/png");
}

// ───────────── Thanh điều khiển ─────────────

const field = <T extends Element = HTMLInputElement>(name: string): T => bar.elements.namedItem(name) as unknown as T;
function fill(select: HTMLSelectElement, options: readonly (readonly [string, string])[]): void {
  for (const [value, text] of options) select.add(new Option(text, value));
}
fill(field<HTMLSelectElement>("play"), PLAYS.map((p) => [p, p]));
fill(field<HTMLSelectElement>("hero"), HEROES.map((h) => [h, `${heroText[h].name}: ${heroText[h].skill}`]));
fill(field<HTMLSelectElement>("branch"), [["", "trộn"], ...BRANCHES.map((b) => [b, b] as const)]);
for (const [name, value] of params) {
  const input = bar.elements.namedItem(name);
  if (input instanceof HTMLSelectElement || input instanceof HTMLInputElement) input.value = value;
}
const current = (): Shot => ({
  play: field<HTMLSelectElement>("play").value as Play,
  hero: field<HTMLSelectElement>("hero").value as HeroId,
  ...(field("branch").value && { branch: field("branch").value as BranchId }),
  ground: field("ground").value as "plain",
  targets: Number(field("targets").value),
  gap: Number(field("gap").value),
  camera: Number(field("camera").value),
  weight: Number(field("weight").value),
  mine: field("mine").checked,
  calm: field("calm").checked,
  ...(params.has("status") && { status: params.get("status")!.split(",") as StatusId[] }),
});

let running = true;
let lastAt = 0;
resize();
addEventListener("resize", () => resize());
setup(current());
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - lastAt) / 1000);
  lastAt = now;
  if (!running) return;
  advance(dt * Number(field("speed").value), true);
  if (script.length === 0 && elapsed > 3.2) setup(current());
  field<HTMLOutputElement>("stats").value = `${renderer.info.render.calls} lượt vẽ · khối ${fx.counts.join("/")}`;
});
bar.addEventListener("change", () => {
  running = true;
  document.querySelector("#strip")?.remove();
  setup(current());
});
field<HTMLButtonElement>("again").onclick = () => bar.dispatchEvent(new Event("change"));
field<HTMLButtonElement>("film").onclick = async () => {
  const image = new Image();
  image.id = "strip";
  image.src = await film(current());
  image.onclick = () => bar.dispatchEvent(new Event("change"));
  document.querySelector("#strip")?.remove();
  document.body.append(image);
};

export const fxLab = {
  film,
  glyphSheet,
  setup,
  advance,
  render: () => step(0, true),
  get calls() {
    return renderer.info.render.calls;
  },
  get counts() {
    return fx.counts;
  },
  get fx() {
    return fx;
  },
  hide: () => bar.classList.add("off"),
};
declare global {
  interface Window {
    fxLab: typeof fxLab;
  }
}
window.fxLab = fxLab;
