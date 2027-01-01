import { center, expect, expectDrawn, PC, PHONE, test } from "./game.ts";

test("sơn môn và bản đồ giang hồ đều được vẽ, giờ chạy đúng theo máy chủ", async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao");
  await expectDrawn(player.page);
  await player.click("toggle-scene");
  await expect(player.tid("minimap")).toBeVisible();
  await expectDrawn(player.page);
  server.skip(3_600);
  const shown = async () => {
    const [h, m, s] = /(\d+):(\d+):(\d+)/.exec(await player.tid("world-time").innerText())!.slice(1).map(Number);
    return Math.abs(h! * 3_600 + m! * 60 + s! - server.world.clock.worldMs / 1_000);
  };
  await expect.poll(shown).toBeLessThan(2);
});

test("kéo bản đồ bằng chuột, bấm nút thì về nhà", PC, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao");
  await player.page.goto(`${server.url}/?debug`);
  await player.click("toggle-scene");
  const home = { x: player.state.x + 0.5, y: player.state.y + 0.5 };
  await expect.poll(() => center(player.page)).toEqual(home);
  const { width, height } = player.page.viewportSize()!;
  await player.page.mouse.move(width * 0.7, height * 0.4);
  await player.page.mouse.down();
  await player.page.mouse.move(width * 0.3, height * 0.4, { steps: 5 });
  await player.page.mouse.up();
  await expect.poll(async () => (await center(player.page)).x).toBeGreaterThan(home.x + 5);
  await player.click("camera-home");
  await expect.poll(() => center(player.page)).toEqual(home);
});

test("một ngón tay kéo bản đồ, hai ngón tay phóng gần", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "minh_giao");
  const { page } = player;
  await page.goto(`${server.url}/?debug`);
  await player.click("toggle-scene");
  const home = { x: player.state.x + 0.5, y: player.state.y + 0.5 };
  await expect.poll(() => center(page)).toEqual(home);
  const { width, height } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...points: [number, number][]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  /** Kéo ngón tay lên 200 điểm rồi đo camera đi được bao nhiêu ô, tính cả đà trôi. */
  const pan = async () => {
    const before = (await center(page)).y;
    await touch("touchStart", [width / 2, height * 0.6]);
    for (let d = 20; d <= 200; d += 20) await touch("touchMove", [width / 2, height * 0.6 - d]);
    await touch("touchEnd");
    let last = before;
    await expect(async () => {
      const now = (await center(page)).y;
      const still = now === last && now !== before;
      last = now;
      expect(still).toBe(true);
    }).toPass({ intervals: [1_100] });
    return last - before;
  };

  const far = await pan();
  expect(far).toBeGreaterThan(2);
  const fingers = (d: number): [number, number][] => [[width / 2 - d, height / 2], [width / 2 + d, height / 2]];
  await touch("touchStart", ...fingers(30));
  for (const d of [60, 90, 120, 150]) await touch("touchMove", ...fingers(d));
  await touch("touchEnd");
  // Phóng gần thì cùng một quãng kéo đi được ít ô hơn.
  expect(await pan()).toBeLessThan(far * 0.75);
});

test("trình duyệt thu hồi WebGL rồi trả lại thì cảnh được vẽ lại", PC, async ({ join }) => {
  const player = await join("Lâm Phong", "minh_giao");
  await expectDrawn(player.page);
  await player.page.evaluate(async () => {
    const gl = document.querySelector<HTMLCanvasElement>("#world")!.getContext("webgl2")!;
    const lose = gl.getExtension("WEBGL_lose_context")!;
    lose.loseContext();
    await new Promise((done) => setTimeout(done, 300));
    lose.restoreContext();
  });
  await expectDrawn(player.page);
  await player.click("toggle-scene");
  await expectDrawn(player.page);
});
