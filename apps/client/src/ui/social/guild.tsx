/** Bang hội: tìm và lập bang, đại sảnh, người trong bang, tập kết, viện trợ. */
import { useState } from "preact/hooks";
import { guild as rules, sectRules, unlocks } from "@smtb/config";
import type { GuildRole, GuildView, PlayerView, RallyView } from "@smtb/protocol";
import { buildings, heroes } from "@smtb/text";
import { guild, guilds, guildsRev, me, strongholds, strongholdsRev, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Scenery } from "../activities/art.tsx";
import { flyTo } from "../activities/go.ts";
import { ForcePicker, useForce } from "../activities/picker.tsx";
import { Button, canAfford, compact, confirm, Cost, Countdown, Crest, Empty, full, HeroPortrait, Icon, run, Sheet, Tabs, toast, type IconName } from "../kit/index.tsx";
import { activities, common, guildText as text, roles } from "../text-b.ts";

export function GuildPanel() {
  void worldSeconds.value;
  const player = me.value;
  const mine = guild.value;
  if (!player) return null;
  return mine ? <Hall key={mine.id} guild={mine} player={player} /> : <Recruit player={player} />;
}

/** Cờ bang: hiệu của bang trên vải. */
export function Flag({ tag, size = 56 }: { tag: string; size?: number }) {
  return (
    <svg class="b-flag" width={size} height={size * 1.2} viewBox="0 0 50 60" aria-hidden="true">
      <path d="M5 2V58" style={{ stroke: "var(--ink)", strokeWidth: 3 }} />
      <polygon points="6,5 48,5 48,40 27,50 6,40" style={{ fill: "var(--cham)", stroke: "var(--ink)", strokeWidth: 1.5 }} />
      <polygon points="27,5 48,5 48,40 27,50" style={{ fill: "var(--cham-dark)" }} />
      <text x="27" y="31" text-anchor="middle" textLength={tag.length > 3 ? 36 : undefined} style={{ fill: "var(--paper)", font: "400 17px var(--display)" }}>
        {tag}
      </text>
    </svg>
  );
}

// ───────────── Chưa vào bang ─────────────

