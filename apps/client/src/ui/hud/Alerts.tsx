import { text } from "../../i18n.ts";
import { armies, clockRunning, me, status, strongholds } from "../../state/game.ts";
import { webglFailed } from "../../state/ui.ts";
import { Countdown, Icon } from "../kit/index.tsx";
import { goTo, placeOf } from "../land.ts";

const words = {
  stronghold: (who: string) => `${who} kéo quân tới sơn môn`,
  army: (who: string) => `${who} đang đuổi theo đạo quân của bạn`,
  rally: (who: string) => `${who} dẫn liên quân tới sơn môn`,
  more: (n: number) => `và ${n} đạo nữa`,
  underAttack: "Sơn môn đang bị đánh!",
  look: "Tới xem",
};

/** Chuyện cần biết ngay: sắp bị đánh, mất kết nối, giờ tạm dừng. */
export function Alerts() {
  const player = me.value;
  const incoming = [...(player?.incoming ?? [])].sort((a, b) => a.arriveAt - b.arriveAt);
  const first = incoming[0];
  const sieged = !!player && !!strongholds.get(player.id)?.underAttack;
  return (
    <div class="alerts">
      <div role="status">
        {webglFailed.value && <p class="banner">{text.noWebgl}</p>}
        {status.value === "reconnecting" && <p class="banner">{text.reconnecting}</p>}
        {status.value === "online" && !clockRunning.value && <p class="banner">{text.paused}</p>}
      </div>
      <div role="alert">
        {(first || sieged) && player && (
          <button
            type="button"
            class="alarm"
            onClick={() => {
              if (sieged || !first) return goTo(player, { kind: "stronghold", id: player.id });
              // Chưa thấy quân địch trong vùng nhìn thì tới chỗ bị nhắm.
              const army = { kind: "army", id: first.army } as const;
              if (armies.has(first.army)) goTo(placeOf(army), army);
              else goTo((first.target.kind === "army" && placeOf(first.target)) || player);
            }}
            data-testid="incoming"
          >
            <Icon name="warning" />
            <span>
              {sieged ? words.underAttack : first!.rally ? words.rally(first!.fromName) : words[first!.target.kind](first!.fromName)}
              {incoming.length > 1 && <small> {words.more(incoming.length - 1)}</small>}
            </span>
            {first && !sieged && (
              <b>
                <Countdown until={first.arriveAt} />
              </b>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
