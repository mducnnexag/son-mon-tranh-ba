import { useEffect, useRef } from "preact/hooks";
import { Ground, type Terrain } from "@smtb/sim/shared";
import { activity, armies, armiesRev, me, objects, objectsRev, strongholds, strongholdsRev, world } from "../../state/game.ts";
import { cameraAt, cameraTo, panel, selection } from "../../state/ui.ts";
import { Icon } from "../kit/index.tsx";
import { armyRelation, getTerrain, myArmies, placeOf, relationOf, type Relation } from "../land.ts";
import { playSound } from "../sound.ts";

const words = { map: "Bản đồ nhỏ. Chạm để tới chỗ đó.", home: "Về chỗ sơn môn của mình", find: "Tìm", findHint: "Tìm đối thủ vừa sức" };
/** Cạnh của lớp vẽ, tính bằng điểm ảnh. Hiện nhỏ hơn nên nét vẫn mịn trên màn hình dày điểm. */
const PIXELS = 360;

const color = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Màu đất theo loại. Loại đất mới mà chưa có màu riêng thì vẽ như đồng bằng. */
function paintTerrain(canvas: HTMLCanvasElement, { size, ground }: Terrain): void {
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(size, size);
  const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const plain = rgb("#dccb9d");
  const tones: Record<number, number[]> = { [Ground.water]: rgb("#8fb0b5"), [Ground.plain]: plain, [Ground.forest]: rgb("#a9b57c"), [Ground.mountain]: rgb("#9c8a6e"), [Ground.bridge]: rgb("#8c5a3a") };
  for (let i = 0; i < ground.length; i++) {
    const tone = tones[ground[i]!] ?? plain;
    image.data.set([tone[0]!, tone[1]!, tone[2]!, 255], i * 4);
  }
  context.putImageData(image, 0, 0);
}

