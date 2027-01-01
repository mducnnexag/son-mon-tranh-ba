import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { raid, RESOURCES, type ResourceId } from "@smtb/config";
import { resourceNames } from "@smtb/text";
import { text } from "../../i18n.ts";
import { me, resources, status, worldSeconds } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { compact, Crest, full, Icon, percent, ResourceIcon, splitWorldTime } from "../kit/index.tsx";
import { playSound } from "../sound.ts";

const words = {
  have: "Đang có",
  perHour: "Mỗi giờ",
  hidden: "Được giấu",
  storage: "Trần",
  none: "–",
  full: "đầy kho",
  note: `Mật Khố giấu kín phần “được giấu”. Phần còn lại, mỗi lần bị cướp mất tối đa ${percent(raid.share)}. Kho đầy thì mỏ nhà ngừng làm.`,
  silver: "Ngân lượng không tự sinh ra: tìm ở mỏ bạc, sơn tặc và nhà người khác.",
  profile: "Xem hồ sơ của bạn",
  power: "Lực chiến",
};

/** Tài nguyên đang được chạm xem chi tiết. */
const opened = signal<ResourceId | null>(null);

function WorldTime() {
  if (worldSeconds.value === null) return null;
  const { day, time } = splitWorldTime(worldSeconds.value);
  return (
    <span class="num">
      {text.worldDay(day)} · <time data-testid="world-time">{time}</time>
    </span>
  );
}

/** Sổ kho: cả bốn loại cùng lúc để so sánh, hàng vừa chạm được tô nền. */
function Ledger() {
  const player = me.value!;
  const have = resources.value!;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest(".ledger, .purse")) opened.value = null;
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", away);
    };
  }, []);
  return (
    <div ref={ref} class="ledger paper" role="status" data-testid="resource-detail">
      <table class="num">
        <thead>
          <tr>
            <th />
            <th>{words.have}</th>
            <th>{words.perHour}</th>
            <th>{words.hidden}</th>
            <th>{words.storage}</th>
          </tr>
        </thead>
        <tbody>
          {RESOURCES.map((r) => (
            <tr key={r} data-on={r === opened.value || undefined}>
              <th scope="row">
                <ResourceIcon resource={r} />
              </th>
              <td>{have[r] < 1_000_000 ? full(have[r]) : compact(have[r])}</td>
              <td>{player.perHour[r] ? `+${compact(player.perHour[r])}` : words.none}</td>
              <td>{compact(player.protected[r])}</td>
              <td data-full={(r !== "silver" && have[r] >= player.storage[r]) || undefined}>{r === "silver" ? words.none : compact(player.storage[r])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{opened.value === "silver" ? words.silver : words.note}</p>
    </div>
  );
}

function Purse() {
  const have = resources.value;
  const player = me.value;
  if (!have || !player) return null;
  return (
    <div class="purse">
      {RESOURCES.map((r) => (
        <button
          key={r}
          type="button"
          aria-expanded={opened.value === r}
          aria-label={`${resourceNames[r]}: ${full(have[r])}`}
          data-full={(r !== "silver" && have[r] >= player.storage[r]) || undefined}
          onClick={() => {
            playSound("tap");
            opened.value = opened.value === r ? null : r;
          }}
          data-testid={`res-${r}`}
        >
          <ResourceIcon resource={r} />
          <span class="num">{compact(have[r])}</span>
        </button>
      ))}
    </div>
  );
}

export function TopBar() {
  const player = me.value;
  if (!player) return null;
  return (
    <header class="top">
      <button type="button" class="who" aria-label={words.profile} onClick={() => (panel.value = { kind: "profile", player: player.id })} data-testid="open-profile">
        <Crest sect={player.sect} size={46} />
        <span>
          <b class="clip">{player.name}</b>
          <span class="power num">
            <Icon name="power" tone="var(--hoe)" label={words.power} /> {player.power < 1_000_000 ? full(player.power) : compact(player.power)}
          </span>
        </span>
      </button>
      <div class="when">
        <WorldTime />
        <span class="status" data-status={status.value} data-testid="status">
          {text.status[status.value]}
        </span>
      </div>
      <Purse />
      {opened.value && <Ledger />}
    </header>
  );
}
