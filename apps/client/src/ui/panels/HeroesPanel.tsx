import { signal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { hero as rules, heroes as specs, heroXpToNext, items, recruit, SECT_HEROES, SECTS, SLOTS, technique as techniqueRules, techniques as techniqueSpecs, unlocks, type HeroId, type SectId, type SlotId } from "@smtb/config";
import type { HeroView } from "@smtb/protocol";
import { bondNames, heroes as heroText, items as itemText, rankNames, sects, slotNames, techniques as techniqueText } from "@smtb/text";
import { text } from "../../i18n.ts";
import { me } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { TokenGuide } from "../activities/index.tsx";
import { Bar, Button, Crest, full, HeroPortrait, Icon, itemIcons, percent, run, Seal, Sheet, Tabs, type IconName } from "../kit/index.tsx";
import { levelUp } from "../logic/tasks.ts";
import { bondEffect, bondsOf, byCalling, CALLINGS, dutyOf, hireState, isWanted, type CallingId, type Duty, type Hire } from "../logic/inn.ts";

const words = {
  title: "Hiệp khách",
  inn: "Khách Điếm",
  mine: "Của bạn",
  back: "Quay lại",
  skillActive: "Tuyệt kỹ khi đầy nộ",
  skillPassive: "Tuyệt kỹ không cần đầy nộ",
  duty: {
    chief: "Chỉ phát huy khi làm chủ tướng hoặc trấn giữ sơn môn. Làm phó tướng thì vẫn góp cấp, võ công và quan hệ.",
    deputy: "Làm chủ tướng hay phó tướng đều phát huy.",
    home: "Để ở nhà thì mới có ích, không cần dẫn quân.",
    owned: "Có hiệu lực ngay khi theo bạn, dù đang ở đâu.",
  } satisfies Record<Duty, string>,
  bonds: "Quan hệ",
  bondsHint: "Để hai người cùng dẫn một đạo:",
  arts: "Võ công mang theo",
  emptySlot: "Ô trống",
  none: (slot: string) => `Bạn chưa tham ngộ ${slot.toLowerCase()} nào.`,
  toLibrary: "Tới Tàng Kinh Các",
  foreign: `Khác phái, chỉ hưởng ${percent(techniqueRules.foreignShare)} hiệu quả`,
  remove: "Gỡ ra",
  wearing: "Đang dùng",
  xp: (have: string, need: string) => `${have} / ${need} kinh nghiệm`,
  top: "Đã tới cảnh giới cao nhất",
  each: `Mỗi cấp: thêm ${percent(rules.damagePerLevel)} sức đánh, bớt ${percent(rules.toughnessPerLevel)} sát thương phải chịu. Phó tướng góp một nửa.`,
  rise: (level: number) => `Lên cấp ${level} ngay`,
  riseCost: (n: number, name: string) => `dùng ${n} ${name}`,
  noPills: "Chưa có đan dược. Kinh nghiệm cũng đến từ mỗi trận thắng.",
  out: "Đang ở ngoài",
  guarding: "Đang giữ nhà",
  home: "Đang ở nhà",
  joinsAt: (level: number) => `Tới ở cấp ${level}`,
  locked: (level: number) => `Tự tới khi Chính Điện đạt cấp ${level}, không cần mời.`,
  toHall: "Tới Chính Điện",
  here: "Đang theo bạn",
  innShut: `Khách Điếm đón khách khi Chính Điện đạt cấp ${recruit.minMainHall}. Bây giờ bạn vẫn xem trước được.`,
  tokens: (n: number) => `${full(n)} Tín Vật`,
  ways: "Kiếm ở đâu?",
  wanted: "Bạn đang bị truy nã, người chính phái chưa chịu theo. Chờ ác danh giảm rồi mời.",
  browse: "Xem theo",
  bySect: "Môn phái",
  byRole: "Sở trường",
  short: (n: number) => `Còn thiếu ${n} Tín Vật.`,
  invite: (name: string) => `Mời ${name}`,
  innShutShort: `Khách Điếm mở khi Chính Điện đạt cấp ${recruit.minMainHall}.`,
};
export const slotIcons: Record<SlotId, IconName> = { internal: "morale", external: "attack", lightness: "swift" };
export const slotTones: Record<SlotId, string> = { internal: "var(--hoe)", external: "var(--son)", lightness: "var(--cham)" };
const callingIcons: Record<CallingId, IconName> = { fight: "attack", hold: "shield", hinder: "bond", stalk: "ambush", raid: "infamy", work: "bag" };

/** Tiêu đề đã nói "khi đầy nộ" hay "luôn có hiệu lực", phần mô tả không lặp lại. */
const effectOf = (hero: HeroId) => heroText[hero].effect.replace(/^(Đầy nộ|Luôn có hiệu lực): /, "").replace(/^./, (c) => c.toUpperCase());

/** Người đang xem và cách xem Khách Điếm, nhớ giữa các lần mở bảng. */
const viewing = signal<HeroId | null>(null);
const browsing = signal<{ by: "sect" | "role"; sect: SectId | null; calling: CallingId }>({ by: "sect", sect: null, calling: "fight" });
/** Đang mở phần chỉ chỗ kiếm Tín Vật. */
const waysOpen = signal(false);

/** Mở trang một người. Người của mình hoặc phái mình thì ở mục "Của bạn", còn lại ở Khách Điếm. */
type Open = (hero: HeroId) => void;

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

/** Bức chân dung treo: ai, phẩm gì, đang ở đâu. */
function Scroll({ hero, dim, state, children }: { hero: HeroId; dim?: boolean; state?: string | undefined; children?: ComponentChildren }) {
  const info = heroText[hero];
  const { sect, rank } = specs[hero];
  return (
    <div class="scroll" style={{ "--sect": `var(--${sect})` }}>
      <HeroPortrait hero={hero} size={132} dim={dim ?? false} alt={info.name} />
      <div>
        <h3>{info.name}</h3>
        <p>
          {rankNames[rank]} {sects[sect].name}
          <br />
          {info.role}
        </p>
        {state && <p class="muted">{state}</p>}
        <blockquote>{info.about}</blockquote>
      </div>
      {children}
    </div>
  );
}

function Skill({ hero }: { hero: HeroId }) {
  return (
    <section class="art">
      <small>{specs[hero].active ? words.skillActive : words.skillPassive}</small>
      <h3>{heroText[hero].skill}</h3>
      <p>{effectOf(hero)}</p>
      <p class="muted" data-testid="hero-duty">
        {words.duty[dutyOf(hero)]}
      </p>
    </section>
  );
}

function Bonds({ hero, open }: { hero: HeroId; open: Open }) {
  const list = bondsOf(hero);
  if (list.length === 0) return null;
  return (
    <section class="stack tight">
      <h3 class="rule">{words.bonds}</h3>
      <p class="muted">{words.bondsHint}</p>
      <ul class="bonds">
        {list.map(({ hero: other, kind }) => {
          const effect = bondEffect(kind);
          return (
            <li key={other}>
              <button type="button" onClick={() => open(other)} data-testid={`bond-${other}`}>
                <HeroPortrait hero={other} size={44} />
                <span>
                  <b>{heroText[other].name}</b>
                  <small>
                    {bondNames[kind]}: <em data-good={effect.good}>{effect.text}</em>
                  </small>
                </span>
                <Icon name="arrow" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Detail({ hero, open }: { hero: HeroView; open: Open }) {
  const player = me.value!;
  const top = hero.level >= rules.maxLevel;
  const need = heroXpToNext(hero.level);
  const pills = (["xp_small", "xp_big"] as const).filter((id) => player.items[id]);
  const rise = levelUp(hero, player.items);
  return (
    <>
      <Scroll hero={hero.id} state={hero.armyId ? words.out : player.garrisonHero === hero.id ? words.guarding : words.home}>
        <Seal size={52} note="Cấp">
          {hero.level}
        </Seal>
      </Scroll>

      <section class="stack tight">
        <Bar value={top ? 1 : hero.xp / need} color="var(--hoe-light)" label={top ? words.top : words.xp(full(hero.xp), full(need))} />
        <p class="muted">{words.each}</p>
        {!top &&
          (pills.length ? (
            <div class="speed">
              {rise && rise.count > 1 && (
                <Button kind="gold" icon={itemIcons[rise.item]} onClick={() => run("item.use", { item: rise.item, count: rise.count, on: { kind: "hero", hero: hero.id } })} testid="feed-level">
                  <span>
                    {words.rise(hero.level + 1)}
                    <small>{words.riseCost(rise.count, itemText[rise.item].name)}</small>
                  </span>
                </Button>
              )}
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

      <Skill hero={hero.id} />
      <section class="stack tight">
        <h3 class="rule">{words.arts}</h3>
        <ul class="slots">
          {SLOTS.map((slot) => (
            <Slot key={`${hero.id}:${slot}`} hero={hero} slot={slot} />
          ))}
        </ul>
      </section>
      <Bonds hero={hero.id} open={open} />
    </>
  );
}

/** Trang của người chưa theo mình. */
function Stranger({ hero, open }: { hero: HeroId; open: Open }) {
  return (
    <>
      <Scroll hero={hero} />
      <Skill hero={hero} />
      <Bonds hero={hero} open={open} />
    </>
  );
}

const Price = ({ n, short }: { n: number; short?: boolean }) => (
  <span class="cost" data-short={short || undefined} role="img" aria-label={words.tokens(n)}>
    <Icon name="jade" tone="var(--dong)" /> {n}
  </span>
);

/** Chân trang của người chưa theo mình: mời, hoặc vì sao chưa mời được và phải làm gì. */
function Invite({ hero, hire, onJoined, onWays }: { hero: HeroId; hire: Hire; onJoined: () => void; onWays: () => void }) {
  const toHall = (
    <Button onClick={() => (panel.value = { kind: "building", building: "main_hall" })} testid="to-main-hall">
      {words.toHall}
    </Button>
  );
  if (hire.state === "here") return null;
  if (hire.state === "joins") {
    return (
      <div class="row">
        <Icon name="lock" />
        <span class="grow">{words.locked(hire.level)}</span>
        {toHall}
      </div>
    );
  }
  const note = hire.state === "short" ? words.short(hire.missing) : hire.state === "shut" ? (hire.why === "hall" ? words.innShutShort : words.wanted) : null;
  return (
    <div class="stack tight">
      {note && (
        <div class="row">
          <p class="grow" data-testid="recruit-block">
            {note}
          </p>
          {hire.state === "short" && (
            <Button kind="quiet" onClick={onWays} testid="recruit-ways">
              {words.ways}
            </Button>
          )}
          {hire.state === "shut" && hire.why === "hall" && toHall}
        </div>
      )}
      <Button
        kind="primary"
        big
        disabled={hire.state !== "open"}
        onClick={async () => {
          if ((await run("hero.recruit", { hero })) !== undefined) onJoined();
        }}
        testid="recruit"
      >
        {words.invite(heroText[hero].name)} <Price n={hire.price} />
      </Button>
    </div>
  );
}

function Guest({ hero, hire, crest, open }: { hero: HeroId; hire: Hire; crest: boolean; open: Open }) {
  const info = heroText[hero];
  return (
    <li>
      <button type="button" onClick={() => open(hero)} data-hire={hire.state} data-testid={`inn-hero-${hero}`}>
        <HeroPortrait hero={hero} size={54} />
        <span>
          <b>{info.name}</b>
          <small>
            {info.role} · {crest ? sects[specs[hero].sect].name : rankNames[specs[hero].rank]}
          </small>
        </span>
        {hire.state === "here" ? (
          <em>{words.here}</em>
        ) : hire.state === "joins" ? (
          <em>{words.joinsAt(hire.level)}</em>
        ) : (
          <>
            {hire.state === "shut" && <Icon name="lock" />}
            <Price n={hire.price} short={hire.state === "short"} />
          </>
        )}
      </button>
    </li>
  );
}

function Inn({ open }: { open: Open }) {
  const player = me.value!;
  const { by, calling } = browsing.value;
  const set = (change: Partial<typeof browsing.value>) => (browsing.value = { ...browsing.value, ...change });
  // Mở lần đầu thì vào phái khác: người phái mình đã có ở mục bên kia.
  const sect = browsing.value.sect ?? SECTS.find((s) => s !== player.sect)!;
  const list: readonly HeroId[] = by === "sect" ? SECT_HEROES[sect] : byCalling(player, calling);
  return (
    <>
      <div class="inn-purse">
        <Icon name="jade" tone="var(--dong)" />
        <p>
          <b data-testid="inn-tokens">{words.tokens(player.items.token ?? 0)}</b>
          <button type="button" class="link" aria-expanded={waysOpen.value} onClick={() => (waysOpen.value = !waysOpen.value)} data-testid="inn-ways">
            {words.ways}
          </button>
        </p>
        <div class="segments" role="radiogroup" aria-label={words.browse}>
          {(["sect", "role"] as const).map((b) => (
            <button key={b} type="button" role="radio" aria-checked={by === b} onClick={() => set({ by: b })} data-testid={`inn-by-${b}`}>
              {b === "sect" ? words.bySect : words.byRole}
            </button>
          ))}
        </div>
      </div>
      {waysOpen.value && <TokenGuide inn={false} />}
      {player.buildings.main_hall < recruit.minMainHall ? <p class="card">{words.innShut}</p> : isWanted(player) && <p class="card" data-tone="alert">{words.wanted}</p>}
      {by === "sect" ? (
        <div class="inn-picks" data-by="sect" role="radiogroup" aria-label={words.bySect}>
          {SECTS.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={s === sect} onClick={() => set({ sect: s })} data-testid={`inn-sect-${s}`}>
              <Crest sect={s} size={34} />
              <span>{sects[s].name}</span>
            </button>
          ))}
        </div>
      ) : (
        <div class="inn-picks" data-by="role" role="radiogroup" aria-label={words.byRole}>
          {CALLINGS.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={c.id === calling} onClick={() => set({ calling: c.id })} data-testid={`inn-role-${c.id}`}>
              <Icon name={callingIcons[c.id]} />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}
      <ul class="guests">
        {list.map((id) => (
          <Guest key={id} hero={id} hire={hireState(player, id)} crest={by === "role"} open={open} />
        ))}
      </ul>
    </>
  );
}

type View = { tab: "mine" | "inn"; hero: HeroId | null };

export function HeroesPanel({ tab, hero }: { tab?: "inn" | undefined; hero?: HeroId | undefined }) {
  const player = me.value!;
  const order = SECT_HEROES[player.sect];
  const all: HeroId[] = [...order, ...player.heroes.map((h) => h.id).filter((id) => !order.includes(id))];
  const home = (id: HeroId): View => (all.includes(id) ? { tab: "mine", hero: id } : { tab: "inn", hero: id });
  /** Đường đã đi: bấm xem người quen của người quen rồi vẫn lùi về được. */
  const [trail, setTrail] = useState<View[]>(() => {
    const first: View = hero ? home(hero) : { tab: tab ?? "mine", hero: null };
    return first.tab === "inn" && first.hero ? [{ tab: "inn", hero: null }, first] : [first];
  });
  const view = trail.at(-1)!;
  useEffect(() => () => void (waysOpen.value = false), []);
  const open: Open = (id) => setTrail([...trail, home(id)]);

  const shown = view.hero && all.includes(view.hero) ? view.hero : viewing.value && all.includes(viewing.value) ? viewing.value : (player.heroes[0]?.id ?? all[0]!);
  const own = player.heroes.find((h) => h.id === shown);
  const guest = view.tab === "inn" ? view.hero : null;
  const asked = guest ?? (own ? null : shown);
  const hire = asked && hireState(player, asked);
  return (
    <Sheet
      // Sang trang khác thì cuộn lại từ đầu.
      key={`${view.tab}:${view.tab === "mine" ? shown : (guest ?? "")}`}
      title={view.tab === "inn" ? words.inn : words.title}
      testid="heroes-panel"
      lead={
        trail.length > 1 && (
          <Button kind="quiet" icon="back" label={words.back} onClick={() => setTrail(trail.slice(0, -1))} testid="hero-back">
            {null}
          </Button>
        )
      }
      tabs={
        <>
          {!guest && (
            <Tabs
              tabs={[
                { id: "mine", label: words.mine },
                { id: "inn", label: words.inn },
              ]}
              value={view.tab}
              onChange={(next) => setTrail([{ tab: next, hero: null }])}
            />
          )}
          {view.tab === "mine" && (
            <div class="faces" role="tablist" aria-label={words.title}>
              {all.map((id) => {
                const h = player.heroes.find((x) => x.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={id === shown}
                    onClick={() => {
                      viewing.value = id;
                      setTrail([{ tab: "mine", hero: id }]);
                    }}
                    data-testid={`hero-${id}`}
                  >
                    <HeroPortrait hero={id} size={44} dim={!h} />
                    <span>
                      <b class="clip">{heroText[id].name}</b>
                      <small>{h ? text.level(h.level) : words.joinsAt(unlocks.heroes[order.indexOf(id)]!)}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      }
      footer={
        asked &&
        hire &&
        hire.state !== "here" && (
          <Invite
            hero={asked}
            hire={hire}
            onWays={() => {
              waysOpen.value = true;
              setTrail([{ tab: "inn", hero: null }]);
            }}
            onJoined={() => {
              viewing.value = asked;
              setTrail([{ tab: "mine", hero: asked }]);
            }}
          />
        )
      }
    >
      {view.tab === "inn" ? guest ? <Stranger hero={guest} open={open} /> : <Inn open={open} /> : own ? <Detail key={own.id} hero={own} open={open} /> : <Stranger hero={shown} open={open} />}
    </Sheet>
  );
}
