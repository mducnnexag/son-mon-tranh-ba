/** Màn diễn lại trận đánh và kết quả. Dùng chung cho vượt ải, bí cảnh và xem lại chiến báo. */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Fragment, type ComponentChildren } from "preact";
import type { Resources, Reward, TechniqueId } from "@smtb/config";
import type { BattleLog, ReportBody, SideReport } from "@smtb/protocol";
import { heroes as heroText, stances, techniques } from "@smtb/text";
import { Button, Crest, duration, full, HeroPortrait, useLayer } from "../kit/index.tsx";
import { fight, reportText } from "../text-b.ts";
import { Battlefield, Rays, Stamp, Stars, type SceneryKind } from "./art.tsx";
import { celebrate, lootOf, LootGrid, type Loot } from "./celebrate.tsx";
import { duelBonus, Stance } from "./stance.tsx";
import { scriptOf, type Beat } from "./stage/script.ts";
import { castSound, duelSound, strikeSound } from "./stage/sound.ts";
import { forceOf, type Scene } from "./stage/stage.ts";
import { START, Theater, type Moment } from "./stage/theater.tsx";
import { play } from "../../audio/index.ts";

type Opening = NonNullable<Extract<ReportBody, { kind: "battle" }>["duel"]>;
export type BattleShow = {
  outcome: "win" | "loss" | "draw";
  me: SideReport;
  foe: SideReport;
  log: BattleLog;
  /** Tỷ võ đầu trận. */
  duel?: Opening | undefined;
  /** Bên đánh úp. */
  ambusher?: "mine" | "foe" | undefined;
  /** Hai bên đều là quân ảo: không ai bị thương hay chết thật. */
  virtual?: boolean;
  scene?: SceneryKind;
  title?: string;
  stars?: number;
  reward?: Reward;
  loot?: Partial<Resources>;
  fragment?: TechniqueId | null;
  note?: string;
};

const percent = (share: number): string => `+${Math.round(share * 100)}%`;
function sceneOf({ me, foe, log, duel, ambusher, outcome }: BattleShow): Scene {
  const script = scriptOf(log, { mine: me, foe }, !!duel);
  const winner = duel && duel.result !== "tie" ? (duel.result === "win" ? "mine" : "foe") : null;
  return {
    script,
    mine: forceOf(me, script.beats, "mine"),
    foe: forceOf(foe, script.beats, "foe"),
    duel: duel ? { winner, ...(winner && { boost: percent(duelBonus((winner === "mine" ? me : foe).sect)) }) } : null,
    winner: outcome === "win" ? "mine" : outcome === "loss" ? "foe" : null,
    ambusher: ambusher ?? null,
  };
}

function SideHead({ side, left, mine, struck }: { side: SideReport; left: number; mine: boolean; /** Đổi giá trị thì con số nảy lên. */ struck: number }) {
  const lead = side.heroes[0];
  const width = `${side.initial > 0 ? (left / side.initial) * 100 : 0}%`;
  return (
    <div class="b-battle-side" data-mine={mine || undefined}>
      <div class="b-battle-who">
        <span class="b-battle-face">
          {lead ? <HeroPortrait hero={lead.id} size={52} /> : <Crest sect={side.sect} size={52} />}
          {lead && <em class="num">{lead.level}</em>}
        </span>
        <span>
          <b>{side.name}</b>
          <small>{(lead && heroText[lead.id]?.name) || (mine ? fight.you : fight.foe)}</small>
        </span>
      </div>
      <div class="b-battle-bar">
        <i class="b-battle-lag" style={{ width }} />
        <i style={{ width }} />
      </div>
      <b class="num b-battle-count" key={struck}>
        {full(left)}
      </b>
    </div>
  );
}

/** Hai thế lật ra, rồi một câu nói rõ ai khắc ai và được gì. */
function Faceoff({ duel, me, foe, phase }: { duel: Opening; me: SideReport; foe: SideReport; phase: Moment["duel"] }) {
  const won = duel.result === "win";
  const [up, down] = won ? [duel.mine, duel.theirs] : [duel.theirs, duel.mine];
  return (
    <div class="b-faceoff" data-testid="battle-duel">
      <div class="b-faceoff-cards">
        {([[duel.mine, duel.result === "win"], [duel.theirs, duel.result === "loss"]] as const).map(([id, wins], i) => (
          <span key={i} class="b-flip" data-open={phase !== "wait" || undefined} data-won={(phase === "hit" && wins) || undefined}>
            {phase === "wait" ? "?" : <Stance id={id} />}
          </span>
        ))}
      </div>
      <p>{phase !== "hit" ? fight.duel : duel.result === "tie" ? fight.duelTie : fight.duelWon(stances[up].name, stances[down].name, won, percent(duelBonus((won ? me : foe).sect)))}</p>
    </div>
  );
}

/** Người chơi đã bấm "Nhanh hơn" thì các trận sau cũng chạy nhanh, tới khi tải lại trang. */
let hurried = false;

