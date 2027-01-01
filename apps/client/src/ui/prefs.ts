/** Những gì nhớ lại trên máy này giữa các lần mở trang. Trình duyệt chặn lưu thì bỏ qua, game vẫn chạy. */
import { effect, signal } from "@preact/signals";
import type { HeroId, StanceId, Troops } from "@smtb/config";
import { settings } from "../state/ui.ts";

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(`smtb:${key}`) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(`smtb:${key}`);
    else localStorage.setItem(`smtb:${key}`, JSON.stringify(value));
  } catch {
    // Chế độ ẩn danh hoặc hết chỗ.
  }
}

settings.value = { ...settings.value, ...read<Partial<typeof settings.value>>("settings") };
effect(() => write("settings", settings.value));

/**
 * `<html data-calm>`: người chơi hoặc hệ điều hành xin bớt chuyển động. CSS và cảnh 3D đều đọc từ đây.
 * Kiểm thử chạy ngoài trình duyệt thì không có trang để gắn.
 */
if (typeof document !== "undefined") {
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const mark = () => void document.documentElement.toggleAttribute("data-calm", settings.value.calm || system.matches);
  system.addEventListener("change", mark);
  effect(mark);
}

/** `all`: lần ấy đã đem đi hết người có thể đem. `stance` thiếu là chưa chọn bao giờ, `null` là đã từ chối tỷ võ. */
export type Formation = { heroes: HeroId[]; troops: Troops; all?: boolean; stance?: StanceId | null };
export const savedFormation = (mode: string): Formation | null => read(`army:${mode}`);
export const saveFormation = (mode: string, formation: Formation): void => write(`army:${mode}`, formation);

/**
 * Mã khôi phục máy chủ chỉ đưa một lần. Giữ trên máy tới khi người chơi xác nhận đã cất, rồi xóa hẳn.
 * `saved` để bảng Cài đặt nhắc ai chưa cất.
 */
export const recovery = signal<{ code: string | null; saved: boolean }>(read("recovery") ?? { code: null, saved: true });
export function keepRecoveryCode(code: string): void {
  recovery.value = { code, saved: false };
  write("recovery", recovery.value);
}
export function confirmRecoverySaved(): void {
  recovery.value = { code: null, saved: true };
  write("recovery", null);
}
/** Người này đã chơi bao lâu trên máy này và đã được hỏi những lần nào, để chỉ mời trả lời khảo sát đúng lúc. */
export type SurveyLog = { player: string; firstAt: number; seconds: number; asked: string[] };
export const savedSurveyLog = (): SurveyLog | null => read("survey");
export const saveSurveyLog = (log: SurveyLog): void => write("survey", log);

/** Mở lại hộp thoại mã khôi phục. */
export const showRecovery = signal(false);
