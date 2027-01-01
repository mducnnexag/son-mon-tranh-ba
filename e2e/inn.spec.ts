import { recruit } from "@smtb/config";
import { expect, PC, PHONE, test } from "./game.ts";

test("Khách Điếm: thiếu Tín Vật thì nói rõ thiếu mấy cái, đủ thì mời được và người mới xuất quân ngay", async ({ join, server }) => {
  const player = await join("Lâm Phong", "hoa_son", { profile: { level: 4, troops: { guard1: 400 }, items: { token: 12 } } });
  const price = recruit.cost[2];
  await player.open("heroes");
  await player.click("tab-inn");
  await expect(player.tid("inn-tokens")).toHaveText("12 Tín Vật");
  await player.click("inn-sect-thieu_lam");
  await player.click("inn-hero-giac_hai");
  await expect(player.tid("recruit-block")).toContainText(`thiếu ${price - 12} Tín Vật`);
  await expect(player.tid("recruit")).toBeDisabled();
  // Nút chỉ chỗ kiếm phải dẫn tới nơi có cách kiếm thật.
  await player.click("recruit-ways");
  await expect(player.tid("token-guide")).toBeVisible();

  server.shape(player.id, { items: { token: price + 3 } });
  await player.click("inn-hero-giac_hai");
  await expect(player.tid("recruit-block")).toBeHidden();
  await player.click("recruit");
  await expect(player.tid("hero-joined")).toContainText("Giác Hải");
  await player.welcome();
  await expect(player.tid("hero-giac_hai")).toHaveAttribute("aria-selected", "true");
  expect(player.state.items.token).toBe(3);
  expect(server.heroes(player.id)).toContain("giac_hai");
  await player.click("close");

  const camp = [...server.game.state.objects.values()].filter((o) => o.kind === "bandit").sort((a, b) => Math.hypot(a.x - player.state.x, a.y - player.state.y) - Math.hypot(b.x - player.state.x, b.y - player.state.y))[0]!;
  await player.tap(camp, "act-attack");
  await player.click("act-attack");
  for (const chosen of await player.page.locator('[data-testid^="lead-"][aria-pressed="true"]').all()) await chosen.click();
  await player.click("lead-giac_hai");
  await player.click("army-send");
  await expect.poll(() => player.armies.map(({ heroes }) => heroes)).toEqual([["giac_hai"]]);
});

test("Khách Điếm: chưa đủ cấp Chính Điện hay đang bị truy nã thì nói lý do", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao", { profile: { level: 2, items: { token: 200 } } });
  await player.open("heroes");
  await player.click("tab-inn");
  await player.click("inn-sect-nga_mi");
  await player.click("inn-hero-a_linh");
  await expect(player.tid("recruit-block")).toContainText(`cấp ${recruit.minMainHall}`);
  await expect(player.tid("recruit")).toBeDisabled();

  server.shape(player.id, { level: 3 });
  // Chính Điện cấp 3 thì cũng có một người phái mình vừa tới.
  await player.welcome();
  await expect(player.tid("recruit")).toBeEnabled();
  server.world.act(() => server.game.addInfamy(player.id, 60));
  await expect(player.tid("recruit-block")).toContainText("truy nã");
  await expect(player.tid("recruit")).toBeDisabled();
  // Chỉ chính phái mới từ chối.
  await player.click("hero-back");
  await player.click("inn-sect-duong_mon");
  await player.click("inn-hero-hac_nha");
  await expect(player.tid("recruit")).toBeEnabled();
});

test("Khách Điếm: xem theo sở trường thấy đủ người, chọn chủ tướng và phó tướng hợp nhau thì thấy quan hệ", PC, async ({ join, server }) => {
  const player = await join("Lâm Phong", "hoa_son", { profile: { level: 7, troops: { guard1: 400 }, items: { token: 100 } } });
  await player.open("heroes");
  await player.click("tab-inn");
  await player.click("inn-by-role");
  const seen = new Set<string>();
  for (const role of await player.like("inn-role-").all()) {
    await role.click();
    for (const hero of await player.like("inn-hero-").all()) seen.add((await hero.getAttribute("data-testid"))!);
  }
  expect(seen.size).toBe(40);
  await player.click("close");

  const foe = await server.register("Đông Phương", "minh_giao");
  server.shape(foe.id, { level: 5, near: player.id });
  await player.find("Đông Phương");
  await player.click("act-attack");
  for (const chosen of await player.page.locator('[data-testid^="lead-"][aria-pressed="true"]').all()) await chosen.click();
  await player.click("lead-tham_tieu_lau");
  await player.click("lead-lao_thiet");
  await expect(player.tid("army-bond")).toBeHidden();
  await player.click("lead-luc_doan_thuy");
  await expect(player.tid("army-bond")).toContainText("mạnh hơn");
});
