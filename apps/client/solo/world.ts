/**
 * Máy chủ thật, chạy ngay trong trang: đúng nhịp, cổng kết nối và luật chơi của `apps/server`. Chỉ khác là lưu vào trình
 * duyệt, có một người thật, và hàng xóm do máy chơi.
 */
import { world as config } from "@smtb/config";
import { CloseCode, type HttpError, type SessionInfo } from "@smtb/protocol";
import { registerSchema, surveySchema } from "@smtb/protocol/schema";
import { Game, GameError, newWorld, rankingRows } from "@smtb/sim";
import { Gateway } from "../../server/src/gateway.ts";
import { Rankings } from "../../server/src/ranking.ts";
import { shortId } from "../../server/src/reports.ts";
import { surveyRow } from "../../server/src/survey.ts";
import { type AnalyticsRow, fullBatch, SAVE_VERSION, type SaveBatch, type SavedWorld, type Table } from "../../server/src/store.ts";
import { GameWorld, type Log } from "../../server/src/world.ts";
import type { Solo } from "../src/solo.ts";
import type { Disk } from "./disk.ts";
import { neighbourhood } from "./neighbours.ts";
import { localSocket } from "./wire.ts";

/** Bằng bản chạy thật thì vắng; một người và mười hai hàng xóm chỉ cần chừng này ô. */
const MAP_SIZE = 128;
/** Đóng trang thì giang hồ vẫn trôi, nhưng không quá chừng này, để sáng dậy không thấy nhà cửa tan hoang. */
const AWAY_LIMIT_MS = 8 * 3_600_000;
/** Lúc tua, mỗi bước thế giới sống chừng này rồi hàng xóm mới nghĩ tiếp. */
const STRIDE_MS = 5_000;
/** Tua bao lâu thì nhường trình duyệt vẽ một khung hình. */
const BREATH_MS = 100;
const MAX_LOG = 600;
/** Xảy ra liên tục, trong nhật ký chỉ đếm số lần. */
const COMMON = new Set(["army_send", "battle", "build", "fragment"]);

type Meta = {
  version: number;
  player: string | null;
  savedAt: number;
  /** Số giây có mặt thật, không tính lúc tua. */
  played: number;
  opens: number;
  skippedMin: number;
  device: { fps: number; loadMs: number } | null;
};
type Entry = { at: number; played: number; name: string; data: AnalyticsRow["data"] };

const log: Log = { info() {}, warn() {}, error: (data, message) => console.error(message, data) };
const json = (body: SessionInfo | HttpError | null, status = 200): Response => new Response(body && JSON.stringify(body), { status: body ? status : 204 });
const hms = (ms: number): string => [3_600_000, 60_000, 1_000].map((unit, i) => String(Math.floor(ms / unit) % (i ? 60 : 1e6)).padStart(i ? 2 : 1, "0")).join(":");

async function load(disk: Disk): Promise<{ saved: SavedWorld; meta: Meta; diary: Entry[] }> {
  const rows = await disk.read();
  const parse = <T>(key: string): T | null => (rows.has(key) ? (JSON.parse(rows.get(key)!) as T) : null);
  const meta = parse<Meta>("meta");
  const world = parse<SavedWorld["state"]["world"]>("world");
  if (meta?.version === SAVE_VERSION && world) {
    const list = <T>(table: Table): T[] => [...rows].flatMap(([key, value]) => (key.startsWith(`${table}/`) ? [JSON.parse(value) as T] : []));
    const state = { world, players: list("players"), armies: list("armies"), objects: list("objects"), guilds: list("guilds"), rallies: list("rallies") } as SavedWorld["state"];
    return { saved: { state, reports: list("reports"), chat: list("chat") }, meta, diary: parse<Entry[]>("diary") ?? [] };
  }
  await disk.clear();
  const state = newWorld({ seed: 1 + Math.floor(Math.random() * 2 ** 31), mapSize: MAP_SIZE, now: 0 });
  const fresh: Meta = { version: SAVE_VERSION, player: null, savedAt: Date.now(), played: 0, opens: 0, skippedMin: 0, device: null };
  await disk.write(toRows(fullBatch(state)));
  return { saved: { state, reports: [], chat: [] }, meta: fresh, diary: [] };
}

