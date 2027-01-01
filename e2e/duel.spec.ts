import { openingDuel } from "@smtb/config";
import { expect, test } from "./game.ts";

test("luyện Cơ Quan, do thám thế của họ, chọn thế khắc, phá cổng rồi xem lại tỷ võ trong chiến báo", async ({ join, server }) => {
  const player = await join("Lâm Phong", "hoa_son", { profile: { level: 5, buildings: { training: 4 }, troops: { guard1: 500, swift1: 400 }, res: { food: 20_000, wood: 20_000, iron: 20_000 }, heroLevel: 8 } });
  const { id: foe } = await server.register("Đông Phương", "minh_giao");
  server.shape(foe, { level: 5, troops: { guard1: 400 }, res: { food: 40_000, wood: 40_000, iron: 40_000 }, heroLevel: 3, near: player.id });
  server.world.execute(foe, "garrison.set", { hero: server.heroes(foe)[0]!, stance: "defend" });

  await test.step("luyện Cơ Quan", async () => {
    await player.openBuilding("training");
    await player.click("train-siege1");
    await player.click("train-start");
    await expect.poll(() => player.state.training?.troop).toBe("siege1");
    server.skipUntil(() => !player.state.training, { what: "luyện xong" });
    expect(player.state.troops.siege1).toBeGreaterThan(0);
    await player.click("close");
  });

  await test.step("do thám rồi chọn thế khắc", async () => {
    await player.find("Đông Phương");
    await player.click("act-scout");
    await expect.poll(() => player.armies.length).toBe(1);
    server.skipUntil(() => server.world.reports.list(player.id).length > 0, { what: "chim câu báo về" });
    // Báo cáo tới trước khi chim câu về tổ, mà chim câu cũng là một đạo.
    server.skipUntil(() => player.armies.length === 0, { what: "chim câu về tổ" });
    await expect(player.tid("selection")).toContainText("Thủ");
    await player.click("act-attack");
    await player.click("stance-attack");
    await expect(player.tid("stance-hint")).toHaveAttribute("data-result", "loss");
    await player.click("stance-break");
    await expect(player.tid("stance-hint")).toHaveAttribute("data-result", "win");
    await player.click("troops-siege");
    await expect(player.tid("army-wall")).toContainText("%");
    await player.click("army-send");
    await expect.poll(() => player.armies.length).toBe(1);
    expect(player.armies[0]).toMatchObject({ stance: "break", troops: { siege1: expect.any(Number) } });
  });

  await test.step("chiến báo kể lại tỷ võ", async () => {
    server.skipUntil(() => player.armies[0]!.state === "fight", { what: "quân tới nơi" });
    expect(server.game.state.world.sieges[foe]!.fight.duel).toMatchObject({ mine: "defend", theirs: "break", result: "loss" });
    server.skipUntil(() => player.armies.length === 0, { what: "quân về nhà" });
    const report = server.world.reports.list(player.id).find(({ kind }) => kind === "battle")!;
    await player.open("reports");
    await player.click(`report-${report.id}`);
    await expect(player.tid("report-duel")).toHaveAttribute("data-result", "win");
    // Hoa Sơn thắng tỷ võ được gấp đôi người khác.
    await expect(player.tid("report-duel")).toContainText(`${openingDuel.morale * 2 * 100}%`);
    await player.click("report-replay");
    await expect(player.tid("battle-duel")).toContainText("Phá");
    expect(await player.finishBattle()).toBe("win");
  });
});

test("từ chối tỷ võ thì không bên nào được lợi", async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: { level: 5, troops: { guard1: 800 }, heroLevel: 5 } });
  const { id: foe } = await server.register("Đông Phương", "hoa_son");
  server.shape(foe, { level: 5, troops: { guard1: 200 }, near: player.id });
  await player.find("Đông Phương");
  await player.click("act-attack");
  await player.click("stance-none");
  await player.click("army-send");
  await expect.poll(() => player.armies[0]?.stance).toBe(null);
  server.skipUntil(() => player.armies[0]?.state === "return", { what: "đánh xong" });
  const report = server.world.reports.list(player.id).find(({ kind }) => kind === "battle")!;
  await player.open("reports");
  await player.click(`report-${report.id}`);
  await expect(player.tid("report")).toContainText("Thắng");
  await expect(player.tid("report-duel")).toBeHidden();
});
