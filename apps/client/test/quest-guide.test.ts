import { expect, test, vi } from "vitest";
import { BOUNTIES, CHAPTERS, DAILIES, STAGES, type Objective } from "@smtb/config";
import type { MapObject, StrongholdView } from "@smtb/protocol";
import { describeObjective } from "@smtb/text";
import { placeHero } from "../src/ui/activities/arena.tsx";
import { shareAt } from "../src/ui/activities/stage/script.ts";
import { stanceEdge } from "../src/ui/activities/stance.tsx";
import { claimable, destination, findTarget, focusOf, gatherErrand, meanwhile, shouldHeal, tooThin, trainErrand, waitingFor, wants } from "../src/ui/activities/objective.ts";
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
  items: {},
  learned: [],
  guildId: null,
  encounters: [],
  wounded: {},
  heroes: [],
  incoming: [],
  aidReadyAt: 0,
  campaign: { stars: [] as number[], sweeps: 0 },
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
  expect(to).toEqual({ go: "panel", panel: { kind: "building", building: "main_hall", tab: "upgrade" } });
  expect(nextButtons(to, null, null)).toEqual(["quest-tracker"]);
  expect(nextButtons(to, { kind: "building", building: "main_hall" }, null)).toContain("build-start");
  expect(nextButtons("tap", { kind: "building", building: "main_hall" }, null)).toEqual(["close"]);
  expect(nextButtons("tap", null, null)).toEqual(["quest-tracker"]);
});

test("công trình có hai thẻ thì vòng chỉ đúng thẻ trước khi chỉ nút", () => {
  const clinic = { kind: "building", building: "clinic" } as const;
  const upgrade = destination({ kind: "reach", what: "building", building: "clinic", level: 2 }, player({ buildings: { ...player().buildings, main_hall: 2, clinic: 1 } }));
  expect(nextButtons(upgrade, clinic, null)).toEqual(["build-finish", "build-start", "tab-upgrade"]);
  expect(nextButtons(destination({ kind: "count", what: "heal", count: 1 }, player()), clinic, null)).toEqual(["train-start", "heal-start", "tab-job"]);
});