function* toRows(batch: SaveBatch): Generator<readonly [string, string | null]> {
  for (const [table, rows] of batch.rows) for (const [id, data] of rows) yield [`${table}/${id}`, data];
  if (batch.world) yield ["world", batch.world];
}

export type LocalServer = { Socket: typeof WebSocket; api(path: string, init?: RequestInit): Promise<Response>; controls: Solo; game: Game; stop(): Promise<void> };

export async function openWorld(disk: Disk): Promise<LocalServer> {
  const { saved, meta, diary } = await load(disk);
  const game = new Game(saved.state);
  meta.opens++;
  let counts: Record<string, number> = {};

  const store = {
    async save(batch: SaveBatch): Promise<void> {
      for (const { player, name, data, worldMs } of batch.analytics) {
        if (player !== meta.player || player === null) continue;
        if (COMMON.has(name)) counts[name] = (counts[name] ?? 0) + 1;
        else diary.push({ at: worldMs, played: meta.played, name, data });
      }
      diary.splice(0, diary.length - MAX_LOG);
      meta.savedAt = Date.now();
      // Giờ thế giới luôn phải đi cùng phần vừa đổi, kể cả khi bản thân dòng `world` không đổi.
      const world = batch.world ?? JSON.stringify(game.state.world);
      const rest = [["meta", JSON.stringify(meta)], ["diary", JSON.stringify(diary)], ["world", JSON.stringify({ ...JSON.parse(world), now: batch.worldMs })]] as const;
      await disk.write([...toRows({ ...batch, world: null }), ...rest]);
    },
  };
  const world = new GameWorld(game, store, log, saved);
  const gateway = new Gateway(world, new Rankings(game, (board) => rankingRows(game, board)), log);
  const xom = neighbourhood(game, () => meta.player ?? undefined);

  const flush = world.onTick;
  world.onTick = () => {
    if (world.clock.running) {
      meta.played++;
      world.act(() => xom.step());
    }
    flush();
  };

  /** Cho thế giới sống nhanh, hàng xóm vẫn chơi, trình duyệt vẫn vẽ. */
  async function live(ms: number): Promise<void> {
    let breath = performance.now();
    for (let left = ms; left > 0; left -= STRIDE_MS) {
      if (!world.clock.running) break;
      world.skip(Math.min(STRIDE_MS, left));
      world.act(() => xom.step());
      if (performance.now() - breath > BREATH_MS) {
        flush();
        await new Promise((next) => setTimeout(next));
        breath = performance.now();
      }
    }
    flush();
    world.onClockChange(world.clock);
  }

  // Cất trang đi thì ngưng nhịp cho đỡ pin, mở lại thì sống bù phần đã lỡ.
  let chain: Promise<unknown> = Promise.resolve();
  let awake = false;
  const wake = () =>
    (chain = chain.then(async () => {
      if (awake || evicted) return;
      awake = true;
      const away = meta.player ? Math.min(Date.now() - meta.savedAt, AWAY_LIMIT_MS) : 0;
      world.start();
      if (away > 2 * config.tickMs) await live(away);
      else world.onClockChange(world.clock);
    }));
  const sleep = () =>
    (chain = chain.then(async () => {
      if (!awake) return;
      awake = false;
      await world.stop();
    }));

  const sockets = new Set<{ close(code: number): void }>();
  let evicted = false;
  /** Mở ở thẻ khác thì thẻ này thôi, không để hai bên cùng ghi vào một chỗ. */
  function evict(): void {
    evicted = true;
    void sleep();
    for (const socket of sockets) socket.close(CloseCode.replaced);
  }
  if (disk.kept) {
    try {
      // Ai tới sau thì giành khóa, người giữ trước nhận lỗi ở đây.
      navigator.locks.request("son-mon-tranh-ba", { steal: true }, () => new Promise<never>(() => {})).catch((error: DOMException) => error.name === "AbortError" && evict());
    } catch {
      // Khung trang không cho khóa thì đành thôi.
    }
  }
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => void (document.hidden ? sleep() : wake()));
  void wake();

  const Socket = localSocket((socket) => {
    if (evicted) return location.reload();
    sockets.add(socket);
    gateway.accept(socket, { cork() {}, uncork() {} }, meta.player ? { id: meta.player, key: "solo" } : null, matchMediaPhone());
  });

  const session = (): SessionInfo => {
    const player = meta.player === null ? undefined : game.state.players.get(meta.player);
    return { player: player ? { id: player.id, name: player.name, sect: player.sect } : null, inviteRequired: false };
  };

  async function api(path: string, init?: RequestInit): Promise<Response> {
    await chain;
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : null;
    switch (path) {
      case "/api/session":
        return json(session());
      case "/api/metrics":
        meta.device = body as Meta["device"];
        return json(null);
      case "/api/survey": {
        const input = surveySchema.safeParse(body);
        if (!input.success || !meta.player) return json({ error: "bad_input" }, 400);
        // Ghi thẳng, không đợi lần lưu kế tiếp: người chơi sắp bấm chép nhật ký ngay sau đây.
        diary.push({ at: game.now, played: meta.played, name: "survey", data: surveyRow(input.data) });
        return json(null);
      }
      case "/api/register": {
        const input = registerSchema.safeParse(body);
        if (!input.success) return json({ error: "bad_input" }, 400);
        const { name, sect } = input.data;
        const fold = (text: string) => text.normalize("NFKC").toLocaleLowerCase("vi");
        if ([...game.state.players.values()].some((other) => fold(other.name) === fold(name))) return json({ error: "name_taken" }, 409);
        const id = shortId("p");
        try {
          world.act(() => game.addPlayer({ id, name, sect }));
        } catch (error) {
          if (error instanceof GameError) return json({ error: "world_full" }, 503);
          throw error;
        }
        meta.player = id;
        world.track(id, "register", { sect });
        return json(session());
      }
      default:
        return json({ error: "bad_code" }, 403);
    }
  }

  const controls: Solo = {
    kept: disk.kept,
    async skip(minutes) {
      meta.skippedMin += minutes;
      await live(minutes * 60_000);
    },
    diary() {
      const { device } = meta;
      const me = meta.player ? game.state.players.get(meta.player) : undefined;
      const lines = [
        "Sơn Môn Tranh Bá · nhật ký chơi thử",
        `Máy: ${navigator.userAgent}`,
        `Màn hình: ${typeof innerWidth === "number" ? `${innerWidth}×${innerHeight}, ${devicePixelRatio}x` : "?"} · ${device ? `${device.fps} fps, vào game sau ${(device.loadMs / 1000).toFixed(1)} giây` : "chưa đo được fps"}`,
        `Có mặt ${hms(meta.played * 1000)} qua ${meta.opens} lần mở, tua ${meta.skippedMin} phút, giờ giang hồ ${hms(game.now)}`,
        ...(me ? [`Phái ${me.sect}, hồi ${me.act.chapter + 1}, Chính Điện cấp ${me.buildings.main_hall}, học ${me.learned.length} võ công`] : []),
        `Lần mở này: ${Object.entries(counts).map(([name, count]) => `${name} ${count}`).join(", ") || "chưa làm gì"}`,
        "",
        "Giờ giang hồ | có mặt | việc",
        ...diary.map(({ at, played, name, data }) => `${hms(at)} | ${hms(played * 1000)} | ${name}${data ? ` ${Object.values(data).join(" ")}` : ""}`),
      ];
      return lines.join("\n");
    },
    async restart() {
      await sleep();
      await disk.clear();
      location.reload();
    },
  };
  return { Socket, api, controls, game, stop: async () => void (await sleep()) };
}

const matchMediaPhone = (): boolean => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
