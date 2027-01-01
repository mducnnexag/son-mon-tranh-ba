/** Nhiệm vụ và hoạt động. Mỗi thành phần tự đọc `panel` nên chỉ cần đặt một lần ở gốc giao diện. */
import { useEffect } from "preact/hooks";
import { HEROES, type HeroId, type TechniqueId } from "@smtb/config";
import type { Notice } from "@smtb/protocol";
import { me, notices } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { toast } from "../kit/index.tsx";
import "./activities.css";
import { heroJoined, RewardFlash, StageHost, techniqueLearned } from "./celebrate.tsx";
import { ActivitiesPanel } from "./hub.tsx";
import { noticeView } from "./notice-text.ts";
import { QuestsPanel } from "./quests.tsx";
import { play } from "./sound.ts";
import { GuideRing } from "./tracker.tsx";

export { hotActivities } from "./hub.tsx";
export { claimable } from "./objective.ts";
export { QuestTracker } from "./tracker.tsx";

export function ActivityPanels() {
  const open = panel.value;
  if (open?.kind === "quests") return <QuestsPanel />;
  if (open?.kind === "activities") return <ActivitiesPanel tab={open.tab} />;
  return null;
}

function announce(notice: Notice): void {
  const hero = notice.params?.hero;
  if (notice.code === "hero_joined" && HEROES.includes(hero as HeroId)) return heroJoined(hero as HeroId);
  const view = noticeView(notice);
  if (!view) return;
  play(view.sound);
  // Thẻ nhiệm vụ trên màn hình đã sáng lên rồi, hiện thêm tin chỉ che mất nó.
  if (notice.code === "quest_done" && notice.params?.kind === "main" && !panel.value) return;
  toast(view.text, { icon: view.icon, tone: view.tone, ms: view.tone === "bad" ? 6_000 : 4_000 });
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
