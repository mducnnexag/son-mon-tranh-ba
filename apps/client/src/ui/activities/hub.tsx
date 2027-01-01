/** Trang Hoạt động: tranh tổng hợp "hôm nay có gì", rồi vào từng hoạt động. */
import type { ComponentChildren } from "preact";
import { arena, dungeon, unlocks } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { activity, guild, me, worldNow, worldSeconds } from "../../state/game.ts";
import { panel, type Panel } from "../../state/ui.ts";
import { Button, Countdown, Icon, Sheet } from "../kit/index.tsx";
import { bossText, contests } from "@smtb/text";
import { activities as text, common } from "../text-b.ts";
import { Banner, Scenery } from "./art.tsx";
import { Arena } from "./arena.tsx";
import { Boss } from "./boss.tsx";
import { Campaign } from "./campaign.tsx";
import { Contest } from "./contest.tsx";
import { Defense } from "./defense.tsx";
import { Dungeon } from "./dungeon.tsx";
import { Encounters } from "./encounters.tsx";
import { Escort } from "./escort.tsx";

export type ActivityTab = NonNullable<Extract<Panel, { kind: "activities" }>["tab"]>;

type Card = { tab: ActivityTab; hot: boolean; /** Cấp Chính Điện cần có. */ level: number; status: ComponentChildren };

/** Trạng thái một dòng của từng hoạt động. `hot` là đang có việc làm được ngay. */
function cards(player: PlayerView): Card[] {
  const now = worldNow();
  const world = activity.value;
  const mine = guild.value;
  return [
    { tab: "encounters", level: 1, hot: player.encounters.length > 0, status: player.encounters.length ? text.encounters.waiting(player.encounters.length) : text.encounters.none },
    {
      tab: "boss",
      level: 1,
      hot: !!world?.boss,
      status: world && (
        <>
          {world.boss ? text.boss.leaves : text.boss.next} <Countdown until={world.boss ? world.boss.endsAt : world.nextBossAt} />
        </>
      ),
    },
    { tab: "arena", level: unlocks.arena, hot: player.arena.attempts > 0, status: `${player.arena.rank ? `Hạng ${player.arena.rank} · ` : ""}${player.arena.attempts}/${arena.attemptsPerDay} lượt` },
    { tab: "campaign", level: unlocks.campaign, hot: false, status: `${player.campaign.stars.reduce((a, b) => a + b, 0)} sao · ${text.campaign.stage(player.campaign.stars.length + 1)}` },
    {
      tab: "dungeon",
      level: unlocks.dungeon,
      hot: player.dungeon.runs > 0 || !!player.dungeon.run,
      status: player.dungeon.run ? `Đang ở tầng ${player.dungeon.run.floor}` : `${player.dungeon.runs}/${dungeon.runsPerDay} lượt`,
    },
    { tab: "escort", level: unlocks.escort, hot: player.escort.left > 0, status: player.escort.left > 0 ? common.left(player.escort.left) : common.noAttempts },
    {
      tab: "defense",
      level: 1,
      hot: !!mine && (!!mine.defense || mine.defenseReadyAt <= now),
      status: !mine ? text.defense.noGuild : mine.defense ? text.defense.wave(mine.defense.wave, 8) : mine.defenseReadyAt > now ? <>Lại sau <Countdown until={mine.defenseReadyAt} /></> : text.ready,
    },
    { tab: "contest", level: 1, hot: false, status: world && (contests[world.contest.board]?.name ?? "") },
  ];
}

/** Số hoạt động đang chờ người chơi, để đặt chấm trên thanh điều hướng. */
export function hotActivities(player: PlayerView): number {
  return player.encounters.length + (activity.value?.boss ? 1 : 0);
}

function Today({ player }: { player: PlayerView }) {
  const world = activity.value;
  const boss = world?.boss;
  const open = (tab: ActivityTab) => (panel.value = { kind: "activities", tab });
  return boss ? (
    <button type="button" class="b-headline" onClick={() => open("boss")} data-testid="headline">
      <Banner kind="boss" title={`${bossText(boss.level).name} ${text.boss.here.toLowerCase()}!`}>
        <small>
          {text.boss.leaves} <Countdown until={boss.endsAt} />
        </small>
      </Banner>
    </button>
  ) : player.encounters.length > 0 ? (
    <button type="button" class="b-headline" onClick={() => open("encounters")} data-testid="headline">
      <Banner kind="encounters" title={text.encounters.waiting(player.encounters.length)}>
        <small>{text.encounters.about}</small>
      </Banner>
    </button>
  ) : world ? (
    <button type="button" class="b-headline" onClick={() => open("contest")} data-testid="headline">
      <Banner kind="contest" title={contests[world.contest.board]?.name ?? text.contest.name}>
        <small>
          {text.contest.ends} <Countdown until={world.contest.endsAt} />
        </small>
      </Banner>
    </button>
  ) : null;
}

const pages: Record<ActivityTab, (props: { player: PlayerView }) => ComponentChildren> = {
  encounters: Encounters,
  boss: Boss,
  arena: Arena,
  campaign: Campaign,
  dungeon: Dungeon,
  escort: Escort,
  defense: Defense,
  contest: Contest,
};

export function ActivitiesPanel({ tab }: { tab?: ActivityTab | undefined }) {
  void worldSeconds.value;
  const player = me.value;
  if (!player) return null;
  const list = cards(player);
  const card = tab && list.find((c) => c.tab === tab);
  if (tab && card) {
    const Page = pages[tab];
    const locked = player.buildings.main_hall < card.level;
    return (
      <Sheet
        title={text[tab].name}
        sub={text[tab].about}
        lead={
          <Button kind="quiet" icon="back" label={common.back} class="b-sheet-back" onClick={() => (panel.value = { kind: "activities" })} testid="activities-back">
            {null}
          </Button>
        }
        testid={`activity-${tab}`}
      >
        {locked ? (
          <>
            <Banner kind={tab} title={text[tab].name} />
            <p>{text[tab].about}.</p>
            <div class="card row" data-testid="locked">
              <Icon name="lock" />
              <b class="grow">{common.needMainHall(card.level)}</b>
              <Button kind="good" onClick={() => (panel.value = { kind: "building", building: "main_hall" })}>
                {common.toMainHall}
              </Button>
            </div>
          </>
        ) : (
          <Page key={tab} player={player} />
        )}
      </Sheet>
    );
  }
  return (
    <Sheet title={text.title} sub={text.today} testid="activities-panel">
      <Today player={player} />
      <div class="b-hub">
        {list.map(({ tab: id, hot, level, status }) => {
          const locked = player.buildings.main_hall < level;
          return (
            <button key={id} type="button" class="b-hub-card" data-locked={locked || undefined} data-hot={(hot && !locked) || undefined} onClick={() => (panel.value = { kind: "activities", tab: id })} data-testid={`open-${id}`}>
              <Scenery kind={id} />
              <b>{text[id].name}</b>
              <small>
                {locked ? (
                  <>
                    <Icon name="lock" /> Chính Điện cấp {level}
                  </>
                ) : (
                  status
                )}
              </small>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
