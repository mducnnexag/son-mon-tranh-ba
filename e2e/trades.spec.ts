import type { HeroId } from "@smtb/config";
import { expect, PC, PHONE, type Seat, test } from "./game.ts";

/** Gom mọi tên tuyệt kỹ xướng lên trên cảnh: chữ chỉ sống chưa tới hai giây nên phải nghe liên tục. */
async function listen(player: Seat): Promise<() => Promise<string[]>> {
  await player.page.evaluate(() => {
    const heard = ((window as unknown as { shouts: string[] }).shouts = []) as string[];
    new MutationObserver((list) => {
      for (const { addedNodes } of list) for (const node of addedNodes) if (node instanceof HTMLElement && node.classList.contains("w3-shout")) heard.push(node.textContent!);
    }).observe(document.body, { childList: true, subtree: true });
  });
  return () => player.page.evaluate(() => (window as unknown as { shouts: string[] }).shouts);
}

test("nghề riêng xướng tên đúng lúc nó bắt đầu giúp: gặt lúa, chở về, đánh sơn tặc", PHONE, async ({ join, server }) => {
  test.slow();
  const player = await join("Lâm Phong", "vo_dang", { profile: { level: 6, troops: { guard1: 900, swift1: 900, ranged1: 900 } } });
  const lend = (...ids: HeroId[]) => {
    for (const id of ids) player.state.heroes[id] ??= { level: 10, xp: 0, slots: {} };
    server.world.act(() => server.game.touch(player.id, "heroes"));
  };
  lend("bach_thach", "a_phuc", "giac_khong");
  const nearest = (fits: (object: { kind: string; resource?: string }) => boolean) =>
    [...server.game.state.objects.values()].filter((o) => fits(o as never)).sort((a, b) => Math.hypot(a.x - player.state.x, a.y - player.state.y) - Math.hypot(b.x - player.state.x, b.y - player.state.y))[0]!;
  const send = (hero: HeroId, target: { kind: "node" | "bandit"; id: string }, mode: "gather" | "attack") => {
    const before = new Set(player.armies.map((army) => army.id));
    server.world.execute(player.id, "army.send", { heroes: [hero], troops: { guard1: 250, swift1: 250 }, target, mode });
    return player.armies.find((army) => !before.has(army.id))!;
  };

  const field = nearest((o) => o.kind === "node" && o.resource === "food");
  await player.lookAt(field);
  const shouts = await listen(player);
  const farmer = send("bach_thach", { kind: "node", id: field.id }, "gather");
  // Còn trên đường thì chưa giúp được gì.
  await player.page.waitForTimeout(1_000);
  expect(await shouts()).toEqual([]);
  server.skipUntil(() => farmer.state === "gather", { step: 2, what: "tới ruộng" });
  await expect.poll(shouts).toEqual(["Hái Thuốc Đêm Trăng"]);

  // Người khác gặt ở đó rồi chở về: A Phúc chỉ nhanh chân khi trên vai có của.
  server.world.execute(player.id, "army.recall", { army: farmer.id });
  server.skipUntil(() => !player.armies.includes(farmer), { what: "về tới nhà" });
  const porter = send("a_phuc", { kind: "node", id: field.id }, "gather");
  server.skipUntil(() => porter.state === "gather", { step: 2, what: "tới ruộng" });
  server.skip(300);
  // Trình duyệt phải kịp thấy đạo này lúc còn gặt: mở bản đồ ra mà đã có sẵn thì không xướng.
  await player.page.waitForTimeout(2_500);
  expect(await shouts()).toHaveLength(1);
  server.world.execute(player.id, "army.recall", { army: porter.id });
  await expect.poll(shouts).toEqual(["Hái Thuốc Đêm Trăng", "Nhanh Chân Lẹ Tay"]);

  const camp = nearest((o) => o.kind === "bandit");
  await player.lookAt(camp);
  const monk = send("giac_khong", { kind: "bandit", id: camp.id }, "attack");
  server.skipUntil(() => monk.state === "fight", { step: 2, what: "tới trại" });
  await expect.poll(shouts).toContain("Phục Hổ Quyền");
  // Mỗi lần giúp chỉ xướng một lần, không lặp lại ở nhịp sau.
  await player.page.waitForTimeout(2_500);
  expect((await shouts()).filter((name) => name === "Phục Hổ Quyền")).toHaveLength(1);
});

test("A Linh và Mộc Đinh rảnh ở nhà thì ra tận nơi làm khi nhà có việc, cảnh vẽ không lỗi", PC, async ({ join, server }, info) => {
  const player = await join("Lâm Phong", "nga_mi", { profile: { level: 4, buildings: { main_hall: 5 }, troops: { guard1: 300 }, wounded: { guard1: 200 }, res: { food: 90_000, wood: 90_000, iron: 90_000 } } });
  player.state.heroes.moc_dinh = { level: 5, xp: 0, slots: {} };
  player.state.heroes.a_linh ??= { level: 5, xp: 0, slots: {} };
  server.world.act(() => server.game.touch(player.id, "heroes"));
  server.world.execute(player.id, "build.start", { building: "mine" });
  server.world.execute(player.id, "heal.start", { troops: { guard1: 200 } });
  await expect.poll(() => player.state.healing !== null && player.state.builds.length === 1).toBe(true);
  await player.page.waitForTimeout(3_000);
  await info.attach("son-mon", { body: await player.page.screenshot(), contentType: "image/png" });
  await expect(player.tid("status")).toHaveText("Trực tuyến");
});
