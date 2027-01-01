import { expect, test, vi } from "vitest";
import { HEROES, heroes, type HeroId, openingDuel, sectRules, STANCES, type Troops } from "@smtb/config";
import type { BattleLog } from "@smtb/protocol";
import { simulateBattle } from "../../../packages/sim/src/combat.ts";
import { SOUND_NAMES } from "../src/audio/effects.ts";
import { scriptOf } from "../src/ui/activities/stage/script.ts";

vi.hoisted(() => vi.stubGlobal("matchMedia", () => ({ matches: false })));
const { castSound, duelSound } = await import("../src/ui/activities/stage/sound.ts");
const { stanceIcon, answerTo, duelBonus, stanceEdge } = await import("../src/ui/activities/stance.tsx");

const side = (troops: Troops, ...heroes: [HeroId, number][]) => ({ name: "", sect: null, troops, heroes: heroes.map(([id, level]) => ({ id, level, techniques: [] })) });

test("số nảy lên cộng lại đúng bằng số quân đã mất, ở nhiều trận thật", () => {
  const casters: HeroId[] = ["giac_hai", "vien_dung", "da_vo_nguyet", "on_nhuoc_lan", "huyen_vi", "loan_ngoc_dao", "mac_dien", "han_bich_van"];
  for (const [i, hero] of casters.entries()) {
    const { me, foe, log } = simulateBattle(side({ guard1: 400 + i * 40, ranged1: 200 }, [hero, 10]), side({ swift1: 620 }, [casters[(i + 3) % 8]!, 12]));
    const { beats } = scriptOf(log, { mine: me, foe });
    // Hồi quân thì số mất có thể lớn hơn hiệu số, nhưng không bao giờ ít hơn, và khung cuối luôn khớp chiến báo.
    for (const [who, report] of [["mine", me], ["foe", foe]] as const) {
      expect(beats.reduce((sum, b) => sum + b.lost[who], 0)).toBeGreaterThanOrEqual(report.initial - report.left);
      expect(beats.at(-1)!.left[who]).toBe(report.left);
    }
    expect(beats.every((b, n) => n === 0 || b.start >= beats[n - 1]!.start)).toBe(true);
    expect(beats.every((b) => b.impact >= b.start)).toBe(true);
  }
});

test("mỗi tuyệt kỹ trong chiến báo có đúng một nhịp của đúng người, đúng bên, theo thứ tự", () => {
  const signatures: BattleLog["signatures"] = [{ at: 9, mine: false, hero: "vien_dung" }, { at: 20, mine: true, hero: "giac_hai" }, { at: 31, mine: false, hero: "vien_dung" }, { at: 44, mine: false, hero: "vien_dung" }];
  const log: BattleLog = { points: [[0, 1_000, 1_000], [20, 800, 700], [60, 420, 0]], signatures };
  const sides = { mine: { initial: 500, left: 210 }, foe: { initial: 400, left: 0 } };
  const casts = scriptOf(log, sides).beats.flatMap((b) => b.cast ?? []);
  expect(casts.map(({ mine, hero }) => [mine, hero])).toEqual(signatures.map(({ mine, hero }) => [mine, hero]));
  // Lần thứ ba trở đi của một bên thì diễn gọn.
  expect(casts.map((c) => c.brief)).toEqual([false, false, false, true]);
  // Có tỷ võ thì trận bắt đầu muộn hơn đúng bằng màn tỷ võ.
  expect(scriptOf(log, sides, true).length).toBeGreaterThan(scriptOf(log, sides).length + 1_000);
});

test("mỗi kiểu tuyệt kỹ một tiếng riêng, và tiếng tỷ võ vang đúng lúc chạm", () => {
  const kinds = new Map(HEROES.flatMap((id) => (heroes[id].active ? [[heroes[id].active.kind, castSound(id)] as const] : [])));
  expect(kinds.size).toBe(8);
  expect(new Set(kinds.values()).size).toBe(8);
  for (const name of kinds.values()) expect(SOUND_NAMES).toContain(name);
  expect(duelSound(1)).toEqual(["duel", expect.closeTo(0.58)]);
  expect(duelSound(1, "giac_hai")[0]).toBe("skill_sweep");
  expect(duelSound(4)[1]).toBe(0);
});

test("hình của ba thế giống cảnh tỷ võ trên bản đồ và không trùng nút khác", () => {
  expect(stanceIcon).toEqual({ attack: "sword", defend: "shield", break: "fist" });
});

test("ba thế khắc nhau thành vòng, và thế gợi ý luôn thắng", () => {
  for (const s of STANCES) {
    expect(stanceEdge(answerTo(s), s)).toBe(1);
    expect(stanceEdge(s, answerTo(s))).toBe(-1);
    expect(stanceEdge(s, s)).toBe(0);
  }
  expect([duelBonus("thieu_lam"), duelBonus("hoa_son")]).toEqual([openingDuel.morale, openingDuel.morale * sectRules.hoa_son.duelTimes]);
});
