import { type BrowserContext, expect, test as base, type Locator, type Page } from "@playwright/test";
import type { BuildingId, SectId } from "@smtb/config";
import { buildings } from "@smtb/text";
import { GameServer, type Profile } from "./server.ts";

export { expect, GameServer };

/** Nhãn cho bài chỉ cần chạy ở một cỡ màn hình, xem `playwright.config.ts`. */
export const PC = { tag: "@máy-tính" };
export const PHONE = { tag: "@điện-thoại" };

type Cell = { x: number; y: number };
type Panel = "quests" | "activities" | "heroes" | "guild" | "bag" | "library" | "reports" | "ranking" | "settings";
const inDrawer = new Set<Panel>(["bag", "library", "reports", "ranking", "settings"]);

/**
 * Máy của CI vẽ chậm. Bấm lại khi bảng chỉ mới sắp mở thì cú bấm sau lại đóng nó, nên ở đó đợi lâu hơn trước khi thử lại.
 */
const SLOW = process.env.CI ? 5 : 1;

/** Một người chơi ngồi trước một trình duyệt. */
export class Seat {
  readonly page: Page;
  readonly name: string;
  readonly server: GameServer;
  /** Lỗi trình duyệt ghi ra. Bài nào xong cũng phải rỗng. */
  readonly errors: string[] = [];
  /** Mọi tin máy chủ đã gửi cho trình duyệt này, để biết chắc nó có bị lộ điều gì không. */
  readonly #heard: string[] = [];
  id = "";
  recoveryCode = "";

