/** Kỳ ngộ: gặp ngẫu nhiên sau khi diệt sơn tặc, thu thập hoặc do thám, rồi chọn cách xử trí. */
import { encounter, type EncounterDef, ENCOUNTERS, type Troops, TROOPS } from "@smtb/config";
import type { GameCore, Player } from "../contract.ts";
import { type ActivityEvent, countTroops, fail, type Handlers, pickWeighted, sample, scaledFor } from "./shared.ts";

const defs = new Map<string, EncounterDef>(ENCOUNTERS.map((def) => [def.id, def]));

export function maybeEncounter(game: GameCore, player: Player, event: ActivityEvent): void {
  if (event.type !== "bandit" && event.type !== "gather" && event.type !== "scout") return;
  const state = player.act.encounters;
  if (state.today >= encounter.perDay || state.pending.length >= encounter.maxPending) return;
  // Lần đầu chắc chắn gặp, vì chương hướng dẫn cần.
  const first = state.seen.length === 0;
  if (!first && game.random() >= encounter.chance) return;

  const infamy = game.infamyOf(player.id);
  const open = ENCOUNTERS.filter(
    ({ minMainHall, infamy: range, heroes }) =>
      player.buildings.main_hall >= minMainHall &&
      (!range || (infamy >= range[0] && infamy <= range[1])) &&
      (!heroes || heroes.some((id) => player.heroes[id])),
  );
  // Đi hết các chuyện hợp cảnh rồi mới lặp lại.
  let fresh = open.filter((def) => !state.seen.includes(def.id));
  if (fresh.length === 0) {
    state.seen = state.pending.map((entry) => entry.id);
    fresh = open.filter((def) => !state.seen.includes(def.id));
  }
  const [picked] = sample(game, fresh, 1);
  if (!picked) return;
  state.seen.push(picked.id);
  state.today++;
  state.pending.push({ uid: game.newId("e"), id: picked.id, expiresAt: game.now + encounter.expiresMs });
  game.touch(player.id, "encounters");
  game.notify(player.id, { code: "encounter_found", params: { id: picked.id } });
}

export function expireEncounters(game: GameCore, player: Player): void {
  const state = player.act.encounters;
  const kept = state.pending.filter((entry) => entry.expiresAt > game.now);
  if (kept.length === state.pending.length) return;
  state.pending = kept;
  game.touch(player.id, "encounters");
}

/** Một phần quân ở nhà bị thương. Không ai mất hẳn vì kỳ ngộ. */
function hurtTroops(game: GameCore, player: Player, share: number): number {
  const hurt: Troops = {};
  for (const id of TROOPS) {
    const count = Math.ceil((player.troops[id] ?? 0) * share);
    if (count > 0) hurt[id] = count;
  }
  const total = countTroops(hurt);
  if (total === 0) return 0;
  for (const id of TROOPS) {
    if (!hurt[id]) continue;
    player.troops[id] = player.troops[id]! - hurt[id];
    player.wounded[id] = (player.wounded[id] ?? 0) + hurt[id];
  }
  game.touch(player.id, "troops", "wounded", "power");
  return total;
}

export const encounterCommands: Handlers = {
  "encounter.choose"(game, player, { uid, choice: choiceId }) {
    const state = player.act.encounters;
    const entry = state.pending.find((other) => other.uid === uid) ?? fail("expired");
    if (entry.expiresAt <= game.now) fail("expired");
    const choice = defs.get(entry.id)?.choices.find((other) => other.id === choiceId) ?? fail("unknown");
    if (choice.cost) game.spend(player.id, choice.cost);
    state.pending = state.pending.filter((other) => other !== entry);
    game.touch(player.id, "encounters");

    const outcome = pickWeighted(game, choice.outcomes, (other) => other.weight);
    const lost = outcome.loseTroopsShare ? hurtTroops(game, player, outcome.loseTroopsShare) : 0;
    const reward = outcome.reward ? game.give(player.id, scaledFor(player, outcome.reward)) : {};
    game.track(player.id, "encounter", { encounter: entry.id, choice: choiceId });
    return { outcome: outcome.id, reward, lost };
  },
};
