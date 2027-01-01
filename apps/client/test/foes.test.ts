import { expect, test } from "vitest";
import { bandit, type SectId } from "@smtb/config";
import { simulateBattle } from "../../../packages/sim/src/combat.ts";
import { oddsOf, ratio, type Side } from "../src/ui/activities/odds.ts";
import { camp, garrison, isStale, type Scouted, sidePower } from "../src/ui/logic/foes.ts";

const seen = (more: Partial<Scouted> = {}): Scouted =>
  ({ kind: "scout", at: 0, target: { kind: "stronghold", x: 1, y: 1 }, sect: "hoa_son", troops: { guard1: 45, swift1: 45, ranged1: 40 }, heroes: [], res: null, wall: 1, stance: null, reinforcements: 0, away: 0, learned: [], ...more });
const mine = (n: number, sect: SectId = "minh_giao"): Side => ({ troops: { guard1: n / 3, swift1: n / 3, ranged1: n / 3 }, heroes: [{ id: "quy_tieu_that", level: 3, techniques: [] }], sect });

test("quân vắng nhà và viện binh đều tính là có mặt", () => {
  // Đúng tình huống đã lừa người chơi: thấy 130 quân, tới nơi thành 200.
  const alone = oddsOf(ratio(mine(180), garrison(seen())));
  const full = oddsOf(ratio(mine(180), garrison(seen({ away: 70 }))));
  expect([alone, full]).toEqual(["easy", "hard"]);
  expect(garrison(seen({ reinforcements: 70 }))).toEqual(garrison(seen({ away: 70 })));
  expect(sidePower(garrison(seen({ away: 130 })))).toBe(2 * sidePower(garrison(seen())));
  // Chiến báo cũ chưa có số quân vắng nhà.
  const { away: _, ...old } = seen();
  expect(garrison(old)).toEqual(garrison(seen()));
});

test("nhà trống mà quân còn ở ngoài thì vẫn phải dè chừng", () => {
  expect(oddsOf(ratio(mine(90), garrison(seen({ troops: {}, away: 300 }))))).toBe("deadly");
  expect(ratio(mine(90), garrison(seen({ troops: {} })))).toBe(Infinity);
});

test("tường càng cao càng khó, Cơ Quan phá được thì đỡ", () => {
  const at = (wall: number, pierced = 0) => ratio(mine(300), garrison(seen({ wall }), pierced));
  expect(at(10)).toBeLessThan(at(1));
  expect(at(10, 0.5)).toBeGreaterThan(at(10));
  expect(at(10, 1)).toBeCloseTo(at(0));
});

test("lời đoán khớp với trận tính thật khi giữ nhà và khi dẹp trại", () => {
  for (let size = 60; size <= 600; size += 30) {
    for (const wall of [1, 5]) {
      const scouted = seen({ wall });
      const odds = oddsOf(ratio(mine(size), garrison(scouted)));
      const { won } = simulateBattle({ name: "a", ...mine(size) } as never, { name: "b", sect: "hoa_son", heroes: [], troops: scouted.troops } as never, { foe: { home: true, wall } });
      if (odds === "easy") expect(won, `${size} quân, tường ${wall}`).toBe(true);
      if (odds === "deadly") expect(won, `${size} quân, tường ${wall}`).toBe(false);
    }
  }
  for (const level of [1, 2, 3]) expect(oddsOf(ratio(mine(bandit(level).troops * 2), camp(level)))).toBe("easy");
});

test("tin cũ quá năm phút thì không còn đáng tin", () => {
  expect([isStale(seen(), 4 * 60_000), isStale(seen(), 6 * 60_000)]).toEqual([false, true]);
});
