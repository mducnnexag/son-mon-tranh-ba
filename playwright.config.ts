import { defineConfig, devices } from "@playwright/test";

const launchOptions = {
  // Máy có sẵn Chromium riêng thì trỏ tới bằng CHROMIUM_PATH.
  executablePath: process.env.CHROMIUM_PATH || undefined,
  // Máy chạy kiểm thử không có GPU nên vẽ WebGL bằng CPU.
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
};

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "retain-on-failure", launchOptions },
  projects: [
    { name: "máy tính", use: { ...devices["Desktop Chrome"] } },
    { name: "điện thoại", use: { ...devices["Pixel 7"] } },
  ],
});
