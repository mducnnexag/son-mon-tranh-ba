/** Kỳ Ngộ: danh sách chuyện đang đợi, và hộp thoại kể chuyện có lựa chọn. */
import { useState } from "preact/hooks";
import type { Reward } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { Button, canAfford, Cost, Countdown, Dialog, Empty, Icon, run } from "../kit/index.tsx";
import { activities } from "../text-b.ts";
import { Banner, Scenery } from "./art.tsx";
import { celebrate, lootOf, LootGrid } from "./celebrate.tsx";
import { encounterDef, encounterText, outcomeText } from "./content.ts";

const text = activities.encounters;
type Pending = PlayerView["encounters"][number];

function Story({ pending, done }: { pending: Pending; done: () => void }) {
  const words = encounterText(pending.id);
  const def = encounterDef(pending.id);
  const [result, setResult] = useState<{ choice: string; outcome: string; reward: Reward; lost: number } | null>(null);
  const choose = async (choice: string) => {
    const answer = await run("encounter.choose", { uid: pending.uid, choice });
    if (answer) setResult({ choice, ...answer });
  };
  const loot = result ? lootOf(result.reward) : [];
  return (
    <Dialog {...(result && { onClose: done })} testid="encounter" label={words.title}>
      <div class="b-tale">
        <Scenery kind="encounters" />
        <h2>{words.title}</h2>
      </div>
      {!result ? (
        <>
          <div class="b-tale-text">
            {words.story.split("\n").map((line, i) => (
              <p key={i} style={{ "--i": i }}>
                {line}
              </p>
            ))}
          </div>
          <b>{text.choose}</b>
          <div class="stack" style={{ gap: 10 }}>
            {(def?.choices ?? []).map((c) => (
              <Button key={c.id} class="b-choice" disabled={!!c.cost && !canAfford(c.cost)} onClick={() => choose(c.id)} testid={`choice-${c.id}`}>
                <span class="grow">{words.choices[c.id] ?? "Làm theo lòng mình"}</span>
                {c.cost && <Cost cost={c.cost} />}
              </Button>
            ))}
          </div>
          <Button kind="quiet" onClick={done}>
            Để sau
          </Button>
        </>
      ) : (
        <div class="b-tale-end" data-testid="encounter-outcome">
          <p>{outcomeText(pending.id, result.choice, result.outcome) || (loot.length ? "" : text.nothing)}</p>
          {loot.length > 0 && <LootGrid loot={loot} pop />}
          {result.lost > 0 && (
            <p class="card" data-tone="alert">
              <Icon name="wounded" /> {text.lost(result.lost)}
            </p>
          )}
          <Button kind="gold" big onClick={done} testid="encounter-done">
            {text.done}
          </Button>
        </div>
      )}
    </Dialog>
  );
}

export const openEncounter = (pending: Pending): void => celebrate((done) => <Story pending={pending} done={done} />);

export function Encounters({ player }: { player: PlayerView }) {
  const list = player.encounters;
  return (
    <>
      <Banner kind="encounters" title={text.name}>
        <small>{list.length ? text.waiting(list.length) : text.about}</small>
      </Banner>
      {list.length === 0 && (
        <Empty icon="activity">
          <b>{text.none}</b>
          <br />
          {text.noneHint}
        </Empty>
      )}
      {list.map((e) => {
        const words = encounterText(e.id);
        return (
          <article key={e.uid} class="b-tale-card" data-testid={`encounter-${e.id}`}>
            <h3>{words.title}</h3>
            <p class="b-clamp">{words.story}</p>
            <div class="row">
              <small class="muted grow">
                {text.expires} <Countdown until={e.expiresAt} />
              </small>
              <Button kind="primary" onClick={() => openEncounter(e)} testid="encounter-open">
                {text.listen}
              </Button>
            </div>
          </article>
        );
      })}
      {list.length > 0 && <p class="muted">{text.noneHint}</p>}
    </>
  );
}
