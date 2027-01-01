/** Chiến báo: danh sách và chi tiết từng loại tin. */
import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { combat, RESOURCES, type Resources, type SectId, technique as rules, type Troops, TROOPS } from "@smtb/config";
import type { ReportBody, ReportPlace, ReportView, SideReport, Target } from "@smtb/protocol";
import { countTroops } from "@smtb/sim/shared";
import { contests, foeName, heroes, resourceNames, stances, techniques, troopName } from "@smtb/text";
import { send } from "../../net/link.ts";
import { me, objects, objectsRev, reports, strongholds, strongholdsRev, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { BranchBar } from "../activities/branches.tsx";
import { LootGrid, lootOf } from "../activities/celebrate.tsx";
import { showBattle } from "../activities/fight.tsx";
import { flyTo } from "../activities/go.ts";
import { answerTo, duelBonus, Stance } from "../activities/stance.tsx";
import { ago, Button, Crest, Empty, full, HeroPortrait, Icon, Sheet, Tabs, TroopIcon, type IconName } from "../kit/index.tsx";
import { common, foeTraits, reportText as text } from "../text-b.ts";
import { Scenery, Stamp, type SceneryKind } from "../activities/art.tsx";
import { BattleChart } from "./battle-chart.tsx";
import { explainBattle, type Battle } from "./report-explain.ts";

type Tone = "good" | "bad" | "plain";
type Filter = "all" | "battle" | "other";

const placeName = (place: ReportPlace): string => {
  const base = place.name || text.places[place.kind];
  return place.level && !place.name ? `${base} cấp ${place.level}` : base;
};

/** Tên, biểu tượng và màu của một tin, dùng ở danh sách và đầu trang chi tiết. */
export function headline(r: ReportBody): { title: string; note: string; icon: IconName; tone: Tone } {
  switch (r.kind) {
    case "battle": {
      const home = r.role === "defend" && r.place.kind === "stronghold";
      return {
        title: home ? text.defendHome(foeName(r.foe.name) || text.places.bandit) : r.role === "defend" ? text.defendField(foeName(r.foe.name) || text.places.army) : text.attackPlace(placeName(r.place)),
        note: text.outcome[r.outcome],
        icon: home ? "shield" : "attack",
        tone: r.outcome === "win" ? "good" : r.outcome === "loss" ? "bad" : "plain",
      };
    }
    case "gather":
      return { title: text.gatherTitle(resourceNames[r.resource].toLowerCase()), note: `+${full(r.amount)}`, icon: r.resource, tone: "plain" };
    case "scout":
      return { title: text.scoutTitle(placeName(r.target)), note: full(countTroops(r.troops)), icon: "scout", tone: "plain" };
    case "scouted":
      return { title: text.scoutedTitle(r.byName), note: "", icon: "scout", tone: "bad" };
    case "escort":
      return { title: r.outcome === "done" ? text.escortDone : text.escortRobbed(r.byName), note: text.silver(r.silver), icon: "escort", tone: r.outcome === "done" ? "good" : "bad" };
    case "boss":
      return { title: text.bossTitle(r.defeated), note: text.rank(r.rank), icon: "infamy", tone: r.defeated ? "good" : "plain" };
    case "contest":
      return { title: text.contestTitle(contests[r.board]?.name ?? ""), note: text.rank(r.rank), icon: "ranking", tone: "good" };
    case "guild_defense":
      return { title: text.defenseTitle, note: text.waves(r.waves), icon: "shield", tone: r.points > 0 ? "good" : "bad" };
  }
}

/** Đổi ngay trên máy rồi mới báo máy chủ: đánh dấu đã đọc không cần bắt người chơi chờ. */
export function markRead(ids: string[]): void {
  const fresh = ids.filter((id) => reports.peek().some((r) => r.id === id && !r.read));
  if (!fresh.length) return;
  reports.value = reports.peek().map((r) => (fresh.includes(r.id) ? { ...r, read: true } : r));
  void send("report.read", { ids: fresh }).catch(() => undefined);
}

export function ReportsPanel({ id }: { id?: string | undefined }) {
  void worldSeconds.value;
  const [filter, setFilter] = useState<Filter>("all");
  const all = reports.value;
  const open = id === undefined ? undefined : all.find((r) => r.id === id);
  useEffect(() => void (open && markRead([open.id])), [open?.id]);
  if (open) return <Detail report={open} />;

  const unread = all.filter((r) => !r.read);
  const list = all.filter((r) => filter === "all" || (r.kind === "battle") === (filter === "battle"));
  return (
    <Sheet
      title={text.title}
      testid="reports-panel"
      tabs={
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { id: "all", label: text.all, badge: unread.length },
            { id: "battle", label: text.battle },
            { id: "other", label: text.other },
          ]}
        />
      }
    >
      {unread.length > 0 && (
        <Button icon="check" kind="quiet" onClick={() => markRead(unread.map((r) => r.id))} testid="reports-read-all" class="b-read-all">
          {text.readAll}
        </Button>
      )}
      {list.length === 0 ? (
        <Empty icon="report">
          <b>{text.empty}</b>
          <p>{text.emptyHint}</p>
        </Empty>
      ) : (
        <ul class="b-reports">
          {list.map((r) => {
            const { title, note, icon, tone } = headline(r);
            return (
              <li key={r.id}>
                <button type="button" class="b-report" data-unread={!r.read || undefined} data-tone={tone} onClick={() => (panel.value = { kind: "reports", id: r.id })} data-testid={`report-${r.id}`}>
                  <span class="b-report-mark">
                    <Icon name={icon} />
                  </span>
                  <span class="grow">
                    <b class="b-clamp">{title}</b>
                    <small class="muted">{ago((worldNow() - r.at) / 1000)}</small>
                  </span>
                  <b class="b-report-note num">{note}</b>
                  {!r.read && <i class="b-unread" aria-label="Chưa đọc" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

function Detail({ report }: { report: ReportView }) {
  const { title, icon } = headline(report);
  return (
    <Sheet
      title={title}
      sub={ago((worldNow() - report.at) / 1000)}
      lead={
        <Button kind="quiet" icon="back" label={common.back} class="b-sheet-back" onClick={() => (panel.value = { kind: "reports" })} testid="report-back">
          {null}
        </Button>
      }
      testid="report"
    >
      <Body report={report} icon={icon} />
    </Sheet>
  );
}

function Body({ report: r, icon }: { report: ReportBody; icon: IconName }) {
  switch (r.kind) {
    case "battle":
      return <BattleReport report={r} />;
    case "gather":
      return (
        <>
          <Trophy icon={icon}>
            <b class="b-big num">+{full(r.amount)}</b>
            <span>{resourceNames[r.resource]}</span>
          </Trophy>
          <Button icon="locate" onClick={() => flyTo(r)}>
            {text.place}
          </Button>
        </>
      );
    case "scout":
      return <ScoutReport report={r} />;
    case "scouted":
      return (
        <>
          <Trophy icon={icon} tone="bad">
            <b>{text.scoutedTitle(r.byName)}</b>
          </Trophy>
          <p>{text.scoutedBody}</p>
        </>
      );
    case "escort":
      return (
        <Trophy icon={icon} scene="escort" tone={r.outcome === "done" ? "good" : "bad"}>
          <b class="b-big num">{text.silver(r.silver)}</b>
          <span>{r.outcome === "done" ? text.escortPaid : text.escortKept}</span>
        </Trophy>
      );
    case "boss":
      return (
        <>
          <Trophy icon={icon} scene="boss">
            <Stamp text={text.rank(r.rank)} tone={r.rank <= 3 ? "var(--son)" : "var(--ink)"} small />
            <b class="b-big num">{text.damage(r.damage)}</b>
          </Trophy>
          <Gains reward={r.reward} />
        </>
      );
    case "contest":
      return (
        <>
          <Trophy icon={icon} scene="contest">
            <Stamp text={text.rank(r.rank)} tone={r.rank <= 3 ? "var(--son)" : "var(--ink)"} small />
          </Trophy>
          <Gains reward={r.reward} />
        </>
      );
    case "guild_defense":
      return (
        <>
          <Trophy icon={icon} scene="defense">
            <b class="b-big num">{r.points} điểm</b>
            <span>{text.waves(r.waves)}</span>
          </Trophy>
          <Gains reward={r.reward} />
        </>
      );
  }
}

function Trophy({ icon, scene, tone = "good", children }: { icon: IconName; scene?: SceneryKind; tone?: Tone; children: ComponentChildren }) {
  return (
    <div class="b-trophy" data-tone={tone}>
      {scene ? (
        <div class="b-trophy-scene">
          <Scenery kind={scene} />
        </div>
      ) : (
        <Icon name={icon} solid />
      )}
      {children}
    </div>
  );
}

function Gains({ reward }: { reward: Parameters<typeof lootOf>[0] }) {
  const loot = lootOf(reward);
  if (!loot.length) return null;
  return (
    <>
      <h3 class="rule">{text.gains}</h3>
      <LootGrid loot={loot} />
    </>
  );
}

// ───────────── Trận đánh ─────────────

function SideCard({ side, mine, fallback }: { side: SideReport; mine?: boolean; fallback: string }) {
  const lead = side.heroes[0];
  const hasTroops = countTroops(side.troops) > 0;
  return (
    <section class="b-side" data-mine={mine || undefined}>
      <div class="row">
        {lead ? <HeroPortrait hero={lead.id} size={52} alt={heroes[lead.id].name} /> : <Crest sect={side.sect} size={52} />}
        <span class="grow">
          <b class="b-clamp">{mine ? common.you : fallback}</b>
          <small class="muted">{side.heroes.map((h) => `${heroes[h.id].name} ${h.level}`).join(", ") || text.noHero}</small>
        </span>
      </div>
      {hasTroops && <BranchBar troops={side.troops} />}
      <dl class="b-side-facts num">
        <dt>{text.before}</dt>
        <dd>{full(side.initial)}</dd>
        <dt>{text.left}</dt>
        <dd>{full(side.left)}</dd>
        {mine && (
          <>
            <dt>{text.wounded}</dt>
            <dd>{full(side.wounded)}</dd>
            <dt>{text.dead}</dt>
            <dd>{full(side.dead)}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

/** Tỷ võ đầu trận: hai người, hai thế, thế nào thắng, và được thêm bao nhiêu. */
function DuelBlock({ report: r, foeTitle }: { report: Battle; foeTitle: string }) {
  const { duel } = r;
  if (!duel) return null;
  const won = duel.result === "win";
  const [up, down] = won ? [duel.mine, duel.theirs] : [duel.theirs, duel.mine];
  const bonus = Math.round(duelBonus((won ? r.me : r.foe).sect) * 100);
  const sides = [
    { side: r.me, name: common.you, stance: duel.mine, won },
    { side: r.foe, name: foeTitle, stance: duel.theirs, won: duel.result === "loss" },
  ];
  return (
    <section class="b-opening" data-result={duel.result} data-testid="report-duel">
      <h3>{text.duel}</h3>
      <div class="b-opening-row">
        {sides.map((s, i) => (
          <div key={i} data-won={s.won || undefined}>
            {s.side.heroes[0] ? <HeroPortrait hero={s.side.heroes[0].id} size={56} alt={heroes[s.side.heroes[0].id].name} /> : <Crest sect={s.side.sect} size={56} />}
            <span>
              <b class="b-clamp">{s.side.heroes[0] ? heroes[s.side.heroes[0].id].name : s.name}</b>
              <Stance id={s.stance} />
            </span>
          </div>
        ))}
      </div>
      <p>
        {duel.result !== "tie" && <b>{text.beats(stances[up].name, stances[down].name)}. </b>}
        {duel.result === "tie" ? text.duelTie : won ? text.duelWon(bonus) : text.duelLost(bonus)}.
      </p>
    </section>
  );
}

/** Một câu về phái của đối thủ, đủ để biết nên chuẩn bị gì. */
export const FoeTrait = ({ sect }: { sect: SectId }) => (
  <p class="b-foe-trait" data-testid="foe-trait">
    <Crest sect={sect} size={30} />
    <span>
      <b>{foeTraits[sect].short}.</b> {foeTraits[sect].advice}
    </span>
  </p>
);

const some = (res: Partial<Resources>): boolean => RESOURCES.some((id) => (res[id] ?? 0) > 0);

function BattleReport({ report: r }: { report: Battle }) {
  // Kẻ địch có thể vừa ra hay vừa vào vùng nhìn, nút "Phục thù" và "Tới nơi" phải đổi theo.
  void strongholdsRev.value;
  void objectsRev.value;
  const home = r.role === "defend" && r.place.kind === "stronghold";
  const won = r.outcome === "win";
  const ambusher = r.ambush ? (r.role === "attack" ? "mine" : "foe") : undefined;
  const why = explainBattle(r);
  const foeTitle = foeName(r.foe.name) || placeName(r.place);
  const foe = [...strongholds.values()].find((s) => s.name === r.foe.name && s.id !== me.value?.id);
  const gains = won || r.role === "attack" ? lootOf({ res: r.loot, xp: r.xp }) : [];
  // Đã tham ngộ rồi thì thôi nhắc gom đủ mảnh.
  const pieces = r.fragment && me.value && !me.value.learned.includes(r.fragment) ? (me.value.fragments[r.fragment] ?? 0) : null;
  const target: Target | null =
    r.place.kind === "stronghold" && foe && !home
      ? { kind: "stronghold", id: foe.id }
      : ([...objects.values()].find((o) => o.x === r.place.x && o.y === r.place.y && o.kind === r.place.kind) as { kind: "bandit" | "boss" | "node"; id: string } | undefined) ?? null;

  return (
    <>
      <div class="b-verdict" data-outcome={r.outcome}>
        <Stamp text={text.outcome[r.outcome]} tone={won ? "var(--son)" : "var(--ink)"} />
        <Button icon="time" onClick={() => void showBattle({ outcome: r.outcome, me: r.me, foe: { ...r.foe, name: foeTitle }, log: r.log, duel: r.duel, ambusher, loot: won ? r.loot : {}, fragment: won ? r.fragment : null })} testid="report-replay">
          {text.replay}
        </Button>
      </div>
      {ambusher && (
        <p class="b-surprise" data-mine={ambusher === "mine" || undefined} data-testid="report-ambush">
          <Icon name="warning" /> {ambusher === "mine" ? text.ambushMine(combat.backstabSec) : text.ambushFoe(combat.backstabSec)}
        </p>
      )}
      {(gains.length > 0 || r.fragment) && won && (
        <section class="stack" data-testid="report-gains">
          <h3 class="rule">{text.gains}</h3>
          <LootGrid loot={[...(r.fragment ? [{ key: "fragment", icon: "fragment" as const, tone: "var(--cham)", amount: "1", name: text.fragment(techniques[r.fragment].name) }] : []), ...gains]} />
          {pieces !== null && <p>{text.pieces(pieces, rules.fragmentsNeeded)}</p>}
          {pieces !== null && pieces >= rules.fragmentsNeeded && (
            <Button kind="gold" icon="book" onClick={() => (panel.value = { kind: "library" })} testid="report-study">
              {text.study}
            </Button>
          )}
        </section>
      )}
      <div class="b-versus">
        <SideCard side={r.me} mine fallback="" />
        <SideCard side={r.foe} fallback={foeTitle} />
      </div>
      <DuelBlock report={r} foeTitle={foeTitle} />

      <section class="b-why" data-testid="report-why">
        <h3>{text.why[r.outcome]}</h3>
        <ul>
          {why.reasons.map((reason) => (
            <li key={reason.text} data-good={reason.good || undefined}>
              <Icon name={reason.good ? "plus" : "minus"} /> {reason.text}
            </li>
          ))}
        </ul>
        {why.but && (
          <p class="muted">
            {text.but}: {why.but.text}
          </p>
        )}
        {why.advice.length > 0 && (
          <p>
            <b>{text.advice}:</b> {why.advice.join(" ")}
          </p>
        )}
      </section>

      <BattleChart log={r.log} me={r.me} foe={r.foe} />

      {!won && home && some(r.loot) && (
        <>
          <h3 class="rule">{text.lostLoot}</h3>
          <LootGrid loot={lootOf({ res: r.loot })} />
          <p class="muted">{text.safe}</p>
        </>
      )}
      {(r.infamy > 0 || (!won && r.xp > 0)) && <p class="muted num">{[r.infamy > 0 && text.infamy(r.infamy), !won && r.xp > 0 && text.xp(r.xp)].filter(Boolean).join(" · ")}</p>}

      <div class="row wrap">
        <Button icon="locate" onClick={() => flyTo(foe && home ? foe : r.place, target)} testid="report-go">
          {text.place}
        </Button>
        {foe && (home || !won) && (
          <Button kind="primary" icon="attack" onClick={() => revenge(foe)} testid="report-revenge">
            {home && !won ? text.revenge : text.again}
          </Button>
        )}
      </div>
    </>
  );
}

function revenge(foe: { id: string; x: number; y: number }): void {
  const target: Target = { kind: "stronghold", id: foe.id };
  flyTo(foe, target);
  panel.value = { kind: "army", target, mode: "attack" };
}

// ───────────── Do thám ─────────────

export function TroopList({ troops, sect }: { troops: Troops; sect: SectId | null }) {
  return (
    <ul class="b-troops">
      {TROOPS.filter((t) => troops[t]).map((t) => (
        <li key={t}>
          <TroopIcon troop={t} size={30} />
          <span class="grow">{troopName(t, sect)}</span>
          <b class="num">{full(troops[t] ?? 0)}</b>
        </li>
      ))}
    </ul>
  );
}

function ScoutReport({ report: r }: { report: Extract<ReportBody, { kind: "scout" }> }) {
  void strongholdsRev.value;
  const total = countTroops(r.troops);
  const host = r.target.kind === "stronghold" ? [...strongholds.values()].find((s) => s.name === r.target.name) : undefined;
  return (
    <>
      <div class="row">
        <Crest sect={r.sect} size={56} />
        <span class="grow">
          <h3>{placeName(r.target)}</h3>
          <span class="muted">{[r.target.level && common.level(r.target.level), r.wall !== null && text.wall(r.wall), r.reinforcements > 0 && text.reinforcements(r.reinforcements), !!r.away && text.away(r.away)].filter(Boolean).join(" · ")}</span>
        </span>
      </div>
      <h3 class="rule">
        {text.troops} {total > 0 && <span class="num">{full(total)}</span>}
      </h3>
      {total > 0 ? (
        <>
          <BranchBar troops={r.troops} />
          <TroopList troops={r.troops} sect={r.sect} />
        </>
      ) : (
        <p>{text.noTroops}</p>
      )}
      {r.heroes.length > 0 && (
        <>
          <h3 class="rule">{text.heroes}</h3>
          <div class="row wrap">
            {r.heroes.map((h) => (
              <span key={h.id} class="row">
                <HeroPortrait hero={h.id} size={48} />
                <span>
                  <b>{heroes[h.id].name}</b>
                  <br />
                  <small class="muted">{common.level(h.level)}</small>
                </span>
              </span>
            ))}
          </div>
        </>
      )}
      {r.stance && (
        <section class="b-answer" data-testid="scout-stance">
          <h3>{text.stance}</h3>
          <div class="row wrap">
            <Stance id={r.stance} />
            <Icon name="arrow" />
            <Stance id={answerTo(r.stance)} />
            <b>{text.stanceAnswer(stances[answerTo(r.stance)].name)}</b>
          </div>
          <p class="muted">{text.stanceBonus(Math.round(duelBonus(me.value?.sect ?? null) * 100))}</p>
        </section>
      )}
      {r.sect && (
        <>
          <h3 class="rule">{text.foeTrait}</h3>
          <FoeTrait sect={r.sect} />
        </>
      )}
      <h3 class="rule">{text.resources}</h3>
      {r.res ? <LootGrid loot={lootOf({ res: r.res })} /> : <p class="muted">{text.unknown}</p>}
      {r.learned.length > 0 && (
        <>
          <h3 class="rule">{text.learned}</h3>
          <p>{r.learned.map((id) => techniques[id].name).join(", ")}</p>
        </>
      )}
      <div class="row wrap">
        <Button icon="locate" onClick={() => flyTo(host ?? r.target, host ? { kind: "stronghold", id: host.id } : null)}>
          {text.place}
        </Button>
        {host && (
          <Button kind="primary" icon="attack" onClick={() => revenge(host)} testid="scout-attack">
            {text.attackNow}
          </Button>
        )}
      </div>
    </>
  );
}
