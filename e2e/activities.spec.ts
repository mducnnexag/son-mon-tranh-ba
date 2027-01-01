import { ENCOUNTERS } from "@smtb/config";
import type { Profile } from "./server.ts";
import { expect, PC, PHONE, type Seat, test } from "./game.ts";

const strong: Profile = {
  level: 6,
  troops: { guard1: 1_500, swift1: 1_500, ranged1: 1_500 },
  res: { food: 30_000, wood: 30_000, iron: 30_000, silver: 10_000 },
  heroLevel: 10,
};

/** Vật gần sơn môn của người này nhất. */
function nearest(player: Seat, kind: "node" | "post") {
  const { x, y } = player.state;
  const far = (o: { x: number; y: number }) => Math.hypot(o.x - x, o.y - y);
  return [...player.server.game.state.objects.values()].filter((o) => o.kind === kind).sort((a, b) => far(a) - far(b))[0]!;
}

test("Kỳ Ngộ: nghe chuyện, chọn một cách xử trí và thấy kết cục", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  server.world.act(() => {
    player.state.act.encounters.pending.push({ uid: "chuyen-thu", id: ENCOUNTERS[0]!.id, expiresAt: server.game.now + 3_600_000 });
    server.game.touch(player.id, "encounters");
  });
  await player.openActivity("encounters");
  await player.click("encounter-open");
  await player.tid("encounter").locator('[data-testid^="choice-"]:enabled').last().click();
  await expect(player.tid("encounter-outcome")).not.toBeEmpty();
  await player.click("encounter-done");
  await expect(player.tid("encounter-open")).toBeHidden();
  expect(player.state.act.encounters.pending).toEqual([]);
});

test("Lôi Đài: đổi thế, thách đấu, xem ba hiệp", PHONE, async ({ join }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  await player.openActivity("arena");
  await player.click("stance-0-break");
  await player.click("arena-save");
  await expect(player.tid("arena-save")).toBeHidden();
  const { attempts } = player.state.act.arena;
  await player.tid("arena-fight").first().click();
  await player.click("duel-skip");
  await expect(player.tid("duel-result").locator("ol > li")).toHaveCount(3);
  await player.click("duel-done");
  await expect(player.tid("duel")).toBeHidden();
  expect(player.state.act.arena.attempts).toBe(attempts - 1);
});

test("Hành Tẩu: vượt ải đầu, được sao và mở ải kế tiếp", PC, async ({ join }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  await player.openActivity("campaign");
  await expect(player.tid("stage-1")).toBeDisabled();
  await player.click("stage-0");
  await player.click("campaign-fight");
  expect(await player.finishBattle()).toBe("win");
  await expect(player.tid("stage-1")).toBeEnabled();
  expect(player.state.act.campaign.stars[0]).toBe(3);
});

test("cuộn xuống cuối bảng có tranh lớn thì nút đóng ở đầu bảng vẫn bấm được", PC, async ({ join }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  for (const activity of ["campaign", "dungeon", "boss"] as const) {
    await player.openActivity(activity);
    const body = player.page.locator(".sheet > .body");
    // Dừng ở vài chỗ: tranh chỉ che nút lúc đã trượt lên đúng ngang đầu bảng.
    for (const share of [0.25, 0.5, 0.75, 1]) {
      await body.evaluate((el, at) => void (el.scrollTop = (el.scrollHeight - el.clientHeight) * at), share);
      await player.tid("close").click({ trial: true });
    }
    await player.click("close");
    await expect(player.tid("close")).toBeHidden();
  }
});

test("Bí Cảnh: qua một tầng, chọn phúc duyên, rút lui với rương thưởng", PC, async ({ join }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  await player.openActivity("dungeon");
  await player.click("dungeon-start");
  await player.click("dungeon-fight");
  expect(await player.finishBattle()).toBe("win");
  await player.click("boon-1");
  await expect(player.tid("dungeon-fight")).toContainText("2");
  await player.click("dungeon-leave");
  await player.click("confirm-yes");
  await player.click("reward-take");
  await expect(player.tid("dungeon-start")).toBeVisible();
  expect(player.state.act.dungeon).toMatchObject({ run: null, best: 1 });
});

