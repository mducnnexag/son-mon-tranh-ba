/** Bản chơi một mình: dựng máy chủ trong trang, rồi chạy đúng trình duyệt của bản thường. */
import { solo } from "../src/solo.ts";
import { openDisk } from "./disk.ts";
import { openWorld } from "./world.ts";

const local = await openWorld(await openDisk());
const net = window.fetch.bind(window);
window.WebSocket = local.Socket;
window.fetch = (input, init) => (typeof input === "string" && input.startsWith("/api/") ? local.api(input, init) : net(input, init));
solo.value = local.controls;
await import("../src/main.tsx");
