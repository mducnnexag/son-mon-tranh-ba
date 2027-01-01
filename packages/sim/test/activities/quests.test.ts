import { bounty, BOUNTIES, CHAPTERS, daily, DAILIES, MAX_BUILDING_LEVEL } from "@smtb/config";
import { expect, test } from "vitest";
import { DAY, HOUR, join, jump, notices, refuse, run, world } from "./helper.ts";

const find = (list: { id: string; progress: number }[], id: string) => list.find((quest) => quest.id === id)!;

test("nhiệm vụ đạt tới đọc thẳng trạng thái, nhận được đúng một lần", () => {
  const game = world();
  const player = join(game);
  expect(player.act.main).toHaveLength(CHAPTERS[0]!.quests.length);
  refuse(game, player, "not_done", "quest.claim", { quest: "c1_1" });
  refuse(game, player, "nothing_to_do", "quest.claim", { quest: "c9_9" });

  player.buildings.main_hall = 2;
  const before = player.res.food;
  expect(run(game, player, "quest.claim", { quest: "c1_1" }).reward.res?.food).toBe(300);
  expect(player.res.food).toBe(before + 300);
  refuse(game, player, "already_claimed", "quest.claim", { quest: "c1_1" });
});

test("nhiệm vụ đếm cộng theo sự kiện và chỉ báo một tin khi xong", () => {
  const game = world();
  const player = join(game);
  game.emit({ type: "train", player: player.id, troop: "guard1", count: 20 });
  expect(find(game.playerView(player.id).quests.main, "c1_2").progress).toBe(20);
  expect(notices(game, "quest_done")).toHaveLength(0);
  game.emit({ type: "train", player: player.id, troop: "swift1", count: 50 });
  expect(find(game.playerView(player.id).quests.main, "c1_2").progress).toBe(30);
  const [notice] = notices(game, "quest_done");
  expect(notice!.notice.params).toMatchObject({ kind: "main", id: "c1_2" });
  game.emit({ type: "train", player: player.id, troop: "swift1", count: 50 });
  expect(notices(game, "quest_done").filter((entry) => entry.notice.params?.kind === "main")).toHaveLength(0);
});

test("việc không phát sự kiện vẫn được nhận ra trong một giây", () => {
  const game = world();
  const player = join(game);
  run(game, player, "technique.track", { technique: "tinh_tam_cong" });
  game.advance(game.now + 1_000);
  expect(find(player.act.main, "c1_6").progress).toBe(1);
  expect(notices(game, "quest_done")).toHaveLength(1);
});

test("xong chương thì nhận thưởng một lần và mở chương sau từ số không", () => {
  const game = world();
  const player = join(game);
  refuse(game, player, "not_done", "chapter.claim", {});
  for (const quest of player.act.main) Object.assign(quest, { progress: quest.goal, claimed: true });
  expect(game.playerView(player.id).quests.chapterClaimable).toBe(true);
  player.buildings.training = 2;
  run(game, player, "chapter.claim", {});
  expect(player.act.chapter).toBe(1);
  refuse(game, player, "not_done", "chapter.claim", {});
  refuse(game, player, "already_claimed", "quest.claim", { quest: "c1_1" });
  // Việc "đạt tới" làm trước vẫn tính, việc "đếm" thì bắt đầu lại.
  expect(find(player.act.main, "c2_1").progress).toBe(2);
  expect(find(player.act.main, "c2_3").progress).toBe(0);
  game.emit({ type: "bandit", player: player.id, level: 1 });
  expect(find(player.act.main, "c2_3").progress).toBe(0);
  game.emit({ type: "bandit", player: player.id, level: 2 });
  expect(find(player.act.main, "c2_3").progress).toBe(1);
});

