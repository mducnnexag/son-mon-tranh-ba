import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { expect, test as base, type Page } from "@playwright/test";

/** Mở cả hai cổng cùng lúc rồi mới đóng, để hệ điều hành không đưa trùng một cổng. */
async function twoFreePorts(): Promise<[number, number]> {
  const probes = [createServer(), createServer()];
  const ports = await Promise.all(
    probes.map(async (probe) => {
      await once(probe.listen(0, "127.0.0.1"), "listening");
      return (probe.address() as { port: number }).port;
    }),
  );
  for (const probe of probes) probe.close();
  return [ports[0]!, ports[1]!];
}

async function waitFor(url: string, child: ChildProcess): Promise<void> {
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null) throw new Error(`tiến trình phục vụ ${url} đã thoát với mã ${child.exitCode}`);
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error(`không mở được ${url}`);
}

async function stop(child: ChildProcess | null, signal: NodeJS.Signals): Promise<void> {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill(signal);
  await once(child, "exit");
}

/** Mỗi bài có máy chủ game riêng, để bài này tắt máy chủ không ảnh hưởng bài khác. */
export class Game {
  readonly url: string;
  #serverPort: number;
  #server: ChildProcess | null = null;
  #web: ChildProcess | null = null;

  private constructor(serverPort: number, webPort: number) {
    this.#serverPort = serverPort;
    this.url = `http://localhost:${webPort}`;
  }

  static async launch(): Promise<Game> {
    const [serverPort, webPort] = await twoFreePorts();
    const game = new Game(serverPort, webPort);
    try {
      await game.startServer();
      await game.#startWeb(serverPort, webPort);
    } catch (error) {
      await game.close();
      throw error;
    }
    return game;
  }

  async #startWeb(serverPort: number, webPort: number): Promise<void> {
    this.#web = spawn(
      process.execPath,
      // Vite chỉ cho một bản preview mỗi dự án. Ở đây cố ý chạy nhiều bản song song, và chúng chỉ đọc file.
      ["../../node_modules/vite/bin/vite.js", "preview", "--port", String(webPort), "--strictPort", "--bypass-lock"],
      { cwd: "apps/client", env: { ...process.env, SERVER_URL: `http://127.0.0.1:${serverPort}` }, stdio: ["ignore", "ignore", "inherit"] },
    );
    await waitFor(this.url, this.#web);
  }

  async startServer(): Promise<void> {
    const { DATABASE_URL: _unused, ...env } = process.env;
    this.#server = spawn(process.execPath, ["apps/server/src/main.ts"], {
      env: { ...env, PORT: String(this.#serverPort), HOST: "127.0.0.1", WORLD_SEED: "20270101" },
      stdio: ["ignore", "ignore", "inherit"],
    });
    await waitFor(`http://127.0.0.1:${this.#serverPort}/healthz`, this.#server);
  }

  async stopServer(): Promise<void> {
    await stop(this.#server, "SIGKILL");
  }

  async close(): Promise<void> {
    await Promise.all([stop(this.#server, "SIGKILL"), stop(this.#web, "SIGKILL")]);
  }
}

export const test = base.extend<{ game: Game }>({
  game: async ({}, use) => {
    const game = await Game.launch();
    await use(game);
    await game.close();
  },
});

/** Phần màn hình có đất hoặc nước. Màu nền, đen và trắng đều tính là chưa vẽ. */
async function drawnShare(page: Page): Promise<number> {
  const png = (await page.locator("#world").screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { width, height } = image;
    const pixels = context.getImageData(0, Math.floor(height * 0.3), width, Math.floor(height * 0.6)).data;
    const blanks = [[0xd8, 0xd3, 0xc3], [0, 0, 0], [255, 255, 255]];
    let drawn = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const isBlank = blanks.some((blank) => blank.every((value, channel) => Math.abs(pixels[i + channel]! - value) < 4));
      if (!isBlank) drawn++;
    }
    return drawn / (pixels.length / 4);
  }, png);
}

/** Ở sát rìa bản đồ thì nửa màn hình là nền trống, nên chỉ đòi 30%. */
export async function expectMapDrawn(page: Page): Promise<void> {
  await expect.poll(() => drawnShare(page), { message: "bản đồ phải được vẽ" }).toBeGreaterThan(0.3);
}

/** Ô ở giữa màn hình, đọc từ dòng `?debug` (cập nhật mỗi giây). */
export async function center(page: Page): Promise<{ x: number; y: number }> {
  const match = /ô ([\d.-]+), ([\d.-]+)/.exec(await page.locator(".debug").innerText());
  return { x: Number(match![1]), y: Number(match![2]) };
}

/** Giờ giang hồ đang hiện trên màn hình, tính bằng giây. */
export async function shownSeconds(page: Page): Promise<number> {
  const [h, m, s] = (await page.getByTestId("world-time").innerText()).split(":").map(Number);
  return h! * 3600 + m! * 60 + s!;
}