  constructor(page: Page, server: GameServer, name: string) {
    this.page = page;
    this.server = server;
    this.name = name;
    page.on("pageerror", (error) => this.errors.push(`${name}: ${error.stack ?? error.message}`));
    page.on("websocket", (socket) => socket.on("framereceived", ({ payload }) => void this.#heard.push(payload.toString())));
    page.on("console", (message) => {
      // Lúc máy chủ tắt, trình duyệt tự ghi lỗi mỗi lần nối hụt.
      if (message.type() === "error" && !/WebSocket connection to .* failed/.test(message.text())) this.errors.push(`${name}: ${message.text()}`);
    });
  }

  /** Trạng thái thật của người này trên máy chủ. */
  get state() {
    return this.server.player(this.id);
  }

  get armies() {
    return [...this.server.game.state.armies.values()].filter((army) => army.owner === this.id);
  }

  /** Máy chủ đã từng nhắc tới mã này, hay gửi tin có dạng này, cho trình duyệt này chưa. */
  heard(what: string | RegExp): boolean {
    return this.#heard.some((payload) => (typeof what === "string" ? payload.includes(`"${what}"`) : what.test(payload)));
  }

  /** Quên những gì đã nghe, để chỉ xét từ lúc này. */
  forget(): void {
    this.#heard.length = 0;
  }

  tid(id: string): Locator {
    return this.page.getByTestId(id);
  }

  /** Mọi thứ có `data-testid` bắt đầu như vậy. */
  like(prefix: string): Locator {
    return this.page.locator(`[data-testid^="${prefix}"]`);
  }

  click(id: string): Promise<void> {
    return this.tid(id).click();
  }

  toast(text: string | RegExp): Locator {
    return this.page.locator(".toast").filter({ hasText: text });
  }

  async enter(): Promise<void> {
    await this.page.goto(this.server.url);
    await expect(this.tid("status")).toHaveText("Trực tuyến");
  }

  async open(panel: Panel): Promise<void> {
    // Trên điện thoại, vài mục nằm trong ngăn "Thêm".
    if (inDrawer.has(panel) && (await this.tid("nav-more").isVisible())) await this.click("nav-more");
    await this.click(`nav-${panel}`);
  }

  /** Bấm vào một công trình trong núi, ngay dưới biển tên của nó, tới khi bảng của nó mở. */
  async openBuilding(id: BuildingId): Promise<void> {
    const label = this.page.getByText(buildings[id].name, { exact: true });
    await expect(async () => {
      const box = (await label.boundingBox())!;
      await this.page.mouse.click(box.x + box.width / 2, box.y + box.height + 14);
      await expect(this.tid(`building-${id}`)).toBeVisible({ timeout: 1_500 * SLOW });
    }).toPass();
  }

  async openActivity(tab: string): Promise<void> {
    await this.open("activities");
    await this.click(`open-${tab}`);
    await expect(this.tid(`activity-${tab}`)).toBeVisible();
  }

  /** Khép màn chào người mới gia nhập. */
  async welcome(): Promise<void> {
    await this.tid("hero-joined").getByRole("button", { name: "Đóng" }).click();
  }

  /** Ra giang hồ tìm một người qua Bảng Phong Vân và hồ sơ, tới khi thẻ của họ hiện trên bản đồ. */
  async find(name: string): Promise<void> {
    await this.open("ranking");
    await this.tid("ranking-panel").getByText(name, { exact: true }).click();
    await this.click("profile-go");
    await expect(this.tid("selection")).toContainText(name);
  }

  /** Ra giang hồ, đưa camera tới ô này bằng bản đồ nhỏ và đợi tới nơi. */
  async lookAt({ x, y }: Cell): Promise<void> {
    // Dòng `?debug` cho biết camera đang ở ô nào.
    if (!this.page.url().includes("?debug")) await this.page.goto(`${this.server.url}/?debug`);
    if (!(await this.tid("minimap").isVisible())) await this.click("toggle-scene");
    const map = (await this.tid("minimap").boundingBox())!;
    const { mapSize } = this.server.game.state.world;
    await this.page.mouse.click(map.x + ((x + 0.5) / mapSize) * map.width, map.y + ((y + 0.5) / mapSize) * map.height);
    // Chạm vào đất lúc camera đang bay thì nó dừng lại, nên đợi tới nơi và đứng hẳn. Một điểm trên bản đồ nhỏ rộng hơn một ô.
    let last: Cell | undefined;
    await expect(async () => {
      const at = await center(this.page);
      const still = at.x === last?.x && at.y === last.y;
      last = at;
      expect(still && Math.hypot(at.x - x, at.y - y) < 3).toBe(true);
    }).toPass({ intervals: [1_100] });
  }

  /** Cạnh một ô trên màn hình ở mức phóng ban đầu. Nhìn nghiêng nên ô thấp hơn bề ngang. */
  get #cell() {
    const width = this.page.viewportSize()!.height / 22;
    return { width, height: width * 0.7 };
  }

  /** Ô này đang nằm đâu trên màn hình. */
  async spot({ x, y }: Cell): Promise<Cell> {
    const at = await center(this.page);
    const { width, height } = this.page.viewportSize()!;
    return { x: width / 2 + (x + 0.5 - at.x) * this.#cell.width, y: height / 2 + (y + 0.5 - at.y) * this.#cell.height };
  }

  /** Tới ô này rồi chạm vào vật đứng ở đó, tới khi thẻ của nó có nút cần tìm. */
  async tap(cell: Cell, action: string): Promise<void> {
    await this.lookAt(cell);
    const spot = await this.spot(cell);
    await expect(async () => {
      // Đất cao thì vật hiện cao hơn ô của nó.
      for (const up of [0.7, 1.4, 0, 2]) {
        await this.page.mouse.click(spot.x, spot.y - up * this.#cell.width);
        if (await this.tid(action).waitFor({ timeout: 700 * SLOW }).then(() => true, () => false)) return;
      }
      throw new Error(`chạm vào ô ${cell.x}, ${cell.y} mà không thấy nút ${action}`);
    }).toPass();
  }

  /** Chạm lên mặt đất tới khi bảng này ghi đúng ô cần chọn. Trả về chỗ đã chạm trên màn hình. */
  async pick(cell: Cell, panel: string): Promise<Cell> {
    const start = await this.spot(cell);
    let spot = start;
    await expect(async () => {
      const before = await this.cellIn(panel);
      const top = await this.page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, spot);
      expect(top, `chỗ cần chạm (${Math.round(spot.x)}, ${Math.round(spot.y)}) bị giao diện che`).toBe("world");
      await this.page.mouse.click(spot.x, spot.y);
      // Cảnh 3D báo ô mới sau vài khung hình. Đọc vội thì gặp số cũ, bù theo đó sẽ trôi đi chỗ khác.
      const moved = async () => JSON.stringify(await this.cellIn(panel)) !== JSON.stringify(before);
      await expect.poll(moved, { timeout: 1_500 * SLOW }).toBe(true).catch(() => {});
      const got = await this.cellIn(panel);
      // Đất cao thấp làm điểm chạm lệch đi, lần sau bù lại. Lệch quá ba ô là đã đọc nhầm, làm lại từ đầu.
      const next = { x: spot.x + (cell.x - got.x) * this.#cell.width, y: spot.y + (cell.y - got.y) * this.#cell.height };
      if (got.x !== cell.x || got.y !== cell.y) spot = Math.hypot(next.x - start.x, next.y - start.y) < 3 * this.#cell.width ? next : start;
      expect(got).toEqual(cell);
    }).toPass();
    return spot;
  }

  /** Ô đang ghi trên một bảng. */
  async cellIn(panel: string): Promise<Cell> {
    const [, x, y] = /Ô (\d+), (\d+)/.exec(await this.tid(panel).innerText()) ?? [];
    return { x: Number(x), y: Number(y) };
  }

  /** Giữ rồi kéo trên khung cảnh một quãng tính bằng ô: bằng ngón tay trên điện thoại, bằng chuột trên máy tính. */
  async drag(from: Cell, dx: number, dy: number): Promise<void> {
    const steps = [0.25, 0.5, 0.75, 1].map((t) => ({ x: from.x + dx * this.#cell.width * t, y: from.y + dy * this.#cell.height * t }));
    if (!(await this.page.evaluate(() => navigator.maxTouchPoints > 0))) {
      const { mouse } = this.page;
      await mouse.move(from.x, from.y);
      await mouse.down();
      for (const at of steps) await mouse.move(at.x, at.y);
      return mouse.up();
    }
    const cdp = await this.page.context().newCDPSession(this.page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: Cell[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", from);
    for (const at of steps) await touch("touchMove", at);
    await touch("touchEnd");
  }

  /**
   * Bật chế độ đặt rồi chọn đúng ô này. Bảng đặt che nửa dưới màn hình, nên nhìn lệch xuống một chút cho ô nằm trên
   * nó. Lệch nhiều quá thì trên điện thoại ô lại chui xuống dưới nút "Tìm".
   */
  async aim(kind: "trap" | "tower" | "ambush", cell: Cell): Promise<Cell> {
    await this.lookAt({ x: cell.x, y: cell.y + 2 });
    await this.click(`place-${kind}`);
    // Bật chế độ đặt thì camera bay tới ô hợp lệ gần nhất. Đợi nó chọn xong ô rồi mới đưa camera về chỗ cần đặt.
    await expect(this.tid("placing-panel")).toContainText(/Ô \d+, \d+/);
    await this.lookAt({ x: cell.x, y: cell.y + 2 });
    return this.pick(cell, "placing-panel");
  }

  /** Bỏ qua màn diễn trận rồi đóng bảng kết quả. Trả về kết quả hiện trên đó. */
  async finishBattle(): Promise<string | null> {
    await this.click("battle-skip");
    const outcome = await this.tid("battle-result").getAttribute("data-outcome");
    await this.click("battle-done");
    return outcome;
  }
}

/** Trình duyệt của người chơi thứ hai: cửa sổ hẹp như điện thoại cho nhẹ máy, bấm bằng chuột. */
export const apartScreen = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false };

type Options = {
  profile?: Profile;
  /** Mở trong một trình duyệt khác, xem `apartScreen`. Mặc định là trang chính của bài, theo cỡ màn hình đang thử. */
  apart?: boolean;
};

export const test = base.extend<{ server: GameServer; join: (name: string, sect: SectId, options?: Options) => Promise<Seat>; seat: (page: Page, name: string) => Promise<Seat> }>({
  server: async ({}, use) => {
    const server = await GameServer.start();
    await use(server);
    await server.down();
    expect(server.errors, "máy chủ không được ghi lỗi").toEqual([]);
  },

  /** Ngồi vào một trang đã mở: theo dõi lỗi, và chọn hình "Nhẹ" trong Cài đặt vì máy thử vẽ bằng CPU. */
  seat: async ({ server }, use) => {
    const seats: Seat[] = [];
    await use(async (page, name) => {
      const seat = new Seat(page, server, name);
      seats.push(seat);
      await page.context().addInitScript(() => {
        if (!localStorage.getItem("smtb:settings")) localStorage.setItem("smtb:settings", JSON.stringify({ quality: "low", sound: false }));
      });
      return seat;
    });
    expect(seats.flatMap((seat) => seat.errors), "trình duyệt không được ghi lỗi").toEqual([]);
  },

  /** Người đã có sơn môn: đăng ký qua HTTP, dựng tình huống rồi mở game bằng cookie của họ. */
  join: async ({ server, seat, page, browser }, use) => {
    const extra: BrowserContext[] = [];
    await use(async (name, sect, { profile, apart } = {}) => {
      const { id, cookie, recoveryCode } = await server.register(name, sect);
      if (profile) server.shape(id, profile);
      let tab = page;
      if (apart) {
        const context = await browser.newContext(apartScreen);
        extra.push(context);
        tab = await context.newPage();
      }
      const player = await seat(tab, name);
      player.id = id;
      player.recoveryCode = recoveryCode;
      await tab.context().addCookies([{ name: "smtb_session", value: cookie, url: server.url }]);
      await player.enter();
      return player;
    });
    // Để lại thì nó cứ vẽ và nối lại suốt các bài sau, làm máy chậm dần.
    for (const context of extra) await context.close();
  },
});

/** Phần khung cảnh có hình thật. Một màu phẳng, đen hay trắng đều tính là chưa vẽ. */
async function drawnShare(page: Page): Promise<number> {
  const png = (await page.locator("#world").screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { width, height } = image;
    const pixels = context.getImageData(0, Math.floor(height * 0.3), width, Math.floor(height * 0.35)).data;
    const seen = new Map<number, number>();
    for (let i = 0; i < pixels.length; i += 4) {
      const color = ((pixels[i]! >> 3) << 10) | ((pixels[i + 1]! >> 3) << 5) | (pixels[i + 2]! >> 3);
      seen.set(color, (seen.get(color) ?? 0) + 1);
    }
    return 1 - Math.max(...seen.values()) / (pixels.length / 4);
  }, png);
}

export async function expectDrawn(page: Page): Promise<void> {
  await expect.poll(() => drawnShare(page), { message: "khung cảnh 3D phải được vẽ" }).toBeGreaterThan(0.5);
}

/** Ô ở giữa màn hình, đọc từ dòng `?debug` (cập nhật mỗi giây). */
export async function center(page: Page): Promise<{ x: number; y: number }> {
  const match = /ô ([\d.-]+), ([\d.-]+)/.exec(await page.locator(".debug").innerText());
  return { x: Number(match?.[1]), y: Number(match?.[2]) };
}
