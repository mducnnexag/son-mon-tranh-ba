import { expect, test, vi } from "vitest";
import { BOUNTIES, CHAPTERS, DAILIES, type Objective } from "@smtb/config";
import type { MapObject, StrongholdView } from "@smtb/protocol";
import { describeObjective } from "@smtb/text";
import { placeHero } from "../src/ui/activities/arena.tsx";
import { shareAt } from "../src/ui/activities/stage/script.ts";
import { stanceEdge } from "../src/ui/activities/stance.tsx";
import { claimable, destination, findTarget, focusOf, meanwhile, waitingFor } from "../src/ui/activities/objective.ts";
import { nextButtons } from "../src/ui/activities/tracker.tsx";
import { countUnread } from "../src/ui/social/chat.tsx";

// Bộ khung giao diện hỏi bề rộng màn hình ngay khi nạp, mà ở đây không có trình duyệt.
vi.hoisted(() => vi.stubGlobal("matchMedia", () => ({ matches: false })));

const NOW = 1_000_000;
const buildings = { main_hall: 1, farm: 1, lumber: 1, mine: 1, training: 1, clinic: 1, library: 1, wall: 1 };
const base = {
  buildings,
  builds: [],
  training: null,
  healing: null,
  tracking: null,
  sect: "thieu_lam" as const,
  fragments: {},
  guildId: null,
  encounters: [],
  maxArmies: 1,
  quests: { chapter: 0, main: [], chapterClaimable: false },
};
type Me = Parameters<typeof focusOf>[0];
const player = (more: object = {}) => ({ ...base, ...more }) as Me;
const grown = player({ buildings: Object.fromEntries(Object.keys(buildings).map((b) => [b, 10])), guildId: "g1", tracking: "lien_phong_kiem" });

const everyObjective: Objective[] = [...CHAPTERS.flatMap((c) => c.quests), ...DAILIES, ...BOUNTIES].map((q) => q.objective);

test("mọi nhiệm vụ đều có câu việc cần làm và một nơi để tới, lúc mới chơi lẫn lúc đã lớn", () => {
  expect(everyObjective.length).toBeGreaterThan(50);
  for (const o of everyObjective) {
    expect(describeObjective(o, 5)).not.toMatch(/undefined|NaN/);
    for (const me of [player(), grown]) expect(["panel", "map"]).toContain(destination(o, me).go);
  }
});

test("nhiệm vụ đầu tiên là nâng Chính Điện và vòng chỉ dẫn đi đúng từng nút", () => {
  const first = CHAPTERS[0]!.quests[0]!;
  const to = destination(first.objective, player());
  expect(to).toEqual({ go: "panel", panel: { kind: "building", building: "main_hall" } });
  expect(nextButtons(to, null, null)).toEqual(["quest-tracker"]);
  expect(nextButtons(to, { kind: "building", building: "main_hall" }, null)).toContain("build-start");
  expect(nextButtons("claim", { kind: "building", building: "main_hall" }, null)).toEqual(["close"]);
  expect(nextButtons("claim", null, null)).toEqual(["quest-tracker"]);
});

test("công trình có hai thẻ thì vòng chỉ đúng thẻ trước khi chỉ nút", () => {
  const clinic = { kind: "building", building: "clinic" } as const;
  const upgrade = destination({ kind: "reach", what: "building", building: "clinic", level: 2 }, player({ buildings: { ...player().buildings, main_hall: 2, clinic: 1 } }));
  expect(nextButtons(upgrade, clinic, null)).toEqual(["build-finish", "build-start", "tab-upgrade"]);
  expect(nextButtons(destination({ kind: "count", what: "heal", count: 1 }, player()), clinic, null)).toEqual(["train-start", "heal-start", "tab-job"]);
});

test("công trình chạm trần Chính Điện thì dẫn tới Chính Điện trước", () => {
  const farm3: Objective = { kind: "reach", what: "building", building: "farm", level: 3 };
  const at = (main_hall: number, farm: number) => destination(farm3, player({ buildings: { ...buildings, main_hall, farm } }));
  expect(at(2, 2)).toMatchObject({ panel: { building: "main_hall" } });
  expect(at(3, 2)).toMatchObject({ panel: { building: "farm" } });
});

test("hoạt động chưa mở thì dẫn tới Chính Điện, mở rồi thì tới đúng trang", () => {
  const arena: Objective = { kind: "count", what: "arena", count: 2 };
  expect(destination(arena, player())).toMatchObject({ panel: { kind: "building", building: "main_hall" } });
  expect(destination(arena, grown)).toMatchObject({ panel: { kind: "activities", tab: "arena" } });
});

test("chưa gặp kỳ ngộ nào thì dẫn đi đánh sơn tặc để gặp", () => {
  const o: Objective = { kind: "count", what: "encounter", count: 1 };
  expect(destination(o, player())).toMatchObject({ go: "map", search: { find: "bandit" } });
  expect(destination(o, player({ encounters: [{ uid: "u", id: "e", expiresAt: 0 }] }))).toMatchObject({ panel: { tab: "encounters" } });
});

