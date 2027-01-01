/** Mời trả lời khảo sát lúc nào. Tách riêng để kiểm thử được. */
import type { Survey } from "@smtb/protocol";
import type { SurveyLog } from "../prefs.ts";

/** Chơi chừng này thì đã qua phần mở đầu, còn nhớ rõ từng chỗ vướng. */
const EARLY_SECONDS = 30 * 60;
/** Đợt thử kéo dài ba ngày: hỏi lại khi sắp hết, và chỉ hỏi người thật sự có chơi. */
const LATE_MS = 60 * 3_600_000;
const LATE_SECONDS = 60 * 60;

export const freshLog = (player: string, now: number): SurveyLog => ({ player, firstAt: now, seconds: 0, asked: [] });

/** Lần hỏi đã tới hạn mà chưa hỏi, `null` nếu chưa nên hỏi. Mỗi lần chỉ mời một lượt, kể cả khi người chơi gạt đi. */
export function surveyDue(log: SurveyLog, now: number): Exclude<Survey["round"], "free"> | null {
  if (!log.asked.includes("late") && now - log.firstAt >= LATE_MS && log.seconds >= LATE_SECONDS) return "late";
  if (!log.asked.includes("early") && !log.asked.includes("late") && log.seconds >= EARLY_SECONDS) return "early";
  return null;
}
