/** Hành Tẩu: bản đồ ải men theo đường núi, xem quân chặn đường, chọn quân và vượt ải. */
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { BRANCHES, campaign as rules, campaignStars, STAGES as stages, type StageDef } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { heroes as heroText, tierNames } from "@smtb/text";
import { Button, full, HeroPortrait, Icon, percent, RewardList, run } from "../kit/index.tsx";
import { panel } from "../../state/ui.ts";
import { activities, common, force as forceText } from "../text-b.ts";
import { Banner, Stars } from "./art.tsx";
import { flashReward } from "./celebrate.tsx";
import { campaignChapter, stageText } from "./content.ts";
import { showBattle } from "./fight.tsx";
import { BranchBar } from "./branches.tsx";
import { enemyAsSide } from "./odds.ts";
import { ForcePicker, useForce } from "./picker.tsx";

const text = activities.campaign;
const per = rules.stagesPerChapter;

/** Ải đi tới được: mọi ải đã qua và ải kế tiếp. */
export const reachable = (stars: readonly number[], index: number): boolean => index === 0 || (stars[index - 1] ?? 0) > 0;

export function Campaign({ player }: { player: PlayerView }) {
  const { stars } = player.campaign;
  const next = Math.min(stages.length - 1, Math.max(0, stages.findIndex((_, i) => !stars[i])));
  const [chapter, setChapter] = useState(Math.floor(next / per));
  const [open, setOpen] = useState<number | null>(null);
  const stage = open === null ? undefined : stages[open];
  if (stage && open !== null) return <Stage key={open} index={open} stage={stage} player={player} onBack={() => setOpen(null)} />;
  const total = stars.reduce((a, b) => a + b, 0);
  return (
    <>
      <div class="b-segments" role="tablist" aria-label="Chặng đường">
        {Array.from({ length: rules.chapters }, (_, i) => (
          <button key={i} type="button" role="tab" aria-selected={chapter === i} disabled={!reachable(stars, i * per)} onClick={() => setChapter(i)} data-testid={`campaign-chapter-${i}`}>
            {campaignChapter(i).title}
          </button>
        ))}
      </div>
      <p>{campaignChapter(chapter).intro}</p>
      <Trail chapter={chapter} stars={stars} next={next} mainHall={player.buildings.main_hall} onPick={setOpen} />
      <p class="row muted">
        <span class="grow num">
          {text.total(total, stages.length * 3)}
        </span>
        <span>{text.sweeps(player.campaign.sweeps)}</span>
      </p>
      <p class="muted">{text.sweepHint}</p>
    </>
  );
}

/** Tám chỗ dừng trên sườn núi, từ chân lên đỉnh. Tọa độ theo phần trăm khung. */
const STOPS = [
  [20, 90],
  [50, 83],
  [79, 73],
  [55, 62],
  [24, 53],
  [46, 41],
  [73, 30],
  [47, 15],
] as const;

function Trail({ chapter, stars, next, mainHall, onPick }: { chapter: number; stars: readonly number[]; next: number; mainHall: number; onPick: (index: number) => void }) {
  const line = STOPS.map(([x, y]) => `${x * 3.6},${y * 4.6}`).join(" ");
  const here = useRef<HTMLButtonElement>(null);
  // Đường núi dài hơn màn hình điện thoại: mở ra là thấy ngay ải đang chơi được.
  useLayoutEffect(() => here.current?.scrollIntoView({ block: "center" }), [chapter]);
  const reached = STOPS.slice(0, Math.min(per, Math.max(0, next - chapter * per + 1)));
  return (
    <div class="b-trail" data-chapter={chapter}>
      <svg viewBox="0 0 360 460" preserveAspectRatio="none" aria-hidden="true">
        <TrailMountain chapter={chapter} />
        <polyline points={line} class="b-trail-path" />
        <polyline points={reached.map(([x, y]) => `${x * 3.6},${y * 4.6}`).join(" ")} class="b-trail-path" data-done />
      </svg>
      {STOPS.map(([x, y], i) => {
        const index = chapter * per + i;
        const stage = stages[index];
        if (!stage) return null;
        const got = stars[index] ?? 0;
        const can = reachable(stars, index);
        const level = mainHall >= stage.minMainHall;
        const last = i === per - 1;
        return (
          <button
            key={index}
            ref={index === next ? here : undefined}
            type="button"
            class="b-stop"
            style={{ left: `${x}%`, top: `${y}%` }}
            data-state={got ? "done" : can && level ? "next" : "locked"}
            data-boss={last || undefined}
            disabled={!can}
            aria-label={`${text.stage(index + 1)}: ${stageText(index).name}${got ? `, ${got} sao` : can ? "" : ", chưa mở"}`}
            onClick={() => onPick(index)}
            data-testid={`stage-${index}`}
          >
            <span class="b-stop-seal">{can && level ? last ? <Icon name="infamy" /> : index + 1 : <Icon name="lock" />}</span>
            {got > 0 && <Stars count={got} />}
            {index === next && can && <b class="b-stop-name">{stageText(index).name}</b>}
          </button>
        );
      })}
    </div>
  );
}

