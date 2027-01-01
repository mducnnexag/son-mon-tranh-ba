import { useState } from "preact/hooks";
import { fragment, heroes as heroSpecs, raid, SECTS, SLOTS, technique as rules, TECHNIQUES, techniques as specs, type SectId, type TechniqueId } from "@smtb/config";
import { heroes as heroText, sects, slotNames, techniques as techniqueText } from "@smtb/text";
import { text } from "../../i18n.ts";
import { me, resources } from "../../state/game.ts";
import { panel, scene } from "../../state/ui.ts";
import { Button, Crest, full, HeroPortrait, Icon, percent, run, Seal, Sheet } from "../kit/index.tsx";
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
              <Button kind={tracked ? "quiet" : enough ? "plain" : "gold"} onClick={() => run("technique.track", { technique: tracked ? null : id })} testid={`track-${id}`}>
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

export function LibraryPanel() {
  const player = me.value!;
  const { tracking } = player;
  const [open, setOpen] = useState<TechniqueId | null>(null);
  const [how, setHow] = useState(false);
  const order: SectId[] = [player.sect, ...SECTS.filter((s) => s !== player.sect)];
  const aim = tracking ? sects[specs[tracking].sect].name : "bạn cần";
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
      <section class="quarry" data-none={!tracking || undefined}>
        {tracking ? (
          <>
            <Crest sect={specs[tracking].sect} size={44} />
            <div>
              <small>{words.tracking}</small>
              <h3>{techniqueText[tracking].name}</h3>
              <p>{words.missing(rules.fragmentsNeeded - (player.fragments[tracking] ?? 0))}</p>
            </div>
            <Pieces have={player.fragments[tracking] ?? 0} />
          </>
        ) : (
          <div>
            <h3>{words.noTracking}</h3>
            <p>{words.noTrackingHint}</p>
          </div>
        )}
      </section>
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
      </div>
      {tracking && specs[tracking].sect !== player.sect && (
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
      {order.map((sect) => (
        <section key={sect} class="shelf">
          <h3 class="rule">
            <Crest sect={sect} size={30} /> {sects[sect].name}
          </h3>
          <p class="muted">{sect === player.sect ? words.own : words.foreign}</p>
          <ul>
            {SLOTS.flatMap((slot) => TECHNIQUES.filter((t) => specs[t].sect === sect && specs[t].slot === slot)).map((t) => (
              <Art key={t} id={t} open={open === t} onToggle={() => setOpen(open === t ? null : t)} />
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
