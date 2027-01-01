/** Mã thông báo của máy chủ thành câu tiếng Việt. Thiếu hay lạ tham số nào thì câu vẫn đọc được. */
import { technique as techniqueRules } from "@smtb/config";
import type { Notice, NoticeCode } from "@smtb/protocol";
import { bossText, branches, buildings, heroes, techniques, troopNames } from "@smtb/text";
import type { IconName } from "../kit/icons.tsx";
import { notice as text } from "../text-b.ts";
import { encounterText, questInfo } from "./content.ts";

export type NoticeView = { text: string; icon: IconName; tone: "info" | "good" | "bad"; /** Tên âm thanh. */ sound: string };
type Params = NonNullable<Notice["params"]>;

const str = (p: Params, ...keys: string[]): string | undefined => {
  for (const k of keys) if (typeof p[k] === "string" && p[k] !== "") return p[k];
  return undefined;
};
const num = (p: Params, ...keys: string[]): number | undefined => {
  for (const k of keys) if (p[k] !== undefined && Number.isFinite(Number(p[k]))) return Number(p[k]);
  return undefined;
};
/** Tra tên theo mã, mã lạ thì bỏ qua. */
const named = (table: Record<string, string | { name: string }>, id: string | undefined): string | undefined => {
  const entry = id === undefined ? undefined : table[id];
  return typeof entry === "string" ? entry : entry?.name;
};
const who = (p: Params) => str(p, "name", "by") ?? text.someone;
/** Tổng sản vật đi kèm thông báo. */
const spoils = (reward: Notice["reward"]) => Object.values(reward?.res ?? {}).reduce((sum, n) => sum + n, 0) || undefined;

const views: Record<NoticeCode, (p: Params, reward: Notice["reward"]) => NoticeView> = {
  raided: (p) => ({ text: text.raided(who(p)), icon: "warning", tone: "bad", sound: "alarm" }),
  army_attacked: (p) => ({ text: text.armyAttacked(who(p)), icon: "warning", tone: "bad", sound: "alarm" }),
  raid_won: (p, reward) => ({ text: text.raidWon(str(p, "victim") ?? text.foe, spoils(reward)), icon: "attack", tone: "good", sound: "victory" }),
  build_done: (p) => ({ text: text.buildDone(named(buildings, str(p, "building")) ?? "Công trình", num(p, "level")), icon: "home", tone: "good", sound: "build" }),
  train_done: (p) => ({
    text: text.trainDone(num(p, "count"), named(troopNames, str(p, "troop")) ?? named(branches, str(p, "branch")) ?? "đệ tử"),
    icon: "troops",
    tone: "good",
    sound: "done",
  }),
  heal_done: (p) => ({ text: text.healDone(num(p, "count")), icon: "wounded", tone: "good", sound: "done" }),
  hero_joined: (p) => ({ text: `${text.heroJoined(named(heroes, str(p, "hero")) ?? "Một hiệp khách")}.`, icon: "hero", tone: "good", sound: "fanfare" }),
  hero_level: (p) => ({ text: text.heroLevel(named(heroes, str(p, "hero")) ?? "Hiệp khách", num(p, "level")), icon: "star", tone: "good", sound: "level" }),
  fragment_gained: (p) => {
    const name = named(techniques, str(p, "technique"));
    const have = num(p, "count");
    const full = name !== undefined && have !== undefined && have >= techniqueRules.fragmentsNeeded;
    return {
      text: full ? text.fragmentFull(name) : name ? text.fragment(name, have, techniqueRules.fragmentsNeeded) : "Nhặt được một tàn quyển.",
      icon: "fragment",
      tone: "good",
      sound: "reward",
    };
  },
  quest_done: (p) => {
    const id = str(p, "id");
    const name = id && questInfo(id).name;
    return { text: str(p, "kind") === "bounty" ? text.bountyDone(name, num(p, "count")) : text.questDone(name, num(p, "count")), icon: "quest", tone: "good", sound: "done" };
  },
  bounty_expired: (p) => {
    const id = str(p, "id");
    return { text: text.bountyExpired(id && questInfo(id).name), icon: "time", tone: "info", sound: "notice" };
  },
  encounter_found: (p) => {
    const id = str(p, "id");
    return { text: text.encounterFound(id && encounterText(id).title), icon: "activity", tone: "good", sound: "mystery" };
  },
  boss_soon: (p) => ({ text: text.bossSoon(num(p, "minutes")), icon: "infamy", tone: "info", sound: "drum" }),
  boss_here: (p) => ({ text: text.bossHere(num(p, "level") && bossText(num(p, "level")!).name), icon: "infamy", tone: "bad", sound: "drum" }),
  boss_down: (p) => ({ text: text.bossDown(num(p, "count")), icon: "infamy", tone: "good", sound: "victory" }),
  guild_joined: (p) => ({ text: text.guildJoined(str(p, "name"), str(p, "guild")), icon: "guild", tone: "good", sound: "done" }),
  guild_kicked: (p) => ({ text: text.guildKicked(str(p, "guild")), icon: "guild", tone: "bad", sound: "notice" }),
  guild_helped: (p) => ({ text: text.guildHelped(who(p)), icon: "guild", tone: "good", sound: "done" }),
  rally_started: (p) => ({ text: text.rallyStarted(who(p), str(p, "target")), icon: "rally", tone: "info", sound: "drum" }),
  rally_cancelled: () => ({ text: text.rallyCancelled, icon: "rally", tone: "info", sound: "notice" }),
  defense_wave: (p) => ({ text: num(p, "wave") === 0 ? text.defenseStarted(str(p, "host") ?? text.someone) : text.defenseWave(num(p, "wave")), icon: "shield", tone: "bad", sound: "drum" }),
  defense_end: (p) => ({ text: text.defenseEnd(num(p, "waves"), num(p, "points")), icon: "shield", tone: "good", sound: "victory" }),
  shield_lost: () => ({ text: text.shieldLost, icon: "shield", tone: "bad", sound: "notice" }),
  army_returned: (_, reward) => ({ text: text.armyReturned(spoils(reward)), icon: "back", tone: "good", sound: "done" }),
  army_lost: () => ({ text: text.armyLost, icon: "wounded", tone: "bad", sound: "defeat" }),
  target_gone: () => ({ text: text.targetGone, icon: "info", tone: "info", sound: "notice" }),
  wanted: (p) => {
    const name = str(p, "name");
    return { text: name ? text.wantedOther(name) : text.wanted, icon: "infamy", tone: "bad", sound: "alarm" };
  },
  server_message: (p) => ({ text: str(p, "text") ?? text.message, icon: "info", tone: "info", sound: "notice" }),
};

export const NOTICE_CODES = Object.keys(views) as NoticeCode[];

/** `null` khi máy chủ mới hơn trang và gửi mã chưa biết: im lặng còn hơn hiện câu vô nghĩa. */
export function noticeView(notice: Notice): NoticeView | null {
  return Object.hasOwn(views, notice.code) ? views[notice.code](notice.params ?? {}, notice.reward) : null;
}
