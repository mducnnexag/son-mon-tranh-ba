import { useState } from "preact/hooks";
import { fragment, heroes as heroSpecs, raid, SECTS, technique as rules, TECHNIQUES, techniques as specs, type SectId, type TechniqueId } from "@smtb/config";
import { heroes as heroText, items as itemText, sects, slotNames, techniques as techniqueText } from "@smtb/text";
import { text } from "../../i18n.ts";
import { me, resources } from "../../state/game.ts";
import { panel, scene } from "../../state/ui.ts";
import { Button, Crest, Empty, full, HeroPortrait, Icon, percent, run, Seal, Sheet } from "../kit/index.tsx";
import { artsOf, completes, fromBag, gathering } from "../logic/library.ts";
import { slotIcons, slotTones } from "./HeroesPanel.tsx";

const words = {
  title: "Tàng Kinh Các",
  sub: (n: number) => `Đã tham ngộ ${n}/${TECHNIQUES.length} võ công`,
  tracking: "Đang truy tầm",
  noTracking: "Chưa truy tầm bí kíp nào",
  noTrackingHint: "Chọn một võ công bên dưới rồi bấm Truy tầm. Từ đó, cướp được mảnh của phái ấy là đúng mảnh bạn cần.",
  missing: (n: number) => (n > 0 ? `Còn thiếu ${n} mảnh.` : "Đã đủ mảnh, tham ngộ được rồi."),
  where: "Tìm mảnh ở đâu?",
  how: (sect: string) => [
    `Cướp sơn môn phái ${sect}: ${percent(fragment.raidChance)} được một mảnh. Trượt ${fragment.raidPity} lần liền thì lần sau chắc chắn có.`,
    `Thắng một đạo quân ${sect} ngoài bản đồ: ${percent(fragment.fieldChance)}.`,
    `Diệt sơn tặc: ${percent(fragment.banditChance)} được mảnh bất kỳ.`,
    `Đánh kẻ yếu hơn mình quá nửa thì không có mảnh, và cùng một người chỉ ${raid.sameVictimLimit - 1} lần đầu trong ngày là có.`,
  ],
  goRaid: (sect: string) => `Ra giang hồ tìm phái ${sect}`,
  track: "Truy tầm",
  untrack: "Thôi truy tầm",
  learn: "Tham ngộ",
  fromBag: (n: number) => `Dùng ${n} ${itemText.fragment_any.name} trong túi`,
  bagEnough: "đủ nếu dùng mảnh trong túi",
  known: "Đã học",
  ready: "Đủ mảnh",
  noSilver: (n: string) => `Còn thiếu ${n} ngân lượng. Tìm ở mỏ bạc, sơn tặc và nhà người khác.`,
  wear: "Ai mang võ công này?",
  worn: "Đang mang",
  wearIt: "Gắn",
  replaces: (name: string) => `thay ${name}`,
  own: "Võ công phái mình",
  foreignShort: `khác phái, hưởng ${percent(rules.foreignShare)}`,
  foreign: `Học ké: hiệp khách phái khác hưởng ${percent(rules.foreignShare)}`,
  browse: "Xem theo",
  views: { sect: "Theo phái", near: "Sắp đủ mảnh", known: "Đã học" },
  missingGroup: (n: number) => (n === 0 ? "Đủ mảnh, tham ngộ được ngay" : `Còn thiếu ${n} mảnh`),
  noneNear: "Chưa có mảnh nào. Cướp sơn môn là cách kiếm mảnh nhanh nhất.",
  showTracked: (name: string) => `Xem ${name}`,
  mine: "phái mình",
  pieces: (have: number, need: number) => `${have} trên ${need} mảnh`,
};

/** Các mảnh giấy rách: mảnh đã có tô đặc, mảnh thiếu chỉ có viền. */
function Pieces({ have, need = rules.fragmentsNeeded }: { have: number; need?: number }) {
  return (
    <span class="pieces" role="img" aria-label={words.pieces(have, need)}>
      {Array.from({ length: need }, (_, i) => (
        <i key={i} data-have={i < have || undefined} />
      ))}
      {have > need && <small>+{have - need}</small>}
    </span>
  );
}

