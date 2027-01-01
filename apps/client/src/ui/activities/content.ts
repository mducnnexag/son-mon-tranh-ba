/**
 * Tra nội dung (nhiệm vụ, kỳ ngộ, ải, phúc duyên) theo mã. Mã lạ thì trả về chữ thay thế chứ không làm vỡ giao diện,
 * vì máy chủ có thể mới hơn trang đang mở.
 */
import * as config from "@smtb/config";
import * as words from "@smtb/text";
import {
  BOUNTIES,
  campaign,
  CHAPTERS,
  DAILIES,
  ENCOUNTERS,
  scaledReward,
  type BoonDef,
  type BountyDef,
  type DailyDef,
  type EncounterDef,
  type Objective,
  type QuestDef,
  type Reward,
  type SectId,
  type StageDef,
} from "@smtb/config";

const c = config as unknown as Record<string, unknown>;
const w = words as unknown as Record<string, Record<string, unknown> | undefined>;
const list = <T>(name: string): T[] => (Array.isArray(c[name]) ? (c[name] as T[]) : []);
const byId = <T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> => new Map(items.map((item) => [item.id, item]));

const mainQuests = byId<QuestDef>(CHAPTERS.flatMap((ch) => ch.quests));
const dailies = byId<DailyDef>(DAILIES);
const bounties = byId<BountyDef>(BOUNTIES);
const encounters = byId<EncounterDef>(ENCOUNTERS);
export const stages = list<StageDef>("STAGES");
const boons = byId(list<BoonDef>("BOONS"));

const word = <T>(group: string, id: string): T | undefined => w[group]?.[id] as T | undefined;
type Titled = { title?: string; name?: string; about?: string };
const titled = (id: string, ...groups: string[]): { name?: string; about: string } => {
  for (const group of groups) {
    const text = word<Titled>(group, id);
    const name = text?.title ?? text?.name;
    if (name) return { name, about: text?.about ?? "" };
  }
  return { about: "" };
};

export type QuestInfo = { name: string; about: string; objective: Objective | null; reward: Reward };

/** Thưởng của nhiệm vụ ngày và giang hồ tăng theo cấp Chính Điện, chính tuyến thì không. */
export function questInfo(id: string, mainHall = 1): QuestInfo {
  const main = mainQuests.get(id);
  const def = main ?? dailies.get(id) ?? bounties.get(id);
  const text = titled(id, "quests", "dailies", "bounties");
  return {
    name: text.name ?? "Việc trong sơn môn",
    about: text.about,
    objective: def?.objective ?? null,
    reward: !def ? {} : main ? def.reward : scaledReward(def.reward, mainHall),
  };
}
export const bountyDef = (id: string): BountyDef | undefined => bounties.get(id);
export const encounterDef = (id: string): EncounterDef | undefined => encounters.get(id);
export const boonDef = (id: string): BoonDef | undefined => boons.get(id);
export const chapterDef = (index: number) => CHAPTERS[index];

/** Lời dẫn mỗi chương có thêm một câu riêng cho từng môn phái. */
export function chapterText(index: number, sect: SectId): { name: string; intro: string; outro: string } {
  const text = word<{ title?: string; intro?: string; bySect?: Partial<Record<SectId, string>>; outro?: string }>("chapters", CHAPTERS[index]?.id ?? "");
  return { name: text?.title ?? "Chuyện sơn môn", intro: [text?.intro, text?.bySect?.[sect]].filter(Boolean).join("\n"), outro: text?.outro ?? "" };
}

export type EncounterText = { title: string; story: string; choices: Record<string, string>; outcomes: Record<string, string> };
export function encounterText(id: string): EncounterText {
  const text = word<Partial<EncounterText>>("encounters", id);
  return { title: text?.title ?? "Chuyện lạ dọc đường", story: text?.story ?? "", choices: text?.choices ?? {}, outcomes: text?.outcomes ?? {} };
}

export function stageText(index: number): { name: string; about: string } {
  const text = titled(stages[index]?.id ?? "", "stages");
  return { name: text.name ?? `Ải ${index + 1}`, about: text.about };
}
export const campaignChapterName = (chapter: number): string => word<{ name: string }>("campaignChapters", String(chapter))?.name ?? `Chặng ${chapter + 1}`;
export const stageCount = (): number => stages.length || campaign.chapters * campaign.stagesPerChapter;

export function boonText(id: string): { name: string; about: string } {
  const text = titled(id, "boons");
  return { name: text.name ?? "Phúc duyên lạ", about: text.about };
}

/** Lời kết của một kỳ ngộ. Cùng một mã kết cục có thể xuất hiện ở nhiều lựa chọn nên tra theo cả hai. */
export function outcomeText(id: string, choice: string, outcome: string): string {
  const { outcomes } = encounterText(id);
  return outcomes[`${choice}.${outcome}`] ?? outcomes[outcome] ?? "";
}
