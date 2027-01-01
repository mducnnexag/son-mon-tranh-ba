/** Bảng nhiệm vụ: chính tuyến, hằng ngày và việc giang hồ. */
import { useState } from "preact/hooks";
import { bounty as bountyRules, daily as dailyRules, DAILY_CHESTS, scaledReward, unlocks } from "@smtb/config";
import type { BountyView, PlayerView, QuestView } from "@smtb/protocol";
import { bountyRarities, describeObjective } from "@smtb/text";
import { me } from "../../state/game.ts";
import { Button, Countdown, Dialog, Empty, full, hideOverlay, Icon, RewardList, run, Sheet, showOverlay, Tabs } from "../kit/index.tsx";
import { common, quests as text } from "../text-b.ts";
import { Banner } from "./art.tsx";
import { LootGrid, lootOf } from "./celebrate.tsx";
import { claimBounty, claimChapter, claimDaily, claimQuest, openChest } from "./claim.ts";
import { bountyDef, chapterDef, chapterText, questInfo } from "./content.ts";
import { follow } from "./go.ts";
import { claimable, dailyChests, destination, isDone } from "./objective.ts";
import { TokenGuide } from "./token-guide.tsx";

type Tab = "main" | "daily" | "bounty";

export function QuestsPanel() {
  const player = me.value;
  const count = player ? claimable(player) : null;
  const [tab, setTab] = useState<Tab>(() => (count && !count.main ? (count.daily ? "daily" : count.bounty ? "bounty" : "main") : "main"));
  if (!player || !count) return null;
  return (
    <Sheet
      title={text.title}
      {...(count.total > 0 && { sub: text.claimable(count.total) })}
      testid="quests-panel"
      tabs={
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "main", label: text.tabMain, badge: count.main },
            { id: "daily", label: text.tabDaily, badge: count.daily },
            { id: "bounty", label: text.tabBounty, badge: count.bounty },
          ]}
        />
      }
    >
      {tab === "main" ? <MainQuests player={player} /> : tab === "daily" ? <DailyQuests player={player} /> : <Bounties player={player} />}
    </Sheet>
  );
}

function QuestRow({ quest, player, onClaim, points, hint }: { quest: QuestView; player: PlayerView; onClaim: () => Promise<void>; points?: number; /** Hiện lời kể kèm cách làm. */ hint?: boolean }) {
  const info = questInfo(quest.id, player.buildings.main_hall);
  const done = isDone(quest);
  const { objective } = info;
  return (
    <li class="b-quest" data-state={quest.claimed ? "claimed" : done ? "ready" : "doing"} data-testid={`quest-${quest.id}`}>
      <span class="b-quest-mark">{quest.claimed || done ? <Icon name="check" /> : points ? <b class="num">{points}</b> : <Icon name="quest" />}</span>
      <div class="b-quest-body">
        <b>{info.name}</b>
        {objective && <span>{describeObjective(objective, quest.goal)}</span>}
        {hint && info.about && <small class="b-quest-about">{info.about}</small>}
        {!quest.claimed && quest.goal > 1 && (
          <span class="b-quest-progress">
            <i style={{ width: `${Math.min(1, quest.progress / quest.goal) * 100}%` }} />
            <small class="num">
              {full(Math.min(quest.progress, quest.goal))}/{full(quest.goal)}
            </small>
          </span>
        )}
        {!quest.claimed && (
          <span class="b-quest-reward">
            <RewardList reward={info.reward} />
          </span>
        )}
      </div>
      {quest.claimed ? null : done ? (
        <Button kind="gold" onClick={onClaim} testid={`claim-${quest.id}`}>
          Nhận
        </Button>
      ) : objective ? (
        <Button onClick={() => follow(destination(objective, player))} testid={`go-${quest.id}`}>
          Tới
        </Button>
      ) : null}
    </li>
  );
}

const order = (q: QuestView) => (q.claimed ? 2 : isDone(q) ? 0 : 1);

function MainQuests({ player }: { player: PlayerView }) {
  const { chapter, main, chapterClaimable } = player.quests;
  const [reading, setReading] = useState(false);
  if (main.length === 0) {
    return (
      <>
        <Banner kind="quests" title={text.allDone} />
        <p class="muted">{text.allDoneHint}</p>
      </>
    );
  }
  const story = chapterText(chapter, player.sect);
  const focus = main.find((q) => !q.claimed && !isDone(q));
  const done = main.filter((q) => q.claimed).length;
  const reward = chapterDef(chapter)?.reward;
  return (
    <>
      <Banner kind="quests" title={story.name}>
        <small>{text.chapter(chapter + 1)}</small>
      </Banner>
      {story.intro && (
        <div>
        <button type="button" class="b-story" data-open={reading || undefined} aria-expanded={reading} onClick={() => setReading(!reading)} data-testid="chapter-story">
          {story.intro.split("\n").map((line) => (
            <span key={line}>{line}</span>
          ))}
          {!reading && <b>{text.readMore}</b>}
        </button>
        </div>
      )}
      <ul class="b-quests">
        {[...main]
          .sort((a, b) => order(a) - order(b))
          .map((q) => (
            <QuestRow key={q.id} quest={q} player={player} onClaim={() => claimQuest(q.id)} hint={q === focus} />
          ))}
      </ul>
      <div class="b-chapter-end" data-ready={chapterClaimable || undefined}>
        <span class="row">
          <Icon name="chest" tone="var(--hoe)" />
          <b class="grow">{text.chapterReward}</b>
          <small class="num">{text.chapterDone(done, main.length)}</small>
        </span>
        {reward && <LootGrid loot={lootOf(reward)} />}
        {chapterClaimable && (
          <Button kind="gold" big onClick={claimChapter} testid="claim-chapter">
            {text.chapterClaim}
          </Button>
        )}
      </div>
    </>
  );
}

