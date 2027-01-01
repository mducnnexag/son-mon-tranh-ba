/**
 * Chụp mọi model 3D để kiểm tra: `node tools/model-check/shoot.ts <thư mục ra> [lọc]`.
 * Sau đó chạy `check.py` trên thư mục đó. Xem README.md cùng chỗ.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [out = "model-check-out", filter = ""] = process.argv.slice(2);
const root = resolve(import.meta.dirname, "../..");
const YAWS = [0, 45, 90, 135, 180, 225, 270, 315];
const LARGE = 160;
/** Góc nghiêng camera khi chơi ở mức gần. */
const PITCH = 48;

await mkdir(out, { recursive: true });
const vite = await createServer({ root: resolve(root, "apps/client"), logLevel: "error", server: { port: 5290, host: "127.0.0.1", hmr: false } });
await vite.listen();
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  // Trang trống cùng nguồn với Vite, không mở game.
  await page.route("**/blank", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto("http://127.0.0.1:5290/blank");
  const module = `/@fs${resolve(import.meta.dirname, "page.ts")}`;
  const ids: string[] = await page.evaluate(async (path) => (await import(path)).ids, module);
  const models = [];
  for (const id of ids.filter((name) => name.includes(filter))) {
    const shot: { url: string; triangles: number; radius: number; height: number; width: number } = await page.evaluate(
      async ([path, model, size, yaws, pitch]) => (await import(path as string)).shoot(model, size, yaws, pitch),
      [module, id, LARGE, YAWS, PITCH] as const,
    );
    const file = `${id.replaceAll(":", "-")}.png`;
    await writeFile(resolve(out, file), Buffer.from(shot.url.split(",")[1]!, "base64"));
    const { url: _url, ...measures } = shot;
    models.push({ id, file, ...measures });
  }
  await writeFile(resolve(out, "models.json"), JSON.stringify({ size: LARGE, yaws: YAWS, pitch: PITCH, models }, null, 1));
  console.log(`đã chụp ${models.length} model vào ${out}`);
} finally {
  await browser.close();
  await vite.close();
}
