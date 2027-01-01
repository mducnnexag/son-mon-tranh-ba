/**
 * Chơi thử trên trình duyệt ngoài Chrome: `npm run build && node tools/browser-check/run.ts <webkit | firefox> [thư mục ảnh]`.
 *
 * - `webkit` là nhân của Safari. Cần Linux có `webkit2gtk-driver` và `xvfb` (Ubuntu: `apt-get install webkit2gtk-driver xvfb`).
 *   Không phải Safari thật: cùng bộ dựng trang và bộ chạy mã, khác phần hệ điều hành (chữ, âm thanh, card đồ họa, thanh địa chỉ
 *   của iPhone). Đạt ở đây thì vẫn phải thử lại trên iPhone.
 * - `firefox` là Firefox thật. Cần `geckodriver` và `firefox`; không nằm trong PATH thì đặt GECKODRIVER và FIREFOX.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { GameServer } from "../../e2e/server.ts";

const [kind = "webkit", OUT = `test-results/${kind}`] = process.argv.slice(2);
if (kind !== "webkit" && kind !== "firefox") throw new Error("Chọn webkit hoặc firefox");
const env = process.env;
const DISPLAY = ":97";
/** Cách bật từng trình duyệt, và những gì nó in ra khi trang gặp lỗi. */
const KINDS = {
  webkit: {
    driver: ["WebKitWebDriver", "--port=4555"],
    env: { GDK_BACKEND: "x11", WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: "1", NO_AT_BRIDGE: "1", LIBGL_ALWAYS_SOFTWARE: "1" },
    capabilities: (width: number, height: number) => ({
      "webkitgtk:browserOptions": {
        binary: env.WEBKIT_BROWSER ?? "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser",
        args: ["--automation", `--geometry=${width}x${height}`, "--enable-write-console-messages-to-stdout=true"],
      },
    }),
    complaint: /CONSOLE.*(ERROR|WARN)|JS ERROR/i,
  },
  firefox: {
    driver: [env.GECKODRIVER ?? "geckodriver", "--port=4555"],
    env: { LIBGL_ALWAYS_SOFTWARE: "1" },
    capabilities: () => ({
      "moz:firefoxOptions": {
        ...(env.FIREFOX && { binary: env.FIREFOX }),
        // Máy thử không có card đồ họa: cho phép vẽ bằng bộ xử lý. Lỗi trong trang thì in ra ngoài.
        prefs: { "webgl.force-enabled": true, "devtools.console.stdout.content": true, "browser.dom.window.dump.enabled": true },
      },
    }),
    complaint: /^(JavaScript (error|warning)|console\.(error|warn)):/i,
  },
}[kind];
const DRIVER = "http://127.0.0.1:4555";
const SIZES = { "dien-thoai": [390, 844], "may-tinh": [1280, 720] } as const;
const running: ChildProcess[] = [];
const printed: string[] = [];

function launch(command: string, args: string[], env: NodeJS.ProcessEnv = {}): void {
  const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (text) => printed.push(String(text)));
  running.push(child);
}

async function call(method: string, path: string, body?: object): Promise<any> {
  const response = await fetch(DRIVER + path, { method, ...(body && { headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify(body) }) });
  const { value } = (await response.json()) as { value: any };
  if (!response.ok) throw new Error(`${path}: ${value?.error} ${value?.message}`);
  return value;
}

/** Một cửa sổ trình duyệt. */
class Page {
  readonly id: string;
  constructor(id: string) {
    this.id = id;
  }

  static async open(width: number, height: number): Promise<Page> {
    const { sessionId } = await call("POST", "/session", { capabilities: { alwaysMatch: KINDS.capabilities(width, height) } });
    const page = new Page(sessionId);
    await page.send("POST", "/window/rect", { width, height }).catch(() => {});
    // Khung cửa sổ ăn mất một phần: nới ra cho phần trang đúng cỡ cần thử.
    const [w, h] = await page.run<[number, number]>("return [innerWidth, innerHeight]");
    if (w !== width || h !== height) await page.send("POST", "/window/rect", { width: 2 * width - w, height: 2 * height - h }).catch(() => {});
    return page;
  }

