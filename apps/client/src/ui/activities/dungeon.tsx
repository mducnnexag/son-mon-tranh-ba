/** Bí Cảnh: leo từng tầng với quân ảo, mỗi tầng chọn một phúc duyên, rút lui lúc nào cũng được. */
import { boonMaxCopies, dungeon as rules, dungeonChest, dungeonLossShare, DUNGEON_RECORDS, floorEnemy, scaledReward, type Modifiers } from "@smtb/config";
import { countTroops } from "@smtb/sim/shared";
import { dungeonIntro } from "@smtb/text";
import type { DungeonRun, PlayerView } from "@smtb/protocol";
import { Bar, Button, confirm, full, HeroPortrait, Icon, percent, RewardList, run, type IconName } from "../kit/index.tsx";
import { activities, common } from "../text-b.ts";
import { Banner } from "./art.tsx";
import { grandReward } from "./celebrate.tsx";
import { EnemyCard } from "./campaign.tsx";
import { boonDef, boonText, floorText } from "./content.ts";
import { showBattle } from "./fight.tsx";
import { ForcePicker, useForce } from "./picker.tsx";

const text = activities.dungeon;

export function Dungeon({ player }: { player: PlayerView }) {
  return player.dungeon.run ? <Climb key="run" run={player.dungeon.run} player={player} /> : <Entrance key="door" player={player} />;
}

/** Tháp mười hai tầng: đã qua, đang đứng, chưa tới. */
function Tower({ floor, best }: { floor: number; best: number }) {
  return (
    <ol class="b-tower" aria-label="Các tầng">
      {Array.from({ length: rules.floors }, (_, i) => rules.floors - i).map((n) => (
        <li key={n} data-state={n < floor ? "done" : n === floor ? "now" : "ahead"} data-best={n === best || undefined} style={{ "--w": `${100 - n * 3.6}%` }}>
          <span>
            <b class="num">{n}</b>
            {DUNGEON_RECORDS[n] && n > best && <Icon name="chest" label={text.record(n)} />}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Entrance({ player }: { player: PlayerView }) {
  const force = useForce({ virtual: true });
  return (
    <>
      <Banner kind="dungeon" title={text.name}>
        <small>
          {text.best(player.dungeon.best)} · {player.dungeon.runs > 0 ? common.left(player.dungeon.runs) : common.noAttempts}
        </small>
      </Banner>
      <p>{dungeonIntro}</p>
      <ForcePicker state={force} />
      <Button kind="primary" big disabled={!force.ready || player.dungeon.runs <= 0} onClick={() => run("dungeon.start", force.value)} testid="dungeon-start">
        {player.dungeon.runs > 0 ? text.start : common.noAttempts}
      </Button>
    </>
  );
}

function Climb({ run: state, player }: { run: DungeonRun; player: PlayerView }) {
  const left = countTroops(state.troops);
  const level = player.buildings.main_hall;
  const cleared = state.floor - 1;
  const chest = scaledReward(dungeonChest(cleared), level);

  const leave = async () => {
    if (!(await confirm(text.leaveTitle, text.leaveBody, text.leave, false))) return;
    const result = await run("dungeon.leave", {});
    if (result) grandReward({ title: cleared > 0 ? text.cleared(cleared) : text.name, seal: text.leave, reward: result.reward });
  };
  const fight = async () => {
    const floor = state.floor;
    const result = await run("dungeon.fight", {});
    if (!result) return;
    await showBattle({
      outcome: result.won ? "win" : "loss",
      me: result.me,
      foe: { ...result.foe, name: floorText(floor).foe },
      log: result.log,
      reward: result.reward,
      scene: "dungeon",
      virtual: true,
      title: `${text.floor(floor)}: ${floorText(floor).name}`,
      ...(!result.won ? { note: cleared > 0 ? text.fell : text.fellEmpty } : floor >= rules.floors ? { note: text.topped } : {}),
    });
  };

  return (
    <>
      <div class="b-climb">
        <Tower floor={state.floor} best={player.dungeon.best} />
        <div class="stack">
          <span>
            <small class="muted">{text.floor(state.floor)}</small>
            <h3>{floorText(state.floor).name}</h3>
          </span>
          <div class="row">
            {state.heroes.map((h) => (
              <HeroPortrait key={h} hero={h} size={44} />
            ))}
            <span class="grow">
              <small>{text.troops}</small>
              <Bar value={left / Math.max(1, state.initial)} label={`${full(left)}/${full(state.initial)}`} />
            </span>
          </div>
          <b>{text.boons}</b>
          {state.boons.length === 0 ? (
            <small class="muted">{text.noBoons}</small>
          ) : (
            <ul class="b-charms">
              {[...new Set(state.boons)].map((id) => {
                const n = state.boons.filter((b) => b === id).length;
                return (
                  <li key={id} title={boonText(id).about}>
                    {boonText(id).name}
                    {n > 1 && ` ×${n}`}
                  </li>
                );
              })}
            </ul>
          )}
          <b>{text.chest}</b>
          {cleared > 0 ? <RewardList reward={chest} /> : <small class="muted">{text.noChest}</small>}
        </div>
      </div>
      {state.offers ? (
        <Offers offers={state.offers} owned={state.boons} />
      ) : (
        <>
          <h3 class="rule">{text.keeper}</h3>
          <EnemyCard name={floorText(state.floor).foe} enemy={floorEnemy(state.floor, player.armySize, level)} />
          <div class="row">
            <Button onClick={leave} testid="dungeon-leave">
              {text.leave}
            </Button>
            <Button kind="primary" big onClick={fight} testid="dungeon-fight">
              {text.fight(state.floor)}
            </Button>
          </div>
          {cleared > 0 && <p class="muted">{text.lossShare(percent(dungeonLossShare))}</p>}
        </>
      )}
    </>
  );
}

/** Hình theo việc phúc duyên làm: chữa, khắc một nhánh, tích nộ, che chở, còn lại là đánh. */
function boonIcon(effect: Modifiers, heal?: number): IconName {
  if (heal || effect.woundedRecovery) return "wounded";
  if (effect.damageVsGuard) return "guard";
  if (effect.damageVsSwift) return "swift";
  if (effect.damageVsRanged) return "ranged";
  if (effect.rageGain || effect.firstSignature) return "power";
  const shelter = effect.signatureTaken || effect.reflect || (effect.damageTaken ?? 0) < ((effect.damage ?? 0) > 0 ? -0.1 : 0);
  return shelter ? "shield" : "attack";
}

function Offers({ offers, owned }: { offers: readonly string[]; owned: readonly string[] }) {
  return (
    <section class="stack" data-testid="boon-offers">
      <h3 class="rule">{text.choose}</h3>
      <div class="b-boons">
        {offers.map((id, i) => {
          const words = boonText(id);
          const def = boonDef(id);
          const have = owned.filter((b) => b === id).length;
          return (
            <button key={id} type="button" class="b-boon" style={{ "--i": i }} onClick={() => void run("dungeon.choose", { index: i })} data-testid={`boon-${i}`}>
              <Icon name={def ? boonIcon(def.effect, def.heal) : "activity"} tone="var(--hoe)" />
              <b>{words.name}</b>
              <small>{words.about}</small>
              {have > 0 && (
                <em>
                  {text.have(have, boonMaxCopies)}
                </em>
              )}
            </button>
          );
        })}
      </div>
      <p class="muted">{text.chooseHint}</p>
    </section>
  );
}
