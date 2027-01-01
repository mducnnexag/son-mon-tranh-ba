import { signal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { text } from "../../i18n.ts";
import { guild, me, reports, resources } from "../../state/game.ts";
import { panel, pickingCell, placing, scene, selection, type Panel } from "../../state/ui.ts";
import { Icon, type IconName } from "../kit/index.tsx";
import { activityTasks, guildTasks, heroTasks, learnable, questTasks, unreadReports } from "../logic/tasks.ts";
import { recovery } from "../prefs.ts";
import { playSound } from "../sound.ts";

type Kind = Extract<Panel["kind"], "quests" | "activities" | "heroes" | "guild" | "bag" | "library" | "reports" | "ranking" | "settings">;
const main: { kind: Kind; label: string; icon: IconName; tone: string }[] = [
  { kind: "quests", label: "Nhiệm vụ", icon: "quest", tone: "var(--hoe)" },
  { kind: "activities", label: "Hoạt động", icon: "activity", tone: "var(--son)" },
  { kind: "heroes", label: "Hiệp khách", icon: "hero", tone: "var(--dong)" },
  { kind: "guild", label: "Bang hội", icon: "guild", tone: "var(--cham)" },
];
const extra: typeof main = [
  { kind: "bag", label: "Túi", icon: "bag", tone: "var(--hoe)" },
  { kind: "library", label: "Võ công", icon: "book", tone: "var(--cham)" },
  { kind: "reports", label: "Chiến báo", icon: "report", tone: "var(--son)" },
  { kind: "ranking", label: "Xếp hạng", icon: "ranking", tone: "var(--dong)" },
  { kind: "settings", label: "Cài đặt", icon: "settings", tone: "var(--neutral)" },
];
const words = { more: "Thêm", nav: "Điều hướng", waiting: (n: number) => `${n} việc đang chờ`, toMap: "Ra bản đồ giang hồ", toHome: "Về sơn môn" };

/** Ngăn "Thêm" trên điện thoại. */
const drawer = signal(false);
function toggleDrawer(): void {
  drawer.value = !drawer.value;
  // Thẻ mục tiêu nằm đúng chỗ ngăn mở ra. Đang chọn đất dời nhà thì giữ ô đã chọn.
  if (drawer.value && !pickingCell.value) selection.value = null;
}

function Item({ kind, label, icon, tone, count }: (typeof main)[number] & { count: number }) {
  return (
    <button
      type="button"
      aria-current={panel.value?.kind === kind ? "page" : undefined}
      onClick={() => {
        drawer.value = false;
        panel.value = panel.value?.kind === kind ? null : ({ kind } as Panel);
      }}
      data-testid={`nav-${kind}`}
    >
      <Icon name={icon} tone={tone} />
      <span>{label}</span>
      {count > 0 && (
        <i class="dot" aria-label={words.waiting(count)}>
          {count > 99 ? "99+" : count}
        </i>
      )}
    </button>
  );
}

export function Nav() {
  const player = me.value;
  const silver = resources.value?.silver ?? 0;
  useEffect(() => {
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest(".nav")) drawer.value = false;
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", away);
    };
  }, []);
  if (!player) return null;
  const counts: Record<Kind, number> = {
    quests: questTasks(player),
    activities: activityTasks(player),
    heroes: heroTasks(player),
    guild: guildTasks(guild.value, player.id),
    bag: 0,
    library: learnable(player, silver).length,
    reports: unreadReports(reports.value),
    ranking: 0,
    settings: recovery.value.saved ? 0 : 1,
  };
  const hidden = extra.reduce((sum, item) => sum + counts[item.kind], 0);
  const toMap = scene.value === "home";
  return (
    <nav class="nav" aria-label={words.nav}>
      <button
        type="button"
        class="swap"
        aria-label={toMap ? words.toMap : words.toHome}
        onClick={() => {
          playSound("open");
          selection.value = null;
          pickingCell.value = false;
          placing.value = null;
          panel.value = null;
          scene.value = toMap ? "map" : "home";
        }}
        data-testid="toggle-scene"
      >
        <Icon name={toMap ? "map" : "home"} />
        <span>{toMap ? text.scene.map : text.scene.home}</span>
      </button>
      {main.map((item) => (
        <Item key={item.kind} {...item} count={counts[item.kind]} />
      ))}
      <button type="button" class="more" aria-expanded={drawer.value} onClick={toggleDrawer} data-testid="nav-more">
        <Icon name="more" />
        <span>{words.more}</span>
        {hidden > 0 && <i class="dot">{hidden > 99 ? "99+" : hidden}</i>}
      </button>
      <div class="drawer" data-open={drawer.value || undefined}>
        {extra.map((item) => (
          <Item key={item.kind} {...item} count={counts[item.kind]} />
        ))}
      </div>
    </nav>
  );
}