const bandit = (id: string, x: number, level: number, fighting = false): MapObject => ({ id, kind: "bandit", level, x, y: 0, fighting });
const seeker = { id: "me", x: 0, y: 0, power: 1_000, armySize: 400, troops: { guard1: 400 } };
const world = (objects: MapObject[], strongholds: Partial<StrongholdView>[] = []) => ({ objects, strongholds: strongholds as StrongholdView[], armies: [], guildTag: "TLM", now: NOW });

test("sơn tặc: chọn toán gần và vừa sức, bỏ qua toán đang bị đánh", () => {
  const find = (objects: MapObject[], minLevel = 1) => findTarget({ find: "bandit", minLevel }, seeker, world(objects))?.target;
  expect(find([bandit("xa", 30, 1), bandit("gan", 5, 1)])).toEqual({ kind: "bandit", id: "gan" });
  expect(find([bandit("manh", 3, 10), bandit("vua", 20, 1)])).toEqual({ kind: "bandit", id: "vua" });
  expect(find([bandit("ban", 3, 1, true), bandit("ranh", 20, 1)])).toEqual({ kind: "bandit", id: "ranh" });
  expect(find([bandit("yeu", 3, 1), bandit("du", 20, 3)], 3)).toEqual({ kind: "bandit", id: "du" });
  expect(find([])).toBeUndefined();
});

test("mỏ: đúng loại tài nguyên và chưa có ai đứng", () => {
  const node = (id: string, x: number, resource: "wood" | "iron", by: string | null = null) => ({ id, kind: "node", resource, level: 1, x, y: 0, left: 500, by }) as MapObject;
  const found = findTarget({ find: "node", resource: "wood" }, seeker, world([node("sat", 1, "iron"), node("bi-chiem", 2, "wood", "p2"), node("go", 9, "wood")]));
  expect(found?.target).toEqual({ kind: "node", id: "go" });
});

test("đi cướp: tránh người cùng bang, người đang có khiên và người quá mạnh", () => {
  const s = (id: string, x: number, more: Partial<StrongholdView> = {}): Partial<StrongholdView> => ({ id, x, y: 0, power: 1_000, shieldUntil: 0, guild: null, sect: "hoa_son", ...more });
  const found = findTarget({ find: "stronghold", sect: null }, seeker, world([], [s("me", 0), s("dong-mon", 1, { guild: "TLM" }), s("khien", 2, { shieldUntil: NOW + 1 }), s("manh", 3, { power: 9_000 }), s("hop", 12)]));
  expect(found?.target).toEqual({ kind: "stronghold", id: "hop" });
});

const [hall, second] = CHAPTERS[0]!.quests;
const quest = (id: string, progress = 0, claimed = false) => ({ id, progress, goal: 2, claimed });
const upgrade = (end: number) => [{ id: "q1", building: "main_hall", level: 2, start: NOW, end, helps: 0 }];

test("việc đang tự chạy thì chỉ sang việc khác, sắp hoàn tất miễn phí thì ở lại", () => {
  const quests = { chapter: 0, main: [quest(hall!.id), quest(second!.id)], chapterClaimable: false };
  const focus = (more: object) => focusOf(player({ quests, ...more }), NOW);
  expect(focus({})).toMatchObject({ kind: "do", quest: { id: hall!.id } });
  expect(focus({ builds: upgrade(NOW + 3_600_000) })).toMatchObject({ kind: "do", quest: { id: second!.id } });
  expect(focus({ builds: upgrade(NOW + 1_000) })).toMatchObject({ kind: "do", quest: { id: hall!.id } });
});

test("nhận thưởng luôn đứng trước, trọn chương đứng sau từng việc", () => {
  const at = (main: object[], chapterClaimable = false) => focusOf(player({ quests: { chapter: 0, main, chapterClaimable } }), NOW).kind;
  expect(at([quest(hall!.id), quest(second!.id, 2)])).toBe("claim");
  expect(at([quest(hall!.id, 2, true), quest(second!.id, 2, true)], true)).toBe("chapter");
  expect(at([quest(hall!.id, 2, true)])).toBe("none");
});

