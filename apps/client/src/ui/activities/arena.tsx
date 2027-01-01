/** Lôi Đài: xếp ba hiệp khách và ba thế, chọn đối thủ, rồi xem từng hiệp. */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { arena as rules, ARENA_REWARDS, heroes as heroSpecs, scaledReward, STANCES, type HeroId, type StanceId } from "@smtb/config";
import type { ArenaOpponent, ArenaResult, DuelRound, PlayerView } from "@smtb/protocol";
import { arenaHabits, heroes as heroText, stances as stanceText } from "@smtb/text";
import { Button, compact, Crest, HeroPortrait, Icon, RewardList, run, toast, useLayer } from "../kit/index.tsx";
import { activities, common, fight as fightText } from "../text-b.ts";
import { Banner, Battlefield, Rays, Stamp } from "./art.tsx";
import { celebrate, lootOf, LootGrid } from "./celebrate.tsx";
import { Stance, stanceEdge, StanceSeal, stanceTone } from "./stance.tsx";
import { DUEL } from "./stage/script.ts";
import { duelSound } from "./stage/sound.ts";
import type { Scene } from "./stage/stage.ts";
import { START, Theater, type Moment } from "./stage/theater.tsx";
import { play } from "../../audio/index.ts";

const text = activities.arena;
/** Bấm vào người đang đứng ở hiệp khác thì hai người đổi chỗ. */
export function placeHero(lineup: readonly (HeroId | null)[], round: number, hero: HeroId): (HeroId | null)[] {
  const next = [...lineup];
  const other = next.indexOf(hero);
  if (other >= 0) next[other] = next[round] ?? null;
  next[round] = hero;
  return next;
}

