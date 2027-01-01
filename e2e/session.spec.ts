import { apartScreen, expect, PC, PHONE, test } from "./game.ts";

test("máy chủ tắt thì báo cho người chơi, bật lại thì tự vào lại và còn nguyên mọi thứ", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: { level: 3, res: { food: 5_000, wood: 5_000, iron: 5_000 } } });
  await player.openBuilding("farm");
  await server.down();
  await expect(player.tid("status")).toHaveText("Đang nối lại");
  await expect(player.page.getByText("Mất kết nối với máy chủ")).toBeVisible();

  await server.up();
  await expect(player.tid("status")).toHaveText("Trực tuyến", { timeout: 30_000 });
  await expect(player.page.getByText("Mất kết nối với máy chủ")).toBeHidden();
  expect(player.state.buildings.farm).toBe(3);
  // Kết nối mới nhận lệnh bình thường.
  server.shape(player.id, { buildings: { main_hall: 4 } });
  await player.click("build-start");
  await expect.poll(() => player.state.builds.length).toBe(1);
});

test("cất mã khôi phục, sang máy khác vào bằng mã, máy cũ nhường chỗ rồi giành lại được", PC, async ({ page, seat, server, browser }) => {
  const here = await seat(page, "máy cũ");
  await page.goto(server.url);
  await here.click("sect-thieu_lam");
  await here.click("choose-sect");
  await here.tid("name").fill("Tuệ Minh");
  await here.click("enter");
  const code = await here.tid("recovery-code").innerText();
  await here.click("recovery-done");
  await expect(here.tid("status")).toHaveText("Trực tuyến");

  const there = await seat(await (await browser.newContext(apartScreen)).newPage(), "máy mới");
  await there.page.goto(server.url);
  await there.click("toggle-recover");
  await there.tid("code").fill("AAAA-BBBB-CCCC-DDDD-EEEE");
  await there.click("enter");
  await expect(there.page.getByRole("alert").filter({ hasText: /mã/i })).toBeVisible();
  // Trình duyệt tự ghi lại câu trả lời 403 của máy chủ, ngoài ra không được có lỗi nào khác.
  expect(there.errors.splice(0)).toEqual([expect.stringContaining("403")]);
  // Gõ thường và thiếu gạch vẫn nhận.
  await there.tid("code").fill(code.toLowerCase().replaceAll("-", " "));
  await there.click("enter");
  await expect(there.tid("status")).toHaveText("Trực tuyến");
  await expect(there.tid("open-profile")).toContainText("Tuệ Minh");

  await expect(here.tid("gate-replaced")).toBeVisible();
  await here.click("reenter");
  await expect(here.tid("gate-replaced")).toBeHidden();
  await expect(here.tid("status")).toHaveText("Trực tuyến");
  await expect(there.tid("gate-replaced")).toBeVisible();
});

test("mở tab thứ hai thì tab cũ dừng lại, đăng xuất thì về màn hình chào", PHONE, async ({ join, server, seat }) => {
  const first = await join("Lâm Phong", "minh_giao");
  const second = await seat(await first.page.context().newPage(), "tab mới");
  await second.enter();
  await expect(first.tid("gate-replaced")).toBeVisible();
  await second.open("settings");
  await second.click("sign-out");
  await second.click("confirm-yes");
  await expect(second.tid("sect-thieu_lam")).toBeVisible();
  expect((await (await second.page.request.get(`${server.url}/api/session`)).json()).player).toBeNull();
});
