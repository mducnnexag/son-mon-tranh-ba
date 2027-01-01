import { BRANCHES } from "@smtb/config";
import type { IncomingView } from "@smtb/protocol";
import { branches, heroes as heroText } from "@smtb/text";
import { text } from "../../i18n.ts";
import { armies, clockRunning, me, status, strongholds } from "../../state/game.ts";
import { webglFailed } from "../../state/ui.ts";
import { compact, Countdown, full, HeroPortrait, Icon, TroopIcon } from "../kit/index.tsx";
import { goTo, myStronghold, placeOf } from "../land.ts";

const words = {
  stronghold: (who: string) => `${who} kéo quân tới sơn môn`,
  army: (who: string) => `${who} đang đuổi theo đạo quân của bạn`,
  rally: (who: string) => `${who} dẫn liên quân tới sơn môn`,
  ally: (who: string, whom: string) => `${who} kéo quân tới nhà ${whom}`,
  allyNote: "đồng bang cần giúp",
  more: (n: number) => `và ${n} đạo nữa`,
  underAttack: "Sơn môn đang bị đánh!",
};

/** Việc của mình trước, rồi mới tới đồng bang; trong mỗi nhóm thì ai tới trước xếp trước. */
const urgent = (list: readonly IncomingView[]): IncomingView[] =>
  [...list].sort((a, b) => Number(a.target.kind === "ally") - Number(b.target.kind === "ally") || a.arriveAt - b.arriveAt);

function describe({ target, fromName, rally }: IncomingView): string {
  if (target.kind === "ally") return words.ally(fromName, target.name);
  return rally ? words.rally(fromName) : words[target.kind](fromName);
}

/** Cái Bang nghe ngóng được ai dẫn quân và mang theo những gì. */
function Detail({ heroes, troops }: NonNullable<IncomingView["detail"]>) {
  return (
    <span class="alarm-detail" data-testid="incoming-detail">
      {heroes.map((h) => (
        <HeroPortrait key={h.id} hero={h.id} size={28} alt={`${heroText[h.id].name}, ${text.level(h.level).toLowerCase()}`} />
      ))}
      {heroes[0] && <small class="num">{text.level(heroes[0].level)}</small>}
      {BRANCHES.map((b) => {
        const n = (troops[`${b}1`] ?? 0) + (troops[`${b}2`] ?? 0);
        return n > 0 ? (
          <span key={b} class="cost" role="img" aria-label={`${branches[b].name}: ${full(n)}`}>
            <TroopIcon troop={troops[`${b}2`] ? `${b}2` : `${b}1`} size={18} /> {compact(n)}
          </span>
        ) : null;
      })}
    </span>
  );
}

/** Chuyện cần biết ngay: sắp bị đánh, mất kết nối, giờ tạm dừng. */
export function Alerts() {
  const player = me.value;
  const incoming = urgent(player?.incoming ?? []);
  const first = incoming[0];
  const sieged = !!myStronghold()?.underAttack;
  const ally = !sieged && first?.target.kind === "ally";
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
            data-ally={ally || undefined}
            onClick={() => {
              if (sieged || !first) return goTo(player, { kind: "stronghold", id: player.id });
              // Chưa thấy quân địch trong vùng nhìn thì tới chỗ bị nhắm.
              const army = { kind: "army", id: first.army } as const;
              if (armies.has(first.army)) return goTo(placeOf(army), army);
              if (first.target.kind === "ally") return goTo(strongholds.get(first.target.id) ?? player, { kind: "stronghold", id: first.target.id });
              goTo((first.target.kind === "army" && placeOf(first.target)) || player);
            }}
            data-testid="incoming"
          >
            <Icon name={ally ? "guild" : "warning"} />
            <span>
              {sieged ? words.underAttack : describe(first!)}
              {(ally || incoming.length > 1) && <small> {[ally && words.allyNote, incoming.length > 1 && words.more(incoming.length - 1)].filter(Boolean).join(", ")}</small>}
              {first?.detail && !sieged && <Detail {...first.detail} />}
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
