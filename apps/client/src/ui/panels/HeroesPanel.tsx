import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { hero as rules, heroes as specs, heroXpToNext, items, SECT_HEROES, SLOTS, technique as techniqueRules, techniques as techniqueSpecs, unlocks, type HeroId, type SlotId } from "@smtb/config";
import type { HeroView } from "@smtb/protocol";
import { heroes as heroText, items as itemText, rankNames, sects, slotNames, techniques as techniqueText } from "@smtb/text";
import { text } from "../../i18n.ts";
import { me } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Bar, Button, full, HeroPortrait, Icon, itemIcons, percent, run, Seal, Sheet, type IconName } from "../kit/index.tsx";

const words = {
  title: "Hiệp khách",
  skillActive: "Tuyệt kỹ khi đầy nộ",
  skillPassive: "Tuyệt kỹ luôn có hiệu lực",
  onlyChief: "Chỉ phát huy khi làm chủ tướng.",
  arts: "Võ công mang theo",
  emptySlot: "Ô trống",
  choose: (slot: string) => `Chọn ${slot.toLowerCase()}`,
  none: (slot: string) => `Bạn chưa tham ngộ ${slot.toLowerCase()} nào.`,
  toLibrary: "Tới Tàng Kinh Các",
  foreign: `Khác phái, chỉ hưởng ${percent(techniqueRules.foreignShare)} hiệu quả`,
  remove: "Gỡ ra",
  wearing: "Đang dùng",
  xp: (have: string, need: string) => `${have} / ${need} kinh nghiệm`,
  top: "Đã tới cảnh giới cao nhất",
  each: `Mỗi cấp: thêm ${percent(rules.damagePerLevel)} sức đánh, bớt ${percent(rules.toughnessPerLevel)} sát thương phải chịu. Phó tướng góp một nửa.`,
  feed: "Dùng đan dược",
  noPills: "Chưa có đan dược. Kinh nghiệm cũng đến từ mỗi trận thắng.",
  out: "Đang ở ngoài",
  guarding: "Đang giữ nhà",
  home: "Đang ở nhà",
  locked: (level: number) => `Gia nhập khi Chính Điện đạt cấp ${level}`,
  toHall: "Tới Chính Điện",
};
export const slotIcons: Record<SlotId, IconName> = { internal: "morale", external: "attack", lightness: "swift" };
export const slotTones: Record<SlotId, string> = { internal: "var(--hoe)", external: "var(--son)", lightness: "var(--cham)" };

/** Tiêu đề đã nói "khi đầy nộ" hay "luôn có hiệu lực", phần mô tả không lặp lại. */
const effectOf = (hero: HeroId) => heroText[hero].effect.replace(/^(Đầy nộ|Luôn có hiệu lực): /, "").replace(/^./, (c) => c.toUpperCase());

/** Người đang xem, nhớ giữa các lần mở bảng. */
const viewing = signal<HeroId | null>(null);

