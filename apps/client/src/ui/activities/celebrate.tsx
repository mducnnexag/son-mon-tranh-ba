/** Lúc nhận thưởng: bùng nhẹ cho phần thưởng thường, màn lớn có hào quang cho việc đáng nhớ. */
import { signal } from "@preact/signals";
import { Fragment, type ComponentChildren } from "preact";
import { heroes as heroSpecs, RESOURCES, techniques, type HeroId, type ItemId, type Reward, type TechniqueId } from "@smtb/config";
import { heroes, items as itemText, rankNames, resourceNames, sects, slotNames, techniques as techniqueText } from "@smtb/text";
import { Button, compact, Crest, Dialog, HeroPortrait, Icon, itemIcons, type IconName } from "../kit/index.tsx";
import { panel } from "../../state/ui.ts";
import { common, notice } from "../text-b.ts";
import { Rays, Stamp } from "./art.tsx";
import { play } from "../../audio/index.ts";

export type Loot = { key: string; icon: IconName; tone: string; amount: string; name: string };

/** Phần thưởng thành từng món để bày ra. */
export function lootOf(reward: Reward): Loot[] {
  const list: Loot[] = RESOURCES.filter((r) => reward.res?.[r]).map((r) => ({ key: r, icon: r, tone: `var(--${r})`, amount: compact(reward.res![r]!), name: resourceNames[r] }));
  for (const [id, n] of Object.entries(reward.items ?? {})) {
    if (n) list.push({ key: id, icon: itemIcons[id as ItemId] ?? "bag", tone: "var(--hoe)", amount: `×${n}`, name: itemText[id as ItemId]?.name ?? "Vật phẩm" });
  }
  if (reward.fragments) list.push({ key: "fragments", icon: "fragment", tone: "var(--paper-3)", amount: `×${reward.fragments}`, name: "Tàn quyển" });
  if (reward.xp) list.push({ key: "xp", icon: "star", tone: "var(--hoe)", amount: compact(reward.xp), name: "Kinh nghiệm" });
  if (reward.infamy) list.push({ key: "infamy", icon: "infamy", tone: "var(--neutral)", amount: `${reward.infamy > 0 ? "+" : ""}${reward.infamy}`, name: "Ác danh" });
  return list;
}

export function LootGrid({ loot, pop }: { loot: Loot[]; pop?: boolean }) {
  return (
    <ul class="b-loot" data-pop={pop || undefined}>
      {loot.map((l, i) => (
        <li key={l.key} style={{ "--i": i }}>
          <span class="b-loot-icon">
            <Icon name={l.icon} tone={l.tone} />
          </span>
          <b class="num">{l.amount}</b>
          <small>{l.name}</small>
        </li>
      ))}
    </ul>
  );
}

// ───────────── Bùng nhẹ: không chặn thao tác, tự tan ─────────────

const flash = signal<{ id: number; title: string; loot: Loot[] } | null>(null);
let nextFlash = 1;

export function flashReward(title: string, reward: Reward): void {
  const id = nextFlash++;
  flash.value = { id, title, loot: lootOf(reward) };
  play("reward");
  setTimeout(() => {
    if (flash.value?.id === id) flash.value = null;
  }, 2_200);
}

export function RewardFlash() {
  const f = flash.value;
  if (!f) return null;
  return (
    <div class="b-reward-flash" key={f.id} role="status" data-testid="reward-flash">
      <Rays />
      <strong>{f.title}</strong>
      <LootGrid loot={f.loot} pop />
    </div>
  );
}

// ───────────── Màn lớn: xếp hàng, từng cái một ─────────────

type Show = { id: number; view: (done: () => void) => ComponentChildren };
const queue = signal<Show[]>([]);
let shows = 0;

/** Hiện một màn lớn. Đang có màn khác thì đợi tới lượt. */
export function celebrate(view: Show["view"]): void {
  flash.value = null; // Phần thưởng đang bay lên thì nhường chỗ.
  queue.value = [...queue.value, { id: ++shows, view }];
}

