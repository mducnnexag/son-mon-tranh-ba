/** Dải nhiệm vụ trên HUD và vòng chỉ dẫn. Đây là phần hướng dẫn người mới: lúc nào cũng nói rõ một việc nên làm. */
import { useEffect, useRef } from "preact/hooks";
import { daily as dailyRules, economy } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { countTroops } from "@smtb/sim/shared";
import { buildings, describeObjective, heroes, resourceNames } from "@smtb/text";
import { armies as allArmies, armiesRev, me, resources, worldNow, worldSeconds } from "../../state/game.ts";
import { panel, scene, selection, type Panel } from "../../state/ui.ts";
import { duration, full, Icon, run, toast, type IconName } from "../kit/index.tsx";
import { goTo, inSight, myStronghold, objectOf, placeOf } from "../land.ts";
import { tracker as text } from "../text-b.ts";
import { asideFor, asideTo, type Aside } from "../logic/aside.ts";
import { claimChapter, claimQuest } from "./claim.ts";
import { chapterText, questInfo } from "./content.ts";
import { follow, openPanel } from "./go.ts";
import { destination, focusOf, freeNow, healFirst, shouldHeal, tooThin, waitingFor, type Destination, type Focus, type Search, type Waiting } from "./objective.ts";

type Watch = Extract<Focus, { kind: "watch" }>;

const waitIcon: Record<Waiting["kind"], IconName> = { building: "home", training: "troops", healing: "wounded", raiders: "shield", army: "attack" };

/** Mọi đạo của mình đang ở ngoài, kể cả chim câu. */
const sentByMe = () => {
  void armiesRev.value;
  return [...allArmies.values()].flatMap((a) => (a.owner === me.value?.id ? [{ ...a, digs: (a.own?.target && objectOf(a.own.target, "node")?.resource) ?? null }] : []));
};

/** Mình, kèm chuyện nhà có đang bị đánh hay không. */
const myself = () => me.value && { ...me.value, besieged: !!myStronghold()?.underAttack };

async function recall(army: string): Promise<void> {
  if ((await run("army.recall", { army })) !== undefined) toast(text.recalled, { icon: "back", tone: "good" });
}

/** Chỗ sắp đánh. Toán cướp khuất khỏi vùng nhìn thì lấy cuối đường đi của đạo quân. */
function battleground({ army, target }: Watch): { x: number; y: number } {
  const [x, y] = army.path.at(-1)!;
  return placeOf(target) ?? { x, y };
}
/** Đang nhìn đúng chỗ sắp đánh, không có bảng nào che. */
const watching = (focus: Watch): boolean => inSight(battleground(focus));

