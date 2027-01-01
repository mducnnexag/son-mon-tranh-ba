import { expect, type Seat, test } from "./game.ts";

/** Bấm đúng chỗ vòng chỉ dẫn đang khoanh, chọn đại trong mọi hộp thoại, và để giờ trôi khi không có gì để bấm. */
async function followGuide(player: Seat, done: () => boolean): Promise<void> {
  const answer = player.page.locator('.dialog button:enabled, [data-testid="battle-skip"], [data-testid="battle-done"]').last();
  /** Giữa vòng và nút nằm dưới nó, `null` khi chưa có vòng nào. */
  const find = () =>
    player.page.evaluate(() => {
      const ring = document.querySelector<HTMLElement>('[data-testid="guide-ring"]');
      if (!ring || ring.hidden) return null;
      const box = ring.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      return { x, y, on: document.elementFromPoint(x, y)?.closest("button")?.dataset.testid ?? "chỗ trống" };
    });
  const went: string[] = [];
  while (!done()) {
    if (went.length > 60) throw new Error(`theo vòng chỉ dẫn mãi không xong:\n${went.join("\n")}`);
    if (await answer.isVisible()) {
      // Hộp thoại có thể vừa tự đóng đúng lúc định bấm.
      await answer.click({ timeout: 2_000 }).catch(() => {});
      continue;
    }
    // Vòng chỉ hiện sau khi ngừng tay một lúc. Không có thì là đang phải chờ việc gì đó chạy xong.
    let ring = null;
    for (const start = Date.now(); !ring && Date.now() - start < 3_200; ) {
      ring = await find();
      if (!ring) await player.page.waitForTimeout(150);
    }
    went.push(ring?.on ?? "chờ 20 giây");
    if (ring) {
      await player.page.mouse.click(ring.x, ring.y);
      // Vòng nhấc đi ngay sau cú chạm. Chưa nhấc mà bấm nữa là bấm vào thứ vừa hiện ra ở chỗ cũ.
      await expect(player.tid("guide-ring")).toBeHidden();
    } else player.server.skip(20);
  }
}

test("người mới lập môn phái, chỉ bấm theo vòng chỉ dẫn cũng thắng được toán sơn tặc đầu tiên", async ({ page, seat, server }) => {
  const player = await seat(page, "Người Mới");
  await page.goto(server.url);
  await player.click("sect-hoa_son");
  await player.click("choose-sect");
  await player.tid("name").fill("Thanh Phong");
  await player.click("enter");
  await expect(player.tid("recovery-code")).toHaveText(/^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/);
  await player.click("recovery-done");
  await expect(player.tid("status")).toHaveText("Trực tuyến");
  player.id = [...server.game.state.players.values()].find(({ name }) => name === "Thanh Phong")!.id;

  await followGuide(player, () => player.state.stats.bandits > 0);

  expect(player.state.buildings.main_hall).toBe(2);
  expect(player.state.buildings.farm).toBe(2);
  // Trận đầu tiên phải dễ: quân còn gần như nguyên vẹn.
  const [report] = server.world.reports.list(player.id);
  expect(report).toMatchObject({ kind: "battle", outcome: "win", place: { kind: "bandit", level: 1 } });
  await expect(player.tid("quest-tracker")).toHaveAttribute("data-state", "ready");
  if (await player.tid("close").isVisible()) await player.click("close");
  await player.open("reports");
  await player.click(`report-${report!.id}`);
  await expect(player.tid("report")).toContainText("Thắng");
});

/** Sang hồi hai bằng đúng lệnh của game, chỉ giữ lại những việc cần thử. */
function openSecondChapter(player: Seat, keep: (id: string) => boolean): void {
  const { server, state, id } = player;
  server.world.act(() => state.act.main.forEach((quest) => (quest.claimed = true)));
  server.world.execute(id, "chapter.claim", {});
  server.world.act(() => {
    state.act.main = state.act.main.filter((quest) => keep(quest.id));
    server.game.touch(id, "quests");
  });
}

test("vào hồi hai lúc đang luyện người, bấm dải nhiệm vụ vẫn tới thẳng chỗ nâng cấp", async ({ join, server }) => {
  const player = await join("Thanh Phong", "hoa_son", { profile: { buildings: { main_hall: 2 } } });
  openSecondChapter(player, () => true);
  server.world.execute(player.id, "train.start", { troop: "guard1", count: 20 });
  await expect(player.tid("quest-tracker")).toContainText("Nâng Diễn Võ Trường");
  await player.click("quest-tracker");
  await player.click("build-start");
  await expect.poll(() => player.state.builds.map(({ building }) => building)).toEqual(["training"]);
});

test("luyện thêm người rồi thì chuyến đánh sau đem theo cả người mới", async ({ join, server }) => {
  const player = await join("Thanh Phong", "hoa_son", { profile: { buildings: { main_hall: 2 }, troops: { guard1: 60, swift1: 60, ranged1: 60 }, heroLevel: 5 } });
  openSecondChapter(player, (id) => id === "c2_3");
  const prepare = async () => {
    await expect(player.tid("quest-tracker")).toHaveAttribute("data-state", "doing");
    await player.click("quest-tracker");
    await player.click("act-attack");
  };
  await prepare();
  await expect(player.tid("army-panel")).toContainText("180/");
  await player.click("army-send");
  server.skipUntil(() => player.armies.length === 0, { what: "quân đánh xong về nhà" });
  server.shape(player.id, { troops: { guard1: 210, swift1: 40, ranged1: 40 } });
  await prepare();
  await expect(player.tid("army-panel")).toContainText("290/");
});