function Recruit({ player }: { player: PlayerView }) {
  void guildsRev.value;
  const [query, setQuery] = useState("");
  const [making, setMaking] = useState(false);
  const locked = player.buildings.main_hall < unlocks.guild;
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
  const all = [...guilds.values()].sort((a, b) => Number(a.members >= rules.maxMembers) - Number(b.members >= rules.maxMembers) || b.members - a.members || b.power - a.power);
  const list = all.filter((g) => fold(`${g.tag} ${g.name}`).includes(fold(query.trim())));
  if (making) return <Create player={player} onBack={() => setMaking(false)} />;
  return (
    <Sheet
      title={text.title}
      testid="guild-panel"
      footer={
        <Button kind="gold" big icon="guild" onClick={() => setMaking(true)} testid="guild-create-open">
          {text.create}
        </Button>
      }
    >
      <div class="b-hall" data-empty>
        <Scenery kind="guild" />
        <div>
          <h3>{text.none}</h3>
          <p>{text.noneHint}</p>
        </div>
      </div>
      {all.length > 5 && <input class="field" type="search" value={query} placeholder={text.search} aria-label={text.search} onInput={(e) => setQuery(e.currentTarget.value)} data-testid="guild-search" />}
      {all.length === 0 ? (
        <Empty icon="guild">{text.empty}</Empty>
      ) : list.length === 0 ? (
        <Empty icon="guild">{text.noMatch}</Empty>
      ) : (
        <ul class="b-people">
          {list.slice(0, 40).map((g) => {
            const full = g.members >= rules.maxMembers;
            return (
              <li key={g.id} data-testid={`guild-${g.id}`}>
                <Flag tag={g.tag} size={40} />
                <span class="grow">
                  <b class="clip">{g.name}</b>
                  <small class="muted num">
                    {text.members(g.members, rules.maxMembers)} · {text.powerOf(g.power)}
                  </small>
                  <small class="muted clip">{text.rallyBy(g.leader)}</small>
                </span>
                <Button
                  kind="good"
                  disabled={full || locked}
                  onClick={async () => {
                    if ((await run("guild.join", { guild: g.id })) !== undefined) toast(text.joined(g.name), { icon: "guild", tone: "good" });
                  }}
                  testid={`guild-join-${g.id}`}
                >
                  {full ? text.full : text.join}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {locked && <Locked />}
    </Sheet>
  );
}

function Locked() {
  return (
    <div class="card row">
      <Icon name="lock" />
      <b class="grow">{common.needMainHall(unlocks.guild)}</b>
      <Button onClick={() => (panel.value = { kind: "building", building: "main_hall" })}>{common.toMainHall}</Button>
    </div>
  );
}

const length = (s: string) => [...s.trim()].length;

function Create({ player, onBack }: { player: PlayerView; onBack: () => void }) {
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const cost = { silver: rules.createCost };
  const [nameMin, nameMax] = rules.nameLength;
  const [tagMin, tagMax] = rules.tagLength;
  const locked = player.buildings.main_hall < unlocks.guild;
  const ok = length(name) >= nameMin && length(name) <= nameMax && length(tag) >= tagMin && length(tag) <= tagMax;
  const create = async () => {
    if ((await run("guild.create", { name: name.trim(), tag: tag.trim() })) !== undefined) toast(text.founded(name.trim()), { icon: "guild", tone: "good" });
  };
  return (
    <Sheet
      title={text.create}
      sub={text.createHint}
      lead={
        <Button kind="quiet" icon="back" label={common.back} class="b-sheet-back" onClick={onBack} testid="guild-back">
          {null}
        </Button>
      }
      testid="guild-create"
    >
      <form
        class="b-create"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok && !locked) void create();
        }}
      >
        <Flag tag={tag.trim() || "?"} size={92} />
        <label>
          <b>{text.name}</b>
          <input class="field" value={name} maxLength={nameMax} onInput={(e) => setName(e.currentTarget.value)} autocomplete="off" data-testid="guild-name" />
          <small class="muted">{text.nameHint(nameMin, nameMax)}</small>
        </label>
        <label>
          <b>{text.tag}</b>
          <input class="field" value={tag} maxLength={tagMax} onInput={(e) => setTag(e.currentTarget.value.toLocaleUpperCase("vi"))} autocomplete="off" data-testid="guild-tag" />
          <small class="muted">{text.tagHint(tagMin, tagMax)}</small>
        </label>
        <div class="row">
          <span class="grow">{text.cost}</span>
          <Cost cost={cost} />
        </div>
        {locked ? (
          <Locked />
        ) : (
          <Button type="submit" kind="gold" big disabled={!ok || !canAfford(cost)} testid="guild-create-submit">
            {text.createButton}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

// ───────────── Trong bang ─────────────

type Tab = "home" | "members" | "aid";

function Hall({ guild: g, player }: { guild: GuildView; player: PlayerView }) {
  const [tab, setTab] = useState<Tab>("home");
  const [joining, setJoining] = useState<string | null>(null);
  const rally = g.rallies.find((r) => r.id === joining);
  if (rally) return <JoinRally rally={rally} guild={g} onBack={() => setJoining(null)} />;
  const todo = g.helps.filter((h) => !h.mine && !h.helped).length + g.rallies.filter((r) => canJoin(r, player.id)).length;
  return (
    <Sheet
      title={g.name}
      sub={`${text.members(g.members, rules.maxMembers)} · ${text.onlineCount(g.roster.filter((m) => m.online).length)}`}
      lead={<Flag tag={g.tag} size={44} />}
      testid="guild-panel"
      tabs={
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "home", label: text.tabHome, badge: todo },
            { id: "members", label: text.tabMembers },
            { id: "aid", label: text.tabAid, badge: g.reinforcements.length },
          ]}
        />
      }
    >
      {tab === "home" ? <Home guild={g} player={player} onJoin={setJoining} /> : tab === "members" ? <Members guild={g} player={player} /> : <Aid guild={g} player={player} />}
    </Sheet>
  );
}

const canJoin = (rally: RallyView, player: string): boolean => rally.armies.length < rules.rallyMaxArmies && !rally.armies.some((a) => a.player === player);
/** `strongholds` là Map thường: đọc lúc vẽ thì phải đọc kèm `strongholdsRev` để được vẽ lại. */
const hostOf = (id: string) => {
  void strongholdsRev.value;
  return strongholds.get(id);
};
const nameOf = (guild: GuildView, id: string): string => guild.roster.find((m) => m.id === id)?.name ?? hostOf(id)?.name ?? "?";

function Home({ guild: g, player, onJoin }: { guild: GuildView; player: PlayerView; onJoin: (id: string) => void }) {
  void worldSeconds.value;
  const others = g.helps.filter((h) => !h.mine && !h.helped);
  const mine = g.helps.filter((h) => h.mine);
  const help = async () => {
    const result = await run("guild.help", {});
    if (result !== undefined) toast(text.helped(result?.helped ?? others.length), { icon: "guild", tone: "good" });
  };
  const { defense } = g;
  return (
    <>
      <section class="b-help" data-ready={others.length > 0 || undefined}>
        <span class="grow">
          <b>{text.helpTitle}</b>
          <small class="b-clamp">{others.length > 0 ? others.map((h) => `${h.name}: ${buildings[h.building].name} ${h.level}`).join(", ") : text.helpNone}</small>
        </span>
        <Button kind={others.length > 0 ? "gold" : "plain"} icon="guild" disabled={others.length === 0} onClick={help} testid="guild-help">
          {text.help}
          {others.length > 0 && ` (${others.length})`}
        </Button>
      </section>
      {mine.map((h) => (
        <p key={h.queue} class="muted row">
          <Icon name="time" />
          <span class="grow">
            {text.helpMine}: {buildings[h.building].name} {h.level}
          </span>
          <b class="num">
            {h.helps}/{rules.maxHelps}
          </b>
        </p>
      ))}

      <HealHelp guild={g} player={player} />

      <h3 class="rule">{text.rallies}</h3>
      {g.rallies.length === 0 ? (
        <Empty icon="rally">
          <b>{text.noRally}</b>
          <p>{text.noRallyHint}</p>
        </Empty>
      ) : (
        g.rallies.map((r) => <Rally key={r.id} rally={r} guild={g} player={player} onJoin={() => onJoin(r.id)} />)
      )}

      <h3 class="rule">{activities.defense.name}</h3>
      <button type="button" class="b-gate" data-live={!!defense || undefined} onClick={() => (panel.value = { kind: "activities", tab: "defense" })} data-testid="guild-defense">
        <Scenery kind="defense" />
        <span>
          <b>{defense ? activities.defense.wave(defense.wave, 8) : activities.defense.about}</b>
          <small class="num">
            {defense ? (
              activities.defense.points(defense.points)
            ) : g.defenseReadyAt > worldNow() ? (
              <>
                {activities.defense.cooldown} <Countdown until={g.defenseReadyAt} />
              </>
            ) : (
              activities.ready
            )}
          </small>
        </span>
        <Icon name="arrow" />
      </button>
    </>
  );
}

/** Nga Mi chữa giúp: ai bị thương nhiều nhất đứng trước. Phái khác không thấy khối này. */
function HealHelp({ guild: g, player }: { guild: GuildView; player: PlayerView }) {
  // Bảng cha vẽ lại mỗi giây nhưng props không đổi thì phần này được bỏ qua, nên phải tự nghe đồng hồ.
  void worldSeconds.value;
  if (player.sect !== "nga_mi") return null;
  const rule = sectRules.nga_mi;
  const most = rule.aidPerClinic * player.buildings.clinic;
  const hurt = g.roster.filter((m) => m.id !== player.id && m.wounded > 0).sort((a, b) => b.wounded - a.wounded);
  const resting = player.aidReadyAt > worldNow();
  const heal = async (id: string, name: string, count: number) => {
    const result = await run("guild.aid", { player: id });
    if (result !== undefined) toast(text.healed(name, result?.healed ?? count), { icon: "wounded", tone: "good" });
  };
  return (
    <section class="b-heal" data-testid="guild-heal">
      <h3 class="rule">{text.healTitle}</h3>
      <p class="muted">
        {text.healAbout(most)}{" "}
        {resting && (
          <>
            {text.healWait} <Countdown until={player.aidReadyAt} />.
          </>
        )}
      </p>
      {hurt.length === 0 ? (
        <p>{text.healNone}</p>
      ) : (
        <ul class="b-people">
          {hurt.slice(0, 4).map((m) => {
            const count = Math.min(m.wounded, most);
            const cost = { silver: count * rule.aidSilverPerTroop };
            const busy = !!hostOf(m.id)?.underAttack;
            return (
              <li key={m.id}>
                <Crest sect={m.sect} size={40} />
                <span class="grow">
                  <b class="clip">{m.name}</b>
                  <small class="b-danger">{busy ? text.healBusy : text.wounded(m.wounded)}</small>
                </span>
                <span class="b-heal-go">
                  <Button kind="good" icon="wounded" disabled={resting || busy || !canAfford(cost)} onClick={() => heal(m.id, m.name, count)} testid={`heal-${m.id}`}>
                    {text.heal(count)}
                  </Button>
                  <Cost cost={cost} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const targetIcon: Partial<Record<RallyView["target"]["kind"], IconName>> = { stronghold: "home", bandit: "attack", boss: "infamy" };

function Rally({ rally: r, guild: g, player, onJoin }: { rally: RallyView; guild: GuildView; player: PlayerView; onJoin: () => void }) {
  const joined = r.armies.some((a) => a.player === player.id);
  const leading = r.leader === player.id;
  const cancel = async () => {
    await run("rally.cancel", { rally: r.id });
  };
  return (
    <section class="b-rally" data-testid={`rally-${r.id}`}>
      <div class="row">
        <Icon name={targetIcon[r.target.kind] ?? "attack"} tone="var(--son)" />
        <span class="grow">
          <b class="b-clamp">{r.targetName}</b>
          <small class="muted clip">{text.rallyBy(nameOf(g, r.leader))}</small>
        </span>
        <span class="b-rally-time num">
          <small>{text.rallyStarts}</small>
          <Countdown until={r.startsAt} />
        </span>
      </div>
      <div class="b-rally-slots">
        {Array.from({ length: rules.rallyMaxArmies }, (_, i) => {
          const a = r.armies[i];
          return a ? (
            <span key={i}>
              <HeroPortrait hero={a.hero} size={46} alt={heroes[a.hero].name} />
              <small class="clip">{nameOf(g, a.player)}</small>
              <b class="num">{compact(a.count)}</b>
            </span>
          ) : (
            <span key={i} data-empty>
              <span class="b-lane-empty" style={{ width: 46, height: 46 }}>
                <Icon name="plus" />
              </span>
              <small>Còn chỗ</small>
            </span>
          );
        })}
      </div>
      {joined ? (
        <div class="row">
          <b class="grow">{text.rallyJoined}</b>
          <Button onClick={cancel} testid={`rally-cancel-${r.id}`}>
            {leading ? text.rallyCancel : text.rallyLeave}
          </Button>
        </div>
      ) : (
        <Button kind="primary" icon="rally" disabled={!canJoin(r, player.id)} onClick={onJoin} testid={`rally-join-${r.id}`}>
          {canJoin(r, player.id) ? text.rallyJoin : text.rallyFull}
        </Button>
      )}
    </section>
  );
}

function JoinRally({ rally: r, guild: g, onBack }: { rally: RallyView; guild: GuildView; onBack: () => void }) {
  const force = useForce();
  const join = async () => {
    if ((await run("rally.join", { rally: r.id, ...force.value })) === undefined) return;
    toast(text.sent, { icon: "rally", tone: "good" });
    onBack();
  };
  return (
    <Sheet
      title={text.rallyJoin}
      sub={`${r.targetName} · ${text.rallyBy(nameOf(g, r.leader))}`}
      lead={
        <Button kind="quiet" icon="back" label={common.back} class="b-sheet-back" onClick={onBack} testid="rally-back">
          {null}
        </Button>
      }
      footer={
        <Button kind="primary" big icon="rally" disabled={!force.ready} onClick={join} testid="rally-join-send">
          <span>
            {text.rallyJoin} · <Countdown until={r.startsAt} />
          </span>
        </Button>
      }
      testid="rally-join"
    >
      <p>{text.rallyInfo}</p>
      <ForcePicker state={force} />
    </Sheet>
  );
}

// ───────────── Người trong bang ─────────────

const order: Record<GuildRole, number> = { leader: 0, deputy: 1, member: 2 };

function Members({ guild: g, player }: { guild: GuildView; player: PlayerView }) {
  const [open, setOpen] = useState<string | null>(null);
  const myRole = g.roster.find((m) => m.id === player.id)?.role ?? "member";
  const list = [...g.roster].sort((a, b) => order[a.role] - order[b.role] || Number(b.online) - Number(a.online) || b.power - a.power);
  const leave = async () => {
    const body = myRole === "leader" && g.roster.length > 1 ? `${text.leaveBody} ${text.leaderLeaves}` : text.leaveBody;
    if (await confirm(text.leaveTitle, body, text.leave)) await run("guild.leave", {});
  };
  return (
    <>
      {g.roster.length === 1 ? <p class="card">{text.only}</p> : <p class="muted">{text.allPower(g.power)}</p>}
      <ul class="b-people" data-list>
        {list.map((m) => {
          const self = m.id === player.id;
          const canKick = !self && (myRole === "leader" || (myRole === "deputy" && m.role === "member"));
          const host = hostOf(m.id);
          return (
            <li key={m.id} data-open={open === m.id || undefined}>
              <button type="button" class="b-person" aria-expanded={open === m.id} disabled={self} onClick={() => setOpen(open === m.id ? null : m.id)} data-testid={`member-${m.id}`}>
                <span class="b-presence" data-online={m.online || undefined}>
                  <Crest sect={m.sect} size={40} />
                </span>
                <span class="grow">
                  <b class="clip">
                    {m.name}
                    {self && <span class="muted"> · {common.you}</span>}
                  </b>
                  <small class="muted">{host?.underAttack ? <span class="b-danger">{text.underAttack}</span> : m.online ? text.online : text.offline}{m.wounded > 0 && <span class="num"> · {text.wounded(m.wounded)}</span>}</small>
                </span>
                <span class="b-person-side">
                  {m.role !== "member" && <span class="tag">{roles[m.role]}</span>}
                  <b class="num">{compact(m.power)}</b>
                </span>
              </button>
              {open === m.id && (
                <div class="b-actions">
                  <Button icon="player" onClick={() => (panel.value = { kind: "profile", player: m.id })} testid={`member-profile-${m.id}`}>
                    {text.profile}
                  </Button>
                  <Button icon="reinforce" onClick={() => reinforce(m.id)} testid={`member-aid-${m.id}`}>
                    {text.aidSend}
                  </Button>
                  {myRole === "leader" && (
                    <>
                      <Button onClick={() => run("guild.role", { player: m.id, role: m.role === "deputy" ? "member" : "deputy" })} testid={`member-role-${m.id}`}>
                        {m.role === "deputy" ? text.demote : text.promote}
                      </Button>
                      <Button
                        onClick={async () => {
                          if (await confirm(text.handoverTitle(m.name), text.handoverBody, text.handover)) await run("guild.role", { player: m.id, role: "leader" });
                        }}
                      >
                        {text.handover}
                      </Button>
                    </>
                  )}
                  {canKick && (
                    <Button
                      kind="primary"
                      onClick={async () => {
                        if (await confirm(text.kickTitle(m.name), text.kickBody, text.kick)) await run("guild.kick", { player: m.id });
                      }}
                      testid={`member-kick-${m.id}`}
                    >
                      {text.kick}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Button kind="quiet" icon="exit" onClick={leave} testid="guild-leave" class="b-leave">
        {text.leave}
      </Button>
    </>
  );
}

function reinforce(id: string): void {
  const host = strongholds.get(id);
  const target = { kind: "stronghold", id } as const;
  if (host) flyTo(host, target);
  panel.value = { kind: "army", target, mode: "reinforce" };
}

function Aid({ guild: g, player }: { guild: GuildView; player: PlayerView }) {
  const mates = g.roster.filter((m) => m.id !== player.id);
  const danger = (id: string) => Number(!!hostOf(id)?.underAttack);
  return (
    <>
      {g.reinforcements.length === 0 ? (
        <Empty icon="reinforce">
          <b>{text.noAid}</b>
          <p>{text.noAidHint}</p>
        </Empty>
      ) : (
        <ul class="b-people">
          {g.reinforcements.map((r, i) => (
            <li key={i} data-mine={r.player === player.id || r.host === player.id || undefined}>
              <HeroPortrait hero={r.hero} size={44} alt={heroes[r.hero].name} />
              <span class="grow">
                <b>{text.aidLine(r.player === player.id ? common.you : nameOf(g, r.player), r.host === player.id ? common.you.toLowerCase() : nameOf(g, r.host))}</b>
                <small class="muted num">{full(r.count)} đệ tử</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {mates.length > 0 && (
        <>
          <h3 class="rule">{text.aidWho}</h3>
          <div class="b-chips">
            {[...mates]
              .sort((a, b) => danger(b.id) - danger(a.id) || Number(b.online) - Number(a.online))
              .slice(0, 8)
              .map((m) => (
                <button key={m.id} type="button" onClick={() => reinforce(m.id)} data-testid={`aid-${m.id}`}>
                  <b class="clip">{m.name}</b>
                  <small>{danger(m.id) ? <span class="b-danger">{text.underAttack}</span> : m.online ? text.online : text.offline}</small>
                </button>
              ))}
          </div>
        </>
      )}
    </>
  );
}
