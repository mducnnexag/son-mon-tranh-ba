import {
  BOONS,
  BOUNTIES,
  type BoonId,
  CHAPTERS,
  DAILIES,
  DEFENSE_MILESTONES,
  ENCOUNTERS,
  escort,
  FLOORS,
  goalOf,
  guildDefense,
  HEROES,
  type Modifiers,
  STAGES,
} from "@smtb/config";
import { expect, test } from "vitest";
import * as text from "../src/index.ts";

/** Mọi chuỗi trong một cây dữ liệu. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
}

const everything = [
  text.chapters,
  text.quests,
  text.dailies,
  text.bounties,
  text.encounters,
  text.campaignChapters,
  text.stages,
  text.floors,
  text.boons,
  text.contests,
  text.escortCargo,
  text.defenseWaves,
  text.arenaHabits,
  [text.arenaAbout, text.bossAbout, text.escortAbout, text.defenseAbout, text.dungeonIntro],
  [1, 2, 3, 4, 5].map(text.bossText),
].flatMap(strings);

test("chữ nào cũng có nội dung, không thừa dấu cách, đúng chuẩn Unicode dựng sẵn", () => {
  expect(everything.length).toBeGreaterThan(300);
  for (const line of everything) {
    expect(line.trim(), line).toBe(line);
    expect(line.length, line).toBeGreaterThan(1);
    expect(line.normalize("NFC"), line).toBe(line);
    expect(line, line).not.toMatch(/ {2}|\s[,.!?;:](?!\.)|undefined|NaN|\.\.\.|[“"][^”"]*$/);
  }
});

test("số phần trăm trong phúc duyên khớp với hiệu quả thật", () => {
  const numbers = (effect: Modifiers, heal = 0) => [...Object.values(effect), heal].filter((n) => n !== 0).map((n) => Math.round(Math.abs(n) * 100));
  for (const { id, effect, heal } of BOONS) {
    const shown = [...text.boons[id as BoonId].about.matchAll(/(\d+)%/g)].map((match) => Number(match[1]));
    expect(shown.sort((a, b) => a - b), id).toEqual(numbers(effect, heal).sort((a, b) => a - b));
  }
});

test("mô tả điều kiện đọc được cho mọi nhiệm vụ", () => {
  const objectives = [...CHAPTERS.flatMap((chapter) => chapter.quests), ...DAILIES, ...BOUNTIES].map((quest) => quest.objective);
  for (const objective of objectives) {
    const line = text.describeObjective(objective, goalOf(objective));
    expect(line).not.toMatch(/undefined|NaN|\[object/);
    expect(line.length).toBeGreaterThan(5);
  }
});

test("tên đối thủ tra được từ mã, kể cả tên lạ", () => {
  for (const id of [...STAGES.map((stage) => stage.id), ...FLOORS]) expect(text.foeName(id)).not.toBe(id);
  expect(text.foeName("Người p1")).toBe("Người p1");
});

test("nội dung đủ số lượng đã định", () => {
  expect(CHAPTERS).toHaveLength(8);
  for (const chapter of CHAPTERS) expect(chapter.quests.length).toBeGreaterThanOrEqual(5);
  expect(DAILIES.length).toBeGreaterThanOrEqual(15);
  expect(BOUNTIES.length).toBeGreaterThanOrEqual(18);
  expect(new Set(BOUNTIES.map((entry) => entry.rarity)).size).toBe(3);
  expect(ENCOUNTERS.length).toBeGreaterThanOrEqual(16);
  for (const def of ENCOUNTERS) {
    expect(def.choices.length, def.id).toBeGreaterThanOrEqual(2);
    expect(def.choices.length, def.id).toBeLessThanOrEqual(3);
    // Luôn có một lựa chọn không tốn gì, để chuyện không treo mãi khi người chơi cạn túi.
    expect(def.choices.some((choice) => !choice.cost), def.id).toBe(true);
  }
  expect(STAGES).toHaveLength(24);
  expect(STAGES.map((stage) => stage.minMainHall)).toEqual(STAGES.map((stage) => stage.minMainHall).sort((a, b) => a - b));
  for (const { enemy } of STAGES) if (enemy.hero) expect(HEROES).toContain(enemy.hero);
  expect(FLOORS).toHaveLength(12);
  expect(BOONS.length).toBeGreaterThanOrEqual(14);
  expect(text.escortCargo).toHaveLength(escort.tiers.length);
  expect(text.defenseWaves).toHaveLength(guildDefense.waves);
  expect(DEFENSE_MILESTONES.at(-1)!.points).toBe(100);
});
