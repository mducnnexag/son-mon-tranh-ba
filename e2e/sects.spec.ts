import { BUILDINGS, SECT_HEROES, SECTS } from "@smtb/config";
import { heroes, sects } from "@smtb/text";
import { expect, expectDrawn, PC, PHONE, test } from "./game.ts";

for (const [i, sect] of SECTS.entries()) {
  test(`lập môn phái ${sects[sect].name}, vào tới núi và ra được giang hồ`, i % 2 ? PC : PHONE, async ({ page, seat, server }) => {
    const player = await seat(page, sects[sect].name);
    await page.goto(server.url);
    await player.click(`sect-${sect}`);
    await expect(player.tid("welcome")).toContainText(sects[sect].trait);
    // Đủ năm người sẽ theo mình, xem được từng người.
    for (const hero of SECT_HEROES[sect]) {
      await player.click(`sect-hero-${hero}`);
      await expect(player.tid("welcome")).toContainText(heroes[hero].about);
    }
    await player.click("choose-sect");
    await player.tid("name").fill("Vân Du Khách");
    await player.click("enter");
    await player.click("recovery-done");
    await expect(player.tid("status")).toHaveText("Trực tuyến");
    player.id = [...server.game.state.players.values()].find(({ name }) => name === "Vân Du Khách")!.id;
    expect(player.state.sect).toBe(sect);
    expect(server.heroes(player.id)).toEqual([SECT_HEROES[sect][0]]);

    await expectDrawn(page);
    // Nhà nào cũng phải có biển tên. Biển đè nhau thì cái sau bị giấu, người mới không biết nhà ấy là gì.
    await expect(page.locator(".w3-label.building.on")).toHaveCount(BUILDINGS.length);
    await player.click("toggle-scene");
    await expect(player.tid("minimap")).toBeVisible();
    await expectDrawn(page);
    // Nút riêng của phái: Mặc Gia đặt được bẫy và tháp, Đường Môn đi nấp được, phái khác không thấy gì thừa.
    const craft = { mac_gia: ["place-trap", "place-tower"], duong_mon: ["place-ambush"] } as Partial<Record<typeof sect, string[]>>;
    await expect.poll(() => player.like("place-").evaluateAll((all) => all.map((button) => (button as HTMLElement).dataset.testid))).toEqual(craft[sect] ?? []);
  });
}

test("nhà cao hết cỡ trên máy nhỏ: tám biển tên vẫn hiện đủ", PHONE, async ({ page, join }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  // Dược Lư của Hoa Sơn cấp 10 cao nhất, từng đẩy mất biển Tàng Kinh Các đứng ngay trên nó.
  await join("Cố Lâu", "hoa_son", { profile: { level: 10 } });
  await expect(page.locator(".w3-label.building.on")).toHaveCount(BUILDINGS.length);
});
