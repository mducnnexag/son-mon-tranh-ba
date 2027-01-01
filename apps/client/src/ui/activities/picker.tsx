/** Chọn chủ tướng, phó tướng và số đệ tử. Dùng cho vượt ải, bí cảnh, áp tiêu và tập kết. */
import { useState } from "preact/hooks";
import { heroes as heroSpecs, TROOPS, troops as troopSpecs, unlocks, type HeroId, type Modifiers, type TroopId, type Troops } from "@smtb/config";
import { countTroops } from "@smtb/sim/shared";
import { branches, heroes as heroText, tierNames } from "@smtb/text";
import { me } from "../../state/game.ts";
import { Button, full, HeroPortrait, Icon, NumberSlider, TroopIcon } from "../kit/index.tsx";
import { common, force } from "../text-b.ts";
import { balancedTroops, counterTroops, mainBranch, mostTroops } from "../logic/force.ts";
import { oddsOf, ratio, type Side } from "./odds.ts";

export type Force = { heroes: HeroId[]; troops: Troops };

const VIRTUAL_1: TroopId[] = ["guard1", "swift1", "ranged1"];
const VIRTUAL_2: TroopId[] = ["guard2", "swift2", "ranged2"];

/** `virtual`: quân ảo của Bí Cảnh, chọn nhánh nào cũng được miễn không vượt cỡ đạo. `tier`: bậc của quân ảo. */
export function useForce(options: { virtual?: boolean; foe?: Side | null; extra?: Modifiers } = {}) {
  const player = me.value!;
  const max = player.armySize;
  const available: Troops = options.virtual
    ? Object.fromEntries((player.buildings.training >= unlocks.secondTier ? VIRTUAL_2 : VIRTUAL_1).map((t) => [t, max]))
    : player.troops;
  // Quân ảo thì hiệp khách đang ở ngoài vẫn góp mặt được.
  const free = player.heroes.filter((h) => options.virtual || !h.armyId).sort((a, b) => b.level - a.level);
  // Người giữ nhà không tự bị kéo đi, trừ khi không còn ai khác.
  const ready = free.filter((h) => options.virtual || h.id !== player.garrisonHero);
  const foeBranch = options.foe ? mainBranch(options.foe.troops) : null;
  const fill = () => (foeBranch ? counterTroops(available, max, foeBranch) : options.virtual ? balancedTroops(available, max) : mostTroops(available, max));
  const [value, setValue] = useState<Force>(() => ({
    // Người có tuyệt kỹ chủ động hợp làm chủ tướng khi đánh trận.
    heroes: (ready.length ? ready : free).slice().sort((a, b) => Number(!!heroSpecs[b.id].active) - Number(!!heroSpecs[a.id].active)).slice(0, 2).map((h) => h.id),
    troops: fill(),
  }));
  const count = countTroops(value.troops);
  const equipped = value.heroes.flatMap((id) => {
    const h = player.heroes.find((x) => x.id === id);
    return h ? [{ id, level: h.level, techniques: Object.values(h.slots) }] : [];
  });
  const power = options.foe ? ratio({ troops: value.troops, heroes: equipped, sect: player.sect, ...(options.extra && { extra: options.extra }) }, options.foe) : null;
  return { value, setValue, max, available, count, fill, free, all: player.heroes, virtual: !!options.virtual, foeBranch, power, ready: value.heroes.length > 0 && count > 0 };
}
export type ForceState = ReturnType<typeof useForce>;

export function ForcePicker({ state, min = 0 }: { state: ForceState; min?: number }) {
  const { value, setValue, max, available, count, fill, all, virtual, foeBranch, power } = state;
  const toggle = (id: HeroId) => {
    const at = value.heroes.indexOf(id);
    const heroes = at >= 0 ? value.heroes.filter((h) => h !== id) : [...value.heroes.slice(0, 1), id];
    setValue({ ...value, heroes });
  };
  const set = (troop: (typeof TROOPS)[number], n: number) => {
    const others = count - (value.troops[troop] ?? 0);
    setValue({ ...value, troops: { ...value.troops, [troop]: Math.max(0, Math.min(n, available[troop] ?? 0, max - others)) } });
  };
  const rows = TROOPS.filter((t) => (available[t] ?? 0) > 0);
  const odds = power === null ? null : oddsOf(power);

  return (
    <div class="stack b-force" data-testid="force-picker">
      <div class="b-force-heroes" role="group" aria-label={force.lead}>
        {all.map((h) => {
          const at = value.heroes.indexOf(h.id);
          const busy = !virtual && !!h.armyId;
          return (
            <button key={h.id} type="button" class="b-force-hero" aria-pressed={at >= 0} disabled={busy} onClick={() => toggle(h.id)} data-testid={`force-hero-${h.id}`}>
              <HeroPortrait hero={h.id} size={60} />
              <b>{heroText[h.id].name}</b>
              <small>{busy ? force.busy : common.level(h.level)}</small>
              {at >= 0 && <i class="b-force-role">{at === 0 ? force.lead : force.deputy}</i>}
            </button>
          );
        })}
      </div>
      {state.free.length === 0 && <p class="muted">{force.noHero}</p>}

      <div class="row">
        <b class="grow">
          {force.troops}{" "}
          <span class="num" data-short={count < min || undefined}>
            {full(count)}/{full(max)}
          </span>
        </b>
        <Button onClick={() => setValue({ ...value, troops: fill() })} testid="force-fill">
          {foeBranch ? force.counter : force.max}
        </Button>
        <Button kind="quiet" onClick={() => setValue({ ...value, troops: {} })}>
          {force.clear}
        </Button>
      </div>
      {rows.length === 0 && <p class="muted">{force.noTroops}</p>}
      {rows.map((t) => {
        const spec = troopSpecs[t];
        const label = `${branches[spec.branch].name} ${tierNames[spec.tier]}`;
        const have = available[t] ?? 0;
        return (
          <div key={t} class="b-force-row">
            <TroopIcon troop={t} size={30} />
            <div class="grow">
              <span class="row">
                <span class="grow">{label}</span>
                {!virtual && <small class="muted num">có {full(have)}</small>}
              </span>
              <NumberSlider value={value.troops[t] ?? 0} max={Math.min(have, max)} step={Math.max(1, Math.round(max / 200))} label={label} onChange={(n) => set(t, n)} testid={`force-${t}`} />
            </div>
          </div>
        );
      })}
      {odds && count > 0 && (
        <p class="b-odds" data-odds={odds} role="status">
          <Icon name={odds === "easy" ? "check" : odds === "even" ? "attack" : "warning"} /> {force.odds[odds]}
        </p>
      )}
    </div>
  );
}
