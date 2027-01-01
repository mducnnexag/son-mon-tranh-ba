import { expect, test } from "./game.ts";

test("tìm đối thủ, do thám, cướp sơn môn, được mảnh tàn quyển thứ ba rồi tham ngộ và gắn võ công", async ({ join, server }) => {
  const victim = await join("Bạch Vân", "hoa_son", { apart: true, profile: { level: 5, troops: { guard1: 500, swift1: 300 }, res: { food: 40_000, wood: 40_000, iron: 30_000, silver: 20_000 }, heroLevel: 5 } });
  const robber = await join("Lâm Phong", "minh_giao", {
    profile: { level: 5, troops: { guard1: 200, swift1: 300, ranged1: 600 }, res: { silver: 3_000 }, heroLevel: 8, near: victim.id, tracking: "lien_phong_kiem", fragments: { lien_phong_kiem: 2 } },
  });
  // Hai lần cướp trước không được mảnh nào, nên theo luật lần này chắc chắn được.
  robber.state.raidMisses = 2;

  await test.step("tìm đối thủ vừa sức, tới nơi, do thám", async () => {
    await robber.click("toggle-scene");
    await robber.click("find-foe");
    // Đang theo dõi võ công Hoa Sơn nên bảng mở sẵn phái đó và nói rõ mảnh nào có thể rơi.
    await expect(robber.tid(`foe-${victim.id}`)).toContainText("Liên Phong Kiếm");
    await robber.click(`foe-${victim.id}`);
    await expect(robber.tid("selection")).toContainText("Bạch Vân");
    await expect(robber.tid("raid-outlook")).toBeVisible();
    await robber.click("act-scout");
    await expect.poll(() => robber.armies.length).toBe(1);
    server.skipUntil(() => server.world.reports.list(robber.id).length > 0, { what: "chim câu báo về" });
    await expect(victim.toast(/do thám|dò/i)).toBeVisible();
    await robber.click("selection-close");
    await robber.open("reports");
    await robber.click(`report-${server.world.reports.list(robber.id)[0]!.id}`);
    await expect(robber.tid("report")).toContainText("Hộ Pháp");
  });

  await test.step("xuất quân ngay từ báo cáo, người bị nhắm thấy báo động", async () => {
    await robber.click("scout-attack");
    await expect(robber.tid("army-intel")).toBeVisible();
    await robber.click("army-send");
    await expect(victim.tid("incoming")).toContainText("Lâm Phong");
    server.skipUntil(() => robber.armies.some((army) => army.state === "fight"), { what: "quân tới nơi" });
    await expect(victim.tid("incoming")).toContainText("Sơn môn đang bị đánh!");
  });

  const before = { ...robber.state.res };
  await test.step("thắng, mang của về, hai bên đều có chiến báo", async () => {
    server.skipUntil(() => robber.armies.every((army) => army.state !== "fight"), { what: "trận đánh xong" });
    await expect(victim.tid("incoming")).toBeHidden();
    server.skipUntil(() => robber.armies.length === 0, { what: "quân về nhà" });
    for (const key of ["food", "wood", "iron", "silver"] as const) expect(robber.state.res[key], key).toBeGreaterThan(before[key]);
    expect(robber.state.fragments.lien_phong_kiem).toBe(3);
    expect(victim.state.shieldUntil).toBeGreaterThan(server.game.now);

    await robber.open("reports");
    await robber.click(`report-${server.world.reports.list(robber.id)[0]!.id}`);
    await expect(robber.tid("report-gains")).toContainText("Liên Phong Kiếm");
    await expect(robber.tid("report-gains")).toContainText("3/3");
    await victim.open("reports");
    await victim.click(`report-${server.world.reports.list(victim.id)[0]!.id}`);
    await expect(victim.tid("report")).toContainText("Lâm Phong");
    await expect(victim.tid("report-revenge")).toBeVisible();
  });

  await test.step("đủ ba mảnh thì tham ngộ, gắn cho hiệp khách", async () => {
    await robber.click("report-study");
    await robber.click("technique-lien_phong_kiem");
    await robber.click("learn-lien_phong_kiem");
    await robber.tid("technique-learned").getByRole("button", { name: "Gắn võ công" }).click();
    await robber.click("slot-external");
    await robber.click("equip-lien_phong_kiem");
    await expect(robber.tid("slot-external")).toContainText("Liên Phong Kiếm");
    expect(robber.state.learned).toContain("lien_phong_kiem");
    expect(Object.values(robber.state.heroes).some((hero) => hero.slots.external === "lien_phong_kiem")).toBe(true);
  });
});
