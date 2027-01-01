/** Ma Đầu: còn bao lâu, đang ở đâu, ai đánh mạnh nhất. */
import { boss as rules, BOSS_RANKS, BOSS_REWARD, scaledReward } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { bossAbout, bossText } from "@smtb/text";
import { activity, objects, objectsRev } from "../../state/game.ts";
import { Bar, Button, Countdown, full, RewardList } from "../kit/index.tsx";
import { activities, common } from "../text-b.ts";
import { Banner } from "./art.tsx";
import { BoardRows } from "./board.tsx";
import { flyTo } from "./go.ts";
import { RankRewards } from "./contest.tsx";

const text = activities.boss;

export function Boss({ player }: { player: PlayerView }) {
  void objectsRev.value;
  const state = activity.value;
  if (!state) return null;
  const { boss } = state;
  const seen = boss && objects.get(boss.id);
  const body = seen?.kind === "boss" ? seen : null;
  return (
    <>
      <Banner kind="boss" title={boss ? bossText(boss.level).name : text.name}>
        <small>
          {boss && `${common.level(boss.level)} · `}
          {boss ? text.leaves : text.next} <Countdown until={boss ? boss.endsAt : state.nextBossAt} />
        </small>
      </Banner>
      {boss ? (
        <>
          <p class="b-taunt">{bossText(boss.level).line}</p>
          {body ? (
            <div class="b-boss-hp">
              <b>{text.hp}</b>
              <Bar value={body.hp / body.maxHp} color="var(--son-light)" label={`${full(body.hp)} / ${full(body.maxHp)}`} />
            </div>
          ) : (
            <p class="muted">{text.unseen}</p>
          )}
          <Button kind="primary" big icon="locate" onClick={() => flyTo(boss, { kind: "boss", id: boss.id })} testid="boss-go">
            {common.goThere}
          </Button>
        </>
      ) : (
        <>
        <p>{bossAbout}</p>
        <p class="card">
          {text.hours} {rules.hours.map((h) => `${h}:00`).join(", ")} (giờ giang hồ).
        </p>
        </>
      )}
      <p>{text.hint}</p>
      <p class="card">{text.mercy}</p>
      <h3 class="rule">{text.damage}</h3>
      <BoardRows board="boss" limit={10} empty={text.noDamage} />
      <h3 class="rule">{text.everyone}</h3>
      <RewardList reward={scaledReward(BOSS_REWARD, player.buildings.main_hall)} />
      <p class="muted">{text.escaped}</p>
      <RankRewards tiers={BOSS_RANKS} />
    </>
  );
}
