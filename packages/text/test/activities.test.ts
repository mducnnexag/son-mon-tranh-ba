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
  type HeroId,
  heroes,
  type Modifiers,
  SECT_HEROES,
  SECTS,
  STAGES,
  TECHNIQUES,
  techniques,
  unlocks,
} from "@smtb/config";
import { BEARINGS } from "@smtb/protocol";
import { expect, test } from "vitest";
import * as text from "../src/index.ts";

/** Mọi chuỗi trong một cây dữ liệu. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
}

const everything = [
  text.sects,
  text.heroes,
  text.techniques,
  text.items,
  text.structureNames,
  text.bondNames,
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
  BEARINGS.map(text.convoyNear),
].flatMap(strings);

test("chữ nào cũng có nội dung, không thừa dấu cách, đúng chuẩn Unicode dựng sẵn", () => {
  expect(everything.length).toBeGreaterThan(900);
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

test("chương nào cũng có lời riêng cho tám phái, không câu nào dùng lại", () => {
  const lines = Object.values(text.chapters).flatMap((chapter) => {
    expect(Object.keys(chapter.bySect).sort()).toEqual([...SECTS].sort());
    return Object.values(chapter.bySect);
  });
  expect(new Set(lines).size).toBe(CHAPTERS.length * SECTS.length);
});

test("việc riêng của mỗi phái ở hồi 2 có tên và lời dặn riêng", () => {
  const own = CHAPTERS[1]!.quests.filter((quest) => quest.sect);
  expect(own.map(({ sect }) => sect).sort()).toEqual([...SECTS].sort());
  const said = own.map(({ id }) => text.quests[id as keyof typeof text.quests]);
  expect(new Set(said.map(({ title }) => title)).size).toBe(SECTS.length);
  expect(new Set(said.map(({ about }) => about)).size).toBe(SECTS.length);
});

test("hướng đoàn sơn tặc tới có tám câu khác nhau", () => {
  expect(new Set(BEARINGS.map(text.convoyNear)).size).toBe(8);
});

test("lời riêng của phái không nhắc như đã có mặt người chưa về ở chương đó", () => {
  // Cấp Chính Điện khi chương bắt đầu, rồi người đã về tính theo cấp ấy.
  let hall = 1;
  for (const { id, quests } of CHAPTERS) {
    for (const sect of SECTS) {
      const line = text.chapters[id].bySect[sect];
      SECT_HEROES[sect].forEach((hero, index) => {
        if (hall >= unlocks.heroes[index]! || !line.includes(text.heroes[hero].name)) return;
        // Người ở xa thì chỉ được gửi thư, nhắn về.
        expect(line, `${id} ${sect}`).toMatch(/nhắn về|gửi về|gửi thư/);
      });
    }
    for (const { objective } of quests) if (objective.kind === "reach" && objective.what === "building" && objective.building === "main_hall") hall = objective.level;
  }
});

/** Mọi con số trong tuyệt kỹ và bị động của một hiệp khách, viết như trong lời tả. */
function shownNumbers(id: HeroId): string[] {
  const { active, passive = {}, support = {} } = heroes[id];
  const plain = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  const percent = (n: number) => `${plain(Math.abs(n) * 100)}%`;
  const COUNTS = new Set(["detect", "extraTraps"]);
  const shown = Object.entries({ ...passive, ...support }).flatMap(([key, n]) => (key === "quietScout" ? [] : COUNTS.has(key) ? plain(n) : percent(n)));
  if (!active) return shown;
  if ("durationSec" in active) shown.push(`${active.durationSec} giây`);
  switch (active.kind) {
    case "guard":
      return [...shown, percent(active.home), percent(active.field)];
    case "sweep":
      return [...shown, `${plain(active.seconds)} giây`, `${active.radius} ô`];
    case "frontal":
      return [
        ...shown,
        `${plain(active.seconds)} giây`,
        active.maxTargets > 1 ? `${active.maxTargets} đạo` : "một đạo",
        ...(active.growth ? [percent(active.growth)] : []),
        ...(active.perLost || active.perSiege ? [`${plain(active.seconds + (active.perLost ?? active.perSiege ?? 0))} giây`] : []),
      ];
    case "lifesteal":
    case "reflect":
      return [...shown, percent(active.share)];
    case "renew":
      return [...shown, percent(active.share), `${active.radius} ô`];
    case "poison":
      return [...shown, `${Math.round(active.durationSec * active.perSec)} giây`];
    case "hinder":
      return [...shown, ...(active.weaken ? [percent(active.weaken)] : [])];
  }
}

test("số trong lời tả hiệp khách khớp với cấu hình", () => {
  for (const id of HEROES) for (const number of shownNumbers(id)) expect(text.heroes[id].effect, id).toContain(number);
});

test("số trong lời tả võ công khớp với cấu hình", () => {
  for (const id of TECHNIQUES) {
    for (const [key, n] of Object.entries(techniques[id].effect)) {
      if (key === "siegeHaste") continue;
      expect(text.techniques[id].effect, id).toContain(key === "warningDelay" ? `${n} giây` : `${Math.round(Math.abs(n) * 100)}%`);
    }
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
  expect(ENCOUNTERS.length).toBeGreaterThanOrEqual(30);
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
  expect(BOONS.length).toBeGreaterThanOrEqual(18);
  expect(text.escortCargo).toHaveLength(escort.tiers.length);
  expect(text.defenseWaves).toHaveLength(guildDefense.waves);
  expect(DEFENSE_MILESTONES.at(-1)!.points).toBe(100);
});
