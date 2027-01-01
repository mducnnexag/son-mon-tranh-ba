import { useState } from "preact/hooks";
import { SURVEY_ISSUES, type Survey } from "@smtb/protocol";
import { sendSurvey, SessionError } from "../../net/session.ts";
import { solo } from "../../solo.ts";
import { panel } from "../../state/ui.ts";
import { surveyAsked } from "../hud/SurveyInvite.tsx";
import { Button, Icon, Sheet } from "../kit/index.tsx";
import { CopyDiary } from "./SettingsPanel.tsx";

const words = {
  title: "Góp ý",
  sub: "Không có câu trả lời đúng. Chê thẳng giúp nhiều hơn khen.",
  fun: { early: "Nửa giờ vừa rồi, chơi thấy thế nào?", late: "Ba ngày qua, chơi thấy thế nào?", free: "Chơi tới đây, thấy thế nào?" },
  funs: ["Chán lắm", "Hơi chán", "Tạm được", "Vui", "Rất vui"],
  again: "Bạn có muốn chơi tiếp không?",
  agains: { no: "Không", maybe: "Chưa chắc", yes: "Có" },
  issues: "Chỗ nào làm bạn khó chịu?",
  issuesHint: "Chọn bao nhiêu cũng được, không có thì bỏ qua",
  issue: {
    waiting: "Chờ lâu quá",
    lost: "Không biết làm gì tiếp",
    words: "Chữ khó hiểu",
    controls: "Khó bấm, khó kéo",
    lag: "Máy giật hoặc nóng",
    battle: "Đánh trận chán",
    alone: "Vắng người",
    raided: "Bị cướp bực mình",
  } satisfies Record<Survey["issues"][number], string>,
  note: "Muốn nói thêm gì không?",
  noteHint: "Chỉ người làm game đọc. Đừng ghi số điện thoại hay thông tin riêng.",
  send: "Gửi",
  missing: "Trả lời hai câu đầu rồi gửi",
  thanks: "Cảm ơn bạn!",
  sent: "Câu trả lời đã tới người làm game.",
  soloSent: "Câu trả lời đã vào nhật ký chơi trên máy này. Nó không tự gửi đi, nên bạn chép nhật ký rồi gửi cho người làm game nhé.",
  back: "Chơi tiếp",
  errors: { too_many: "Bạn gửi nhiều lần quá. Để lát nữa nhé.", offline: "Chưa gửi được. Kiểm tra mạng rồi thử lại." },
};

function Choices<T extends string | number>({ name, options, value, onChange }: { name: string; options: readonly (readonly [T, string])[]; value: T | null; onChange: (value: T) => void }) {
  return (
    <div class="survey-choices" role="radiogroup" aria-label={name} style={{ "--n": options.length }}>
      {options.map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} data-testid={`survey-${id}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Ba câu hỏi để biết game có vui không. Không chọn sẵn câu nào, để không dắt người trả lời. */
export function SurveyPanel({ round }: { round: Survey["round"] }) {
  const [fun, setFun] = useState<number | null>(null);
  const [again, setAgain] = useState<Survey["again"] | null>(null);
  const [issues, setIssues] = useState<Survey["issues"]>([]);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"open" | "sending" | "sent" | "too_many" | "offline">("open");

  if (state === "sent") {
    const local = solo.value;
    return (
      <Sheet title={words.thanks} testid="survey-thanks">
        <div class="survey">
          <p class="survey-thanks">
            <Icon name="check" tone="var(--dong)" /> {local ? words.soloSent : words.sent}
          </p>
          {local && <CopyDiary diary={local.diary} big />}
          <Button kind={local ? "plain" : "gold"} onClick={() => (panel.value = null)} testid="survey-close">
            {words.back}
          </Button>
        </div>
      </Sheet>
    );
  }
  const ready = fun !== null && again !== null;
  const send = async () => {
    if (!ready) return;
    setState("sending");
    try {
      await sendSurvey({ round, fun, again, issues, note: note.trim() });
      surveyAsked(round);
      setState("sent");
    } catch (error) {
      setState(error instanceof SessionError && error.code === "too_many" ? "too_many" : "offline");
    }
  };
  return (
    <Sheet title={words.title} sub={words.sub} testid="survey-panel">
      <div class="survey">
        <h3>{words.fun[round]}</h3>
        <Choices name={words.fun[round]} options={words.funs.map((label, i) => [i + 1, label] as const)} value={fun} onChange={setFun} />
        <h3>{words.again}</h3>
        <Choices name={words.again} options={(["no", "maybe", "yes"] as const).map((id) => [id, words.agains[id]] as const)} value={again} onChange={setAgain} />
        <h3>
          {words.issues} <small>{words.issuesHint}</small>
        </h3>
        <div class="survey-issues">
          {SURVEY_ISSUES.map((id) => {
            const on = issues.includes(id);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => setIssues(on ? issues.filter((other) => other !== id) : [...issues, id])} data-testid={`survey-${id}`}>
                {on && <Icon name="check" />} {words.issue[id]}
              </button>
            );
          })}
        </div>
        <label class="survey-note">
          <b>{words.note}</b>
          <textarea class="field" rows={3} maxLength={500} value={note} onInput={(event) => setNote(event.currentTarget.value)} data-testid="survey-note" />
          <small>{words.noteHint}</small>
        </label>
        {(state === "too_many" || state === "offline") && (
          <p class="survey-error" role="alert">
            {words.errors[state]}
          </p>
        )}
        <Button kind="gold" big disabled={!ready || state === "sending"} onClick={() => void send()} testid="survey-send">
          {ready ? words.send : words.missing}
        </Button>
      </div>
    </Sheet>
  );
}
