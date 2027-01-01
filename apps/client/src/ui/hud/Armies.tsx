import { text } from "../../i18n.ts";
import { me } from "../../state/game.ts";
import { selection } from "../../state/ui.ts";
import { Countdown, HeroPortrait, Icon, type IconName } from "../kit/index.tsx";
import { goTo, myArmies, placeOf, type MyArmy } from "../land.ts";
import { playSound } from "../sound.ts";
import type { ArmyState } from "@smtb/protocol";

const stateIcons: Record<ArmyState, IconName> = { march: "arrow", gather: "gather", fight: "attack", station: "guild", return: "back", ambush: "ambush", demolish: "hammer" };
const words = { list: "Đạo quân đang ở ngoài", count: (n: number, max: number) => `${n}/${max} đạo` };

/** Lúc đạo quân xong việc đang làm, nếu biết trước. */
const until = ({ state, own }: MyArmy): number | null => (state === "gather" ? own.gatherEndsAt : state === "march" || state === "return" ? own.arriveAt : null);

export function Armies() {
  const list = myArmies();
  const player = me.value;
  if (!list.length || !player) return null;
  const chosen = selection.value;
  return (
    <div class="armies" role="group" aria-label={`${words.list}, ${words.count(list.length, player.maxArmies)}`}>
      {list.map((army) => {
        const end = until(army);
        return (
          <button
            key={army.id}
            type="button"
            data-state={army.state}
            aria-pressed={chosen?.kind === "army" && chosen.id === army.id}
            aria-label={`${text.armyMode[army.mode]}: ${text.armyState[army.state]}`}
            onClick={() => {
              playSound("tap");
              const target = { kind: "army", id: army.id } as const;
              goTo(placeOf(target), target);
            }}
            data-testid={`army-${army.id}`}
          >
            {army.own.heroes[0] ? <HeroPortrait hero={army.own.heroes[0]} size={46} /> : <Icon name="troops" />}
            <em>
              <Icon name={stateIcons[army.state]} />
            </em>
            <span class="num">{end ? <Countdown until={end} /> : "···"}</span>
          </button>
        );
      })}
    </div>
  );
}
