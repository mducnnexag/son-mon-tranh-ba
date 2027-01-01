/** Dải nhiệm vụ trên HUD và vòng chỉ dẫn. Đây là phần hướng dẫn người mới: lúc nào cũng nói rõ một việc nên làm. */
import { useEffect, useRef } from "preact/hooks";
import { daily as dailyRules, economy } from "@smtb/config";
import { buildings, describeObjective } from "@smtb/text";
import { armies as allArmies, armiesRev, me, resources, worldNow, worldSeconds } from "../../state/game.ts";
import { panel, scene, selection, type Panel } from "../../state/ui.ts";
import { duration, full, Icon, type IconName } from "../kit/index.tsx";
import { goTo, placeOf } from "../land.ts";
import { tracker as text } from "../text-b.ts";
import { claimChapter, claimQuest } from "./claim.ts";
import { chapterText, questInfo } from "./content.ts";
import { follow, openPanel } from "./go.ts";
import { destination, focusOf, freeNow, meanwhile, waitingFor, type Destination, type Search, type Waiting } from "./objective.ts";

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
  const chapter = `Hồi ${player.quests.chapter + 1} · ${chapterName}`;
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
  const go = () => {
    if (waiting?.kind === "army") goTo(placeOf({ kind: "army", id: waiting.id }), { kind: "army", id: waiting.id });
    else if (info.objective) follow(destination(info.objective, player));
    else openPanel({ kind: "quests" });
  };
  const label = info.objective ? describeObjective(info.objective, quest.goal) : info.name;
  const aside = waiting && !free ? meanwhile(player, resources.value ?? player.res) : null;

  return (
    <>
      <button type="button" class="b-tracker" onClick={go} aria-label={`${text.label}: ${label}`} data-testid="quest-tracker" data-state={waiting ? "waiting" : "doing"}>
        <Icon name={waiting ? waitIcon[waiting.kind] : "quest"} tone="var(--hoe)" />
        <span class="b-tracker-text">
          <small>{chapter}</small>
          <b>{label}</b>
          <span class="b-tracker-bar">
            <i style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
          </span>
          <small class="num">{waiting ? (free ? text.finishFree : waitText(waiting, left)) : `${full(quest.progress)}/${full(quest.goal)}${info.objective?.what === "bandit" ? ` · ${text.fullArmy}` : ""}`}</small>
        </span>
        <Icon name="arrow" />
      </button>
      {aside && (
        <button type="button" class="b-tracker-aside" onClick={() => openPanel({ kind: "building", building: aside })} data-testid="quest-meanwhile">
          <small>{text.meanwhile}</small>
          <b>{aside === "training" ? text.meanwhileTrain : text.meanwhileBuild(buildings[aside].name, player.buildings[aside] + 1)}</b>
          <Icon name="arrow" />
        </button>
      )}
    </>
  );
}

const waitText = (w: Waiting, left: number) => `${w.kind === "army" ? text.army[w.state] : text[w.kind]}${left > 0 ? ` · ${duration(left)}` : ""}`;

// ───────────── Vòng chỉ dẫn ─────────────

/** Trên bản đồ: thứ cần chạm, rồi nút cần bấm ở thẻ của nó. */
const MAP_STEP: Record<Search["find"], [selected: string, button: string]> = {
  bandit: ["bandit", "attack"],
  node: ["node", "gather"],
  stronghold: ["stronghold", "attack"],
  ally: ["stronghold", "reinforce"],
  army: ["army", "attack"],
  lair: ["cell", "ambush"],
  yard: ["cell", "trap"],
};

/** Nút nên bấm kế tiếp, theo `data-testid`. Thử lần lượt, cái nào đang hiện thì khoanh. */
export function nextButtons(to: Destination | "claim", open: Panel | null, selected: string | null, start = ["quest-tracker"]): string[] {
  if (to === "claim") return open ? ["close"] : start;
  if (to.go === "panel") {
    const want = to.panel;
    if (!open || open.kind !== want.kind) return start;
    if (open.kind === "building" && want.kind === "building") {
      if (open.building !== want.building) return start;
      // Công trình có việc riêng thì nút nâng cấp nằm ở thẻ bên cạnh, và ngược lại.
      return to.job ? ["train-start", "heal-start", "tab-job"] : ["build-finish", "build-start", "tab-upgrade"];
    }
    if (open.kind === "activities" && want.kind === "activities") return want.tab === "encounters" ? ["encounter-open"] : [];
    if (open.kind === "library") return ["track-*", "technique-*"];
    return [];
  }
  if (open?.kind === "army") return ["army-send"];
  if (open) return ["close"];
  const [wanted, button] = MAP_STEP[to.search.find];
  if (selected === wanted) return [`act-${button}`];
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
      const id = target?.dataset.testid;
      // Xong việc ở công trình thì mời đóng ngay. Đang đọc chiến báo, xem hồ sơ hay chọn quân thì chớ giục.
      const wait = id === "quest-tracker" ? 2_500 : id === "close" && panel.value?.kind !== "building" ? 10_000 : 700;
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
  let start: string[] | undefined;
  if (focus.kind === "do") {
    const { objective } = questInfo(focus.quest.id);
    if (!objective) return null;
    const waiting = waitingFor(objective, player, armies);
    if (waiting && !freeNow(waiting, worldNow())) {
      // Việc đang tự chạy thì chỉ sang việc làm được trong lúc chờ, không có thì để người chơi yên.
      const aside = meanwhile(player, resources.value ?? player.res);
      if (!aside) return null;
      to = { go: "panel", panel: { kind: "building", building: aside }, ...(aside === "training" && { job: true }) };
      start = ["quest-meanwhile"];
    } else to = destination(objective, player);
  }
  const selected = scene.value === "map" ? (selection.value?.kind ?? null) : null;
  for (const id of nextButtons(to, panel.value, selected, start)) {
    const match = id.endsWith("*") ? `[data-testid^="${id.slice(0, -1)}"]` : `[data-testid="${id}"]`;
    for (const el of document.querySelectorAll<HTMLElement>(match)) {
      if (el.offsetWidth === 0 || (el as HTMLButtonElement).disabled || el.ariaSelected === "true") continue;
      if (onTop(el)) return el;
      if (!el.closest(".sheet")) continue;
      // Nút cần bấm đang bị cuộn khuất trong bảng: kéo vào tầm mắt một lần, sau đó để người chơi tự cuộn.
      if (!revealed.has(el)) el.scrollIntoView({ block: "center" });
      revealed.add(el);
      return null;
    }
  }
  return null;
}

const revealed = new WeakSet<HTMLElement>();

/** Chỉ khoanh nút nào bấm vào giữa là trúng, không khoanh xuyên qua bảng đang che nó. */
function onTop(el: HTMLElement): boolean {
  const { left, top, width, height } = el.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  return !!hit && el.contains(hit);
}
