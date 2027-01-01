/** Nhiệm vụ và hoạt động. Mỗi thành phần tự đọc `panel` nên chỉ cần đặt một lần ở gốc giao diện. */
import { useEffect, useState } from "preact/hooks";
import { HEROES, type HeroId, type TechniqueId } from "@smtb/config";
import type { Notice } from "@smtb/protocol";
import { me, notices } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { run, toast } from "../kit/index.tsx";
import { goTo, inSight } from "../land.ts";
import { notice as text } from "../text-b.ts";
import "./activities.css";
import { heroJoined, RewardFlash, StageHost, techniqueLearned } from "./celebrate.tsx";
import { ActivitiesPanel } from "./hub.tsx";
import { alreadyShown, enqueue, showFor, type Waiting } from "./notice-queue.ts";
import { noticeView } from "./notice-text.ts";
import { QuestsPanel } from "./quests.tsx";
import { play } from "../../audio/index.ts";
import { GuideRing } from "./tracker.tsx";

export { hotActivities } from "./hub.tsx";
export { claimable } from "./objective.ts";
export { QuestTracker } from "./tracker.tsx";
export { TokenGuide } from "./token-guide.tsx";

export function ActivityPanels() {
  const open = panel.value;
  if (open?.kind === "quests") return <QuestsPanel />;
  if (open?.kind === "activities") return <ActivitiesPanel tab={open.tab} />;
  return null;
}

/** Cảm ơn người vừa chữa giúp bằng một chạm, qua kênh bang. */
function Thank({ name }: { name: string }) {
  const [sent, setSent] = useState(false);
  return (
    <button
      type="button"
      class="b-thank"
      disabled={sent}
      onClick={async () => {
        setSent(true);
        if ((await run("chat.send", { channel: "guild", text: text.thanks(name) })) === undefined) setSent(false);
      }}
      data-testid="notice-thank"
    >
      {sent ? text.thanked : text.thank}
    </button>
  );
}

/** Chuyện xảy ra ngoài màn hình thì mời chạm để bay tới xem. Đang nhìn thấy rồi thì thôi. */
function Look({ at }: { at: { x: number; y: number } }) {
  if (inSight(at)) return null;
  return (
    <button type="button" class="b-thank" onClick={() => goTo(at)} data-testid="notice-look">
      {text.look}
    </button>
  );
}

let queue: readonly Waiting[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function showNext(): void {
  const [next, ...rest] = queue;
  queue = rest;
  timer = undefined;
  if (!next) return;
  const ms = showFor(next, rest.length > 0);
  toast(next.view.text, { icon: next.view.icon, tone: next.view.tone, ms, ...(next.thank ? { body: <Thank name={next.thank} /> } : next.at && { body: <Look at={next.at} /> }) });
  timer = setTimeout(showNext, ms);
}

function announce(notice: Notice): void {
  const hero = notice.params?.hero;
  if ((notice.code === "hero_joined" || notice.code === "hero_recruited") && HEROES.includes(hero as HeroId)) return heroJoined(hero as HeroId, notice.code === "hero_recruited");
  const view = noticeView(notice);
  if (!view) return;
  play(view.sound);
  if (alreadyShown(notice, panel.value)) return;
  queue = enqueue(queue, notice);
  // Đợi một nhịp: việc xong thường kéo theo vài tin cùng lúc, gom lại rồi mới chọn tin đi trước.
  timer ??= setTimeout(showNext, 120);
}

/** Nghe `notices`, và giữ phần thưởng bay lên cùng vòng chỉ dẫn. Đặt một lần ở gốc giao diện. */
export function NoticeListener() {
  useEffect(() => notices.on(announce), []);
  useEffect(() => {
    // Máy chủ không báo riêng lúc tham ngộ xong, nên nhận ra từ danh sách võ công dài thêm.
    let known: readonly TechniqueId[] | null = null;
    return me.subscribe((player) => {
      const learned = player?.learned ?? null;
      if (known && learned && learned !== known) for (const id of learned) if (!known.includes(id)) techniqueLearned(id);
      known = learned;
    });
  }, []);
  return (
    <>
      <RewardFlash />
      <GuideRing />
      <StageHost />
    </>
  );
}
