import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
    // Bài bất biến chạy hàng trăm trận ngẫu nhiên, mất khoảng 5 giây khi máy bận.
    testTimeout: 30_000,
  },
});
