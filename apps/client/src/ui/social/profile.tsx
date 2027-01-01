/** Hồ sơ một người chơi: họ mạnh tới đâu, và làm được gì với họ. */
import { useEffect, useState } from "preact/hooks";
import type { ProfileView, Target } from "@smtb/protocol";
import { heroes, sects } from "@smtb/text";
import { CommandError, send } from "../../net/link.ts";
import { guild, me, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { flyTo } from "../activities/go.ts";
import { Button, Crest, Empty, full, HeroPortrait, run, Sheet, toast } from "../kit/index.tsx";
import { chatText, common, profileText as text, reportText } from "../text-b.ts";
import { FoeTrait } from "./reports.tsx";

export function ProfilePanel({ player: id }: { player: string }) {
  const [found, setFound] = useState<{ id: string; view: ProfileView | null } | null>(null);
  useEffect(() => {
    let live = true;
    send("profile.get", { player: id }).then(
      (view) => live && setFound({ id, view }),
      (error: unknown) => {
        if (!(error instanceof CommandError)) throw error;
        if (live) setFound({ id, view: null });
      },
    );
    return () => {
      live = false;
    };
  }, [id]);
  const view = found?.id === id ? found.view : undefined;
  return (
    <Sheet title={view?.name ?? text.title} {...(view && { sub: sects[view.sect].name, lead: <Crest sect={view.sect} size={48} /> })} testid="profile">
      {view === undefined ? <p class="muted">{common.loading}</p> : view === null ? <Empty icon="player">{text.missing}</Empty> : <Profile view={view} />}
    </Sheet>
  );
}

function Profile({ view }: { view: ProfileView }) {
  void worldSeconds.value;
  const player = me.value;
  if (!player) return null;
  const self = view.id === player.id;
  const ally = !self && !!view.guild && view.guild === guild.value?.tag;
  const shielded = view.shieldUntil > worldNow();
  const blocked = player.blocked.includes(view.id);
  const target: Target = { kind: "stronghold", id: view.id };
  const march = (mode: "attack" | "reinforce") => {
    flyTo(view, target);
    panel.value = { kind: "army", target, mode };
  };
  const facts: [string, string][] = [
    [text.mainHall, String(view.level)],
    [text.raids, full(view.raids)],
    [text.bandits, full(view.bandits)],
    [text.learned, String(view.learned)],
  ];
  return (
    <>
      <div class="b-id">
        <span>
          <small>{text.power}</small>
          <b class="num">{full(view.power)}</b>
        </span>
        <span class="b-id-tags">
          <span>{view.guildName ? `[${view.guild}] ${view.guildName}` : text.noGuild}</span>
          {view.wanted && <span class="tag" data-tone="bad">{text.wanted}</span>}
          {shielded && <span class="tag">{text.shielded}</span>}
          {view.npc && <span class="tag">{text.npc}</span>}
          {self && <span class="tag">{text.you}</span>}
        </span>
      </div>
      <dl class="b-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dd class="num">{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      {view.heroes.length > 0 && (
        <>
          <h3 class="rule">{text.heroes}</h3>
          <ul class="b-cast-list">
            {[...view.heroes]
              .sort((a, b) => b.level - a.level)
              .map((h) => (
                <li key={h.id}>
                  <HeroPortrait hero={h.id} size={62} />
                  <b>{heroes[h.id].name}</b>
                  <small class="muted">{common.level(h.level)}</small>
                </li>
              ))}
          </ul>
        </>
      )}
      {!self && !ally && <FoeTrait sect={view.sect} />}
      <div class="b-actions">
        {!self && !ally && (
          <>
            <Button kind="primary" icon="attack" disabled={shielded} onClick={() => march("attack")} testid="profile-attack">
              {text.attack}
            </Button>
            <Button
              icon="scout"
              disabled={shielded}
              onClick={async () => {
                if ((await run("scout.send", { target })) !== undefined) toast(text.scouting, { icon: "scout", tone: "good" });
              }}
              testid="profile-scout"
            >
              {text.scout}
            </Button>
          </>
        )}
        {ally && (
          <Button kind="good" icon="reinforce" onClick={() => march("reinforce")} testid="profile-reinforce">
            {text.reinforce}
          </Button>
        )}
        <Button icon="locate" onClick={() => flyTo(view, target)} testid="profile-go">
          {reportText.place}
        </Button>
        {!self && !view.npc && (
          <Button
            kind="quiet"
            onClick={async () => {
              if ((await run("chat.block", { player: view.id, blocked: !blocked })) !== undefined) toast(blocked ? chatText.unblocked(view.name) : chatText.blocked(view.name), { icon: "chat" });
            }}
            testid="profile-block"
          >
            {blocked ? chatText.unblock : chatText.block}
          </Button>
        )}
      </div>
    </>
  );
}
