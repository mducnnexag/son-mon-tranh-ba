/**
 * Trạng thái trò chơi mà trình duyệt biết, chỉ đổi khi máy chủ báo (`apply`).
 * Giao diện HTML đọc các signal. Cảnh 3D đọc thẳng các `Map` mỗi khung hình, hoặc nghe `*Rev` để biết khi nào đổi.
 */
import { computed, signal } from "@preact/signals";
import { RESOURCES, type Resources } from "@smtb/config";
import type {
  ArmyView,
  ChatMessage,
  Effect,
  GuildSummary,
  GuildView,
  MapObject,
  Notice,
  PlayerView,
  ReportView,
  ServerMessage,
  StrongholdView,
  WorldActivity,
  WorldInfo,
} from "@smtb/protocol";
import { ClockSync } from "../net/clock-sync.ts";
import type { ConnectionStatus } from "../net/connection.ts";

/** `loading`: đang hỏi phiên đăng nhập. `guest`: chưa có nhân vật. `playing`: đã vào game. */
export const phase = signal<"loading" | "guest" | "playing">("loading");
export const status = signal<ConnectionStatus>("connecting");
export const world = signal<WorldInfo | null>(null);
export const posts = signal<Extract<MapObject, { kind: "post" }>[]>([]);
export const clockRunning = signal(true);

export const me = signal<PlayerView | null>(null);
export const guild = signal<GuildView | null>(null);
export const activity = signal<WorldActivity | null>(null);
/** Mới nhất đứng đầu. */
export const reports = signal<ReportView[]>([]);
/** Cũ nhất đứng đầu. */
export const chat = signal<ChatMessage[]>([]);

export const strongholds = new Map<string, StrongholdView>();
export const strongholdsRev = signal(0);
export const guilds = new Map<string, GuildSummary>();
export const guildsRev = signal(0);
/** Mỏ, sơn tặc, ma đầu, trạm tiêu cục, bẫy và tháp trong vùng nhìn. */
export const objects = new Map<string, MapObject>();
export const objectsRev = signal(0);
export const armies = new Map<string, ArmyView>();
export const armiesRev = signal(0);
/**
 * Các bên đang giao chiến: phần quân còn lại 0–1000, nộ 0–100, quân vừa mất và vừa hồi trong giây qua, các bit `STATUS`.
 * Khóa là mã đạo quân, sơn môn, sơn tặc hoặc ma đầu. `at` là giờ thế giới lúc nhận.
 */
export type UnitState = { left: number; rage: number; at: number; lost: number; healed: number; status: number };
export const units = new Map<string, UnitState>();

// ───────────── Giờ thế giới ─────────────

export const clock = new ClockSync();
/** Giờ thế giới lúc này, mili giây. `0` khi chưa kết nối. Gọi được mỗi khung hình. */
export const worldNow = (): number => clock.now(performance.now()) ?? 0;
/** Giờ thế giới theo giây, cập nhật khoảng 5 lần mỗi giây. Dùng cho đồng hồ đếm ngược trong giao diện. */
export const worldSeconds = signal<number | null>(null);
setInterval(() => {
  const now = clock.now(performance.now());
  worldSeconds.value = now === null ? null : Math.floor(now / 1000);
}, 200);

/** Tài nguyên đang có, đã cộng sản lượng tới lúc này. */
export const resources = computed<Resources | null>(() => {
  const player = me.value;
  if (!player) return null;
  const hours = Math.max(0, (worldSeconds.value ?? 0) * 1000 - player.resAt) / 3_600_000;
  const result = { ...player.res };
  for (const key of RESOURCES) {
    const room = Math.max(0, player.storage[key] - player.res[key]);
    result[key] = Math.floor(player.res[key] + Math.min(room, player.perHour[key] * hours));
  }
  return result;
});

// ───────────── Sự kiện thoáng qua ─────────────

type Listener<T> = (value: T) => void;
function channel<T>() {
  const listeners = new Set<Listener<T>>();
  return {
    on(listener: Listener<T>): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit(value: T): void {
      for (const listener of listeners) listener(value);
    },
  };
}
/** Hiệu ứng cho cảnh 3D và âm thanh. */
export const effects = channel<Effect>();
/** Thông báo ngắn cho người chơi. */
export const notices = channel<Notice>();

// ───────────── Nhận tin từ máy chủ ─────────────

const MAX_REPORTS = 50;
const MAX_CHAT = 100;

export function apply(message: ServerMessage): void {
  const now = performance.now();
  switch (message.t) {
    case "welcome": {
      const { d } = message;
      const previous = world.value;
      if (previous && (previous.seed !== d.world.seed || previous.mapSize !== d.world.mapSize)) {
        // Máy chủ đã dựng thế giới khác. Tải lại là cách chắc chắn nhất để bỏ hết dữ liệu cũ.
        location.reload();
        return;
      }
      clock.reset(d.clock, now);
      clockRunning.value = d.clock.running;
      for (const map of [strongholds, guilds, objects, armies, units]) map.clear();
      for (const s of d.strongholds) strongholds.set(s.id, s);
      for (const g of d.guilds) guilds.set(g.id, g);
      me.value = d.me;
      guild.value = d.guild;
      activity.value = d.activity;
      reports.value = d.reports;
      chat.value = d.chat;
      posts.value = d.posts;
      world.value = d.world;
      for (const rev of [strongholdsRev, guildsRev, objectsRev, armiesRev]) rev.value++;
      break;
    }
    case "pong":
      clock.sample(message.d.clock, message.d.sentAt, now);
      break;
    case "clock":
      clock.reset(message.d, now);
      clockRunning.value = message.d.running;
      break;
    case "me":
      if (me.value) me.value = { ...me.value, ...message.d };
      break;
    case "strongholds":
      for (const s of message.d.set ?? []) strongholds.set(s.id, s);
      for (const id of message.d.gone ?? []) strongholds.delete(id);
      strongholdsRev.value++;
      break;
    case "see":
      for (const o of message.d.objects ?? []) objects.set(o.id, o);
      for (const a of message.d.armies ?? []) armies.set(a.id, a);
      for (const id of message.d.gone ?? []) {
        objects.delete(id);
        armies.delete(id);
        units.delete(id);
      }
      objectsRev.value++;
      armiesRev.value++;
      break;
    case "fight": {
      const at = worldNow();
      for (const [id, left, rage, lost, healed, status] of message.d.units) units.set(id, { left, rage, at, lost, healed, status });
      break;
    }
    case "effects":
      for (const effect of message.d.list) effects.emit(effect);
      break;
    case "guilds":
      for (const g of message.d.set ?? []) guilds.set(g.id, g);
      for (const id of message.d.gone ?? []) guilds.delete(id);
      guildsRev.value++;
      break;
    case "guild":
      guild.value = message.d;
      break;
    case "activity":
      activity.value = message.d;
      break;
    case "report":
      reports.value = [message.d, ...reports.value].slice(0, MAX_REPORTS);
      break;
    case "chat":
      if (!me.value?.blocked.includes(message.d.from)) chat.value = [...chat.value, message.d].slice(-MAX_CHAT);
      break;
    case "notice":
      notices.emit(message.d);
      break;
    case "error":
      console.warn("máy chủ từ chối kết nối:", message.d.code);
      break;
    case "ok":
    case "fail":
      // `Connection` đã trả kết quả cho bên gửi lệnh.
      break;
  }
}
