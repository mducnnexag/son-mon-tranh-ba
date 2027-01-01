/** Đặt bẫy, dựng tháp, chọn chỗ nấp: nút bấm trên HUD, bảng ở chế độ đặt, và phần dùng chung với thẻ ô đất. */
import { useEffect } from "preact/hooks";
import { sectRules, STRUCTURES, structures as specs, type StructureId } from "@smtb/config";
import { structureNames } from "@smtb/text";
import { guild, me, objects, strongholds, strongholdsRev } from "../state/game.ts";
import { panel, pickingCell, placing, placingAt, scene, selection } from "../state/ui.ts";
import { placingProblem, type PlacingKind, type PlacingProblem } from "../render/map/placing.ts";
import { Button, canAfford, Cost, Countdown, duration, Icon, layerOpen, run, Seal, toast } from "./kit/index.tsx";
import { getTerrain, goTo, relationOf } from "./land.ts";

const hours = (ms: number) => `${ms / 3_600_000} giờ`;
const words = {
  title: { trap: "Đặt bẫy", tower: "Dựng tháp canh", ambush: "Chọn chỗ nấp" } satisfies Record<PlacingKind, string>,
  short: { trap: "Bẫy", tower: "Tháp", ambush: "Mai phục" } satisfies Record<PlacingKind, string>,
  ask: { trap: "Kéo bóng mờ tới chỗ địch hay đi qua.", tower: "Kéo bóng mờ tới chỗ cần che chở.", ambush: "Chọn rừng hoặc đèo nơi địch hay đi qua." } satisfies Record<PlacingKind, string>,
  good: { trap: "Đặt bẫy ở đây được.", tower: "Dựng tháp ở đây được.", ambush: "Chỗ này kín đáo, nấp được." } satisfies Record<PlacingKind, string>,
  go: { trap: "Đặt ở đây", tower: "Dựng ở đây", ambush: "Nấp ở đây" } satisfies Record<PlacingKind, string>,
  done: { trap: (time: string) => `Đang giăng bẫy, xong sau ${time}.`, tower: (time: string) => `Đang dựng tháp, xong sau ${time}.` } satisfies Record<StructureId, (time: string) => string>,
  problem: {
    ground: "Chỗ này là núi, nước hoặc mép bản đồ.",
    cover: "Chỗ này trống trải quá. Chọn một ô rừng hoặc đèo.",
    occupied: `Vướng mỏ, trại hoặc sát sơn môn. Phải cách mọi sơn môn ít nhất ${specs.clear} ô.`,
    far: `Xa nhà quá. Chỉ đặt được trong ${specs.reach} ô quanh sơn môn của bạn hoặc của người cùng bang.`,
  },
  count: (have: number, max: number) => `Đang đặt ${have}/${max}`,
  full: (kind: StructureId, max: number) => `Đã đặt đủ ${max} ${structureNames[kind].name.toLowerCase()}. Gỡ bớt một cái mới đặt thêm được.`,
  poor: "Chưa đủ gỗ, huyền thiết hoặc ngân lượng. Ra giang hồ thu thập thêm.",
  cost: "Chi phí",
  build: "Dựng trong",
  life: "Dùng được",
  stay: "Nấp được",
  at: (x: number, y: number) => `Ô ${x}, ${y}`,
  cancel: "Thôi",
  group: "Cơ quan và mai phục",
};
const tones: Record<PlacingKind, string> = { trap: "var(--mac_gia)", tower: "var(--mac_gia)", ambush: "var(--duong_mon)" };

/** Những thứ người này đặt được. Khách Mặc Linh cho phái khác đặt một bẫy. */
export function placeable(): PlacingKind[] {
  const player = me.value;
  if (!player) return [];
  return [...STRUCTURES.filter((kind) => player.structureLimit[kind] > 0), ...(player.sect === "duong_mon" ? (["ambush"] as const) : [])];
}
const placed = (kind: StructureId) => me.value!.structures.filter((s) => s.kind === kind);

/** Lý do ô này không đặt được, hoặc `null`. */
export function problemAt(kind: PlacingKind, at: { x: number; y: number }): PlacingProblem | null {
  const terrain = getTerrain();
  if (!terrain) return null;
  const homes = [...strongholds.values()].map((s) => ({ x: s.x, y: s.y, friendly: ["mine", "ally"].includes(relationOf(s)) }));
  return placingProblem(kind, terrain, at, homes, objects.values());
}
const explain = (kind: PlacingKind, problem: PlacingProblem): string => words.problem[kind === "ambush" && problem === "ground" ? "cover" : problem];

