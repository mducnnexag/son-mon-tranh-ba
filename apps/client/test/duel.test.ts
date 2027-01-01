import { expect, test } from "vitest";
import { openingDuel, sectRules, SECTS, STANCES } from "@smtb/config";
import { answerTo, beatenBy, duelPrize, duelResult } from "../src/ui/logic/duel.ts";

test("Công thắng Phá, Phá thắng Thủ, Thủ thắng Công", () => {
  expect([beatenBy("attack"), beatenBy("break"), beatenBy("defend")]).toEqual(["break", "defend", "attack"]);
  expect(duelResult("attack", "defend")).toBe("loss");
});

test("thế gợi ý luôn thắng thế của địch", () => {
  for (const foe of STANCES) {
    expect(duelResult(answerTo(foe), foe)).toBe("win");
    expect(duelResult(foe, answerTo(foe))).toBe("loss");
    expect(duelResult(foe, foe)).toBe("tie");
  }
});

test("chỉ Hoa Sơn được thưởng gấp nhiều lần khi thắng tỷ võ", () => {
  for (const sect of SECTS) expect(duelPrize(sect)).toBeCloseTo(openingDuel.morale * (sect === "hoa_son" ? sectRules.hoa_son.duelTimes : 1));
});
