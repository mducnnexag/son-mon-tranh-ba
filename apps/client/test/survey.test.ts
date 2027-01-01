import { expect, test } from "vitest";
import { freshLog, surveyDue } from "../src/ui/logic/survey.ts";

const HOUR = 3_600_000;
const log = (seconds: number, asked: string[] = []) => ({ ...freshLog("p1", 0), seconds, asked });

test("hỏi sau nửa giờ chơi, không hỏi sớm hơn và không hỏi lại", () => {
  expect(surveyDue(log(29 * 60), HOUR)).toBe(null);
  expect(surveyDue(log(30 * 60), HOUR)).toBe("early");
  expect(surveyDue(log(3 * 3600, ["early"]), 10 * HOUR)).toBe(null);
});
test("gần hết ba ngày thì hỏi lần nữa, chỉ người có chơi thật", () => {
  expect(surveyDue(log(2 * 3600, ["early"]), 60 * HOUR)).toBe("late");
  expect(surveyDue(log(2 * 3600, ["early", "late"]), 80 * HOUR)).toBe(null);
  expect(surveyDue(log(600, []), 80 * HOUR)).toBe(null);
});
test("chưa trả lời lượt đầu mà đã ba ngày thì chỉ hỏi lượt sau", () => {
  expect(surveyDue(log(2 * 3600), 70 * HOUR)).toBe("late");
  expect(surveyDue(log(2 * 3600, ["late"]), 71 * HOUR)).toBe(null);
});