export function QuestTracker() {
  const player = myself();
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
  if (focus.kind === "watch") {
    void worldSeconds.value;
    const { army } = focus;
    const left = Math.max(0, ((army.own?.arriveAt ?? 0) - worldNow()) / 1000);
    return (
      // Không chọn đạo quân: thẻ của nó che mất trận, mà nút lớn nhất trên đó lại là "Gọi về".
      <button type="button" class="b-tracker" onClick={() => goTo(battleground(focus))} data-testid="quest-tracker" data-state="watch">
        <Icon name="attack" tone="var(--son)" />
        <span class="b-tracker-text">
          <small>{chapter}</small>
          <b>{text.watch}</b>
          <small class="num">{army.state === "fight" ? text.watchNow : text.watchSoon(left > 0 ? duration(left) : "")}</small>
        </span>
        <Icon name="arrow" />
      </button>
    );
  }
  if (focus.kind === "recall") {
    const target = { kind: "army", id: focus.army.id } as const;
    return (
      <>
        <button type="button" class="b-tracker" onClick={() => goTo(placeOf(target), target)} data-testid="quest-tracker" data-state="recall">
          <Icon name="gather" tone="var(--hoe)" />
          <span class="b-tracker-text">
            <small>{chapter}</small>
            <b>{text.dugEnough(focus.quest.goal - focus.quest.progress)}</b>
            <small data-wrap>{text.dugHint}</small>
          </span>
          <Icon name="arrow" />
        </button>
        <button type="button" class="b-tracker-aside" onClick={() => void recall(target.id)} data-testid="quest-recall">
          <Icon name="back" />
          <b>{text.recall}</b>
        </button>
      </>
    );
  }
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
  const share = waiting?.end && "start" in waiting ? 1 - left / Math.max(1, (waiting.end - waiting.start) / 1000) : quest.progress / Math.max(1, quest.goal);
  const go = () => {
    if (waiting?.kind === "army") goTo(placeOf({ kind: "army", id: waiting.id }), { kind: "army", id: waiting.id });
    else if (info.objective) follow(destination(info.objective, player));
    else openPanel({ kind: "quests" });
  };
  const label = info.objective ? describeObjective(info.objective, quest.goal) : info.name;
  const have = resources.value ?? player.res;
  const to = info.objective && destination(info.objective, player);
  const atClinic = to?.go === "panel" && to.panel.kind === "building" && to.panel.building === "clinic";
  const heal = !atClinic && shouldHeal(player, have, armies);
  const thin = !waiting && !heal && !!info.objective && player.quests.chapter > 0 && tooThin(info.objective, player);
  const aside = thin || (waiting && !free && !heal) ? asideFor(player, have, armies, { now: worldNow(), thin, ...during(player, waiting) }) : null;
  const hint = info.objective?.what === "bandit" ? ` · ${text.fullArmy}` : info.objective && healFirst(info.objective, player) ? ` · ${text.healFirst(countTroops(player.wounded))}` : to?.go === "map" && (info.objective?.what === "techniques" || info.objective?.what === "foreign_techniques") ? ` · ${text.needPieces}` : "";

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
          <small class="num" data-wrap>{waiting ? (free ? text.finishFree : waitText(waiting, left)) : `${full(quest.progress)}/${full(quest.goal)}${hint}`}</small>
        </span>
        <Icon name="arrow" />
      </button>
      {heal && (
        <button type="button" class="b-tracker-aside" onClick={() => openPanel({ kind: "building", building: "clinic" })} data-testid="quest-heal">
          <small>{text.healNow}</small>
          <b>{text.healHurt(countTroops(player.wounded))}</b>
          <Icon name="arrow" />
        </button>
      )}
      {aside && (
        <button type="button" class="b-tracker-aside" onClick={() => follow(asideTo(aside))} data-testid="quest-meanwhile">
          <small>{thin ? text.thin : text.meanwhile}</small>
          <b>{asideText(aside, player)}</b>
          <Icon name="arrow" />
        </button>
      )}
    </>
  );
}

/** Đang chờ gì thì việc phụ nên tránh gì. Giặc đang kéo tới nhà thì đừng mời ai đem quân đi. */
const during = (player: Pick<PlayerView, "incoming"> & { besieged: boolean }, waiting: Waiting | null | undefined) => ({ stay: player.besieged || player.incoming.some((a) => a.target.kind === "stronghold"), drilling: waiting?.kind === "training", sent: waiting?.kind === "army" });

function asideText(aside: Aside, player: PlayerView): string {
  switch (aside.do) {
    case "build":
      return text.meanwhileBuild(buildings[aside.building].name, player.buildings[aside.building] + 1);
    case "train":
      return text.meanwhileTrain;
    case "hero":
      return text.meanwhileHero(heroes[aside.hero].name, aside.level);
    case "speed":
      return text.meanwhileSpeed(aside.on === "troops" ? null : buildings[aside.on].name);
    case "bandit":
      return text.meanwhileBandit;
    case "stage":
      return text.meanwhileStage(aside.index + 1);
    case "dungeon":
      return text.meanwhileDungeon(aside.going);
    case "arena":
      return text.meanwhileArena(aside.left);
    case "gather":
      return text.meanwhileGather(resourceNames[aside.resource].toLowerCase());
  }
}

const waitText = (w: Waiting, left: number) => `${w.kind === "army" ? text.army[w.state] : w.kind === "raiders" && w.atGate ? text.atGate : w.kind === "raiders" && !w.end ? text.raidersSoon : text[w.kind]}${left > 0 ? ` · ${duration(left)}` : ""}`;

// ───────────── Vòng chỉ dẫn ─────────────