test("đã đủ quân một lần thì giữ, chưa đủ thì theo số thật", () => {
  const game = world();
  const player = join(game);
  player.act.main = [{ id: "c2_6", progress: 0, goal: 320, claimed: false }];
  player.troops = { guard1: 300 };
  game.advance(game.now + 1_000);
  expect(player.act.main[0]!.progress).toBe(300);
  player.troops = { guard1: 100 };
  game.advance(game.now + 1_000);
  expect(player.act.main[0]!.progress).toBe(100);
  player.troops = { guard1: 400 };
  game.advance(game.now + 1_000);
  player.troops = { guard1: 1 };
  game.advance(game.now + 1_000);
  expect(player.act.main[0]!.progress).toBe(320);
  run(game, player, "quest.claim", { quest: "c2_6" });
});

test("hết truyện thì không còn gì để nhận và không lỗi", () => {
  const game = world();
  const player = join(game);
  player.act.chapter = CHAPTERS.length - 1;
  player.act.main = [{ id: "c8_1", progress: 24, goal: 24, claimed: true }];
  run(game, player, "chapter.claim", {});
  expect(game.playerView(player.id).quests).toEqual({ chapter: CHAPTERS.length, main: [], chapterClaimable: false });
  refuse(game, player, "nothing_to_do", "chapter.claim", {});
  game.advance(game.now + 2_000);
});

test("kho nhiệm vụ ngày luôn đủ rút ở mọi cấp, tổng 150 điểm", () => {
  for (let level = 1; level <= MAX_BUILDING_LEVEL; level++) {
    const game = world();
    const player = join(game);
    player.buildings.main_hall = level;
    jump(game, DAY);
    const { quests } = game.playerView(player.id).daily;
    expect(quests).toHaveLength(daily.count);
    expect(new Set(quests.map((quest) => quest.id)).size).toBe(daily.count);
    expect(quests.reduce((sum, quest) => sum + quest.points, 0)).toBe(150);
    for (const quest of quests) expect(DAILIES.find((def) => def.id === quest.id)!.minMainHall).toBeLessThanOrEqual(level);
  }
});

test("rương ngày mở theo điểm, mỗi rương một lần", () => {
  const game = world();
  const player = join(game);
  const [first] = player.act.daily.quests;
  refuse(game, player, "not_done", "daily.claim", { quest: first!.id });
  refuse(game, player, "nothing_to_do", "daily.claim", { quest: "khong_co" });
  refuse(game, player, "not_done", "daily.chest", { index: 0 });
  for (const quest of player.act.daily.quests) quest.progress = quest.goal;
  for (const quest of [...player.act.daily.quests]) run(game, player, "daily.claim", { quest: quest.id });
  refuse(game, player, "already_claimed", "daily.claim", { quest: first!.id });
  expect(player.act.daily.points).toBe(150);
  for (const index of [2, 0, 1]) run(game, player, "daily.chest", { index });
  refuse(game, player, "already_claimed", "daily.chest", { index: 2 });
  expect(player.items.fragment_any).toBe(1);
});

test("sang ngày, kể cả sau nhiều ngày vắng mặt, thì mọi lượt được làm mới", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 4 });
  const { act } = player;
  act.daily.points = 90;
  act.daily.chests = [true, true, false];
  act.arena.attempts = 0;
  act.dungeon.runs = 0;
  act.campaign.sweeps = 0;
  act.escort.left = 0;
  act.encounters.today = 6;
  jump(game, 5 * DAY + 3 * HOUR);
  expect(act.day).toBe(5);
  expect(act.daily).toMatchObject({ points: 0, chests: [false, false, false] });
  expect(act).toMatchObject({ arena: { attempts: 5 }, dungeon: { runs: 2 }, campaign: { sweeps: 10 }, escort: { left: 3 }, encounters: { today: 0 } });
  expect(game.playerView(player.id).daily.resetsAt).toBe(6 * DAY);

  // Lệnh tới đúng lúc giao thừa, trước nhịp kế tiếp, vẫn tính là ngày mới.
  act.arena.attempts = 0;
  game.state.world.now = 6 * DAY;
  run(game, player, "arena.opponents", {});
  expect(act.arena.attempts).toBe(5);
});

