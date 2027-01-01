import { signal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { combat, raid } from "@smtb/config";
import { me, worldNow, worldSeconds } from "../../state/game.ts";
import { Countdown, Icon, percent, type IconName } from "../kit/index.tsx";

type Id = "shield" | "wanted" | "infamy" | "morale";
const words: Record<Id, { name: string; about: string }> = {
  shield: { name: "Khiên", about: "Không ai đánh được sơn môn của bạn. Khiên mất ngay nếu bạn đi đánh người khác." },
  wanted: {
    name: "Truy nã",
    about: `Ác danh từ ${raid.wantedAt} trở lên: ai cũng thấy chỗ bạn ở, và người cướp được bạn hưởng thêm ${percent(raid.wantedLootBonus)}. Ác danh tự giảm ${raid.infamyDecayPerHour} mỗi giờ.`,
  },
  infamy: { name: "Ác danh", about: `Tăng khi cướp người yếu hơn, tự giảm ${raid.infamyDecayPerHour} mỗi giờ. Tới ${raid.wantedAt} thì bị truy nã.` },
  morale: { name: "Nhuệ khí", about: `Vừa thắng trận: trận kế tiếp đánh mạnh hơn ${percent(combat.hoaSonMorale)}.` },
};
const opened = signal<Id | null>(null);

/** Khiên, ác danh, truy nã, nhuệ khí. Chỉ hiện khi đang có; chạm để đọc giải thích. */
export function States() {
  void worldSeconds.value;
  const player = me.value;
  useEffect(() => {
    const away = (e: PointerEvent) => !(e.target as Element).closest(".states") && (opened.value = null);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, []);
  if (!player) return null;
  const now = worldNow();
  const list: { id: Id; icon: IconName; until?: number; value?: number }[] = [];
  if (player.shieldUntil > now) list.push({ id: "shield", icon: "shield", until: player.shieldUntil });
  if (player.infamy >= raid.wantedAt) list.push({ id: "wanted", icon: "infamy", value: player.infamy });
  else if (player.infamy > 0) list.push({ id: "infamy", icon: "infamy", value: player.infamy });
  if (player.moraleUntil > now) list.push({ id: "morale", icon: "morale", until: player.moraleUntil });
  if (!list.length) return null;
  return (
    <div class="states">
      {list.map(({ id, icon, until, value }) => (
        <button
          key={id}
          type="button"
          data-state={id}
          aria-expanded={opened.value === id}
          onClick={() => (opened.value = opened.value === id ? null : id)}
          data-testid={`state-${id}`}
        >
          <Icon name={icon} />
          <span class="sr">{words[id].name}</span>
          {until ? <Countdown until={until} /> : <span class="num">{value}</span>}
        </button>
      ))}
      {opened.value && (
        <p class="paper">
          <b>{words[opened.value].name}.</b> {words[opened.value].about}
        </p>
      )}
    </div>
  );
}
