import { signal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import type { Survey } from "@smtb/protocol";
import { me, status } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Icon } from "../kit/index.tsx";
import { freshLog, surveyDue } from "../logic/survey.ts";
import { savedSurveyLog, saveSurveyLog, type SurveyLog } from "../prefs.ts";

const words = {
  ask: { early: "Chơi tới đây thấy sao?", late: "Ba ngày qua thấy sao?" },
  hint: "3 câu hỏi, chừng 20 giây",
  later: "Để khi khác",
};

const STEP_SECONDS = 15;
/** Lượt đang mời. Không mời khi đang mở bảng khác hoặc đang có giặc kéo tới. */
const due = signal<Exclude<Survey["round"], "free"> | null>(null);

/** Người mới vào thì bắt đầu đếm lại từ đầu. */
function logOf(player: string): SurveyLog {
  const saved = savedSurveyLog();
  return saved?.player === player ? saved : freshLog(player, Date.now());
}
/** Ghi là đã hỏi: trả lời rồi hoặc đã gạt đi thì không mời lại lượt này. */
export function surveyAsked(round: Survey["round"]): void {
  const player = me.peek()?.id;
  if (!player) return;
  const log = logOf(player);
  // Vừa tự góp ý xong thì cũng thôi mời lượt đang tới hạn.
  const done = round === "free" ? due.peek() : round;
  if (done && !log.asked.includes(done)) saveSurveyLog({ ...log, asked: [...log.asked, done] });
  due.value = null;
}

/** Lời mời nhỏ dưới dải nhiệm vụ. Không che giữa màn hình, gạt đi được bằng một chạm. */
export function SurveyInvite() {
  const player = me.value;
  const id = player?.id;
  useEffect(() => {
    if (!id) return;
    const timer = setInterval(() => {
      if (document.hidden || status.peek() !== "online") return;
      const log = logOf(id);
      log.seconds += STEP_SECONDS;
      saveSurveyLog(log);
      due.value = surveyDue(log, Date.now());
    }, STEP_SECONDS * 1_000);
    return () => clearInterval(timer);
  }, [id]);

  const round = due.value;
  if (!round || !player || panel.value || player.incoming.length > 0) return null;
  return (
    <div class="survey-invite" role="status">
      <button type="button" onClick={() => (panel.value = { kind: "survey", round })} data-testid="survey-invite">
        <Icon name="chat" tone="var(--hoe)" />
        <span>
          <b>{words.ask[round]}</b>
          <small>{words.hint}</small>
        </span>
      </button>
      <button type="button" aria-label={words.later} onClick={() => surveyAsked(round)} data-testid="survey-later">
        <Icon name="close" />
      </button>
    </div>
  );
}