test("bảng giang hồ: mở ở cấp 2, nhận tối đa hai, có hạn giờ, thay mới theo nhịp", () => {
  const game = world();
  const player = join(game);
  game.advance(2_000);
  expect(player.act.bounties.board).toHaveLength(0);
  refuse(game, player, "nothing_to_do", "bounty.accept", { slot: 0 });

  player.buildings.main_hall = 2;
  game.advance(4_000);
  const { bounties } = player.act;
  expect(bounties.board.map((entry) => entry.slot)).toEqual([0, 1, 2]);
  expect(new Set(bounties.board.map((entry) => entry.id)).size).toBe(bounty.slots);
  run(game, player, "bounty.accept", { slot: 0 });
  run(game, player, "bounty.accept", { slot: 1 });
  refuse(game, player, "already_claimed", "bounty.accept", { slot: 0 });
  refuse(game, player, "busy", "bounty.accept", { slot: 2 });
  refuse(game, player, "not_done", "bounty.claim", { slot: 0 });

  const [kept, late] = bounties.board;
  kept!.progress = kept!.goal;
  kept!.state = "done";
  kept!.endsAt = null;
  late!.endsAt = game.now + 1_000;
  game.takeOutput();
  game.advance(game.now + 2_000);
  expect(bounties.board.map((entry) => entry.slot)).toEqual([0, 2]);
  expect(notices(game, "bounty_expired")).toHaveLength(1);

  const silver = player.res.silver;
  run(game, player, "bounty.claim", { slot: 0 });
  refuse(game, player, "nothing_to_do", "bounty.claim", { slot: 0 });
  expect(player.res.silver).toBeGreaterThanOrEqual(silver);
  const open = bounties.board[0]!.id;
  jump(game, bounties.refreshAt);
  expect(bounties.board).toHaveLength(bounty.slots);
  expect(bounties.board.map((entry) => entry.id)).not.toContain(open);
});

test("nhiệm vụ giang hồ chỉ đếm từ lúc nhận, và số lượng theo cấp", () => {
  const game = world();
  const player = join(game, "p1", { main_hall: 6 });
  const def = BOUNTIES.find((entry) => entry.id === "b_firewood")!;
  player.act.bounties = { refreshAt: game.now + DAY, board: [{ slot: 0, id: def.id, rarity: 1, progress: 0, goal: 6_000, state: "open", endsAt: null }] };
  game.emit({ type: "gather", player: player.id, resource: "wood", amount: 9_000 });
  expect(player.act.bounties.board[0]!.progress).toBe(0);
  run(game, player, "bounty.accept", { slot: 0 });
  game.emit({ type: "gather", player: player.id, resource: "food", amount: 9_000 });
  game.emit({ type: "gather", player: player.id, resource: "wood", amount: 6_500.4 });
  expect(player.act.bounties.board[0]).toMatchObject({ progress: 6_000, state: "done", endsAt: null });
  run(game, player, "bounty.claim", { slot: 0 });
});

test("môn phái máy không làm nhiệm vụ", () => {
  const game = world();
  const npc = [...game.state.players.values()].find((player) => player.npc)!;
  game.emit({ type: "bandit", player: npc.id, level: 3 });
  game.advance(3_000);
  expect(npc.act.main).toHaveLength(0);
  expect(npc.act.encounters.pending).toHaveLength(0);
});

test("mở chương cần lên đài mà đã hết lượt thì được thêm vừa đủ, còn lượt thì không được thêm", () => {
  const game = world();
  const player = join(game);
  player.act.chapter = 1;
  player.act.main = [{ id: "c2_1", progress: 2, goal: 2, claimed: true }];
  player.act.arena.attempts = 0;
  player.act.escort.left = 0;
  player.act.dungeon.runs = 0;
  run(game, player, "chapter.claim", {});
  expect(player.act).toMatchObject({ arena: { attempts: 2 }, escort: { left: 1 }, dungeon: { runs: 0 } });
});