function DailyQuests({ player }: { player: PlayerView }) {
  const { daily } = player;
  const top = dailyRules.chests.at(-1)!;
  const chests = dailyChests(daily);
  const preview = (index: number, at: number) =>
    showOverlay(() => (
      <Dialog onClose={hideOverlay} testid="chest-preview">
        <h2>{text.chest(at)}</h2>
        <p>{text.chestNeed(at - daily.points)}</p>
        <LootGrid loot={lootOf(scaledReward(DAILY_CHESTS[index] ?? {}, player.buildings.main_hall))} />
        <Button onClick={hideOverlay}>{common.close}</Button>
      </Dialog>
    ));
  return (
    <>
      <Banner kind="daily" title={`${daily.points} ${text.dailyPoints.toLowerCase()}`}>
        <small>
          {text.dailyReset} <Countdown until={daily.resetsAt} />
        </small>
      </Banner>
      <div class="b-chests">
        <div class="b-chests-bar">
          <i style={{ width: `${Math.min(1, daily.points / top) * 100}%` }} />
        </div>
        {chests.map(({ index, at, state }) => (
          <button
            key={index}
            type="button"
            class="b-chest"
            data-state={state}
            style={{ left: `${(at / top) * 100}%` }}
            aria-label={`${text.chest(at)}${state === "ready" ? `, ${text.openChest}` : state === "opened" ? `, ${common.claimed}` : ""}`}
            onClick={() => (state === "ready" ? void openChest(index, at) : state === "locked" ? preview(index, at) : undefined)}
            data-testid={`chest-${index}`}
          >
            <Icon name={state === "opened" ? "check" : "chest"} tone={state === "locked" ? "var(--paper-3)" : "var(--hoe)"} />
            <small class="num">{at}</small>
          </button>
        ))}
      </div>
      {daily.quests.length === 0 ? (
        <Empty icon="quest">{text.dailyEmpty}</Empty>
      ) : (
        <ul class="b-quests">
          {[...daily.quests]
            .sort((a, b) => order(a) - order(b))
            .map((q) => (
              <QuestRow key={q.id} quest={q} player={player} points={q.points} onClaim={() => claimDaily(q.id)} />
            ))}
        </ul>
      )}
      <TokenGuide />
    </>
  );
}

function Bounties({ player }: { player: PlayerView }) {
  const locked = player.buildings.main_hall < unlocks.bounties;
  const { board, refreshAt } = player.bounties;
  const active = board.filter((b) => b.state === "active").length;
  return (
    <>
      <Banner kind="bounty" title={text.tabBounty}>
        {!locked && (
          <small>
            {text.bountyRefresh} <Countdown until={refreshAt} />
          </small>
        )}
      </Banner>
      {locked ? (
        <Empty icon="lock">{common.needMainHall(unlocks.bounties)}</Empty>
      ) : (
        <>
          <p class="muted">
            {text.bountyIntro} {text.bountyMax(bountyRules.maxActive)}
          </p>
          {board.length === 0 && <Empty icon="quest">{text.bountyEmpty}</Empty>}
          <div class="b-posters">
            {[...board]
              .sort((a, b) => ({ done: 0, active: 1, open: 2 })[a.state] - { done: 0, active: 1, open: 2 }[b.state])
              .map((b) => (
                <Poster key={b.slot} bounty={b} player={player} full_={active >= bountyRules.maxActive} />
              ))}
          </div>
        </>
      )}
    </>
  );
}

function Poster({ bounty, player, full_ }: { bounty: BountyView; player: PlayerView; full_: boolean }) {
  const info = questInfo(bounty.id, player.buildings.main_hall);
  const hours = bountyDef(bounty.id)?.hours;
  return (
    <article class="b-poster" data-state={bounty.state} style={{ "--tone": text.tone[bounty.rarity] ?? "var(--neutral)" }} data-testid={`bounty-${bounty.slot}`}>
      <span class="b-poster-rank">{bountyRarities[bounty.rarity] ?? ""}</span>
      <h3>{info.name}</h3>
      {info.about && (
        <p class="b-taunt">
          {info.about}
          {info.from && <cite>{info.from}</cite>}
        </p>
      )}
      {info.objective && <b>{describeObjective(info.objective, bounty.goal)}</b>}
      {bounty.state !== "open" && (
        <span class="b-quest-progress">
          <i style={{ width: `${Math.min(1, bounty.progress / bounty.goal) * 100}%` }} />
          <small class="num">
            {full(Math.min(bounty.progress, bounty.goal))}/{full(bounty.goal)}
          </small>
        </span>
      )}
      <RewardList reward={info.reward} />
      <div class="row">
        <small class="grow muted">
          {bounty.state !== "done" && <Icon name="time" />}{" "}
          {bounty.state === "open" ? (
            hours && text.bountyHours(hours)
          ) : bounty.endsAt && bounty.state === "active" ? (
            <>
              {text.bountyLeft} <Countdown until={bounty.endsAt} />
            </>
          ) : null}
        </small>
        {bounty.state === "open" ? (
          <Button kind="good" disabled={full_} onClick={() => run("bounty.accept", { slot: bounty.slot })} testid={`bounty-accept-${bounty.slot}`}>
            {text.accept}
          </Button>
        ) : bounty.state === "done" ? (
          <Button kind="gold" onClick={() => claimBounty(bounty.slot, bounty.id)} testid={`bounty-claim-${bounty.slot}`}>
            {common.claim}
          </Button>
        ) : info.objective ? (
          <Button onClick={() => follow(destination(info.objective!, player))}>{common.goThere}</Button>
        ) : null}
      </div>
    </article>
  );
}