export function Arena({ player }: { player: PlayerView }) {
  const saved = player.arena;
  const [heroes, setHeroes] = useState<(HeroId | null)[]>(() => {
    const own = player.heroes.map((h) => h.id);
    const list = [...saved.heroes.filter((h) => own.includes(h)), ...own.filter((h) => !saved.heroes.includes(h))];
    return Array.from({ length: rules.rounds }, (_, i) => list[i] ?? null);
  });
  const [stances, setStances] = useState<StanceId[]>(() => STANCES.map((s, i) => saved.stances[i] ?? s));
  const [picking, setPicking] = useState<number | null>(null);
  const [opponents, setOpponents] = useState<ArenaOpponent[] | null>(null);
  const load = async () => setOpponents((await run("arena.opponents", {}))?.list ?? []);
  useEffect(() => void load(), []);

  // Người đứng hiệp sau được dồn lên trước nếu có chỗ trống, vì máy chủ nhận danh sách liền nhau.
  const chosen = heroes.filter((h): h is HeroId => !!h);
  const changed = chosen.join() !== saved.heroes.join() || stances.join() !== saved.stances.join();

  const challenge = async (o: ArenaOpponent) => {
    const result = await run("arena.fight", { opponent: o.id, heroes: chosen, stances });
    if (!result) return;
    celebrate((done) => <DuelStage result={result} me={player.name} foe={o} onDone={done} />);
    void load();
  };

  return (
    <>
      <Banner kind="arena" title={saved.rank ? `Hạng ${saved.rank}` : text.unranked}>
        <small>{saved.attempts > 0 ? common.left(saved.attempts) : common.noAttempts}</small>
      </Banner>
      <h3 class="rule">{text.lineup}</h3>
      <div class="b-lanes">
        {heroes.map((hero, i) => (
          <div key={i} class="b-lane">
            <small>{text.round(i + 1)}</small>
            <button type="button" class="b-lane-hero" aria-expanded={picking === i} onClick={() => setPicking(picking === i ? null : i)} data-testid={`lane-${i}`}>
              {hero ? <HeroPortrait hero={hero} size={72} /> : <span class="b-lane-empty">{text.empty}</span>}
              <b class="clip">{hero ? heroText[hero].name : "—"}</b>
            </button>
            <div class="b-stances" role="radiogroup" aria-label={`Thế ${text.round(i + 1).toLowerCase()}`}>
              {STANCES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={stances[i] === s}
                  style={stanceTone(s)}
                  onClick={() => setStances(stances.map((x, j) => (j === i ? s : x)))}
                  data-testid={`stance-${i}-${s}`}
                >
                  <StanceSeal id={s} /> {stanceText[s].name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {picking !== null && (
        <div class="b-force-heroes" role="group" aria-label={text.pickHero}>
          {player.heroes.map((h) => (
            <button
              key={h.id}
              type="button"
              class="b-force-hero"
              aria-pressed={heroes[picking] === h.id}
              onClick={() => {
                setHeroes(placeHero(heroes, picking, h.id));
                setPicking(null);
              }}
            >
              <HeroPortrait hero={h.id} size={60} />
              <b>{heroText[h.id].name}</b>
              <small>{common.level(h.level)}</small>
            </button>
          ))}
        </div>
      )}
      <p class="muted">{text.rule}</p>
      {changed && (
        <Button
          onClick={async () => {
            if ((await run("arena.lineup", { heroes: chosen, stances })) !== undefined) toast(text.saved, { icon: "shield", tone: "good" });
          }}
          testid="arena-save"
        >
          {text.save}
        </Button>
      )}

      <div class="row">
        <h3 class="rule grow">{text.opponents}</h3>
        <Button kind="quiet" onClick={load}>
          {text.other}
        </Button>
      </div>
      {!opponents && <p class="muted">{common.loading}</p>}
      {opponents?.length === 0 && <p class="muted">{text.noOpponents}</p>}
      <ul class="b-foes">
        {opponents?.map((o) => (
          <li key={o.id} class="b-foe" data-testid={`opponent-${o.id}`}>
            <b class="b-rank num" data-top={o.rank <= 3 ? o.rank : undefined}>
              {o.rank}
            </b>
            <div class="grow">
              <span class="row">
                <Crest sect={o.sect} size={26} />
                <b class="grow clip">{o.name}</b>
              </span>
              <span class="row">
                {o.heroes.map((h) => (
                  <span key={h.id} class="b-mini-hero" title={heroText[h.id]?.name}>
                    <HeroPortrait hero={h.id} size={36} />
                    <small class="num">{h.level}</small>
                  </span>
                ))}
                <small class="muted num grow" style={{ textAlign: "right" }}>
                  <Icon name="power" /> {compact(o.power)}
                </small>
              </span>
              <small class="muted">{arenaHabits[o.sect]}</small>
            </div>
            <Button kind="primary" disabled={saved.attempts <= 0 || chosen.length === 0} onClick={() => challenge(o)} testid="arena-fight">
              {text.fight}
            </Button>
          </li>
        ))}
      </ul>
      <div class="row wrap">
        <b>{text.each}</b>
        <RewardList reward={scaledReward(ARENA_REWARDS.win, player.buildings.main_hall)} />
      </div>
      <div class="row wrap b-first-win" data-won={saved.won || undefined} data-testid="arena-first-win">
        <b>{text.first}</b>
        {saved.won ? (
          <span class="tag">
            <Icon name="check" /> {common.claimed}
          </span>
        ) : (
          <RewardList reward={scaledReward(ARENA_REWARDS.firstWin, player.buildings.main_hall)} />
        )}
      </div>
    </>
  );
}

// ───────────── Màn diễn ba hiệp ─────────────

/** Một hiệp dừng lại chừng này sau khi phân thắng bại. */
const ROUND = DUEL.impact + 1_500;
/** Hiệp đấu trên sân khấu: chỉ có hai người, người thắng tung tuyệt kỹ của chính mình. */
const roundScene = ({ mine, theirs, won }: DuelRound): Scene => {
  const force = (hero: HeroId | null) => ({ sect: hero && heroSpecs[hero].sect, heroes: hero ? [hero] : [], figures: [] });
  return { mine: force(mine), foe: force(theirs), script: { beats: [], length: ROUND }, duel: { winner: won ? "mine" : "foe", show: true }, winner: null, ambusher: null };
};

function Duelist({ hero, stance, score, max, side, phase, won }: { hero: HeroId | null; stance: StanceId; score: number; max: number; side: "me" | "foe"; phase: Moment["duel"]; won: boolean }) {
  const open = phase !== "wait";
  const scored = phase === "hit" || phase === "done";
  return (
    <div class="b-duelist" data-side={side} data-won={(scored && won) || undefined}>
      <b class="clip">{hero ? heroText[hero].name : text.absent}</b>
      <span class="b-flip" data-open={open || undefined}>
        {!open ? "?" : hero ? <Stance id={stance} /> : "—"}
      </span>
      <span class="b-power">
        <i style={{ width: scored ? `${(score / max) * 100}%` : 0 }} />
        <b class="num">{scored ? Math.round(score) : ""}</b>
      </span>
    </div>
  );
}

export function DuelStage({ result, me, foe, onDone }: { result: ArenaResult; me: string; foe: ArenaOpponent; onDone: () => void }) {
  const [round, setRound] = useState(0);
  const [{ duel: phase }, setMoment] = useState(START);
  const over = round >= result.rounds.length;
  const root = useRef<HTMLDivElement>(null);
  useLayer(root, over ? onDone : () => setRound(result.rounds.length), true);
  useEffect(() => {
    if (over) play(result.won ? "win" : "loss");
  }, [over]);

  const current: DuelRound | undefined = result.rounds[round];
  const scene = useMemo(() => current && roundScene(current), [current]);
  const settled = phase === "hit" || phase === "done";
  const shown = over ? result.rounds.length : settled ? round + 1 : round;
  const max = Math.max(1, ...result.rounds.flatMap((r) => [r.myScore, r.theirScore]));
  const edge = current ? stanceEdge(current.myStance, current.theirStance) : 0;
  const climbed = result.rankAfter !== null && result.rankAfter !== result.rankBefore;

  return (
    <div ref={root} tabIndex={-1} class="b-battle" role="dialog" aria-modal="true" aria-label={text.name} data-testid="duel" data-over={over || undefined}>
      <div class="b-battle-sky">
        <Battlefield kind="arena" />
      </div>
      <div class="b-duel-names">
        <b class="clip">{me}</b>
        <span class="b-pips" aria-label={`${result.rounds.slice(0, shown).filter((r) => r.won).length} thắng`}>
          {result.rounds.map((r, i) => (
            <i key={i} data-won={i < shown ? r.won : undefined} data-now={i === round || undefined} />
          ))}
        </span>
        <b class="clip">{foe.name}</b>
      </div>
      {current && scene ? (
        <>
          <h2 class="b-battle-title" key={round}>
            {text.round(round + 1)}
          </h2>
          <div class="b-battle-field">
            <Theater
              scene={scene}
              speed={1}
              over={false}
              onMoment={(next) => {
                setMoment(next);
                if (next.duel !== "reveal") return;
                const [sound, delay] = duelSound(1, current.won ? current.mine : current.theirs);
                play(sound, 1, delay);
              }}
              onEnd={() => {
                setMoment(START);
                setRound(round + 1);
              }}
            />
            {settled && (
              <div class="b-duel-call">
                <Stamp small text={current.won ? text.win : text.lose} tone={current.won ? "var(--son)" : "var(--ink)"} />
              </div>
            )}
          </div>
          <div class="b-duel" key={`r${round}`}>
            <Duelist hero={current.mine} stance={current.myStance} score={current.myScore} max={max} side="me" phase={phase} won={current.won} />
            <Duelist hero={current.theirs} stance={current.theirStance} score={current.theirScore} max={max} side="foe" phase={phase} won={!current.won} />
          </div>
          <p class="b-duel-edge" data-show={phase !== "wait" || undefined}>
            {!current.mine || !current.theirs
              ? text.noShow(!current.mine)
              : edge === 0
                ? text.even
                : `${stanceText[edge > 0 ? current.myStance : current.theirStance].name} thắng ${stanceText[edge > 0 ? current.theirStance : current.myStance].name}: ${edge > 0 ? "bạn" : "đối thủ"} được thế!`}
          </p>
          <div class="b-battle-controls">
            <Button onClick={() => setRound(result.rounds.length)} testid="duel-skip">
              {common.skip}
            </Button>
          </div>
        </>
      ) : (
        <div class="b-battle-result" data-testid="duel-result" data-outcome={result.won ? "win" : "loss"}>
          <div class="b-battle-verdict">
            {result.won && <Rays />}
            <Stamp text={result.won ? fightText.win : fightText.loss} tone={result.won ? "var(--son)" : "var(--ink)"} />
          </div>
          <ol class="b-rounds">
            {result.rounds.map((r, i) => (
              <li key={i} data-won={r.won}>
                <small>{text.round(i + 1)}</small>
                {r.mine ? <Stance id={r.myStance} /> : <small>{text.absent}</small>}
                <b class="num">{Math.round(r.myScore)}</b>
                <Icon name={r.won ? "check" : "close"} label={r.won ? text.win : text.lose} />
                <b class="num">{Math.round(r.theirScore)}</b>
                {r.theirs ? <Stance id={r.theirStance} /> : <small>{text.absent}</small>}
              </li>
            ))}
          </ol>
          <p class="b-rank-change">{climbed ? text.up(result.rankBefore ? `hạng ${result.rankBefore}` : text.none, result.rankAfter!) : text.keep}</p>
          <LootGrid loot={lootOf(result.reward)} pop />
          <Button kind="gold" big onClick={onDone} testid="duel-done">
            {common.take}
          </Button>
        </div>
      )}
    </div>
  );
}