/** Quân ảo bị hạ là tan, không có ai để chữa hay chôn. */
function Losses({ side, mine, virtual }: { side: SideReport; mine: boolean; virtual: boolean | undefined }) {
  const lost: [string, number][] = virtual ? [[fight.faded, side.wounded + side.dead]] : [[fight.wounded, side.wounded], [fight.dead, side.dead]];
  return (
    <div class="b-losses" data-mine={mine || undefined}>
      <b>{mine ? fight.you : fight.foe}</b>
      <dl>
        {[[fight.left, side.left] as const, ...lost].map(([label, n]) => (
          <Fragment key={label}>
            <dt>{label}</dt>
            <dd class="num">{full(n)}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

export function BattleStage({ show, onDone, children }: { show: BattleShow; onDone: () => void; children?: ComponentChildren }) {
  const scene = useMemo(() => sceneOf(show), [show]);
  const { beats } = scene.script;
  const end = show.log.points.at(-1)?.[0] ?? 0;
  const [over, setOver] = useState(!beats.length);
  const [moment, setMoment] = useState<Moment>(START);
  const [fast, setFast] = useState(hurried);
  const speed = fast ? 2 : 1;
  const root = useRef<HTMLDivElement>(null);
  useLayer(root, over ? onDone : () => setOver(true), true);
  useEffect(() => {
    if (over) play(show.outcome === "win" ? "win" : "loss");
  }, [over]);

  useEffect(() => {
    if (!over && show.ambusher) play("ambush");
  }, []);

  const onMoment = (next: Moment, before: Moment) => {
    setMoment(next);
    if (over) return;
    if (next.duel === "reveal" && before.duel === "wait") {
      const [sound, delay] = duelSound(speed);
      play(sound, 1, delay);
    }
    // Diễn gọn hoặc tua nhanh thì không đủ chỗ cho tiếng lấy đà, chỉ còn cú nện.
    const quick = (beat: Beat) => fast || beat.cast!.brief;
    const casting = next.casting !== before.casting ? beats[next.casting] : undefined;
    if (casting && !quick(casting)) play(castSound(casting.cast!.hero));
    const landed = next.landed > before.landed ? beats[next.landed - 1]! : null;
    if (landed && !landed.cast) play(strikeSound(show[landed.leads === "mine" ? "me" : "foe"].troops));
    else if (landed && quick(landed)) play("hit_heavy");
  };

  const last = moment.landed ? beats[moment.landed - 1] : undefined;
  const left = over ? { mine: show.me.left, foe: show.foe.left } : (last?.left ?? { mine: show.me.initial, foe: show.foe.initial });
  const cast = over ? null : beats[moment.casting]?.cast;
  const loot: Loot[] = [...lootOf(show.reward ?? {}), ...lootOf({ res: show.loot ?? {} })];
  if (show.fragment) loot.push({ key: "fragment", icon: "fragment", tone: "var(--paper-3)", amount: "×1", name: techniques[show.fragment]?.name ?? "Tàn quyển" });
  const won = show.outcome === "win";

  return (
    <div ref={root} tabIndex={-1} class="b-battle" role="dialog" aria-modal="true" aria-label={show.title ?? fight.replay} data-testid="battle" data-over={over || undefined}>
      <div class="b-battle-sky">
        <Battlefield kind={show.scene ?? "campaign"} />
      </div>
      {show.title && <h2 class="b-battle-title">{show.title}</h2>}
      <div class="b-battle-heads">
        <SideHead side={show.me} left={left.mine} mine struck={moment.landed} />
        <span class="b-battle-time num">{duration(over ? end : (last?.to ?? 0))}</span>
        <SideHead side={show.foe} left={left.foe} mine={false} struck={moment.landed} />
      </div>
      <div class="b-battle-field">
        <Theater scene={scene} speed={speed} over={over} onMoment={onMoment} onEnd={() => setOver(true)} />
        {!over && show.ambusher && moment.landed === 0 && moment.duel === "done" && (
          <div class="b-ambush">
            <Stamp text={fight.ambush} tone={show.ambusher === "mine" ? "var(--dong-dark)" : "var(--son)"} />
          </div>
        )}
        {!over && show.duel && moment.duel !== "done" && <Faceoff duel={show.duel} me={show.me} foe={show.foe} phase={moment.duel} />}
        {cast && (
          <div class="b-signature" key={moment.casting} data-mine={cast.mine || undefined} data-testid="battle-signature">
            <small>{heroText[cast.hero]?.name}</small>
            <b>{heroText[cast.hero]?.skill}</b>
          </div>
        )}
      </div>
      {over ? (
        <div class="b-battle-result" data-testid="battle-result" data-outcome={show.outcome}>
          <div class="b-battle-verdict">
            {won && <Rays />}
            <Stamp text={fight[show.outcome]} tone={won ? "var(--son)" : show.outcome === "loss" ? "var(--ink)" : "var(--cham)"} />
            {show.stars !== undefined && <Stars count={show.stars} pop />}
          </div>
          <div class="row" style={{ alignItems: "stretch" }}>
            <Losses side={show.me} mine virtual={show.virtual} />
            <Losses side={show.foe} mine={false} virtual={show.virtual} />
          </div>
          {show.virtual && <small data-testid="battle-virtual">{fight.virtual}</small>}
          {loot.length > 0 && <LootGrid loot={loot} pop />}
          {show.note && <p>{show.note}</p>}
          {children ?? (
            <Button kind="gold" big onClick={onDone} testid="battle-done">
              {won && loot.length > 0 ? "Nhận lấy" : "Xong"}
            </Button>
          )}
        </div>
      ) : (
        <div class="b-battle-controls">
          <Button onClick={() => setFast((hurried = !fast))} testid="battle-speed">
            {fast ? fight.normal : fight.faster}
          </Button>
          <Button onClick={() => setOver(true)} testid="battle-skip">
            {fight.skip}
          </Button>
        </div>
      )}
      <span class="sr" role="status">
        {over ? `${reportText.outcome[show.outcome]}` : ""}
      </span>
    </div>
  );
}

/** Mở màn diễn trận. Trả về khi người chơi bấm xong. */
export function showBattle(show: BattleShow): Promise<void> {
  return new Promise((resolve) =>
    celebrate((done) => (
      <BattleStage
        show={show}
        onDone={() => {
          done();
          resolve();
        }}
      />
    )),
  );
}
