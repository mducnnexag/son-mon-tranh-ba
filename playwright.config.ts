import { defineConfig, devices } from "@playwright/test";

const launchOptions = {
  // Máy có sẵn Chromium riêng thì trỏ tới bằng CHROMIUM_PATH.
  executablePath: process.env.CHROMIUM_PATH || undefined,
  // Máy chạy kiểm thử không có GPU nên vẽ WebGL bằng CPU.
  // Ép nét chữ vào lưới điểm ảnh, như nhiều máy tính thật: chữ rộng hơn một chút, nhãn nào xếp sát quá là lộ ra ngay.
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--font-render-hinting=full"],
};

/** Bài không cần cả hai cỡ màn hình thì gắn một trong hai nhãn này. */
const only = { pc: /@máy-tính/, phone: /@điện-thoại/ };

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // Mỗi bài có máy chủ và thế giới riêng. Vẽ 3D bằng CPU rất nặng, chạy nhiều hơn hai bài một lúc chỉ chậm thêm.
  // Máy của CI chậm hơn, mà có bài mở hai trình duyệt, nên ở đó chạy từng bài và cho thêm thời gian.
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  timeout: process.env.CI ? 180_000 : 90_000,
  expect: { timeout: 15_000 },
  use: { trace: process.env.CI ? "on-first-retry" : "retain-on-failure", screenshot: "only-on-failure", actionTimeout: 15_000, launchOptions },
  projects: [
    { name: "máy tính", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } }, grepInvert: only.phone },
    { name: "điện thoại", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }, grepInvert: only.pc },
  ],
});
