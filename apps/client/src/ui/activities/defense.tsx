/** Thủ Sơn: cả bang chống từng đợt sơn tặc. */
import { DEFENSE_MILESTONES, DEFENSE_REWARD, guildDefense as rules, scaledReward } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { defenseAbout, defenseWaves } from "@smtb/text";
import { guild, strongholds, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Bar, Button, Countdown, Icon, RewardList, run } from "../kit/index.tsx";
import { activities } from "../text-b.ts";
import { Banner } from "./art.tsx";
import { flyTo } from "./go.ts";

const text = activities.defense;

export function Defense({ player }: { player: PlayerView }) {
  void worldSeconds.value;
  const mine = guild.value;
  if (!mine) {
    return (
      <>
        <Banner kind="defense" title={text.name} />
        <p>{defenseAbout}</p>
        <Button kind="primary" onClick={() => (panel.value = { kind: "guild" })}>
          {text.noGuild}
        </Button>
      </>
    );
  }
  const { defense, defenseReadyAt } = mine;
  const officer = mine.roster.some((m) => m.id === player.id && m.role !== "member");
  const level = player.buildings.main_hall;
  const host = defense ? strongholds.get(defense.host) : undefined;
  return (
    <>
      <Banner kind="defense" title={!defense ? text.name : defense.wave === 0 ? text.prepare : (defenseWaves[defense.wave - 1] ?? text.wave(defense.wave, rules.waves))}>
        {defense && defense.wave > 0 && <small>{text.wave(defense.wave, rules.waves)}</small>}
      </Banner>
      {defense ? (
        <>
          <ol class="b-waves" aria-label={text.wave(defense.wave, rules.waves)}>
            {Array.from({ length: rules.waves }, (_, i) => (
              <li key={i} title={defenseWaves[i]} data-state={i + 1 < defense.wave ? "done" : i + 1 === defense.wave ? "now" : "ahead"}>
                <Icon name={i + 1 < defense.wave ? "check" : "attack"} />
              </li>
            ))}
          </ol>
          <p class="b-next-wave">
            {defense.wave < rules.waves ? (
              <>
                {defense.wave === 0 ? text.first : text.nextWave} <Countdown until={defense.nextWaveAt} />
              </>
            ) : (
              text.last
            )}
          </p>
          <Bar value={defense.points / 100} label={text.points(defense.points)} color="var(--hoe-light)" />
          {host &&
            (host.id === player.id ? (
              <p class="card">{text.atHome}</p>
            ) : (
              <Button kind="primary" big icon="shield" onClick={() => flyTo(host, { kind: "stronghold", id: host.id })} testid="defense-go">
                {text.goHelp(host.name)}
              </Button>
            ))}
          <p>{defenseAbout}</p>
        </>
      ) : (
        <>
          <p>{defenseAbout}</p>
          {defenseReadyAt > worldNow() ? (
            <p class="card">
              {text.cooldown} <Countdown until={defenseReadyAt} />
            </p>
          ) : officer ? (
            <Button kind="primary" big icon="shield" onClick={() => run("defense.start", {})} testid="defense-start">
              {text.start}
            </Button>
          ) : (
            <p class="card">{text.onlyOfficer}</p>
          )}
        </>
      )}
      <details class="b-details">
        <summary>{text.reward}</summary>
        <dl class="facts">
          <div>
            <dt>{text.full}</dt>
            <dd>
              <RewardList reward={scaledReward(DEFENSE_REWARD, level)} />
            </dd>
          </div>
          {DEFENSE_MILESTONES.map((m) => (
            <div key={m.points}>
              <dt>{text.milestone(m.points)}</dt>
              <dd>
                <RewardList reward={m.reward} />
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}
