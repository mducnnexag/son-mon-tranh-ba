/** Dải nhiệm vụ trên HUD và vòng chỉ dẫn. Đây là phần hướng dẫn người mới: lúc nào cũng nói rõ một việc nên làm. */
import { useEffect, useRef } from "preact/hooks";
import { daily as dailyRules, economy } from "@smtb/config";
import { describeObjective } from "@smtb/text";
import { armies as allArmies, armiesRev, me, worldNow, worldSeconds } from "../../state/game.ts";
import { panel, scene, selection, type Panel } from "../../state/ui.ts";
import { duration, full, Icon, type IconName } from "../kit/index.tsx";
import { quests as questText, tracker as text } from "../text-b.ts";
import { claimChapter, claimQuest } from "./claim.ts";
import { chapterText, questInfo } from "./content.ts";
import { follow, openPanel } from "./go.ts";
import { destination, focusOf, waitingFor, type Destination, type Waiting } from "./objective.ts";

const waitIcon: Record<Waiting["kind"], IconName> = { building: "home", training: "troops", healing: "wounded", army: "attack" };

/** Mọi đạo của mình đang ở ngoài, kể cả chim câu. */
const sentByMe = () => {
  void armiesRev.value;
  return [...allArmies.values()].filter((a) => a.owner === me.value?.id);
};

export function QuestTracker() {
  const player = me.value;
  if (!player) return null;
  const armies = sentByMe();
  const focus = focusOf(player, worldNow(), armies);

  if (focus.kind === "none") {
    return (
      <button type="button" class="b-tracker" onClick={() => openPanel({ kind: "quests" })} data-testid="quest-tracker">
        <Icon name="quest" tone="var(--hoe)" />
        <span class="b-tracker-text">
          <b>{text.daily(player.daily.points, dailyRules.chests.at(-1)!)}</b>
          <small>{text.dailyHint}</small>
        </span>
        <Icon name="arrow" />
      </button>
    );
  }

  const { name: chapterName } = chapterText(player.quests.chapter, player.sect);
  const chapter = `${questText.chapter(player.quests.chapter + 1)} · ${chapterName}`;
  if (focus.kind !== "do") {
    const title = focus.kind === "claim" ? questInfo(focus.quest.id).name : chapterName;
    return (
      <button
        type="button"
        class="b-tracker"
        data-ready
        onClick={() => void (focus.kind === "claim" ? claimQuest(focus.quest.id) : claimChapter())}
        data-testid="quest-tracker"
        data-state="ready"
      >
        <Icon name={focus.kind === "claim" ? "check" : "chest"} tone="var(--paper)" />
        <span class="b-tracker-text">
          <small>{title}</small>
          <b>{focus.kind === "claim" ? text.ready : text.chapterReady}</b>
        </span>
        <Icon name="arrow" />
      </button>
    );
  }

  const { quest } = focus;
  const info = questInfo(quest.id, player.buildings.main_hall);
  const waiting = info.objective && waitingFor(info.objective, player, armies);
  if (waiting) void worldSeconds.value;
  const left = waiting?.end ? Math.max(0, (waiting.end - worldNow()) / 1000) : 0;
  const free = waiting?.kind === "building" && left > 0 && left <= economy.freeFinishSec;
  const share = waiting?.end && waiting.kind !== "army" ? 1 - left / Math.max(1, (waiting.end - waiting.start) / 1000) : quest.progress / Math.max(1, quest.goal);
  const go = () => (info.objective ? follow(destination(info.objective, player)) : openPanel({ kind: "quests" }));

  return (
    <button type="button" class="b-tracker" onClick={go} aria-label={`${text.label}: ${info.objective ? describeObjective(info.objective, quest.goal) : info.name}`} data-testid="quest-tracker" data-state={waiting ? "waiting" : "doing"}>
      <Icon name={waiting ? waitIcon[waiting.kind] : "quest"} tone="var(--hoe)" />
      <span class="b-tracker-text">
        <small>{chapter}</small>
        <b>{info.objective ? describeObjective(info.objective, quest.goal) : info.name}</b>
        <span class="b-tracker-bar">
          <i style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
        </span>
        <small class="num">{waiting ? (free ? text.finishFree :  `${waiting.kind === "army" ? text.army[waiting.state] : text[waiting.kind]}${left > 0 ? ` · ${duration(left)}` : ""}`) : `${full(quest.progress)}/${full(quest.goal)}${info.objective?.what === "bandit" ? ` · ${text.fullArmy}` : ""}`}</small>
      </span>
      <Icon name="arrow" />
    </button>
  );
}

