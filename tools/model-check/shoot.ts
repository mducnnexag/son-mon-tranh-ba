/**
 * Chụp model 3D để kiểm tra: `node tools/model-check/shoot.ts <thư mục ra> [lọc...] [--size 320] [--faces]`.
 * Sau đó chạy `check.py` trên thư mục đó. Xem README.md cùng chỗ.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium, type Page } from "@playwright/test";
import { createServer } from "vite";
import type { FaceShot, Shot } from "./page.ts";

const { positionals, values } = parseArgs({ allowPositionals: true, options: { size: { type: "string", default: "160" }, faces: { type: "boolean", default: false } } });
const [out = "model-check-out", ...filters] = positionals;
const root = resolve(import.meta.dirname, "../..");
const YAWS = [0, 45, 90, 135, 180, 225, 270, 315];
const size = Number(values.size);
/** Góc nghiêng camera khi chơi ở mức gần. */
const PITCH = 48;
/** Ảnh mặt chụp gấp đôi cỡ đo để `faces.py` thu lại cho mịn. */
const FACE_PX = 600;

await mkdir(out, { recursive: true });
// Cổng và bộ nhớ đệm riêng cho từng lần chạy, để nhiều người chụp cùng lúc không giẫm lên nhau.
const cacheDir = await mkdtemp(join(tmpdir(), "model-check-"));
const vite = await createServer({
  root: resolve(root, "apps/client"),
  cacheDir,
  logLevel: "error",
  server: { port: 5290, host: "127.0.0.1", hmr: false, watch: null },
});
await vite.listen();
const { port } = vite.httpServer!.address() as AddressInfo;
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  // Trang trống cùng nguồn với Vite, không mở game.
  await page.route("**/blank", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto(`http://127.0.0.1:${port}/blank`);
  const module = `/@fs${resolve(import.meta.dirname, "page.ts")}`;
  const ids: string[] = await page.evaluate(async ([path, wanted]) => (await import(path)).select(wanted), [module, filters] as const);
  if (!ids.length) throw new Error(`không có model nào khớp "${filters.join(" ")}"`);
  console.log(`${values.faces ? await shootFaces(page, module, ids) : await shootModels(page, module, ids)} vào ${out}`);
} finally {
  await browser.close();
  await vite.close();
  await rm(cacheDir, { recursive: true, force: true });
}

function save(file: string, url: string): Promise<void> {
  return writeFile(resolve(out, file), Buffer.from(url.split(",")[1]!, "base64"));
}

async function shootModels(page: Page, module: string, ids: string[]): Promise<string> {
  const models = [];
  for (const id of ids) {
    for (const lod of ["near", "far"] as const) {
      const shot: Shot | null = await page.evaluate(
        async ([path, model, version, px, yaws, pitch]) => (await import(path)).shoot(model, version, px, yaws, pitch),
        [module, id, lod, size, YAWS, PITCH] as const,
      );
      if (!shot) continue;
      const { url, ...measures } = shot;
      const file = `${id.replaceAll(":", "-")}${lod === "far" ? ".far" : ""}.png`;
      await save(file, url);
      models.push({ id, lod, file, ...measures });
    }
    const face: string | null = await page.evaluate(async ([path, model, px]) => (await import(path)).face(model, px), [module, id, size] as const);
    if (face) await save(`${id.replaceAll(":", "-")}.portrait.png`, face);
  }
  await writeFile(resolve(out, "models.json"), JSON.stringify({ size, yaws: YAWS, pitch: PITCH, models }, null, 1));
  const far = models.filter((m) => m.lod === "far").length;
  return `đã chụp ${models.length - far} model và ${far} bản xa`;
}

async function shootFaces(page: Page, module: string, ids: string[]): Promise<string> {
  const faces = [];
  for (const id of ids) {
    const shot: FaceShot | null = await page.evaluate(async ([path, model, px]) => (await import(path)).shootFace(model, px), [module, id, FACE_PX] as const);
    if (!shot) continue;
    const file = `${id.replaceAll(":", "-")}.face.png`;
    await save(file, shot.url);
    faces.push({ id, file, open: shot.open });
  }
  await writeFile(resolve(out, "faces.json"), JSON.stringify(faces, null, 1));
  return `đã chụp ${faces.length} khuôn mặt`;
}
