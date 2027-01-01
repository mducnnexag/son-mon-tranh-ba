import type { Survey } from "@smtb/protocol";

/** Câu trả lời khảo sát viết thành một dòng của bảng `analytics`. Bỏ ký tự điều khiển, vì lời này sẽ được in ra màn hình dòng lệnh. */
export const surveyRow = ({ round, fun, again, issues, note }: Survey) => ({
  round,
  fun,
  again,
  issues: issues.join(","),
  note: note.replace(/[\p{C}\s]+/gu, " ").trim(),
});
