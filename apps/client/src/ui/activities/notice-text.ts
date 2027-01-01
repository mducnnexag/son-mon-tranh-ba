/** Mã thông báo của máy chủ thành câu tiếng Việt. Thiếu hay lạ tham số nào thì câu vẫn đọc được. */
import type { SoundName } from "../../audio/index.ts";
import { technique as techniqueRules } from "@smtb/config";
import type { Notice, NoticeCode } from "@smtb/protocol";
import { bossText, branches, buildings, convoyNear, heroes, techniques, troopNames } from "@smtb/text";
import type { IconName } from "../kit/icons.tsx";
import { notice as text } from "../text-b.ts";
import { encounterText, questInfo } from "./content.ts";

export type NoticeView = { text: string; icon: IconName; tone: "info" | "good" | "bad"; sound: SoundName };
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
  raided: (p) => ({ text: text.raided(who(p)), icon: "warning", tone: "bad", sound: "alert" }),
  army_attacked: (p) => ({ text: text.armyAttacked(who(p)), icon: "warning", tone: "bad", sound: "alert" }),
  scouted: (p) => ({ text: text.scouted(who(p)), icon: "scout", tone: "bad", sound: "alert" }),
  raid_won: (p, reward) => ({ text: text.raidWon(str(p, "victim") ?? text.foe, spoils(reward)), icon: "attack", tone: "good", sound: "win" }),
  build_done: (p) => ({ text: text.buildDone(named(buildings, str(p, "building")) ?? "Công trình", num(p, "level")), icon: "home", tone: "good", sound: "build_done" }),
  train_done: (p) => ({
    text: text.trainDone(num(p, "count"), named(troopNames, str(p, "troop")) ?? named(branches, str(p, "branch")) ?? "đệ tử"),
    icon: "troops",
    tone: "good",
    sound: "build_done",
  }),
  heal_done: (p) => ({ text: text.healDone(num(p, "count")), icon: "wounded", tone: "good", sound: "build_done" }),
  hero_joined: (p) => ({ text: `${text.heroJoined(named(heroes, str(p, "hero")) ?? "Một hiệp khách")}.`, icon: "hero", tone: "good", sound: "fanfare" }),
  hero_recruited: (p) => ({ text: `${text.heroRecruited(named(heroes, str(p, "hero")) ?? "Một hiệp khách")}.`, icon: "hero", tone: "good", sound: "fanfare" }),
  hero_level: (p) => ({ text: text.heroLevel(named(heroes, str(p, "hero")) ?? "Hiệp khách", num(p, "level")), icon: "star", tone: "good", sound: "reward" }),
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
    return { text: str(p, "kind") === "bounty" ? text.bountyDone(name, num(p, "count")) : text.questDone(name, num(p, "count")), icon: "quest", tone: "good", sound: "build_done" };
  },
  bounty_expired: (p) => {
    const id = str(p, "id");
    return { text: text.bountyExpired(id && questInfo(id).name), icon: "time", tone: "info", sound: "chat" };
  },
  encounter_found: (p) => {
    const id = str(p, "id");
    return { text: text.encounterFound(id && encounterText(id).title), icon: "activity", tone: "good", sound: "encounter" };
  },
  boss_soon: (p) => ({ text: text.bossSoon(num(p, "minutes")), icon: "infamy", tone: "info", sound: "march" }),
  boss_here: (p) => ({ text: text.bossHere(num(p, "level") && bossText(num(p, "level")!).name), icon: "infamy", tone: "bad", sound: "march" }),
  boss_down: (p) => ({ text: text.bossDown(num(p, "count")), icon: "infamy", tone: "good", sound: "win" }),
  guild_joined: (p) => ({ text: text.guildJoined(str(p, "name"), str(p, "guild")), icon: "guild", tone: "good", sound: "build_done" }),
  guild_role: (p) => ({ text: text.guildRole(str(p, "role") ?? "member"), icon: "guild", tone: str(p, "role") === "member" ? "info" : "good", sound: "build_done" }),
  guild_kicked: (p) => ({ text: text.guildKicked(str(p, "guild")), icon: "guild", tone: "bad", sound: "chat" }),
  guild_helped: (p) => ({ text: text.guildHelped(who(p)), icon: "guild", tone: "good", sound: "build_done" }),
  rally_started: (p) => ({ text: text.rallyStarted(who(p), str(p, "target")), icon: "rally", tone: "info", sound: "march" }),
  rally_cancelled: () => ({ text: text.rallyCancelled, icon: "rally", tone: "info", sound: "chat" }),
  defense_wave: (p) => ({ text: num(p, "wave") === 0 ? text.defenseStarted(str(p, "host") ?? text.someone) : text.defenseWave(num(p, "wave")), icon: "shield", tone: "bad", sound: "march" }),
  defense_end: (p) => ({ text: text.defenseEnd(num(p, "waves"), num(p, "points")), icon: "shield", tone: "good", sound: "win" }),
  shield_lost: () => ({ text: text.shieldLost, icon: "shield", tone: "bad", sound: "chat" }),
  ambushed: (p) => ({ text: text.ambushed(who(p)), icon: "warning", tone: "bad", sound: "alert" }),
  ambush_sprung: (p) => ({ text: text.ambushSprung(str(p, "victim", "name") ?? text.foe), icon: "attack", tone: "good", sound: "clash" }),
  trap_hit: (p) => ({ text: text.trapHit(who(p), num(p, "lost", "count")), icon: "warning", tone: "bad", sound: "alert" }),
  trap_sprung: (p) => ({ text: text.trapSprung(str(p, "victim", "name") ?? text.someone, num(p, "lost", "count")), icon: "check", tone: "good", sound: "reward" }),
  trap_lost: (p) => ({ text: text.trapLost(who(p)), icon: "warning", tone: "bad", sound: "alert" }),
  tower_attacked: (p) => ({ text: text.towerAttacked(who(p)), icon: "warning", tone: "bad", sound: "alert" }),
  tower_down: (p) => ({ text: text.towerDown(str(p, "by", "name")), icon: "gate", tone: "bad", sound: "loss" }),
  convoy_near: (p) => ({ text: convoyNear(str(p, "from")), icon: "ambush", tone: "good", sound: "march" }),
  aided: (p) => ({ text: text.aided(who(p), num(p, "count")), icon: "wounded", tone: "good", sound: "reward" }),
  army_returned: (_, reward) => ({ text: text.armyReturned(spoils(reward)), icon: "back", tone: "good", sound: "build_done" }),
  army_lost: (p) => ({ text: p?.boss ? text.armyStunned : text.armyLost, icon: "wounded", tone: "bad", sound: "loss" }),
  target_gone: () => ({ text: text.targetGone, icon: "info", tone: "info", sound: "chat" }),
  wanted: (p) => {
    const name = str(p, "name");
    return { text: name ? text.wantedOther(name) : text.wanted, icon: "infamy", tone: "bad", sound: "alert" };
  },
  server_message: (p) => ({ text: str(p, "text") ?? text.message, icon: "info", tone: "info", sound: "chat" }),
};

export const NOTICE_CODES = Object.keys(views) as NoticeCode[];

/** `null` khi máy chủ mới hơn trang và gửi mã chưa biết: im lặng còn hơn hiện câu vô nghĩa. */
export function noticeView(notice: Notice): NoticeView | null {
  if (!Object.hasOwn(views, notice.code)) return null;
  const view = views[notice.code](notice.params ?? {}, notice.reward);
  // Câu có thể mở đầu bằng tên lấy từ tham số, hoặc chữ thay thế khi thiếu tên.
  return { ...view, text: view.text.charAt(0).toUpperCase() + view.text.slice(1) };
}
