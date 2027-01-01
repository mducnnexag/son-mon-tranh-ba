import Fastify, { LogController } from "fastify";
import { readEnv } from "./env.ts";
import { Gateway } from "./gateway.ts";
import { MemoryStore, PgStore, type WorldStore } from "./store.ts";
import { GameWorld } from "./world.ts";

const env = readEnv();
const app = Fastify({
  logger: true,
  // Chỉ có /healthz đi qua HTTP và nó được gọi liên tục, không đáng ghi.
  logController: new LogController({ disableRequestLogging: true }),
});

let store: WorldStore;
if (env.databaseUrl) {
  const pgStore = new PgStore(env.databaseUrl, (err) => app.log.error({ err }, "mất kết nối cơ sở dữ liệu"));
  const applied = await pgStore.migrate();
  if (applied.length) app.log.info({ applied }, "đã cập nhật bảng");
  store = pgStore;
} else {
  app.log.warn("không có DATABASE_URL: dữ liệu chỉ nằm trong bộ nhớ và mất khi tắt máy chủ");
  store = new MemoryStore();
}

const record = await store.loadOrCreate({ seed: env.worldSeed, mapSize: env.mapSize, worldMs: 0 });
const world = new GameWorld(record, store, app.log);
const gateway = new Gateway(app.server, world);

app.get("/healthz", async (_request, reply) => {
  const { running, worldMs } = world.clock;
  return reply
    .code(running ? 200 : 503)
    .send({ ok: running, worldMs: Math.floor(worldMs), online: gateway.online, lastSaveAgeMs: world.lastSaveAgeMs });
});

world.start();
await app.listen({ host: env.host, port: env.port });
app.log.info({ ...record }, "thế giới đã chạy");

let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  app.log.info({ signal }, "đang tắt");
  await world.stop();
  gateway.close();
  await app.close();
  await store.close();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