const tint = ["dong", "cham", "son"] as const;
function TrailMountain({ chapter }: { chapter: number }) {
  const c = tint[chapter] ?? "dong";
  const shade = (share: number, other = "paper") => ({ fill: `color-mix(in srgb, var(--${c}) ${share}%, var(--${other}))` });
  const dark = (share: number) => ({ fill: `color-mix(in srgb, var(--${c}-dark) ${share}%, var(--paper))` });
  return (
    <>
      <rect width="360" height="460" style={{ fill: `color-mix(in srgb, var(--${c}) 14%, var(--paper))` }} />
      <circle cx="292" cy="62" r="30" style={{ fill: "color-mix(in srgb, var(--son) 60%, var(--paper))" }} />
      <polygon points="-30,300 90,90 190,300" style={shade(20)} />
      <polygon points="90,90 190,300 110,300" style={shade(30)} />
      <polygon points="0,460 168,22 196,460" style={shade(44)} />
      <polygon points="168,22 372,460 190,460" style={dark(56)} />
      <polygon points="168,22 196,96 180,84 166,104 150,78" style={{ fill: "var(--paper)" }} />
      <polygon points="168,22 196,96 180,84" style={{ fill: "var(--paper-3)" }} />
      <polygon points="0,460 60,304 104,460" style={shade(58)} />
      <polygon points="60,304 104,460 150,460" style={dark(70)} />
      <polygon points="232,460 300,290 372,460" style={shade(64)} />
      <polygon points="300,290 372,460 316,460" style={dark(82)} />
      <polygon points="0,460 0,424 130,410 250,432 360,412 360,460" style={dark(88)} />
      {[
        [26, 426],
        [318, 424],
        [336, 436],
        [122, 424],
        [286, 352],
        [96, 356],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <polygon points="-9,0 0,-24 0,0" style={{ fill: "var(--dong)" }} />
          <polygon points="0,-24 9,0 0,0" style={{ fill: "var(--dong-dark)" }} />
          <polygon points="-7,-12 0,-34 0,-12" style={{ fill: "var(--dong)" }} />
          <polygon points="0,-34 7,-12 0,-12" style={{ fill: "var(--dong-dark)" }} />
        </g>
      ))}
    </>
  );
}

export function EnemyCard({ enemy, name }: { enemy: StageDef["enemy"]; name: string }) {
  const side = enemyAsSide(enemy);
  const total = BRANCHES.reduce((s, b) => s + (enemy.troops[b] ?? 0), 0);
  return (
    <div class="b-enemy">
      {enemy.hero ? <HeroPortrait hero={enemy.hero} size={60} alt={heroText[enemy.hero].name} /> : <span class="b-lane-empty" style={{ width: 60, height: 60 }}><Icon name="infamy" /></span>}
      <div class="grow">
        <b>{name}</b>
        <small class="muted num">
          {common.level(enemy.heroLevel)} · {full(total)} quân {tierNames[enemy.tier]}
        </small>
        <BranchBar troops={side.troops} />
      </div>
    </div>
  );
}

function Stage({ index, stage, player, onBack }: { index: number; stage: StageDef; player: PlayerView; onBack: () => void }) {
  const foe = enemyAsSide(stage.enemy);
  const force = useForce({ foe, virtual: true });
  const got = player.campaign.stars[index] ?? 0;
  const words = stageText(index);
  const locked = player.buildings.main_hall < stage.minMainHall;
  const go = async () => {
    const result = await run("campaign.fight", { stage: index, ...force.value });
    if (!result) return;
    await showBattle({
      outcome: result.won ? "win" : "loss",
      me: result.me,
      foe: { ...result.foe, name: words.foe },
      log: result.log,
      ...(result.won && { stars: result.stars }),
      reward: result.reward,
      title: words.name,
      virtual: true,
    });
    if (result.won) onBack();
  };
  return (
    <>
      <Button kind="quiet" icon="back" class="b-back" onClick={onBack}>
        {text.stage(index + 1)}
      </Button>
      <Banner kind="campaign" title={words.name}>
        {got > 0 && <Stars count={got} />}
      </Banner>
      <h3 class="rule">{text.enemy}</h3>
      <EnemyCard enemy={stage.enemy} name={words.foe} />
      {words.line && <p class="b-taunt">{words.line}</p>}
      <div class="row wrap">
        <b>{got === 3 ? text.sweepReward : got ? text.repeat : text.first}</b>
        <RewardList reward={got ? stage.repeatReward : stage.firstReward} />
      </div>
      {locked ? (
        <div class="card row">
          <Icon name="lock" />
          <span class="grow">{common.needMainHall(stage.minMainHall)}</span>
          <Button onClick={() => (panel.value = { kind: "building", building: "main_hall" })}>{common.toMainHall}</Button>
        </div>
      ) : (
        <>
          {got === 3 && (
            <div class="card row">
              <span class="grow">{text.sweeps(player.campaign.sweeps)}</span>
              <Button
                kind="good"
                disabled={player.campaign.sweeps <= 0}
                onClick={async () => {
                  const result = await run("campaign.sweep", { stage: index });
                  if (result) flashReward(words.name, result.reward);
                }}
                testid="campaign-sweep"
              >
                {text.sweep}
              </Button>
            </div>
          )}
          <h3 class="rule">{forceText.title}</h3>
          <ForcePicker state={force} />
          <p class="muted">
            {text.virtual} {text.starRule} {campaignStars.slice(1).map((s, i) => `${i + 2} sao khi còn ${percent(s)}`).join(", ")}.
          </p>
          <Button kind="primary" big disabled={!force.ready} onClick={go} testid="campaign-fight">
            {text.fight}
          </Button>
        </>
      )}
    </>
  );
}