/** Vì sao chưa đặt được thứ này ở ô này: đủ số, không đủ của, hay chỗ không hợp. */
export function placingBlock(kind: PlacingKind, at: { x: number; y: number } | null, problem: PlacingProblem | null): string | null {
  const player = me.value!;
  if (kind !== "ambush") {
    if (placed(kind).length >= player.structureLimit[kind]) return words.full(kind, player.structureLimit[kind]);
    if (!canAfford(specs[kind].cost)) return words.poor;
  }
  return at && problem ? explain(kind, problem) : null;
}

/** Đặt ngay, hoặc mở bảng xuất quân nếu là cho quân đi nấp. Trả về `true` nếu xong. */
export async function place(kind: PlacingKind, { x, y }: { x: number; y: number }): Promise<boolean> {
  if (kind === "ambush") {
    panel.value = { kind: "army", target: { kind: "cell", x, y }, mode: "ambush" };
    return true;
  }
  const done = await run("structure.build", { kind, x, y });
  if (!done) return false;
  toast(words.done[kind](duration(specs[kind].buildSec)), { icon: kind, tone: "good" });
  selection.value = { kind: "structure", id: done.structure };
  return true;
}

/** Giá, thời gian dựng, thời hạn. */
export function PlacingFacts({ kind }: { kind: PlacingKind }) {
  const life = kind === "ambush" ? sectRules.duong_mon.ambushMaxMs : specs[kind].lifeMs;
  return (
    <dl>
      {kind !== "ambush" && (
        <div class="wide">
          <dt>{words.cost}</dt>
          <dd>
            <Cost cost={specs[kind].cost} />
          </dd>
        </div>
      )}
      {kind !== "ambush" && (
        <div>
          <dt>{words.build}</dt>
          <dd class="num">{duration(specs[kind].buildSec)}</dd>
        </div>
      )}
      <div>
        <dt>{kind === "ambush" ? words.stay : words.life}</dt>
        <dd class="num">{hours(life)}</dd>
      </div>
    </dl>
  );
}

const start = (kind: PlacingKind) => {
  selection.value = null;
  pickingCell.value = false;
  panel.value = null;
  placing.value = kind;
};

/** Nút đặt bẫy, tháp, đi nấp. Chỉ hiện trên bản đồ, với người dùng được. */
export function Craft() {
  const kinds = placeable();
  const player = me.value;
  if (!player || kinds.length === 0 || placing.value) return null;
  return (
    <div class="craft" role="group" aria-label={words.group}>
      {kinds.map((kind) => (
        <button key={kind} type="button" aria-label={words.title[kind]} onClick={() => start(kind)} data-testid={`place-${kind}`}>
          <Icon name={kind} tone={tones[kind]} />
          <b>{words.short[kind]}</b>
          {kind !== "ambush" && (
            <span class="num">
              {placed(kind).length}/{player.structureLimit[kind]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Chế độ đặt: cảnh 3D vẽ bóng mờ và báo ô đang nhắm, ở đây nói được hay không và xác nhận. */
export function Placing() {
  void strongholdsRev.value;
  void guild.value;
  const kind = placing.value;
  const player = me.value;
  const onMap = scene.value === "map";
  const stop = () => void (placing.value = null);
  useEffect(() => {
    if (!kind) return;
    if (!onMap) return stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !layerOpen() && stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kind, onMap]);
  if (!kind || !player || !onMap) return null;
  const spot = placingAt.value;
  const block = placingBlock(kind, spot, spot?.problem ?? null);
  const own = kind === "ambush" ? [] : placed(kind);
  const crowded = kind !== "ambush" && own.length >= player.structureLimit[kind];
  return (
    <section class="pick" aria-label={words.title[kind]} data-testid="placing-panel" data-kind={kind}>
      <header>
        <Seal size={48} tone={tones[kind]}>
          <Icon name={kind} />
        </Seal>
        <div>
          <h2>{words.title[kind]}</h2>
          <p class="num">{[spot && words.at(spot.x, spot.y), kind !== "ambush" && words.count(own.length, player.structureLimit[kind])].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      <PlacingFacts kind={kind} />
      <p class="verdict" data-odds={block ? "hard" : spot ? "easy" : "even"} role="status">
        {block ?? (spot ? words.good[kind] : words.ask[kind])}
      </p>
      {crowded && (
        <ul class="chips">
          {own.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  stop();
                  goTo(s, { kind: "structure", id: s.id });
                }}
                data-testid={`placed-${s.id}`}
              >
                <Icon name={s.kind} /> {words.at(s.x, s.y)} · <Countdown until={s.expiresAt} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div class="acts">
        {!crowded && (
          <Button class="main" kind="primary" disabled={!spot || !!block} onClick={async () => spot && (await place(kind, spot)) && stop()} testid="placing-confirm">
            {words.go[kind]}
          </Button>
        )}
        <Button onClick={stop} testid="placing-cancel">
          {words.cancel}
        </Button>
      </div>
    </section>
  );
}