test("đạo quân đang đi đánh sơn tặc thì nhiệm vụ sơn tặc là đang chờ", () => {
  const o: Objective = { kind: "count", what: "bandit", count: 1 };
  const army = (state: string, arriveAt: number | null) => ({ id: "a1", mode: "attack", state, start: NOW, own: { target: { kind: "bandit", id: "b1" }, arriveAt, gatherEndsAt: null } }) as never;
  const raid: Objective = { kind: "count", what: "raid", count: 1 };
  expect(waitingFor(o, player())).toBeNull();
  expect(waitingFor(o, player(), [army("march", NOW + 20_000)])).toEqual({ kind: "army", id: "a1", state: "march", end: NOW + 20_000 });
  expect(waitingFor(o, player(), [army("fight", null)])).toMatchObject({ state: "fight", end: null });
  // Đạo duy nhất đang bận việc khác thì phải đợi nó về; còn đạo rảnh thì đi được ngay.
  expect(waitingFor(raid, player(), [army("return", NOW + 9_000)])).toMatchObject({ state: "away", end: NOW + 9_000 });
  expect(waitingFor(raid, player({ maxArmies: 2 }), [army("march", NOW + 20_000)])).toBeNull();
  // Do thám dùng chim câu, không cần đạo quân.
  expect(waitingFor({ kind: "count", what: "scout", count: 1 }, player(), [army("march", NOW + 20_000)])).toBeNull();
  // Mọi việc đều đang chờ thì hiện việc sắp xong nhất.
  const find = (what: string) => CHAPTERS[0]!.quests.find((q) => (q.objective as { what: string }).what === what)!.id;
  const quests = { chapter: 0, main: [quest(find("train")), quest(find("bandit"))], chapterClaimable: false };
  const training = { troop: "guard1", count: 200, start: NOW, end: NOW + 1_200_000 };
  expect(focusOf(player({ quests, training }), NOW, [army("march", NOW + 20_000)])).toMatchObject({ quest: { id: find("bandit") } });
  expect(focusOf(player({ quests, training }), NOW, [army("fight", null)])).toMatchObject({ quest: { id: find("bandit") } });
});

test("trong lúc chờ: thợ rảnh thì xây, hết thợ thì luyện, không đủ của thì thôi", () => {
  const rich = { food: 9_999, wood: 9_999, iron: 9_999, silver: 9_999 };
  const poor = { food: 0, wood: 0, iron: 0, silver: 0 };
  const build = (building: string) => ({ id: building, building, level: 2, start: NOW, end: NOW + 60_000, helps: 0 });
  expect(meanwhile(player(), rich)).toBe("main_hall");
  expect(meanwhile(player({ builds: [build("main_hall"), build("farm")] }), rich)).toBe("training");
  expect(meanwhile(player({ builds: [build("main_hall"), build("farm")], training: { troop: "guard1" } }), rich)).toBeNull();
  expect(meanwhile(player(), poor)).toBeNull();
  const to = { go: "panel", panel: { kind: "building", building: "farm" } } as const;
  expect(nextButtons(to, null, null, ["quest-meanwhile"])).toEqual(["quest-meanwhile"]);
});

test("đếm việc nhận thưởng được", () => {
  const me = {
    quests: { chapter: 0, main: [quest("a", 2), quest("b", 2, true), quest("c")], chapterClaimable: true },
    daily: { points: 45, chests: [false, false, false], quests: [quest("d", 2)], resetAt: 0 },
    bounties: { board: [{ state: "done" }, { state: "active" }], refreshAt: 0 },
  } as unknown as Parameters<typeof claimable>[0];
  expect(claimable(me)).toEqual({ main: 2, daily: 2, bounty: 1, total: 5 });
});

test("Lôi Đài: thế khắc nhau xoay vòng, xếp người vào hiệp khác thì đổi chỗ", () => {
  expect([stanceEdge("attack", "break"), stanceEdge("break", "defend"), stanceEdge("defend", "attack")]).toEqual([1, 1, 1]);
  expect([stanceEdge("break", "attack"), stanceEdge("attack", "attack")]).toEqual([-1, 0]);
  expect(placeHero(["giac_hai", "nhat_dau", null], 1, "giac_hai")).toEqual(["nhat_dau", "giac_hai", null]);
  expect(placeHero([null, null, null], 2, "giac_hai")).toEqual([null, null, "giac_hai"]);
});

test("diễn lại trận: quân còn lại nội suy giữa hai mốc, giữ nguyên ngoài hai đầu", () => {
  const log = { points: [[0, 1_000, 1_000], [10, 800, 600], [20, 500, 0]] as [number, number, number][], signatures: [] };
  expect(shareAt(log, 0)).toEqual([1, 1]);
  expect(shareAt(log, 5)).toEqual([0.9, 0.8]);
  expect(shareAt(log, 99)).toEqual([0.5, 0]);
  expect(shareAt({ points: [], signatures: [] }, 3)).toEqual([expect.any(Number), expect.any(Number)]);
});

test("tin chưa đọc: bỏ tin của mình, và không kẹt khi đồng hồ máy từng chạy trước", () => {
  const m = (at: number, from: string) => ({ id: `${at}`, at, from, channel: "world", name: "", sect: "hoa_son", guild: null, text: "" }) as const;
  expect(countUnread([m(1, "a"), m(5, "b"), m(6, "me")], 2, 10, "me")).toBe(1);
  expect(countUnread([m(5, "b")], 9_999_999, 10, "me")).toBe(1);
});