// ───────────── Vòng chỉ dẫn ─────────────

/** Nút nên bấm kế tiếp, theo `data-testid`. Thử lần lượt, cái nào đang hiện thì khoanh. */
export function nextButtons(to: Destination | "claim", open: Panel | null, selected: string | null): string[] {
  const start = ["quest-tracker"];
  if (to === "claim") return open ? ["close"] : start;
  if (to.go === "panel") {
    const want = to.panel;
    if (!open || open.kind !== want.kind) return start;
    if (open.kind === "building" && want.kind === "building") {
      if (open.building !== want.building) return start;
      return want.building === "training" ? ["train-start", "build-finish", "build-start"] : want.building === "clinic" ? ["heal-start"] : ["build-finish", "build-start"];
    }
    if (open.kind === "activities" && want.kind === "activities") return want.tab === "encounters" ? ["encounter-open"] : [];
    if (open.kind === "library") return ["track-*", "technique-*"];
    return [];
  }
  if (open?.kind === "army") return ["army-send"];
  if (open) return ["close"];
  const wanted = to.search.find === "ally" ? "stronghold" : to.search.find;
  if (selected === wanted) return [`act-${to.search.find === "node" ? "gather" : to.search.find === "ally" ? "reinforce" : "attack"}`];
  return start;
}

/** Vòng nhấp nháy quanh nút cần bấm. Chỉ hiện trong chương đầu, khi người chơi ngừng tay một lúc. */
export function GuideRing() {
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let lastTouch = performance.now();
    const touched = () => void (lastTouch = performance.now());
    window.addEventListener("pointerdown", touched, true);
    const timer = setInterval(() => {
      const el = ring.current;
      const player = me.value;
      if (!el) return;
      const target = player && player.quests.chapter === 0 ? find() : null;
      const wait = target?.dataset.testid === "quest-tracker" ? 2_500 : 700;
      if (!target || performance.now() - lastTouch < wait) {
        el.hidden = true;
        return;
      }
      const box = target.getBoundingClientRect();
      el.hidden = false;
      // Nút rộng bằng màn hình thì thu vòng vào cho khỏi bị mép cắt mất.
      const left = Math.max(box.left, 9);
      el.style.transform = `translate(${left}px, ${box.top}px)`;
      el.style.width = `${Math.min(box.right, innerWidth - 9) - left}px`;
      el.style.height = `${box.height}px`;
    }, 200);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", touched, true);
    };
  }, []);
  return <div ref={ring} class="b-ring" hidden aria-hidden="true" data-testid="guide-ring" />;
}

function find(): HTMLElement | null {
  // Đang có hộp thoại che màn hình thì thôi chỉ.
  if (document.querySelector(".dialog-back, .b-battle")) return null;
  const player = me.value!;
  const armies = sentByMe();
  const focus = focusOf(player, worldNow(), armies);
  if (focus.kind === "none") return null;
  let to: Destination | "claim" = "claim";
  if (focus.kind === "do") {
    const { objective } = questInfo(focus.quest.id);
    // Việc đang tự chạy thì để người chơi yên, trừ lúc hoàn tất miễn phí được.
    const waiting = objective && waitingFor(objective, player, armies);
    if (!objective || (waiting && (waiting.kind !== "building" || waiting.end - worldNow() > economy.freeFinishSec * 1000))) return null;
    to = destination(objective, player);
  }
  const selected = scene.value === "map" ? (selection.value?.kind ?? null) : null;
  for (const id of nextButtons(to, panel.value, selected)) {
    const match = id.endsWith("*") ? `[data-testid^="${id.slice(0, -1)}"]` : `[data-testid="${id}"]`;
    for (const el of document.querySelectorAll<HTMLElement>(match)) {
      if (el.offsetWidth > 0 && !(el as HTMLButtonElement).disabled) return el;
    }
  }
  return null;
}
