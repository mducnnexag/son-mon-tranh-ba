/** Áp Tiêu: chọn hạng hàng, chọn trạm, chọn người đi. */
import { useState } from "preact/hooks";
import { signal } from "@preact/signals";
import { escort as rules, ESCORT_BONUS, scaledReward } from "@smtb/config";
import type { MapObject, PlayerView } from "@smtb/protocol";
import { escortCargo } from "@smtb/text";
import { objects, objectsRev, world } from "../../state/game.ts";
import { panel, selection } from "../../state/ui.ts";
import { Button, Icon, RewardList, run, toast } from "../kit/index.tsx";
import { activities, common, force as forceText } from "../text-b.ts";
import { Banner } from "./art.tsx";
import { flyTo } from "./go.ts";
import { travelMinutes } from "./objective.ts";
import { ForcePicker, useForce } from "./picker.tsx";

const text = activities.escort;
type Post = Extract<MapObject, { kind: "post" }>;

/** Trạm đứng yên suốt mùa, nên thấy một lần là nhớ, dù nó ra khỏi vùng nhìn. */
const known = signal<ReadonlyMap<string, Post>>(new Map());
let seed: number | undefined;
objectsRev.subscribe(() => {
  if (world.peek()?.seed !== seed) {
    seed = world.peek()?.seed;
    known.value = new Map();
  }
  const fresh = [...objects.values()].filter((o): o is Post => o.kind === "post" && !known.peek().has(o.id));
  if (fresh.length) known.value = new Map([...known.peek(), ...fresh.map((o) => [o.id, o] as const)]);
});

/** Tên trạm theo hướng so với nhà, dễ nhận hơn số thứ tự. */
export function direction(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const names = ["Đông", "Đông Nam", "Nam", "Tây Nam", "Tây", "Tây Bắc", "Bắc", "Đông Bắc"];
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return names[(Math.round(angle / (Math.PI / 4)) + 8) % 8]!;
}

export function Escort({ player }: { player: PlayerView }) {
  const posts = [...known.value.values()].map((p) => ({ ...p, far: Math.hypot(p.x - player.x, p.y - player.y) })).sort((a, b) => a.far - b.far);
  const picked = selection.value?.kind === "post" ? selection.value.id : null;
  const [tier, setTier] = useState(0);
  const [chosen, setChosen] = useState<string | null>(picked);
  const post = posts.find((p) => p.id === chosen) ?? posts[0];
  const force = useForce();
  const level = player.buildings.main_hall;
  const spec = rules.tiers[tier]!;
  const min = Math.ceil(player.armySize * spec.minArmyShare);

  const send = async () => {
    if (!post) return;
    const result = await run("escort.send", { tier, post: post.id, ...force.value });
    if (!result) return;
    toast(text.sent, { icon: "escort", tone: "good" });
    flyTo(player, { kind: "army", id: result.army });
  };

  return (
    <>
      <Banner kind="escort" title={text.name}>
        <small>{player.escort.left > 0 ? common.left(player.escort.left) : common.noAttempts}</small>
      </Banner>
      <div class="b-cargo" role="radiogroup" aria-label={text.name}>
        {rules.tiers.map((t, i) => (
          <button key={i} type="button" role="radio" aria-checked={tier === i} data-tier={i} onClick={() => setTier(i)} data-testid={`escort-tier-${i}`}>
            <Icon name={(["bag", "elixir", "chest"] as const)[i]!} tone="var(--hoe)" />
            <span class="grow">
              <b>{escortCargo[i]?.name}</b>
              <small>{escortCargo[i]?.about}</small>
              <span class="b-cargo-pay">
                <RewardList reward={{ res: { silver: t.silverPerLevel * level } }} />
                <RewardList reward={scaledReward(ESCORT_BONUS[i] ?? {}, level)} />
              </span>
            </span>
          </button>
        ))}
      </div>
      <p class="muted">
        {text.min(min)}. {text.speed(spec.speed)}.
      </p>
      <h3 class="rule">{text.post}</h3>
      {!post ? (
        <div class="card stack">
          <b>{text.noPost}</b>
          <span>{text.noPostHint}</span>
          <Button
            onClick={() => {
              panel.value = null;
              flyTo(player);
            }}
            icon="map"
          >
            {text.openMap}
          </Button>
        </div>
      ) : (
        <div class="b-chips" role="radiogroup" aria-label={text.post}>
          {posts.slice(0, 8).map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={p.id === post.id} onClick={() => setChosen(p.id)} data-testid={`post-${p.id}`}>
              <b>Trạm {direction(player, p)}</b>
              <small>{text.distance(Math.round(p.far), travelMinutes(p.far, spec.speed))}</small>
            </button>
          ))}
        </div>
      )}
      <h3 class="rule">{forceText.title}</h3>
      <ForcePicker state={force} min={min} />
      <p class="muted">{text.risk}</p>
      <Button kind="primary" big disabled={!post || !force.ready || force.count < min || player.escort.left <= 0} onClick={send} testid="escort-send">
        {player.escort.left <= 0 ? common.noAttempts : force.count < min ? text.min(min) : text.send}
      </Button>
    </>
  );
}
