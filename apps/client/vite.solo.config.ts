import { defineConfig } from "vite";

/** Bản chơi một mình: `npm run build:solo` ra các file tĩnh, đặt ở đâu cũng chạy, kể cả trong thư mục con. */
export default defineConfig({
  root: "solo",
  base: "./",
  publicDir: false,
  server: { host: true, port: 5174 },
  build: { outDir: "../dist-solo", emptyOutDir: true, chunkSizeWarningLimit: 1_200 },
});