function Slot({ hero, slot }: { hero: HeroView; slot: SlotId }) {
  const [open, setOpen] = useState(false);
  const current = hero.slots[slot];
  const learned = me.value!.learned.filter((t) => techniqueSpecs[t].slot === slot);
  const foreign = (t: keyof typeof techniqueSpecs) => techniqueSpecs[t].sect !== specs[hero.id].sect;
  const equip = async (technique: typeof current | null) => {
    if ((await run("technique.equip", { hero: hero.id, slot, technique: technique ?? null })) !== undefined) setOpen(false);
  };
  return (
    <li class="slot" data-open={open || undefined}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} data-testid={`slot-${slot}`}>
        <Icon name={slotIcons[slot]} tone={current ? slotTones[slot] : "var(--paper-3)"} />
        <span>
          <small>{slotNames[slot]}</small>
          <b>{current ? techniqueText[current].name : words.emptySlot}</b>
          {current && (
            <i>
              {techniqueText[current].effect} {foreign(current) && `${words.foreign}.`}
            </i>
          )}
        </span>
        <Icon name={open ? "minus" : current ? "arrow" : "plus"} />
      </button>
      {open && (
        <div class="slot-list">
          {learned.length === 0 && (
            <div class="row">
              <p class="muted grow">{words.none(slotNames[slot])}</p>
              <Button onClick={() => (panel.value = { kind: "library" })}>{words.toLibrary}</Button>
            </div>
          )}
          {learned.map((t) => (
            <button key={t} type="button" aria-pressed={t === current} disabled={t === current} onClick={() => void equip(t)} data-testid={`equip-${t}`}>
              <b>{techniqueText[t].name}</b>
              <span>{techniqueText[t].effect}</span>
              <small>{t === current ? words.wearing : foreign(t) ? words.foreign : `Võ công ${sects[techniqueSpecs[t].sect].name}`}</small>
            </button>
          ))}
          {current && (
            <Button kind="quiet" onClick={() => equip(null)} testid="unequip">
              {words.remove}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Detail({ hero }: { hero: HeroView }) {
  const player = me.value!;
  const info = heroText[hero.id];
  const spec = specs[hero.id];
  const top = hero.level >= rules.maxLevel;
  const need = heroXpToNext(hero.level);
  const pills = (["xp_small", "xp_big"] as const).filter((id) => player.items[id]);
  return (
    <>
      <div class="scroll" style={{ "--sect": `var(--${spec.sect})` }}>
        <HeroPortrait hero={hero.id} size={132} alt={info.name} />
        <div>
          <h3>{info.name}</h3>
          <p>
            {rankNames[spec.rank]} · {info.role}
          </p>
          <p class="muted">{hero.armyId ? words.out : player.garrisonHero === hero.id ? words.guarding : words.home}</p>
          <blockquote>{info.about}</blockquote>
        </div>
        <Seal size={52} note="Cấp">
          {hero.level}
        </Seal>
      </div>

      <section class="stack tight">
        <Bar value={top ? 1 : hero.xp / need} color="var(--hoe-light)" label={top ? words.top : words.xp(full(hero.xp), full(need))} />
        <p class="muted">{words.each}</p>
        {!top &&
          (pills.length ? (
            <div class="speed">
              {pills.map((id) => (
                <Button key={id} icon={itemIcons[id]} onClick={() => run("item.use", { item: id, count: 1, on: { kind: "hero", hero: hero.id } })} testid={`feed-${id}`}>
                  <span>
                    {itemText[id].name}
                    <small>
                      +{full(items[id].xp)}, còn {player.items[id]}
                    </small>
                  </span>
                </Button>
              ))}
            </div>
          ) : (
            <p class="muted">{words.noPills}</p>
          ))}
      </section>

      <section class="art">
        <small>{spec.active ? words.skillActive : words.skillPassive}</small>
        <h3>{info.skill}</h3>
        <p>{effectOf(hero.id)}</p>
        <p class="muted">{words.onlyChief}</p>
      </section>

      <section class="stack tight">
        <h3 class="rule">{words.arts}</h3>
        <ul class="slots">
          {SLOTS.map((slot) => (
            <Slot key={`${hero.id}:${slot}`} hero={hero} slot={slot} />
          ))}
        </ul>
      </section>
    </>
  );
}

function Locked({ hero, level }: { hero: HeroId; level: number }) {
  const info = heroText[hero];
  return (
    <>
      <div class="scroll" style={{ "--sect": `var(--${specs[hero].sect})` }}>
        <HeroPortrait hero={hero} size={132} dim alt={info.name} />
        <div>
          <h3>{info.name}</h3>
          <p>
            {rankNames[specs[hero].rank]} · {info.role}
          </p>
          <blockquote>{info.about}</blockquote>
        </div>
      </div>
      <section class="art">
        <small>{specs[hero].active ? words.skillActive : words.skillPassive}</small>
        <h3>{info.skill}</h3>
        <p>{effectOf(hero)}</p>
      </section>
      <div class="card row">
        <Icon name="lock" />
        <span class="grow">{words.locked(level)}</span>
        <Button onClick={() => (panel.value = { kind: "building", building: "main_hall" })} testid="to-main-hall">
          {words.toHall}
        </Button>
      </div>
    </>
  );
}

export function HeroesPanel() {
  const player = me.value!;
  const order = SECT_HEROES[player.sect];
  const all: HeroId[] = [...order, ...player.heroes.map((h) => h.id).filter((id) => !order.includes(id))];
  const levels = [1, unlocks.secondHero, unlocks.thirdHero];
  const shown = viewing.value && all.includes(viewing.value) ? viewing.value : (player.heroes[0]?.id ?? all[0]!);
  const own = player.heroes.find((h) => h.id === shown);
  return (
    <Sheet
      title={words.title}
      testid="heroes-panel"
      tabs={
        <div class="faces" role="tablist" aria-label={words.title}>
          {all.map((id) => {
            const h = player.heroes.find((x) => x.id === id);
            return (
              <button key={id} type="button" role="tab" aria-selected={id === shown} onClick={() => (viewing.value = id)} data-testid={`hero-${id}`}>
                <HeroPortrait hero={id} size={44} dim={!h} />
                <span>
                  <b class="clip">{heroText[id].name}</b>
                  <small>{h ? text.level(h.level) : "Chưa gia nhập"}</small>
                </span>
              </button>
            );
          })}
        </div>
      }
    >
      {own ? <Detail key={own.id} hero={own} /> : <Locked hero={shown} level={levels[order.indexOf(shown)] ?? 1} />}
    </Sheet>
  );
}