  send(method: string, path: string, body?: object): Promise<any> {
    return call(method, `/session/${this.id}${path}`, body);
  }
  run<T>(script: string, ...args: unknown[]): Promise<T> {
    return this.send("POST", "/execute/sync", { script, args });
  }
  async shot(name: string): Promise<void> {
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(await this.send("GET", "/screenshot"), "base64"));
  }
  async until(what: string, script: string, limit = 30_000): Promise<void> {
    for (const start = Date.now(); !(await this.run<boolean>(`return !!(${script})`)); await sleep(150)) if (Date.now() - start > limit) throw new Error(`chờ mãi không thấy: ${what}`);
  }
  /** Bấm bằng chuột thật vào giữa một chỗ. */
  async press(x: number, y: number): Promise<void> {
    const at = { x: Math.round(x), y: Math.round(y) };
    const actions = [{ type: "pointerMove", duration: 0, ...at }, { type: "pointerDown", button: 0 }, { type: "pause", duration: 40 }, { type: "pointerUp", button: 0 }];
    await this.send("POST", "/actions", { actions: [{ type: "pointer", id: "chuot", parameters: { pointerType: "mouse" }, actions }] });
  }
  async click(id: string): Promise<void> {
    await this.until(`nút ${id}`, `document.querySelector('[data-testid="${id}"]')?.offsetWidth`);
    const at = await this.run<{ x: number; y: number }>(`const el = document.querySelector('[data-testid="${id}"]'); el.scrollIntoView({ block: "nearest" }); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }`);
    await this.press(at.x, at.y);
  }
  async type(id: string, text: string): Promise<void> {
    const found = await this.send("POST", "/element", { using: "css selector", value: `[data-testid="${id}"]` });
    await this.send("POST", `/element/${Object.values(found)[0]}/value`, { text });
  }
}

/** Người mới lập môn phái rồi chỉ bấm theo vòng chỉ dẫn tới khi thắng toán sơn tặc đầu tiên. */
async function play(size: keyof typeof SIZES): Promise<void> {
  const server = await GameServer.start();
  const page = await Page.open(SIZES[size][0], SIZES[size][1]);
  const name = "Thanh Phong";
  try {
    await page.send("POST", "/url", { url: server.url });
    console.log(size, await page.run("return navigator.userAgent + `, trang ${innerWidth}×${innerHeight}`"));
    await page.run(`window.__loi = []; addEventListener("error", (e) => __loi.push(String(e.message))); addEventListener("unhandledrejection", (e) => __loi.push(String(e.reason?.stack ?? e.reason)))`);
    await page.click("sect-hoa_son");
    await sleep(1_500);
    await page.shot(`${size}-1-chon-phai`);
    await page.click("choose-sect");
    await page.type("name", name);
    await page.click("enter");
    await page.click("recovery-done");
    await page.until("trạng thái trực tuyến", `document.querySelector('[data-testid="status"]')?.textContent === "Trực tuyến"`);
    await sleep(2_500);
    await page.shot(`${size}-2-son-mon`);
    const player = [...server.game.state.players.values()].find((entry) => entry.name === name)!;
    let fought = false;
    for (let step = 0; player.stats.bandits === 0; step++) {
      if (step > 90) throw new Error("theo vòng chỉ dẫn mãi không xong");
      const at = await page.run<{ x: number; y: number } | null>(`
        const shown = [...document.querySelectorAll('.dialog button:enabled, [data-testid="battle-skip"], [data-testid="battle-done"]')].filter((b) => b.offsetWidth).at(-1);
        const ring = document.querySelector('[data-testid="guide-ring"]');
        const el = shown ?? (ring && !ring.hidden ? ring : null);
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };`);
      if (!fought && [...server.game.state.armies.values()].some((army) => army.owner === player.id && army.state === "fight")) {
        fought = true;
        await sleep(2_000);
        await page.shot(`${size}-3-tran-dau`);
      }
      if (at) await page.press(at.x, at.y);
      await sleep(at ? 500 : 2_800);
      if (!at && !(await page.run("return !document.querySelector('[data-testid=\"guide-ring\"]')?.hidden"))) server.skip(fought ? 20 : 8);
    }
    await sleep(1_500);
    await page.shot(`${size}-4-thang`);
    const wide = await page.run<number>("return document.documentElement.scrollWidth - innerWidth");
    const gl = await page.run<string>(`const gl = document.createElement("canvas").getContext("webgl2"); return gl ? gl.getParameter(gl.VERSION) : "không có WebGL2"`);
    const sound = await page.run<string>(`return typeof AudioContext`);
    console.log(size, `thắng trận đầu, đồ họa: ${gl}, âm thanh: ${sound}, trang tràn ngang ${wide}px`);
    const errors = [...(await page.run<string[]>("return __loi")), ...server.errors];
    if (errors.length || wide > 0) throw new Error(errors.join("\n") || "trang bị tràn ngang");
  } catch (error) {
    await page.shot(`${size}-loi`).catch(() => {});
    throw error;
  } finally {
    await page.send("DELETE", "").catch(() => {});
    await server.down();
  }
}

mkdirSync(OUT, { recursive: true });
let failed = false;
try {
  launch("Xvfb", [DISPLAY, "-screen", "0", "1400x1000x24"]);
  launch(KINDS.driver[0]!, KINDS.driver.slice(1), { DISPLAY, ...KINDS.env });
  await sleep(1_500);
  for (const size of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
    await play(size).catch((error) => {
      failed = true;
      console.error(size, "LỖI:", error.message);
    });
  }
} finally {
  for (const child of running.reverse()) child.kill();
}
const complaints = [...new Set(printed.join("").split("\n").filter((line) => KINDS.complaint.test(line)))];
if (complaints.length) console.log("Trình duyệt ghi:\n" + complaints.slice(0, 20).join("\n"));
process.exit(failed || complaints.some((line) => /error/i.test(line)) ? 1 : 0);
