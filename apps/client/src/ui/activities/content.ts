/**
 * Tra nội dung (nhiệm vụ, kỳ ngộ, ải, phúc duyên) theo mã. Mã lạ thì trả về chữ thay thế chứ không làm vỡ giao diện,
 * vì máy chủ có thể mới hơn trang đang mở.
 */
import {
  BOONS,
  BOUNTIES,
  CHAPTERS,
  DAILIES,
  ENCOUNTERS,
  FLOORS,
  scaledReward,
  STAGES,
  type BoonDef,
  type BountyDef,
  type DailyDef,
  type EncounterDef,
  type Objective,
  type QuestDef,
  type Reward,
  type SectId,
} from "@smtb/config";
import { boons, bounties, campaignChapters, chapters, dailies, encounters, floors, quests, stages } from "@smtb/text";

const byId = <T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> => new Map(items.map((item) => [item.id, item]));
/** Tra bảng chữ bằng mã nhận từ máy chủ, có thể không có. */
const look = <T>(table: Record<string, T>, id: string | undefined): T | undefined => (id !== undefined && Object.hasOwn(table, id) ? table[id] : undefined);

const mainQuests = byId<QuestDef>(CHAPTERS.flatMap((ch) => ch.quests));
const dailyDefs = byId<DailyDef>(DAILIES);
const bountyDefs = byId<BountyDef>(BOUNTIES);
const encounterDefs = byId<EncounterDef>(ENCOUNTERS);
const boonDefs = byId<BoonDef>(BOONS);

export type QuestInfo = { name: string; about: string; /** Người nhờ, chỉ có ở việc giang hồ. */ from?: string; objective: Objective | null; reward: Reward };

/** Thưởng của nhiệm vụ ngày và giang hồ tăng theo cấp Chính Điện, chính tuyến thì không. */
export function questInfo(id: string, mainHall = 1): QuestInfo {
  const main = mainQuests.get(id);
  const def = main ?? dailyDefs.get(id) ?? bountyDefs.get(id);
  const text: { title: string; about: string; from?: string } | undefined = look(quests, id) ?? look(dailies, id) ?? look(bounties, id);
  return {
    name: text?.title ?? "Việc trong sơn môn",
    about: text?.about ?? "",
    ...(text?.from && { from: text.from }),
    objective: def?.objective ?? null,
    reward: !def ? {} : main ? def.reward : scaledReward(def.reward, mainHall),
  };
}
export const bountyDef = (id: string): BountyDef | undefined => bountyDefs.get(id);
export const encounterDef = (id: string): EncounterDef | undefined => encounterDefs.get(id);
export const boonDef = (id: string): BoonDef | undefined => boonDefs.get(id);
export const chapterDef = (index: number) => CHAPTERS[index];

/** Lời dẫn mỗi chương có thêm một câu riêng cho từng môn phái. */
export function chapterText(index: number, sect: SectId): { name: string; intro: string; outro: string } {
  const text = look(chapters, CHAPTERS[index]?.id);
  return { name: text?.title ?? "Chuyện sơn môn", intro: text ? `${text.intro}\n${text.bySect[sect]}` : "", outro: text?.outro ?? "" };
}

export function encounterText(id: string): { title: string; story: string } {
  return look<{ title: string; story: string }>(encounters, id) ?? { title: "Chuyện lạ dọc đường", story: "" };
}
type Choices = Record<string, { label: string; outcomes: Record<string, string> }>;
const choiceText = (id: string, choice: string) => look((look(encounters, id)?.choices ?? {}) as Choices, choice);
export const choiceLabel = (id: string, choice: string): string => choiceText(id, choice)?.label ?? "Làm theo lòng mình";
export const outcomeText = (id: string, choice: string, outcome: string): string => look(choiceText(id, choice)?.outcomes ?? {}, outcome) ?? "";

export function stageText(index: number): { name: string; foe: string; line: string } {
  return look<{ name: string; foe: string; line: string }>(stages, STAGES[index]?.id) ?? { name: `Ải ${index + 1}`, foe: "Kẻ chặn đường", line: "" };
}
export function campaignChapter(chapter: number): { title: string; intro: string } {
  return campaignChapters[chapter] ?? { title: `Chặng ${chapter + 1}`, intro: "" };
}
export function floorText(floor: number): { name: string; foe: string } {
  return look<{ name: string; foe: string }>(floors, FLOORS[floor - 1]) ?? { name: `Tầng ${floor}`, foe: "Bóng lạ" };
}
export function boonText(id: string): { name: string; about: string } {
  return look<{ name: string; about: string }>(boons, id) ?? { name: "Phúc duyên lạ", about: "" };
}
