import { expect, test } from "vitest";
import { BONDS, heroes, type HeroId, type SectId, SECTS, sects, type Troops, TROOPS } from "@smtb/config";
import { simulateBattle } from "../../../packages/sim/src/combat.ts";
import { expectedLeft, ratio, type Side } from "../src/ui/activities/odds.ts";

const side = (troops: Troops, more: Partial<Side> = {}): Side => ({ troops, heroes: [], ...more });

test("đệ tử đặc biệt của phái và Cơ Quan đều làm lệch thế trận", () => {
  const foe = side({ guard1: 500 });
  for (const sect of SECTS) {
    const troops = { [sects[sect].elite]: 500 };
    expect(ratio(side(troops, { sect }), foe)).toBeGreaterThan(ratio(side(troops), foe) * 1.05);
  }
  // Cùng cỡ đạo, thay một nửa bằng Cơ Quan thì yếu đi khi không có tường để phá.
  expect(ratio(side({ guard1: 250, siege1: 250 }), foe)).toBeLessThan(ratio(side({ guard1: 500 }), foe) * 0.9);
});

test("ước lượng khớp với trận tính thật khi không ai tung tuyệt kỹ", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  // Một người, hoặc một đôi có quan hệ. Chủ tướng không có tuyệt kỹ tự tung.
  const plain: HeroId[][] = (["nhat_dau", "bach_thach", "a_linh", "lao_thiet", "a_phuc", "hac_nha", "quy_tieu_that", "moc_dinh"] as HeroId[]).map((id) => [id]);
  for (const [a, b] of BONDS) for (const pair of [[a, b], [b, a]]) if (!heroes[pair[0]!].active) plain.push(pair);
  expect(plain.length).toBeGreaterThan(12);
  let clear = 0;
  for (let i = 0; i < 200; i++) {
    const make = () => {
      const troops: Troops = {};
      for (const t of TROOPS) if (rnd() < 0.5) troops[t] = Math.round(60 + rnd() * 400);
      if (!Object.keys(troops).length) troops.guard1 = 300;
      const sect = SECTS[Math.floor(rnd() * SECTS.length)] as SectId;
      return { name: "", sect, troops, heroes: plain[Math.floor(rnd() * plain.length)]!.map((id) => ({ id, level: 1 + Math.floor(rnd() * 12), techniques: [] })) };
    };
    const [a, b] = [make(), make()];
    const r = ratio(a, b);
    if (Math.abs(Math.log(r)) < 0.12) continue;
    clear++;
    const { won, me } = simulateBattle(a, b);
    expect({ i, r, won }).toEqual({ i, r, won: r > 1 });
    if (won) expect(Math.abs(me.left / me.initial - expectedLeft(r))).toBeLessThan(0.16);
  }
  expect(clear).toBeGreaterThan(110);
});