/** Sân khấu riêng, tách khỏi lớp phủ của bộ khung: hộp hỏi lại hiện đè lên được mà màn đang diễn không mất. */
export function StageHost() {
  const show = queue.value[0];
  if (!show) return null;
  const done = () => void (queue.value = queue.value.filter((s) => s.id !== show.id));
  return <Fragment key={show.id}>{show.view(done)}</Fragment>;
}

export function grandReward(options: { title: string; body?: string; seal?: string; reward: Reward; icon?: IconName }): void {
  play("fanfare");
  celebrate((done) => (
    <Dialog onClose={done} testid="reward-dialog">
      <div class="b-grand">
        <div class="b-grand-top">
          <Rays />
          {options.seal ? <Stamp text={options.seal} /> : <Icon name={options.icon ?? "star"} tone="var(--hoe)" />}
        </div>
        <h2>{options.title}</h2>
        {options.body && <p>{options.body}</p>}
        <LootGrid loot={lootOf(options.reward)} pop />
        <Button kind="gold" onClick={done} testid="reward-take">
          {common.take}
        </Button>
      </div>
    </Dialog>
  ));
}

/** Người mới về: tự xin vào, hoặc được mời bằng Tín Vật sau nhiều ngày gom (`invited`). */
export function heroJoined(id: HeroId, invited = false): void {
  const hero = heroes[id];
  const spec = heroSpecs[id];
  if (!hero || !spec) return;
  play("fanfare");
  celebrate((done) => (
    <Dialog onClose={done} testid="hero-joined">
      <div class="b-grand b-newcomer" style={{ "--sect": `var(--${spec.sect})` }}>
        <div class="b-grand-top">
          <Rays />
          <i class="b-newcomer-disc" />
          <span class="b-grand-portrait">
            <HeroPortrait hero={id} size={196} alt={hero.name} />
          </span>
          <Crest sect={spec.sect} size={48} />
          <Stamp text={rankNames[spec.rank]} small />
        </div>
        <h2>{invited ? hero.name : notice.heroJoined(hero.name)}</h2>
        {invited && <p>{notice.heroRecruitedHint}</p>}
        <p class="muted">{hero.about}</p>
        <div class="card stack" style={{ textAlign: "left", gap: 4 }}>
          <b>
            {hero.role}: {hero.skill}
          </b>
          <span>{hero.effect}</span>
        </div>
        {!invited && <p>{notice.heroHint}</p>}
        <div class="row" style={{ justifyContent: "center" }}>
          <Button onClick={done}>{common.close}</Button>
          <Button
            kind="gold"
            onClick={() => {
              done();
              panel.value = { kind: "heroes", hero: id };
            }}
            testid="hero-joined-open"
          >
            {notice.toHero}
          </Button>
        </div>
      </div>
    </Dialog>
  ));
}

export function techniqueLearned(id: TechniqueId): void {
  const spec = techniques[id];
  const text = techniqueText[id];
  if (!spec || !text) return;
  play("fanfare");
  celebrate((done) => (
    <Dialog onClose={done} testid="technique-learned">
      <div class="b-grand">
        <div class="b-grand-top">
          <Rays />
          <span class="b-scroll-open">
            <Crest sect={spec.sect} size={64} />
          </span>
        </div>
        <h2>{notice.learned(text.name)}</h2>
        <p class="muted">
          {slotNames[spec.slot]} của {sects[spec.sect].name}
        </p>
        <p>
          <b>{text.effect}</b>
        </p>
        <p class="muted">{notice.learnedHint}</p>
        <div class="row" style={{ justifyContent: "center" }}>
          <Button onClick={done}>{common.close}</Button>
          <Button
            kind="gold"
            onClick={() => {
              done();
              panel.value = { kind: "heroes" };
            }}
          >
            {notice.toLibrary}
          </Button>
        </div>
      </div>
    </Dialog>
  ));
}