/** Trên bản đồ: thứ cần chạm, rồi nút cần bấm ở thẻ của nó. */
const MAP_STEP: Record<Search["find"], [selected: string, button: string] | null> = {
  bandit: ["bandit", "attack"],
  node: ["node", "gather"],
  stronghold: ["stronghold", "attack"],
  ally: ["stronghold", "reinforce"],
  hermit: ["stronghold", "aid"],
  // Chỉ cần ở nhà, không có nút nào phải bấm.
  home: null,
  army: ["army", "attack"],
  lair: ["cell", "ambush"],
  yard: ["cell", "trap"],
};

/** Nút nên bấm kế tiếp, theo `data-testid`. Thử lần lượt, cái nào đang hiện thì khoanh. `tap`: chạm nút bắt đầu là xong. */
export function nextButtons(to: Destination | "tap", open: Panel | null, selected: string | null, start = ["quest-tracker"]): string[] {
  if (to === "tap") return open ? ["close"] : start;
  if (to.go === "panel") {
    const want = to.panel;
    if (!open || open.kind !== want.kind) return start;
    if (open.kind === "building" && want.kind === "building") {
      if (open.building !== want.building) return start;
      // Công trình có việc riêng thì nút nâng cấp nằm ở thẻ bên cạnh, và ngược lại.
      return to.job ? ["train-start", "heal-start", "tab-job"] : ["build-finish", "build-start", "tab-upgrade"];
    }
    if (open.kind === "activities" && want.kind === "activities") return want.tab === "encounters" ? ["encounter-open", "open-encounters"] : want.tab === "campaign" ? ["campaign-fight", "stage-*", "open-campaign"] : [];
    if (open.kind === "heroes") return ["feed-level"];
    if (open.kind === "library") return ["track-*", "technique-*"];
    return [];
  }
  if (open?.kind === "army") return ["army-send"];
  if (open) return ["close"];
  const step = MAP_STEP[to.search.find];
  if (!step) return [];
  const [wanted, button] = step;
  if (selected === wanted) return [`act-${"scout" in to.search ? "scout" : button}`];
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
      const guided = player?.quests.chapter === 0;
      const focus = guided ? focusOf(player, worldNow(), sentByMe()) : null;
      // Đang xem trận đầu thì chưa tính là ngừng tay: trận xong còn vài giây nhìn quân mình thắng rồi mới giục nhận thưởng.
      if (focus?.kind === "watch" && watching(focus)) lastTouch = performance.now() + 1_500;
      const target = guided ? find() : null;
      const id = target?.dataset.testid;
      // Xong việc ở công trình thì mời đóng ngay. Đang đọc chiến báo, xem hồ sơ hay chọn quân thì chớ giục, trừ khi sắp lỡ trận đầu.
      const wait = id === "quest-tracker" ? 2_500 : id === "close" && panel.value?.kind !== "building" ? (focus?.kind === "watch" ? 2_500 : 10_000) : 700;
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
  const player = myself()!;
  const armies = sentByMe();
  const focus = focusOf(player, worldNow(), armies);
  if (focus.kind === "none") return null;
  if (focus.kind === "watch" && watching(focus)) return null;
  let to: Destination | "tap" = "tap";
  let start: string[] | undefined = focus.kind === "recall" ? ["quest-recall"] : undefined;
  if (focus.kind === "do") {
    const { objective } = questInfo(focus.quest.id);
    if (!objective) return null;
    const waiting = waitingFor(objective, player, armies);
    if (waiting && !freeNow(waiting, worldNow())) {
      // Việc đang tự chạy thì chỉ sang việc làm được trong lúc chờ, không có thì để người chơi yên.
      const aside = asideFor(player, resources.value ?? player.res, armies, { now: worldNow(), ...during(player, waiting) });
      if (!aside) return null;
      to = asideTo(aside);
      start = ["quest-meanwhile"];
    } else to = destination(objective, player);
  }
  const selected = scene.value === "map" ? (selection.value?.kind ?? null) : null;
  for (const id of nextButtons(to, panel.value, selected, start)) {
    const match = id.endsWith("*") ? `[data-testid^="${id.slice(0, -1)}"]` : `[data-testid="${id}"]`;
    for (const el of document.querySelectorAll<HTMLElement>(match)) {
      if (el.offsetWidth === 0 || (el as HTMLButtonElement).disabled || el.ariaSelected === "true" || el.dataset.state === "done") continue;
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
