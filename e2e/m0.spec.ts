import { expect } from "@playwright/test";
import { center, expectMapDrawn, shownSeconds, test } from "./game.ts";

test("mở trang thì thấy mặt đất 3D và giờ giang hồ chạy đúng", async ({ page, game }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));

  await page.goto(game.url);
  await expect(page.getByTestId("status")).toHaveText("Trực tuyến");
  await expectMapDrawn(page);

  const health = await (await fetch(`${game.url}/healthz`)).json();
  expect(Math.abs((await shownSeconds(page)) - health.worldMs / 1000)).toBeLessThan(1.5);

  const start = await shownSeconds(page);
  const startedAt = Date.now();
  await page.waitForTimeout(3_000);
  const shown = (await shownSeconds(page)) - start;
  expect(Math.abs(shown - (Date.now() - startedAt) / 1000)).toBeLessThan(1.5);
  expect(errors).toEqual([]);
});

test("kéo bản đồ bằng chuột, dừng lại ở rìa", async ({ page, game }) => {
  await page.goto(`${game.url}/?debug`);
  await expect.poll(() => center(page)).toEqual({ x: 128, y: 128 });
  const { width, height } = page.viewportSize()!;
  const dragRight = async () => {
    await page.mouse.move(width * 0.1, height / 2);
    await page.mouse.down();
    await page.mouse.move(width * 0.9, height / 2, { steps: 4 });
    await page.waitForTimeout(60);
    await page.mouse.up();
  };

  await expect
    .poll(async () => {
      for (let i = 0; i < 6; i++) await dragRight();
      return (await center(page)).x;
    }, { timeout: 20_000 })
    .toBe(0);

  await dragRight();
  await page.waitForTimeout(1_200);
  expect(await center(page)).toEqual({ x: 0, y: 128 });
  await expectMapDrawn(page);
});

test("một ngón tay kéo bản đồ, hai ngón tay phóng gần", async ({ page, game, hasTouch }) => {
  test.skip(!hasTouch, "chỉ thử trên màn hình cảm ứng");
  await page.goto(`${game.url}/?debug`);
  await expect.poll(() => center(page)).toEqual({ x: 128, y: 128 });
  const { width, height } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...points: [number, number][]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });

  // Kéo ngón tay lên trên 200 điểm: nhìn về phía dưới bản đồ.
  await touch("touchStart", [width / 2, height / 2]);
  for (let d = 20; d <= 200; d += 20) await touch("touchMove", [width / 2, height / 2 - d]);
  await touch("touchEnd");
  await expect.poll(async () => (await center(page)).y).toBeGreaterThan(133);
  expect((await center(page)).x).toBeCloseTo(128, 0);

  // Phóng gần thì cùng một quãng kéo đi được ít ô hơn.
  const pinch = [30, 60, 90, 120, 150];
  const fingers = (d: number): [number, number][] => [[width / 2 - d, height / 2], [width / 2 + d, height / 2]];
  await touch("touchStart", ...fingers(pinch[0]!));
  for (const d of pinch) await touch("touchMove", ...fingers(d));
  await touch("touchEnd");
  await page.waitForTimeout(1_500);
  const before = await center(page);
  await touch("touchStart", [width / 2, height / 2]);
  for (let d = 20; d <= 200; d += 20) await touch("touchMove", [width / 2, height / 2 - d]);
  await touch("touchEnd");
  await page.waitForTimeout(1_500);
  const moved = (await center(page)).y - before.y;
  expect(moved).toBeGreaterThan(0.5);
  expect(moved).toBeLessThan(5);
  await expectMapDrawn(page);
});

test("máy chủ tắt thì báo cho người chơi, bật lại thì tự vào lại", async ({ page, game }) => {
  await page.goto(game.url);
  await expect(page.getByTestId("status")).toHaveText("Trực tuyến");
  await game.stopServer();
  await expect(page.getByTestId("status")).toHaveText("Đang nối lại");
  await expect(page.getByText("Mất kết nối với máy chủ")).toBeVisible();
  await game.startServer();
  await expect(page.getByTestId("status")).toHaveText("Trực tuyến", { timeout: 15_000 });
  await expect(page.getByText("Mất kết nối với máy chủ")).toBeHidden();
  await expectMapDrawn(page);
});

test("trình duyệt thu hồi WebGL rồi trả lại thì bản đồ được vẽ lại", async ({ page, game }) => {
  await page.goto(game.url);
  await expectMapDrawn(page);
  await page.evaluate(async () => {
    const gl = document.querySelector<HTMLCanvasElement>("#world")!.getContext("webgl2")!;
    const lose = gl.getExtension("WEBGL_lose_context")!;
    lose.loseContext();
    await new Promise((done) => setTimeout(done, 300));
    lose.restoreContext();
  });
  await expectMapDrawn(page);
});
