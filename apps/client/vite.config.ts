import { defineConfig } from "vite";

const target = process.env.SERVER_URL ?? "http://localhost:3000";
const proxy = { "/ws": { target, ws: true }, "/healthz": { target }, "/api": { target } };

export default defineConfig({
  // `host: true` để mở được từ điện thoại cùng mạng Wi-Fi.
  server: { host: true, port: 5173, proxy },
  preview: { host: true, port: 4173, proxy },
  build: {
    // Riêng Three.js đã khoảng 560 KB (138 KB sau nén).
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      // Three.js hiếm khi đổi, tách riêng để trình duyệt giữ lại giữa các bản cập nhật.
      output: { codeSplitting: { groups: [{ name: "three", test: /node_modules[\\/]three/ }] } },
    },
  },
});
