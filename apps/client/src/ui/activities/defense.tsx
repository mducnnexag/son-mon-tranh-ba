/** Thủ Sơn: cả bang chống từng đợt sơn tặc. Cũng được nhúng ở bảng bang hội. */
import { DEFENSE_MILESTONES, DEFENSE_REWARD, guildDefense as rules, scaledReward } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { guild, worldNow, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Bar, Button, Countdown, Icon, RewardList, run } from "../kit/index.tsx";
import { activities } from "../text-b.ts";
import { Banner } from "./art.tsx";

const text = activities.defense;

export function Defense({ player }: { player: PlayerView }) {
  void worldSeconds.value;
  const mine = guild.value;
  if (!mine) {
    return (
      <>
        <Banner kind="defense" title={text.name}>
          <small>{text.about}</small>
        </Banner>
        <p>{text.startHint(rules.waves)}</p>
        <Button kind="primary" onClick={() => (panel.value = { kind: "guild" })}>
          {text.noGuild}
        </Button>
      </>
    );
  }
  const { defense, defenseReadyAt } = mine;
  const officer = mine.roster.some((m) => m.id === player.id && m.role !== "member");
  const cooling = defenseReadyAt > worldNow();
  const level = player.buildings.main_hall;
  return (
    <>
      <Banner kind="defense" title={defense ? text.wave(Math.min(defense.wave, rules.waves), rules.waves) : text.name}>
        <small>{defense ? text.points(defense.points) : text.about}</small>
      </Banner>
      {defense ? (
        <>
          <ol class="b-waves" aria-label={text.wave(defense.wave, rules.waves)}>
            {Array.from({ length: rules.waves }, (_, i) => (
              <li key={i} data-state={i + 1 < defense.wave ? "done" : i + 1 === defense.wave ? "now" : "ahead"}>
                <Icon name={i + 1 < defense.wave ? "check" : "attack"} />
              </li>
            ))}
          </ol>
          <p class="b-next-wave">
            {defense.wave < rules.waves ? (
              <>
                {text.nextWave} <Countdown until={defense.nextWaveAt} />
              </>
            ) : (
              text.last
            )}
          </p>
          <Bar value={defense.points / 100} label={text.points(defense.points)} color="var(--hoe-light)" />
        </>
      ) : (
        <>
          <p>{text.startHint(rules.waves)}</p>
          {cooling ? (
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
        <summary>Thưởng cho cả bang</summary>
        <dl class="facts">
          <div>
            <dt>Giữ trọn 100 điểm</dt>
            <dd>
              <RewardList reward={scaledReward(DEFENSE_REWARD, level)} />
            </dd>
          </div>
          {DEFENSE_MILESTONES.map((m) => (
            <div key={m.points}>
              <dt>Mốc {m.points} điểm</dt>
              <dd>
                <RewardList reward={scaledReward(m.reward, level)} />
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}
