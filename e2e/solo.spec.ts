import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

/** Bản chơi một mình là file tĩnh, có thể nằm trong thư mục con và trong khung chặn mọi kết nối ra ngoài. */
const DIST = fileURLToPath(new URL("../apps/client/dist-solo/", import.meta.url));
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const POLICY = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src data: blob:; connect-src 'self'; worker-src 'self' blob:";
const FRAME = '<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><iframe sandbox="allow-scripts allow-same-origin allow-forms" style="border:0;width:100vw;height:100vh" src="/thu/muc/"></iframe>';

const host = createServer((request, response) => {
  const path = request.url!.split("?")[0]!;
  if (path === "/") return void response.writeHead(200, { "content-type": TYPES[".html"] }).end(FRAME);
  try {
    const file = readFileSync(DIST + (path.replace(/^\/thu\/muc\//, "") || "index.html"));
    response.writeHead(200, { "content-type": TYPES[extname(path) || ".html"] ?? "application/octet-stream", "content-security-policy": POLICY }).end(file);
  } catch {
    response.writeHead(404).end();
  }
});
test.beforeAll(() => new Promise<void>((done) => void host.listen(0, "127.0.0.1", done)));
test.afterAll(() => void host.close());

test("bản chơi một mình: lập phái, tua giờ, chép nhật ký, tải lại vẫn còn sơn môn @điện-thoại", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const address = host.address() as { port: number };
  await page.goto(`http://127.0.0.1:${address.port}/`);
  const game = page.frameLocator("iframe");
  const online = () => expect(game.getByTestId("status")).toHaveText("Trực tuyến", { timeout: 30_000 });

  await game.getByTestId("sect-hoa_son").click();
  await expect(game.getByTestId("toggle-recover")).toHaveCount(0);
  await game.getByTestId("choose-sect").click();
  await game.getByTestId("name").fill("Thanh Phong");
  await game.getByTestId("enter").click();
  await online();

  await game.getByTestId("nav-more").click();
  await game.getByTestId("nav-settings").click();
  await expect(game.getByTestId("sign-out")).toHaveCount(0);
  await game.getByTestId("skip-60").click();
  await expect(game.locator(".toast").filter({ hasText: "trôi thêm" })).toBeVisible({ timeout: 60_000 });
  await game.getByTestId("copy-diary").click();
  // Khung này không cho chép, nên nhật ký phải hiện ra để tự chọn.
  await expect(game.locator(".solo-diary")).toHaveValue(/tua 60 phút, giờ giang hồ 1:[\s\S]*register hoa_son/);

  // Góp ý nằm ngay trong nhật ký, vì bản này không tự gửi gì đi.
  await game.getByTestId("open-survey").click();
  await game.getByTestId("survey-4").click();
  await game.getByTestId("survey-yes").click();
  await game.getByTestId("survey-send").click();
  await game.getByTestId("survey-thanks").getByTestId("copy-diary").click();
  await expect(game.locator(".solo-diary")).toHaveValue(/survey free 4 yes/);
  await game.getByTestId("survey-close").click();

  // Chờ một nhịp ghi.
  await page.waitForTimeout(1_500);
  await page.reload();
  await online();
  await expect(game.getByText("Thanh Phong").first()).toBeVisible();
  expect(errors).toEqual([]);
});
