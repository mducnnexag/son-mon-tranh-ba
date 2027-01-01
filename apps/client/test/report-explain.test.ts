import { expect, test, vi } from "vitest";
import { army, bondEffects, BONDS, combat, elite, HEROES, heroes, openingDuel, sectRules } from "@smtb/config";
import type { SideReport } from "@smtb/protocol";
import { bondNames } from "@smtb/text";
import { counterFactor, oddsOf, ratio } from "../src/ui/activities/odds.ts";
import { niceTop } from "../src/ui/social/battle-chart.tsx";
import { castWorth, explainBattle, factors, type Battle } from "../src/ui/social/report-explain.ts";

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

/** Số trong câu phải theo config: đổi cân bằng thì câu đổi theo, không ai phải sửa chữ. */
const pct = (share: number) => `${Math.round(share * 100)}%`;
const all = (b: Battle) => factors(b).map((r) => `${r.good ? "+" : "-"} ${r.text}`).join("\n");
const home = { kind: "stronghold", x: 1, y: 1, level: 10 } as const;

test("tỷ võ: gọi đúng hai thế, đúng phần được thêm, Hoa Sơn gấp đôi", () => {
  const duel = { mine: "attack", theirs: "break", result: "win" } as const;
  expect(all(battle({ me: side({ sect: "vo_dang" }), duel }))).toMatch(new RegExp(`\\+ Thắng tỷ võ.*Công thắng Phá.*thêm ${pct(openingDuel.morale)}`));
  expect(all(battle({ me: side({ sect: "hoa_son" }), duel }))).toContain(`${pct(openingDuel.morale * sectRules.hoa_son.duelTimes)}, gấp đôi vì là Hoa Sơn`);
  expect(all(battle({ foe: side({ sect: "vo_dang" }), duel: { mine: "break", theirs: "attack", result: "loss" } }))).toMatch(new RegExp(`- Thua tỷ võ.*Công thắng Phá.*địch đánh mạnh thêm ${pct(openingDuel.morale)}`));
  expect(all(battle({ duel: { mine: "attack", theirs: "attack", result: "tie" } }))).not.toMatch(/tỷ võ/);
});

test("đánh úp tính cho bên tấn công", () => {
  expect(all(battle({ ambush: true }))).toContain(`+ Đánh úp từ chỗ nấp, ${combat.backstabSec} giây đầu mạnh hơn ${pct(sectRules.duong_mon.ambushBonus)}`);
  const hit = battle({ ambush: true, role: "defend", outcome: "loss" });
  expect(all(hit)).toMatch(/- Bị đánh úp/);
  expect(explainBattle(hit).advice.join(" ")).toMatch(/rừng và đèo/);
});

test("quan hệ hai tướng, đệ tử đặc biệt, luật Võ Đang", () => {
  for (const [a, b, kind] of BONDS) {
    const pair: SideReport["heroes"] = [{ id: a, level: 5 }, { id: b, level: 5 }];
    const said = all(battle({ me: side({ heroes: pair }) }));
    // Tình cũ mạnh thêm bao nhiêu thì cũng hở thêm bấy nhiêu, nên không phải là lý do thắng hay thua.
    if (kind === "ex") expect(said).not.toContain(bondNames.ex.toLowerCase());
    else expect(said).toContain(bondNames[kind].toLowerCase());
    if (kind === "foes") expect(said).toMatch(new RegExp(`- .*yếu đi ${pct(-bondEffects.foes.damage!)}`));
  }
  expect(all(battle({ me: side({ sect: "thieu_lam", troops: { guard2: 600 } }) }))).toMatch(new RegExp(`Côn Tăng.*${pct(elite.bonus)}`));
  const signatures = [{ at: 12, mine: false, hero: "giac_hai" as const }];
  expect(all(battle({ me: side({ sect: "vo_dang" }), log: { points: [[0, 1_000, 1_000], [60, 500, 0]], signatures } }))).toContain(`+ Võ Đang của bạn dội lại ${pct(sectRules.vo_dang.reflect)}`);
});

test("Cơ Quan phá tường: nói đúng phần Sơn Môn bị bỏ qua, và khuyên mang theo khi thua dưới chân tường", () => {
  const raid = (troops: SideReport["troops"]) => battle({ role: "attack", outcome: "loss", place: home, me: side({ troops }) });
  expect(all(raid({ guard1: 540, siege1: 60 }))).toMatch(new RegExp(`Cơ Quan của bạn phá tường.*mất ${pct(Math.min(1, 0.1 * army.siegeWallBreak))}`));
  expect(all(raid({ guard1: 600 }))).not.toMatch(/phá tường/);
  expect(explainBattle(raid({ guard1: 200, swift1: 200, ranged1: 200 })).advice.join(" ")).toMatch(/Cơ Quan/);
});

test("khống chế: kể đúng việc nó làm, và chiêu nào cũng có trọng lượng", () => {
  const signatures = [10, 25, 40].map((at) => ({ at, mine: false, hero: "han_bich_van" as const }));
  expect(all(battle({ outcome: "loss", log: { points: [[0, 1_000, 1_000], [60, 0, 500]], signatures } }))).toMatch(/- Hàn Bích Vân bên địch.*3 lần.*khiến đối phương/);
  for (const id of HEROES) {
    const { weight, effect } = castWorth(id, 2, 60, false);
    if (!heroes[id].active) continue;
    expect(weight, id).toBeGreaterThan(0);
    expect(weight, id).toBeLessThan(0.6);
    expect(effect, id).not.toMatch(/undefined|NaN|khiến đối phương +trong/);
  }
});