/** Ghép mảnh vô danh vào võ công này. Máy chủ chỉ ghép vào thứ đang truy tầm, nên đổi sang rồi trả lại như cũ. */
function UseBag({ id }: { id: TechniqueId }) {
  const player = me.value!;
  const count = fromBag(player, id);
  if (!count) return null;
  const { tracking } = player;
  const use = async () => {
    if (tracking !== id && (await run("technique.track", { technique: id })) === undefined) return;
    await run("item.use", { item: "fragment_any", count });
    if (tracking !== id) await run("technique.track", { technique: tracking });
  };
  return (
    <Button kind="gold" icon="fragment" onClick={use} testid={`bag-${id}`}>
      {words.fromBag(count)}
    </Button>
  );
}

function Art({ id, open, onToggle }: { id: TechniqueId; open: boolean; onToggle: () => void }) {
  const player = me.value!;
  const silver = resources.value!.silver;
  const spec = specs[id];
  const known = player.learned.includes(id);
  const have = player.fragments[id] ?? 0;
  const enough = have >= rules.fragmentsNeeded;
  const tracked = player.tracking === id;
  return (
    <li class="book" data-known={known || undefined} data-tracked={tracked || undefined} data-open={open || undefined}>
      <button type="button" aria-expanded={open} onClick={onToggle} data-testid={`technique-${id}`}>
        <Icon name={slotIcons[spec.slot]} tone={known || enough ? slotTones[spec.slot] : "var(--paper-3)"} />
        <span>
          <b>{techniqueText[id].name}</b>
          <small>
            {slotNames[spec.slot]}. {techniqueText[id].effect}
          </small>
        </span>
        {known ? (
          <em>{words.known}</em>
        ) : (
          <span class="book-end">
            <Pieces have={have} />
            {tracked && <small>{words.tracking}</small>}
          </span>
        )}
      </button>
      {open && (
        <div class="book-acts">
          {known ? (
            <ul class="targets" aria-label={words.wear}>
              {player.heroes.map((h) => {
                const current = h.slots[spec.slot];
                return (
                  <li key={h.id}>
                    <HeroPortrait hero={h.id} size={40} />
                    <span>
                      {heroText[h.id].name}
                      <small>
                        {[heroSpecs[h.id].sect !== spec.sect && words.foreignShort, current && current !== id && words.replaces(techniqueText[current].name)].filter(Boolean).join(", ") || text.level(h.level)}
                      </small>
                    </span>
                    {current === id ? (
                      <em>{words.worn}</em>
                    ) : (
                      <Button onClick={() => run("technique.equip", { hero: h.id, slot: spec.slot, technique: id })} testid={`wear-${h.id}`}>
                        {words.wearIt}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              <UseBag id={id} />
              <Button kind={tracked ? "quiet" : enough || fromBag(player, id) ? "plain" : "gold"} onClick={() => run("technique.track", { technique: tracked ? null : id })} testid={`track-${id}`}>
                {tracked ? words.untrack : words.track}
              </Button>
              {enough && (
                <Button kind="primary" disabled={silver < player.learnCost} onClick={() => run("technique.learn", { technique: id })} testid={`learn-${id}`}>
                  {words.learn}
                  <span class="cost">
                    <Icon name="silver" /> {full(player.learnCost)}
                  </span>
                </Button>
              )}
              {enough && silver < player.learnCost && <p class="muted">{words.noSilver(full(player.learnCost - silver))}</p>}
            </>
          )}
        </div>
      )}
    </li>
  );
}

type View = keyof typeof words.views;

export function LibraryPanel() {
  const player = me.value!;
  const { tracking } = player;
  const near = gathering(player);
  // Có thứ tham ngộ được ngay thì mở thẳng vào đó: chấm đỏ ở nút Võ công cũng vì nó.
  const [view, setView] = useState<View>(near[0]?.arts.some((t) => completes(player, t)) ? "near" : "sect");
  const [sect, setSect] = useState<SectId>(player.sect);
  const [open, setOpen] = useState<TechniqueId | null>(null);
  const [how, setHow] = useState(false);
  // Phái mình đứng đầu, rồi mới tới bảy phái kia.
  const order: SectId[] = [player.sect, ...SECTS.filter((s) => s !== player.sect)];
  const counts: Record<View, number | null> = { sect: null, near: near.reduce((sum, g) => sum + g.arts.length, 0), known: player.learned.length };
  const aim = tracking ? sects[specs[tracking].sect].name : "bạn cần";
  const list = (arts: readonly TechniqueId[]) => (
    <ul>
      {arts.map((t) => (
        <Art key={t} id={t} open={open === t} onToggle={() => setOpen(open === t ? null : t)} />
      ))}
    </ul>
  );
  return (
    <Sheet
      title={words.title}
      sub={words.sub(player.learned.length)}
      lead={
        <Seal size={46} tone="var(--cham)">
          <Icon name="book" />
        </Seal>
      }
      testid="library-panel"
    >
      {tracking ? (
        <button
          type="button"
          class="quarry"
          aria-label={`${words.tracking}: ${words.showTracked(techniqueText[tracking].name)}`}
          onClick={() => {
            setView("sect");
            setSect(specs[tracking].sect);
            setOpen(tracking);
          }}
          data-testid="library-tracked"
        >
          <Crest sect={specs[tracking].sect} size={44} />
          <span class="quarry-text">
            <small>{words.tracking}</small>
            <b>{techniqueText[tracking].name}</b>
            <span>{words.missing(rules.fragmentsNeeded - (player.fragments[tracking] ?? 0))}</span>
          </span>
          <Pieces have={player.fragments[tracking] ?? 0} />
        </button>
      ) : (
        <section class="quarry">
          <span class="quarry-text">
            <b>{words.noTracking}</b>
            <span>{words.noTrackingHint}</span>
          </span>
        </section>
      )}
      {tracking && <UseBag id={tracking} />}
      <div>
        <button type="button" class="link" aria-expanded={how} onClick={() => setHow(!how)} data-testid="fragment-help">
          {words.where}
        </button>
        {how && (
          <ol class="how">
            {words.how(aim).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        )}
        {how && tracking && specs[tracking].sect !== player.sect && (
          <Button
            icon="map"
            onClick={() => {
              panel.value = null;
              scene.value = "map";
            }}
          >
            {words.goRaid(aim)}
          </Button>
        )}
      </div>
      <div class="segments" data-wide role="radiogroup" aria-label={words.browse}>
        {(["sect", "near", "known"] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} data-testid={`library-${v}`}>
            {words.views[v]} {counts[v] !== null && <small class="num">{counts[v]}</small>}
          </button>
        ))}
      </div>
      {view === "sect" && (
        <section class="shelf">
          <div class="inn-picks" data-by="sect" role="radiogroup" aria-label={words.views.sect}>
            {order.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={s === sect} onClick={() => (setSect(s), setOpen(null))} data-testid={`library-sect-${s}`}>
                <Crest sect={s} size={34} />
                <span>{sects[s].name}</span>
                {tracking && specs[tracking].sect === s && <i class="dot" aria-label={words.tracking} />}
              </button>
            ))}
          </div>
          <p class="muted">{sect === player.sect ? words.own : words.foreign}</p>
          {list(artsOf(sect))}
        </section>
      )}
      {view === "near" &&
        (near.length ? (
          near.map((g) => (
            <section key={g.missing} class="shelf">
              <h3 class="rule">{g.missing > 0 && g.arts.some((t) => completes(player, t)) ? `${words.missingGroup(g.missing)}, ${words.bagEnough}` : words.missingGroup(g.missing)}</h3>
              {list(g.arts)}
            </section>
          ))
        ) : (
          <Empty icon="book">{words.noneNear}</Empty>
        ))}
      {view === "known" && <section class="shelf">{list(order.flatMap(artsOf).filter((t) => player.learned.includes(t)))}</section>}
    </Sheet>
  );
}
