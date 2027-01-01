/** Khối "Tín Vật": đang có bao nhiêu, hôm nay kiếm ở đâu, và lối sang Khách Điếm. Đặt được ở bảng nào cũng vừa. */
import { recruit } from "@smtb/config";
import { activity, me } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Button, full, Icon } from "../kit/index.tsx";
import { tokenText as text } from "../text-b.ts";
import { tokenWays } from "./token-ways.ts";

export function TokenGuide({ inn = true }: { /** Hiện nút sang Khách Điếm. */ inn?: boolean }) {
  const player = me.value;
  if (!player) return null;
  const have = player.items.token ?? 0;
  const open = player.buildings.main_hall >= recruit.minMainHall;
  return (
    <section class="b-tokens" data-testid="token-guide">
      <div class="row">
        <Icon name="jade" tone="var(--dong)" />
        <b class="grow">{text.have(full(have))}</b>
        {inn && open && (
          <Button icon="inn" onClick={() => (panel.value = { kind: "heroes", tab: "inn" })} testid="token-inn">
            {text.inn}
          </Button>
        )}
      </div>
      <p>{open ? text.about : text.locked(recruit.minMainHall)}</p>
      <ul>
        {tokenWays(player, activity.value).map((way) => (
          <li key={way.id}>
            <button type="button" onClick={() => (panel.value = way.panel)} data-testid={`token-${way.id}`}>
              <span class="grow">{way.text}</span>
              <b class="num">{way.count === null ? text.maybe : `+${way.count}`}</b>
              <Icon name="arrow" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