/** Mỗi quan hệ một hình: vuông là mình, tròn là đồng minh, thoi là người khác, chấm nhỏ là máy. */
function mark(context: CanvasRenderingContext2D, relation: Relation, x: number, y: number, fill: string, ink: string): void {
  const r = { mine: 11, ally: 8, foe: 8, npc: 4 }[relation];
  context.beginPath();
  if (relation === "mine") context.rect(x - r, y - r, r * 2, r * 2);
  else if (relation === "foe") {
    context.moveTo(x, y - r);
    context.lineTo(x + r, y);
    context.lineTo(x, y + r);
    context.lineTo(x - r, y);
    context.closePath();
  } else context.arc(x, y, r, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
  if (relation === "npc") return;
  context.strokeStyle = ink;
  context.lineWidth = relation === "mine" ? 4 : 2.5;
  context.stroke();
}

type Hide = { kind: "trap" | "tower" | "ambush"; x: number; y: number; relation: Relation };
/** Bẫy, tháp, quân nấp của mình và của bang. Của mình thì biết hết, của bang thì chỉ những cái máy chủ đã cho thấy. */
function hideouts(): Hide[] {
  const list = new Map<string, Hide>();
  for (const { id, kind, x, y } of me.value?.structures ?? []) list.set(id, { kind, x, y, relation: "mine" });
  for (const o of objects.values()) {
    if (o.kind === "trap" || o.kind === "tower") list.set(o.id, { kind: o.kind, x: o.x, y: o.y, relation: relationOf({ id: o.owner, guild: o.guild, npc: false }) });
  }
  for (const army of armies.values()) {
    const at = army.state === "ambush" && placeOf({ kind: "army", id: army.id });
    if (at) list.set(army.id, { kind: "ambush", ...at, relation: armyRelation(army) });
  }
  return [...list.values()].filter((h) => h.relation === "mine" || h.relation === "ally");
}

/** Bẫy là dấu chéo, tháp là hình nhọn, quân nấp là chiếc lá. Viền giấy để nổi trên rừng. */
function markHide(context: CanvasRenderingContext2D, kind: Hide["kind"], x: number, y: number, fill: string, edge: string): void {
  context.beginPath();
  if (kind === "trap") {
    context.moveTo(x - 7, y - 7);
    context.lineTo(x + 7, y + 7);
    context.moveTo(x + 7, y - 7);
    context.lineTo(x - 7, y + 7);
    for (const [style, width] of [[edge, 10], [fill, 5]] as const) {
      context.strokeStyle = style;
      context.lineWidth = width;
      context.stroke();
    }
    return;
  }
  if (kind === "tower") {
    context.moveTo(x, y - 12);
    context.lineTo(x + 10, y + 8);
    context.lineTo(x - 10, y + 8);
  } else {
    context.moveTo(x - 10, y + 10);
    context.quadraticCurveTo(x - 10, y - 10, x + 11, y - 11);
    context.quadraticCurveTo(x + 10, y + 10, x - 10, y + 10);
  }
  context.closePath();
  context.strokeStyle = edge;
  context.lineWidth = 5;
  context.stroke();
  context.fillStyle = fill;
  context.fill();
}

export function Minimap() {
  const info = world.value;
  const land = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const terrain = getTerrain();
    if (terrain && land.current) paintTerrain(land.current, terrain);
  }, [info]);

  const view = cameraAt.value;
  const own = myArmies();
  const boss = activity.value?.boss;
  void [strongholdsRev.value, objectsRev.value, armiesRev.value];
  useEffect(() => {
    const context = marks.current?.getContext("2d");
    if (!context || !info) return;
    const k = PIXELS / info.mapSize;
    const ink = color("--ink");
    const paper = color("--paper");
    const fills: Record<Relation, string> = { mine: color("--dong"), ally: color("--cham"), foe: color("--son"), npc: color("--ink-2") };
    context.clearRect(0, 0, PIXELS, PIXELS);
    // Vẽ người của mình sau cùng để không bị che.
    const list = [...strongholds.values()].map((s) => ({ s, relation: relationOf(s) }));
    for (const layer of ["npc", "foe", "ally", "mine"] as const) {
      // Bẫy và tháp hay nằm sát nhà: vẽ trước để không che mất nhà mình.
      if (layer === "mine") for (const { kind, x, y, relation } of hideouts()) markHide(context, kind, x * k, y * k, fills[relation], paper);
      for (const { s, relation } of list) if (relation === layer) mark(context, relation, s.x * k, s.y * k, fills[relation], relation === "mine" ? paper : ink);
    }
    context.strokeStyle = fills.mine;
    context.lineWidth = 4;
    for (const army of own) {
      if (army.state === "ambush") continue;
      const at = placeOf({ kind: "army", id: army.id });
      if (!at) continue;
      context.beginPath();
      context.arc(at.x * k, at.y * k, 7, 0, Math.PI * 2);
      context.stroke();
    }
    if (boss) {
      context.fillStyle = ink;
      context.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 5 : 14;
        context.lineTo(boss.x * k + Math.cos((i * Math.PI) / 4) * r, boss.y * k + Math.sin((i * Math.PI) / 4) * r);
      }
      context.fill();
    }
    if (view.width > 0) {
      context.strokeStyle = ink;
      context.lineWidth = 5;
      context.strokeRect((view.x - view.width / 2) * k, (view.y - view.height / 2) * k, view.width * k, view.height * k);
      context.strokeStyle = paper;
      context.lineWidth = 2;
      context.strokeRect((view.x - view.width / 2) * k, (view.y - view.height / 2) * k, view.width * k, view.height * k);
    }
  });

  if (!info) return null;
  return (
    <div class="minimap">
      <button
        type="button"
        class="minimap-land"
        aria-label={words.map}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          // Bấm bằng bàn phím không có tọa độ: về nhà.
          const at = e.detail === 0 && me.value ? me.value : { x: ((e.clientX - box.left) / box.width) * info.mapSize, y: ((e.clientY - box.top) / box.height) * info.mapSize };
          playSound("tap");
          cameraTo.value = { x: Math.round(at.x), y: Math.round(at.y) };
        }}
        data-testid="minimap"
      >
        <canvas ref={land} />
        <canvas ref={marks} width={PIXELS} height={PIXELS} />
      </button>
      <button type="button" class="minimap-find" aria-label={words.findHint} onClick={() => ((selection.value = null), (panel.value = { kind: "find" }))} data-testid="find-foe">
        <Icon name="attack" /> {words.find}
      </button>
      <button
        type="button"
        class="minimap-home"
        aria-label={words.home}
        onClick={() => me.value && (cameraTo.value = { x: me.value.x, y: me.value.y, zoom: "near" })}
        data-testid="camera-home"
      >
        <Icon name="locate" />
      </button>
    </div>
  );
}