test("tới để nâng cấp thì mở thẳng thẻ nâng cấp, tới để luyện hay chữa thì mở thẻ việc riêng", () => {
  const at = (o: Objective) => destination(o, player({ buildings: { ...buildings, main_hall: 2 } }));
  const first = CHAPTERS[1]!.quests[0]!.objective;
  expect(first).toMatchObject({ what: "building", building: "training" });
  expect(at(first)).toEqual({ go: "panel", panel: { kind: "building", building: "training", tab: "upgrade" } });
  expect(at({ kind: "count", what: "train", count: 5 })).toEqual({ go: "panel", panel: { kind: "building", building: "training" }, job: true });
  expect(at({ kind: "count", what: "heal", count: 5 })).toEqual({ go: "panel", panel: { kind: "building", building: "clinic" }, job: true });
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

test("chưa đủ mảnh để tham ngộ thì chỉ sang việc làm được, đủ mảnh thì chỉ vào Tàng Kinh Các", () => {
  const quest = (id: string) => ({ id, progress: 0, goal: 1, claimed: false });
  const quests = { chapter: 2, main: [quest("c3_4"), quest("c3_7")], chapterClaimable: false };
  const shown = (more: object = {}) => focusOf(player({ quests, learned: ["lien_phong_kiem"], ...more }), NOW);
  expect(shown()).toMatchObject({ kind: "do", quest: { id: "c3_7" } });
  expect(shown({ fragments: { luu_van_cong: 2, lien_phong_kiem: 3 } })).toMatchObject({ kind: "do", quest: { id: "c3_7" } });
  expect(shown({ fragments: { luu_van_cong: 3 } })).toMatchObject({ kind: "do", quest: { id: "c3_4" } });
  expect(shown({ quests: { ...quests, main: [quest("c3_4")] } })).toMatchObject({ kind: "do", quest: { id: "c3_4" } });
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
  // Áp tiêu cũng cần một đạo rảnh: đạo duy nhất đang ở ngoài thì bấm "Lên đường" chỉ bị từ chối.
  const escort: Objective = { kind: "count", what: "escort", count: 1 };
  const open = { buildings: { ...buildings, main_hall: 3 } };
  expect(waitingFor(escort, player(open))).toBeNull();
  expect(waitingFor(escort, player(open), [army("return", NOW + 9_000)])).toMatchObject({ state: "away", end: NOW + 9_000 });
  const cart = { ...(army("march", NOW + 60_000) as object), mode: "escort", own: { target: { kind: "post", id: "t1" }, arriveAt: NOW + 60_000, gatherEndsAt: null } } as never;
  expect(waitingFor(escort, player({ ...open, maxArmies: 2 }), [cart])).toMatchObject({ state: "march", end: NOW + 60_000 });
  // Mọi việc đều đang chờ thì hiện việc sắp xong nhất.
  const find = (what: string) => CHAPTERS[0]!.quests.find((q) => (q.objective as { what: string }).what === what)!.id;
  const quests = { chapter: 0, main: [quest(find("train")), quest(find("bandit"))], chapterClaimable: false };
  const training = { troop: "guard1", count: 200, start: NOW, end: NOW + 1_200_000 };
  expect(focusOf(player({ quests, training }), NOW, [army("march", NOW + 20_000)])).toMatchObject({ quest: { id: find("bandit") } });
  expect(focusOf(player({ quests, training }), NOW, [army("fight", null)])).toMatchObject({ quest: { id: find("bandit") } });
});

const taskId = (what: string, chapter = 0) => CHAPTERS[chapter]!.quests.find((q) => (q.objective as { what: string }).what === what)!.id;
const sent = (mode: string, state: string, more: { target?: object; arriveAt?: number | null; gatherEndsAt?: number | null; start?: number; digs?: string | null; heroes?: string[] } = {}) =>
  ({ id: "a1", mode, state, start: more.start ?? NOW, path: [[0, 0], [9, 9]], digs: more.digs ?? null, own: { target: more.target ?? null, heroes: more.heroes ?? [], arriveAt: more.arriveAt ?? null, gatherEndsAt: more.gatherEndsAt ?? null } }) as never;
const chapterOne = (main: object[], chapter = 0) => ({ quests: { chapter, main, chapterClaimable: false } });

test("trận đầu sắp tới hoặc đang đánh thì giữ người chơi ở lại xem, kể cả khi có thưởng chờ nhận", () => {
  const target = { kind: "bandit", id: "b1" };
  const me = (chapter = 0, progress = 0) => player(chapterOne([quest(hall!.id, 2), quest(taskId("bandit"), progress)], chapter));
  const at = (who: Me, state: string, arriveAt: number | null, aim: object = target) => focusOf(who, NOW, [sent("attack", state, { target: aim, arriveAt })]).kind;
  expect(at(me(), "march", NOW + 20_000)).toBe("watch");
  expect(at(me(), "fight", null)).toBe("watch");
  // Còn xa thì cứ tranh thủ làm việc khác.
  expect(at(me(), "march", NOW + 180_000)).toBe("claim");
  expect(at(me(), "return", NOW + 20_000)).toBe("claim");
  expect(at(me(), "march", NOW + 20_000, { kind: "stronghold", id: "s1" })).toBe("claim");
  // Đánh xong rồi, hoặc đã qua hồi một, thì không giữ nữa.
  expect(at(me(0, 2), "fight", null)).toBe("claim");
  expect(at(me(1), "fight", null)).toBe("claim");
});

test("đào đủ số nhiệm vụ cần thì chỉ vào đạo quân mà gọi về", () => {
  const gather = { id: taskId("gather"), progress: 100, goal: 700, claimed: false };
  // 600 đơn vị, mỗi giờ 12.000: đúng ba phút.
  const at = (now: number, more: object = {}, who: object = {}) => focusOf(player({ ...chapterOne([gather]), ...who }), now, [sent("gather", "gather", { start: NOW, gatherEndsAt: NOW + 600_000, digs: "iron", ...more })]).kind;
  expect(at(NOW + 170_000)).toBe("do");
  expect(at(NOW + 183_000)).toBe("recall");
  // Cái Bang đào nhanh hơn nên xong sớm hơn.
  expect(at(NOW + 170_000, {}, { sect: "cai_bang" })).toBe("recall");
  // Sắp đầy gùi thì để quân làm nốt.
  expect(at(NOW + 183_000, { gatherEndsAt: NOW + 200_000 })).toBe("do");
  // Việc đòi lúa mà đang đào sắt thì chưa đủ.
  const food = { id: "c2_cai_bang", progress: 0, goal: 600, claimed: false };
  const dig = (digs: string) => focusOf(player(chapterOne([food], 1)), NOW + 183_000, [sent("gather", "gather", { gatherEndsAt: NOW + 600_000, digs })]).kind;
  expect([dig("iron"), dig("food")]).toEqual(["do", "recall"]);
});

test("mở bảng thu thập: nhớ việc còn dở, đúng loại mỏ, và thôi khi đã có đạo đi lo", () => {
  const me = (main: object[], more: object = {}) => ({ quests: { chapter: 0, main }, daily: { quests: [] }, bounties: { board: [] }, ...more }) as unknown as Parameters<typeof gatherErrand>[0];
  const gather = { id: taskId("gather"), progress: 150, goal: 600, claimed: false };
  expect(gatherErrand(me([gather]), "iron", [])).toMatchObject({ id: gather.id, short: 450 });
  expect(gatherErrand(me([{ ...gather, progress: 600 }]), "iron", [])).toBeNull();
  expect(gatherErrand(me([]), "iron", [])).toBeNull();
  const food = { id: "c2_cai_bang", progress: 0, goal: 800, claimed: false };
  expect(gatherErrand(me([food]), "iron", [])).toBeNull();
  expect(gatherErrand(me([food]), "food", [])).toMatchObject({ short: 800 });
  expect(gatherErrand(me([gather]), "iron", [{ mode: "gather", state: "march" }])).toBeNull();
  expect(gatherErrand(me([gather]), "iron", [{ mode: "gather", state: "return" }, { mode: "attack", state: "march" }])).toMatchObject({ short: 450 });
});

test("mở bảng luyện: chọn sẵn đúng số người nhiệm vụ còn thiếu, chính tuyến trước việc ngày", () => {
  const me = (main: object[], daily: object[] = [], board: object[] = []) => ({ quests: { chapter: 0, main }, daily: { quests: daily }, bounties: { board } }) as unknown as Parameters<typeof trainErrand>[0];
  const train = { id: taskId("train"), progress: 5, goal: 20, claimed: false };
  const troops = { id: taskId("troops", 1), progress: 170, goal: 240, claimed: false };
  expect(trainErrand(me([train]))).toMatchObject({ id: train.id, short: 15, branch: null });
  expect(trainErrand(me([troops]))).toMatchObject({ id: troops.id, short: 70 });
  expect(trainErrand(me([{ ...train, progress: 20 }]))).toBeNull();
  const day = DAILIES.find((q) => q.objective.what === "train")!;
  const today = { id: day.id, progress: 0, goal: 40, claimed: false, points: 5 };
  expect(trainErrand(me([], [today]))).toMatchObject({ id: day.id, short: 40 });
  expect(trainErrand(me([troops], [today]))).toMatchObject({ id: troops.id });
  // Việc giang hồ đòi đúng nhánh, và chỉ tính khi đã nhận.
  const notice = BOUNTIES.find((q) => q.objective.what === "train" && q.objective.branch);
  if (notice) {
    const posted = (state: string) => me([], [], [{ slot: 0, id: notice.id, rarity: 1, state, progress: 0, goal: 30 }]);
    expect(trainErrand(posted("open"))).toBeNull();
    expect(trainErrand(posted("active"))).toMatchObject({ short: 30, branch: (notice.objective as { branch: string }).branch });
  }
});

test("đạo quân đầu còn đi đường, thợ và lò luyện đều bận thì chỉ sang Hành Tẩu, không đứng chờ", () => {
  const main = CHAPTERS[0]!.quests.map(({ id, objective: o }) => ({ id, progress: 0, goal: o.kind === "count" ? o.count : 1, claimed: ["c1_1", "c1_3", "c1_6"].includes(id) }));
  const me = player({
    ...chapterOne(main),
    buildings: { ...buildings, main_hall: 2, farm: 2 },
    training: { troop: "guard1", count: 20, start: NOW, end: NOW + 60_000 },
    builds: [{ id: "q", building: "lumber", level: 2, start: NOW, end: NOW + 60_000, helps: 0 }],
  });
  const army = sent("attack", "march", { target: { kind: "bandit", id: "b1" }, arriveAt: NOW + 45_000 });
  expect(focusOf(me, NOW, [army])).toMatchObject({ kind: "do", quest: { id: taskId("campaign") } });
  expect(focusOf(me, NOW + 30_000, [army])).toMatchObject({ kind: "watch" });
  const to = destination(CHAPTERS[0]!.quests.find((q) => q.objective.what === "campaign")!.objective, me);
  expect(nextButtons(to, null, null)).toEqual(["quest-tracker"]);
  expect(nextButtons(to, { kind: "activities", tab: "campaign" }, null)).toEqual(["campaign-fight", "stage-*", "open-campaign"]);
});

test("do thám: việc còn dở thì nút do thám đứng đầu, xong rồi thì thôi", () => {
  const scout = { id: taskId("scout", 1), progress: 0, goal: 1, claimed: false };
  expect(wants(player(chapterOne([scout], 1)), "scout")).toBe(true);
  expect(wants(player(chapterOne([{ ...scout, progress: 1 }], 1)), "scout")).toBe(false);
  const to = destination({ kind: "count", what: "scout", count: 1 }, player());
  expect(nextButtons(to, null, "stronghold")).toEqual(["act-scout"]);
  expect(nextButtons(destination({ kind: "count", what: "raid", count: 1 }, player()), null, "stronghold")).toEqual(["act-attack"]);
});

test("cần đủ người lành lặn: nhiều người bị thương thì tới Dược Lư trước, rồi mới luyện thêm", () => {
  const o = CHAPTERS[1]!.quests.find((q) => q.objective.what === "troops")!.objective;
  const at = (more: object) => destination(o, player(more));
  const clinic = { panel: { building: "clinic" }, job: true };
  const training = { panel: { building: "training" }, job: true };
  expect(at({})).toMatchObject(training);
  expect(at({ wounded: { guard1: 5 } })).toMatchObject(training);
  expect(at({ wounded: { guard1: 30, swift1: 30 } })).toMatchObject(clinic);
  const healing = { start: NOW, end: NOW + 60_000 };
  expect(at({ wounded: { guard1: 60 }, healing })).toMatchObject(training);
  // Đang luyện mà còn người nằm chờ chữa thì chưa phải lúc ngồi đợi.
  const busy = { training: { troop: "guard1", count: 50, start: NOW, end: NOW + 60_000 } };
  expect(waitingFor(o, player({ ...busy, wounded: { guard1: 60 } }))).toBeNull();
  expect(waitingFor(o, player({ ...busy, wounded: { guard1: 60 }, healing }))).toMatchObject({ kind: "training" });
});

test("ải kế tiếp đòi Chính Điện cao hơn thì dẫn tới Chính Điện", () => {
  const o: Objective = { kind: "reach", what: "campaign", stage: STAGES.length };
  const at = (main_hall: number, cleared: number) => destination(o, player({ buildings: { ...buildings, main_hall }, campaign: { stars: Array<number>(cleared).fill(3), sweeps: 0 } }));
  const gate = STAGES.findIndex((s, i) => i > 0 && s.minMainHall > STAGES[i - 1]!.minMainHall);
  const level = STAGES[gate]!.minMainHall;
  expect(at(level - 1, gate - 1)).toMatchObject({ panel: { tab: "campaign" } });
  expect(at(level - 1, gate)).toMatchObject({ panel: { building: "main_hall" } });
  expect(at(level, gate)).toMatchObject({ panel: { tab: "campaign" } });
});

test("việc riêng của từng phái ở hồi hai đều dẫn đúng chỗ", () => {
  const to = (sect: string) => {
    const def = CHAPTERS[1]!.quests.find((q) => q.sect === sect)!;
    return destination(def.objective, player({ sect, buildings: { ...buildings, main_hall: 2 } }));
  };
  expect(to("thieu_lam")).toMatchObject({ search: { find: "home" } });
  expect(to("vo_dang")).toMatchObject({ panel: { tab: "campaign" } });
  expect(to("nga_mi")).toMatchObject({ search: { find: "hermit" } });
  expect(to("hoa_son")).toMatchObject({ search: { find: "stronghold" } });
  expect(to("cai_bang")).toMatchObject({ search: { find: "node", resource: "food" } });
  expect(to("duong_mon")).toMatchObject({ search: { find: "lair" } });
  expect(to("minh_giao")).toMatchObject({ search: { find: "stronghold" } });
  expect(to("mac_gia")).toMatchObject({ search: { find: "yard" } });
});

test("chữa giúp: môn phái ẩn cư gần nhất, chừa nhà đang bị đánh, và đợi hết giờ nghỉ", () => {
  const s = (id: string, x: number, more: Partial<StrongholdView> = {}): Partial<StrongholdView> => ({ id, x, y: 0, npc: true, underAttack: false, ...more });
  const found = findTarget({ find: "hermit" }, seeker, world([], [s("me", 0, { npc: false }), s("nguoi", 2, { npc: false }), s("chay", 3, { underAttack: true }), s("gan", 9), s("xa", 20)]));
  expect(found?.target).toEqual({ kind: "stronghold", id: "gan" });
  const main = [{ id: "c2_nga_mi", progress: 0, goal: 1, claimed: false }, { id: taskId("scout", 1), progress: 0, goal: 1, claimed: false }];
  const at = (aidReadyAt: number) => focusOf(player({ sect: "nga_mi", aidReadyAt, ...chapterOne(main, 1) }), NOW);
  expect(at(0)).toMatchObject({ quest: { id: "c2_nga_mi" } });
  expect(at(NOW + 60_000)).toMatchObject({ quest: { id: taskId("scout", 1) } });
  expect(nextButtons(destination({ kind: "count", what: "aid", count: 1 }, player()), null, "stronghold")).toEqual(["act-aid"]);
});

test("giữ nhà: chưa có giặc thì làm việc khác, giặc đang tới thì ở nhà đợi", () => {
  const main = [{ id: "c2_thieu_lam", progress: 0, goal: 1, claimed: false }, { id: taskId("scout", 1), progress: 0, goal: 1, claimed: false }];
  const at = (incoming: object[]) => focusOf(player({ incoming, ...chapterOne(main, 1) }), NOW);
  expect(at([])).toMatchObject({ quest: { id: taskId("scout", 1) } });
  expect(at([{ target: { kind: "army", id: "a1" }, arriveAt: NOW + 5_000 }])).toMatchObject({ quest: { id: taskId("scout", 1) } });
  const raid = { target: { kind: "stronghold" }, arriveAt: NOW + 60_000 };
  expect(at([raid])).toMatchObject({ kind: "do", quest: { id: "c2_thieu_lam" } });
  const o: Objective = { kind: "count", what: "defend", count: 1 };
  expect(waitingFor(o, player({ incoming: [raid] }))).toEqual({ kind: "raiders", end: NOW + 60_000 });
  expect(waitingFor(o, player())).toEqual({ kind: "raiders", end: null });
  // Giặc tới cổng rồi thì không còn trong danh sách đang kéo tới, nhưng càng không được chỉ người ta đem quân đi.
  expect(focusOf(player({ besieged: true, ...chapterOne(main, 1) }), NOW)).toMatchObject({ kind: "do", quest: { id: "c2_thieu_lam" } });
  expect(waitingFor(o, player({ besieged: true }))).toEqual({ kind: "raiders", end: null, atGate: true });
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

test("học võ công mà thiếu mảnh thì dẫn đi cướp đúng phái đang truy tầm, đủ mảnh thì về Tàng Kinh Các", () => {
  const o: Objective = { kind: "reach", what: "techniques", count: 2 };
  const library = { go: "panel", panel: { kind: "library" } };
  expect(destination(o, player())).toMatchObject(library);
  expect(destination(o, player({ tracking: "lien_phong_kiem" }))).toEqual({ go: "map", search: { find: "stronghold", sect: "hoa_son" } });
  expect(destination(o, player({ tracking: "lien_phong_kiem", fragments: { lien_phong_kiem: 1 }, items: { fragment_any: 2 } }))).toMatchObject(library);
  // Học chiêu phái khác mà đang truy tầm chiêu nhà thì phải vào đổi thứ truy tầm đã.
  const foreign: Objective = { kind: "reach", what: "foreign_techniques", count: 1 };
  expect(destination(foreign, player({ sect: "hoa_son", tracking: "lien_phong_kiem" }))).toMatchObject(library);
  expect(destination(foreign, player({ tracking: "lien_phong_kiem" }))).toMatchObject({ search: { sect: "hoa_son" } });
  const raiding = { id: "a1", mode: "attack", state: "march", end: NOW + 20_000, own: { target: { kind: "stronghold", id: "s1" } } };
  expect(waitingFor(o, player({ tracking: "lien_phong_kiem" }), [raiding] as never)).toMatchObject({ kind: "army", id: "a1", state: "march" });
});

test("quân mỏng quá thì đừng giục đi cướp hay dẹp trại", () => {
  const at = (o: Objective, guard1: number, more: object = {}) => tooThin(o, { ...player({ tracking: "lien_phong_kiem", ...more }), armySize: 600, troops: { guard1 } } as never);
  const raid: Objective = { kind: "count", what: "raid", count: 1 };
  const learn: Objective = { kind: "reach", what: "techniques", count: 2 };
  expect([at(raid, 300), at(raid, 450)]).toEqual([true, false]);
  expect([at(learn, 300), at(learn, 450), at(learn, 300, { items: { fragment_any: 3 } })]).toEqual([true, false, false]);
  expect([at({ kind: "count", what: "bandit", count: 1, minLevel: 4 }, 200), at({ kind: "count", what: "bandit", count: 1, minLevel: 4 }, 300)]).toEqual([true, false]);
  expect(at({ kind: "count", what: "scout", count: 1 }, 0)).toBe(false);
});

test("nhắc chữa thương khi đạo quân đã mỏng, thầy thuốc rảnh và kho đủ trả", () => {
  const rich = { food: 9_999, wood: 9_999, iron: 9_999, silver: 9_999 };
  const at = (more: object, have = rich, out: object[] = []) => shouldHeal(player({ troops: { guard1: 120 }, wounded: { guard1: 80 }, ...chapterOne([], 2), ...more }) as never, have, out as never);
  expect(at({})).toBe(true);
  expect(at({ wounded: { guard1: 10 } })).toBe(false);
  // Cả đạo quân đi vắng thì mươi người nằm nhà chưa phải chuyện gấp.
  expect(at({ troops: {}, wounded: { guard1: 10 } }, rich, [{ own: { troops: { guard1: 200 } } }])).toBe(false);
  expect(at({ troops: {} }, rich, [{ own: { troops: { guard1: 200 } } }])).toBe(true);
  expect(at({ wounded: {} })).toBe(false);
  expect(at({ healing: { start: NOW, end: NOW + 60_000, troops: { guard1: 30 } } })).toBe(false);
  expect(at({}, { ...rich, food: 0 })).toBe(false);
  // Hồi một để dành người bị thương cho việc dạy chữa thương ở hồi hai.
  expect(at(chapterOne([]))).toBe(false);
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
