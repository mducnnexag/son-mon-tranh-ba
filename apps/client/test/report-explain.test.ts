import { expect, test, vi } from "vitest";
import type { SideReport } from "@smtb/protocol";
import { counterFactor, oddsOf, ratio } from "../src/ui/activities/odds.ts";
import { niceTop } from "../src/ui/social/battle-chart.tsx";
import { explainBattle, type Battle } from "../src/ui/social/report-explain.ts";

// Bộ khung giao diện hỏi bề rộng màn hình ngay khi nạp, mà ở đây không có trình duyệt.
vi.hoisted(() => vi.stubGlobal("matchMedia", () => ({ matches: false })));

const side = (more: Partial<SideReport> = {}): SideReport => ({
  name: "Lạc Nhạn Môn",
  sect: "hoa_son",
  heroes: [{ id: "lao_thiet", level: 5 }],
  troops: { guard1: 200, swift1: 200, ranged1: 200 },
  initial: 600,
  wounded: 0,
  dead: 0,
  left: 600,
  ...more,
});
const battle = (more: Partial<Battle> = {}): Battle => ({
  kind: "battle",
  outcome: "win",
  role: "attack",
  place: { kind: "bandit", x: 1, y: 1, level: 3 },
  me: side(),
  foe: side(),
  loot: { food: 0, wood: 0, iron: 0, silver: 0 },
  fragment: null,
  infamy: 0,
  xp: 0,
  log: { points: [[0, 1_000, 1_000], [60, 500, 0]], signatures: [] },
  ...more,
});
const texts = (b: Battle) => explainBattle(b).reasons.map((r) => r.text);

test("đông hơn là lý do đầu tiên khi chênh lệch lớn", () => {
  expect(texts(battle({ me: side({ initial: 1_200 }) }))[0]).toMatch(/đông hơn 100%/);
  const lost = explainBattle(battle({ outcome: "loss", foe: side({ initial: 1_200 }) }));
  expect(lost.reasons[0]!.text).toMatch(/Địch đông hơn 100%/);
  expect(lost.advice.join(" ")).toMatch(/đầy đạo/);
});

test("khắc chế: gọi đúng tên hai nhánh và khuyên đúng nhánh khắc", () => {
  const me = side({ troops: { guard1: 600 } });
  const foe = side({ troops: { ranged1: 600 } });
  const lost = explainBattle(battle({ outcome: "loss", me, foe }));
  expect(lost.reasons.map((r) => r.text).join(" ")).toMatch(/Ám Khí.*Hộ Pháp/);
  // Khinh Công khắc Ám Khí.
  expect(lost.advice.join(" ")).toMatch(/Khinh Công.*Ám Khí/);
  expect(texts(battle({ me: foe, foe: me })).join(" ")).toMatch(/Ám Khí.*Hộ Pháp/);
});

test("tuyệt kỹ: kể tên người tung nhiều hơn", () => {
  const signatures = [12, 30, 48].map((at) => ({ at, mine: true, hero: "giac_hai" as const }));
  expect(texts(battle({ log: { points: [[0, 1_000, 1_000], [60, 500, 0]], signatures } })).join(" ")).toMatch(/Giác Hải.*3 lần/);
});

test("bên kia có phó tướng mà mình đi một người thì nói ra và khuyên, không đổ cho may rủi", () => {
  const two: SideReport["heroes"] = [{ id: "lao_thiet", level: 5 }, { id: "tham_tieu_lau", level: 5 }];
  const lost = explainBattle(battle({ outcome: "loss", foe: side({ heroes: two }) }));
  expect(lost.reasons.map((r) => r.text)).toEqual([expect.stringMatching(/Địch có phó tướng/)]);
  // Hai bên đều trộn đều ba nhánh nên không có nhánh nào để khuyên mang thêm.
  expect(lost.advice).toEqual([expect.stringMatching(/phó tướng/)]);
});

test("tường: lợi cho bên giữ nhà, và chỉ nhắc khi đánh vào sơn môn có người giữ", () => {
  const place = { kind: "stronghold", x: 1, y: 1, level: 6 } as const;
  expect(texts(battle({ role: "defend", place })).join(" ")).toMatch(/tường/);
  expect(texts(battle({ role: "attack", outcome: "loss", place })).join(" ")).toMatch(/tường/);
  expect(texts(battle()).join(" ")).not.toMatch(/tường/);
  const empty = battle({ place, foe: side({ troops: {}, initial: 0, heroes: [] }) });
  expect(explainBattle(empty).but).toBeNull();
});

test("lý do luôn cùng chiều với kết quả, điều ngược lại nằm riêng", () => {
  const b = battle({ outcome: "loss", me: side({ initial: 900 }), foe: side({ heroes: [{ id: "lao_thiet", level: 12 }] }) });
  const { reasons, but } = explainBattle(b);
  expect(reasons.every((r) => !r.good)).toBe(true);
  expect(but?.good).toBe(true);
});

test("ngang ngửa, hoặc đánh Ma Đầu không có quân, vẫn có một câu", () => {
  expect(texts(battle())).toHaveLength(1);
  const boss = battle({ place: { kind: "boss", x: 1, y: 1, level: 5 }, foe: side({ troops: {}, heroes: [], initial: 100_000 }) });
  expect(texts(boss)).toHaveLength(1);
  expect(texts(boss).join(" ")).not.toMatch(/đông hơn|NaN|undefined/);
});

test("ước lượng thắng thua theo khắc chế và số quân", () => {
  expect(counterFactor({ swift1: 100 }, { ranged1: 100 })).toBeGreaterThan(counterFactor({ ranged1: 100 }, { swift1: 100 }));
  const at = (n: number) => oddsOf(ratio({ troops: { guard1: n }, heroes: [] }, { troops: { guard1: 1_000 }, heroes: [] }));
  expect([at(2_000), at(1_000), at(300)]).toEqual(["easy", expect.stringMatching(/even|hard/), "deadly"]);
});

test("trục biểu đồ tròn số và không thấp hơn dữ liệu", () => {
  for (const n of [1, 7, 42, 199, 960, 1_380, 48_211, 1_200_000]) {
    const top = niceTop(n);
    expect(top).toBeGreaterThanOrEqual(n);
    expect(top).toBeLessThanOrEqual(Math.max(10, n * 2.5));
  }
});
