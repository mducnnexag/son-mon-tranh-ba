/** Quần Hùng Bảng: cuộc đua của hôm nay. */
import { contest as rules, CONTEST_REWARDS, scaledReward, type Reward } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { activity, me } from "../../state/game.ts";
import { Countdown, full, RewardList } from "../kit/index.tsx";
import { contests } from "@smtb/text";
import { activities } from "../text-b.ts";
import { Banner } from "./art.tsx";
import { BoardRows, useBoard } from "./board.tsx";

const text = activities.contest;

/** Bảng thưởng theo bậc hạng. `to` là hạng cuối của bậc. */
export function RankRewards({ tiers }: { tiers: readonly { to: number; reward: Reward }[] }) {
  const level = me.value?.buildings.main_hall ?? 1;
  return (
    <details class="b-details">
      <summary>{text.rewards}</summary>
      <dl class="facts">
        {tiers.map(({ to, reward }, i) => (
          <div key={to}>
            <dt>{text.rankRange((tiers[i - 1]?.to ?? 0) + 1, to)}</dt>
            <dd>
              <RewardList reward={scaledReward(reward, level)} />
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function Contest({ player }: { player: PlayerView }) {
  const board = useBoard("contest");
  const today = activity.value?.contest;
  if (!today) return null;
  const topic = contests[today.board];
  return (
    <>
      <Banner kind="contest" title={topic?.name ?? text.name}>
        <small>
          {text.ends} <Countdown until={today.endsAt} />
        </small>
      </Banner>
      <p>{topic?.about}</p>
      <div class="b-score">
        <span>
          <small>{text.score}</small>
          <b class="num">{full(player.contest.score)}</b>
        </span>
        <span>
          <small>{activities.arena.rank}</small>
          <b class="num">{board?.me ? board.me.rank : "—"}</b>
        </span>
      </div>
      <h3 class="rule">{text.board}</h3>
      <BoardRows board="contest" limit={10} />
      <RankRewards tiers={rules.rewardRanks.map((to, i) => ({ to, reward: CONTEST_REWARDS[i] ?? {} }))} />
      <p class="muted">{text.rewardHint}</p>
    </>
  );
}