test("Áp Tiêu: chọn hàng, giao tới trạm, nhận bạc", PC, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  await player.tap(nearest(player, "post"), "act-escort");
  await player.click("act-escort");
  await player.click("escort-tier-1");
  await player.click("army-send");
  await expect.poll(() => player.armies.map(({ mode }) => mode)).toEqual(["escort"]);
  const silver = player.state.res.silver;
  server.skipUntil(() => player.armies.length === 0, { what: "đoàn tiêu xong việc" });
  expect(player.state.res.silver).toBeGreaterThan(silver + 1_000);
  await player.open("reports");
  await expect(player.like("report-r").filter({ hasText: /tiêu/i }).first()).toBeVisible();
});

test("Ma Đầu: đợi tới giờ, kéo quân đánh, có tên trên bảng sát thương", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  await player.openActivity("boss");
  await expect(player.tid("boss-go")).toBeHidden();
  const boss = () => [...server.game.state.objects.values()].find((o) => o.kind === "boss");
  server.skipUntil(() => !!boss(), { step: 60, limit: 5 * 3_600, what: "Ma Đầu xuất hiện" });
  await player.click("boss-go");
  await player.click("act-attack");
  await player.click("army-send");
  await expect.poll(() => player.armies.length).toBe(1);
  server.skipUntil(() => player.armies[0]?.state !== "march", { what: "quân tới nơi" });
  server.skip(20);
  await player.openActivity("boss");
  await expect(player.tid("board-boss")).toContainText("Lâm Phong");
});

test("Thủ Sơn: bang chủ mở, cả bang giữ tám đợt rồi chia thưởng", PC, async ({ join, server }) => {
  const player = await join("Lâm Phong", "thieu_lam", { profile: { ...strong, troops: { guard1: 4_000, swift1: 4_000, ranged1: 4_000 } } });
  const friend = await server.register("Bạch Vân", "hoa_son");
  server.world.execute(player.id, "guild.create", { name: "Hắc Long Hội", tag: "HLH" });
  const [guild] = [...server.game.state.guilds.values()];
  server.world.execute(friend.id, "guild.join", { guild: guild!.id });
  await player.open("guild");
  await player.click("guild-defense");
  await player.click("defense-start");
  await expect.poll(() => guild!.defense?.wave).toBe(0);
  server.skipUntil(() => guild!.defense?.wave === 2, { what: "đợt thứ hai" });
  await expect(player.tid("activity-defense")).toContainText(/2\s*\/\s*8/);
  server.skipUntil(() => guild!.defense === null, { what: "giữ xong tám đợt" });
  for (const id of [player.id, friend.id]) expect(server.world.reports.list(id)).toContainEqual(expect.objectContaining({ kind: "guild_defense", waves: 8, points: 100 }));
  await expect(player.tid("defense-start")).toBeHidden();
});

test("Quần Hùng Bảng: đi thu thập một chuyến thì có điểm và có tên trên bảng", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: strong });
  server.world.act(() => {
    server.game.state.world.act.contest.board = "gather";
    server.game.touchActivity();
  });
  await player.tap(nearest(player, "node"), "act-gather");
  await player.click("act-gather");
  await player.click("army-send");
  await expect.poll(() => player.armies.length).toBe(1);
  server.skipUntil(() => player.armies[0]!.state === "gather", { what: "tới mỏ" });
  server.skip(600);
  await player.click(`army-${player.armies[0]!.id}`);
  await player.click("act-recall");
  await expect.poll(() => player.armies[0]!.state).toBe("return");
  server.skipUntil(() => player.armies.length === 0, { what: "quân về nhà" });
  await player.openActivity("contest");
  await expect(player.tid("board-contest")).toContainText("Lâm Phong");
  await expect(player.tid("rank-1")).toContainText("Lâm Phong");
});
