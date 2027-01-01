import Fastify, { LogController } from "fastify";
import { Game, newWorld, rankingRows } from "@smtb/sim";
import { Accounts } from "./accounts.ts";
import { AdminQueue } from "./admin-queue.ts";
import { readEnv } from "./env.ts";
import { WsGateway } from "./ws-gateway.ts";
import { registerHttp, sessionToken, trustFirstHop } from "./http.ts";
import { PgStore } from "./pg-store.ts";
import { Rankings } from "./ranking.ts";
import { MemoryStore, SaveVersionError, type Store } from "./store.ts";
import { GameWorld } from "./world.ts";

const env = readEnv();
const app = Fastify({
  logger: true,
  // Không ghi từng yêu cầu: /healthz được gọi liên tục, còn /api thì có địa chỉ IP của người chơi.
  logController: new LogController({ disableRequestLogging: true }),
  trustProxy: env.behindProxy && trustFirstHop,
});
if (env.relaxLimits) app.log.warn("RELAX_LIMITS đang bật: không giới hạn số lần đăng ký. Chỉ dùng khi thử tải.");

let store: Store;
if (env.databaseUrl) {
  const pgStore = new PgStore(env.databaseUrl, (err) => app.log.error({ err }, "mất kết nối cơ sở dữ liệu"));
  const applied = await pgStore.migrate();
  if (applied.length) app.log.info({ applied }, "đã cập nhật bảng");
  store = pgStore;
} else {
  app.log.warn("không có DATABASE_URL: dữ liệu chỉ nằm trong bộ nhớ và mất khi tắt máy chủ");
  store = new MemoryStore();
}

let saved = await store.load().catch((error: unknown) => {
  if (!(error instanceof SaveVersionError)) throw error;
  app.log.fatal(error.message);
  process.exit(1);
});
if (!saved) {
  const state = newWorld({ seed: env.worldSeed, mapSize: env.mapSize, now: 0 });
  await store.create(state);
  saved = { state, reports: [], chat: [] };
  app.log.info({ seed: env.worldSeed, mapSize: env.mapSize }, "đã tạo thế giới mới");
}
const game = new Game(saved.state);
const world = new GameWorld(game, store, app.log, saved);
const accounts = new Accounts(store, world, env.inviteCodes);
await accounts.restore();
const rankings = new Rankings(game, (board) => rankingRows(game, board));
const gateway = new WsGateway(app.server, world, rankings, app.log, (request) => accounts.find(sessionToken(request)));
const admin = new AdminQueue(store, world, gateway, app.log, () => void shutdown("quản trị"));

registerHttp(app, {
  accounts,
  world,
  relaxLimits: env.relaxLimits,
  onSignOut: (session) => gateway.signOut(session.id, session.key),
});
app.get("/healthz", async (_request, reply) => {
  const { running, worldMs } = world.clock;
  return reply.code(running ? 200 : 503).send({
    ok: running,
    worldMs: Math.floor(worldMs),
    online: gateway.online,
    lastSaveAgeMs: world.lastSaveAgeMs,
    tickMs: world.ticks.summary,
  });
});

world.start();
await app.listen({ host: env.host, port: env.port });
app.log.info({ ...world.info, worldMs: world.game.now, players: world.game.state.players.size }, "thế giới đã chạy");

let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  app.log.info({ signal }, "đang tắt");
  admin.close();
  await world.stop();
  gateway.close();
  await app.close();
  await store.close();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
