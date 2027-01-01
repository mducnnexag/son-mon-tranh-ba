/** Mô phỏng cân bằng: `node packages/sim/balance/run.ts`. In bảng, không ghi file. */
import { armySizePerLevel, bandit, BRANCHES, HEROES, type HeroId, heroes, SECTS, type SectId } from "@smtb/config";
import { type Build, edge, fight, gang, lineup, MIXES, percent, score, signed, swapLeader, table } from "./lib.ts";

const names: Record<SectId, string> = { thieu_lam: "Thiếu Lâm", hoa_son: "Hoa Sơn", minh_giao: "Minh Giáo" };
const mixes = Object.entries(MIXES);
const started = performance.now();

table(
  "1. Ba nhánh khi ngang quân, không hiệp khách: phần quân còn lại của hàng trừ của cột (giây)",
  ["", ...mixes.map(([name]) => name)],
  mixes.map(([name, mix]) => [
    name,
    ...mixes.map(([, other]) => {
      const { mine, theirs, seconds } = fight({ mix }, { mix: other });
      return `${signed(mine - theirs)} (${seconds})`;
    }),
  ]),
);

table(
  "2. Hàng mạnh hơn bao nhiêu: cột phải đông gấp chừng này mới hòa",
  ["", ...mixes.map(([name]) => name)],
  mixes.map(([name, mix]) => [name, ...mixes.map(([, other]) => edge({ mix }, { mix: other }).toFixed(2))]),
);

{
  // Mọi đối thủ ngang sức: các cách pha quân theo bước 25%, ba phái, ba cấp.
  const pool: Build[] = [];
  for (let g = 0; g <= 4; g++) {
    for (let s = 0; g + s <= 4; s++) {
      for (const sect of SECTS) pool.push({ mix: { guard: g, swift: s, ranged: 4 - g - s }, heroes: lineup(sect, 10) });
    }
  }
  const rate = (own: Build[], counts: number[]) => {
    let wins = 0;
    for (const me of own) for (const foe of pool) for (const count of counts) wins += score({ ...me, count: 1_000 }, { ...foe, count });
    return percent(wins / own.length / pool.length / counts.length);
  };
  const row = (name: string, own: Build[]) => [name, rate(own, [1_000]), rate(own, [900, 940, 980, 1_020, 1_060, 1_100])];
  table(
    "3. Tỷ lệ thắng khi gộp mọi cách pha quân và ba phái, cấp 10. Cột sau: quân đối thủ lệch trong ±10%",
    ["", "đúng ngang quân", "lệch ±10%"],
    [
      ...mixes.map(([name, mix]) => row(name, SECTS.map((sect) => ({ mix, heroes: lineup(sect, 10) })))),
      ...SECTS.map((sect) => row(names[sect], pool.filter((b) => heroes[b.heroes![0]!.id].sect === sect))),
    ],
  );
}

const plain = (level: number): Build["heroes"] => [{ id: "nhat_dau" satisfies HeroId, level, techniques: [] }];
table(
  "4. Từng hiệp khách làm chủ tướng so với người cùng cấp không có tuyệt kỹ chiến đấu: đối thủ phải đông gấp. Cột giữ nhà so với Nhất Đậu giữ nhà",
  ["", "ngoài đồng", "giữ nhà", "đánh lén", "đánh mỏ"],
  HEROES.map((id) => {
    const me = (at?: Build["at"]): Build => ({ heroes: [{ id, level: 10, techniques: [] }], ...(at && { at }) });
    const foe: Build = { heroes: plain(10)! };
    const base = edge({ ...foe, at: { home: true } }, foe);
    return [
      `${id} (${names[heroes[id].sect]})`,
      edge(me(), foe).toFixed(3),
      (edge(me({ home: true }), foe) / base).toFixed(3),
      edge(me({ backstab: true }), foe).toFixed(3),
      edge(me(), { ...foe, at: { gathering: true } }).toFixed(3),
    ];
  }),
);

for (const level of [1, 10, 20]) {
  table(
    `5. Ba phái ở cấp ${level}, đủ đội hình và võ công phái mình: cột phải đông gấp chừng này mới hòa`,
    ["", ...SECTS.map((sect) => names[sect]), "giây"],
    SECTS.map((sect) => [
      names[sect],
      ...SECTS.map((other) => edge({ heroes: lineup(sect, level) }, { heroes: lineup(other, level) }).toFixed(3)),
      fight({ heroes: lineup(sect, level) }, { heroes: lineup(sect, level) }).seconds,
    ]),
  );
}
table(
  "6. Điểm mạnh riêng của phái ở cấp 10, so với Minh Giáo đánh thường",
  ["", "đánh thường", "đang thừa thắng", "giữ nhà", "giữ nhà, tường 10", "đánh quân đang đào mỏ"],
  SECTS.map((sect) => {
    const me = (at?: Build["at"]): Build => ({ heroes: lineup(sect, 10), ...(at && { at }) });
    const foe: Build = { heroes: lineup("minh_giao", 10) };
    // Thiếu Lâm giữ nhà thì để Viên Dung làm chủ tướng.
    const keeper = (wall: number): Build => {
      const team = lineup(sect, 10);
      return { heroes: sect === "thieu_lam" ? swapLeader(team) : team, at: { home: true, wall } };
    };
    return [
      names[sect],
      edge(me(), foe).toFixed(3),
      sect === "hoa_son" ? edge(me({ morale: true }), foe).toFixed(3) : "-",
      edge(keeper(0), foe).toFixed(3),
      edge(keeper(10), foe).toFixed(3),
      edge(me(), { ...foe, at: { gathering: true } }).toFixed(3),
    ];
  }),
);

table(
  "7. Chênh cấp và bậc: bên mạnh hơn đáng giá gấp mấy lần quân",
  ["", "đối thủ phải đông gấp"],
  [
    ["Hiệp khách cấp 5 và cấp 1", edge({ heroes: plain(5)! }, { heroes: plain(1)! }).toFixed(2)],
    ["Hiệp khách cấp 20 và cấp 1", edge({ heroes: plain(20)! }, { heroes: plain(1)! }).toFixed(2)],
    ["Hiệp khách cấp 20 và cấp 10", edge({ heroes: plain(20)! }, { heroes: plain(10)! }).toFixed(2)],
    ["Nội Môn và Ngoại Môn", edge({ tier: 2 }, { tier: 1 }).toFixed(2)],
  ],
);

{
  const one = (count: number): Build => ({ count, heroes: lineup("minh_giao", 10) });
  const row = (name: string, attackers: Build[], target: Build) => {
    const r = gang(attackers, target);
    return [name, r.seconds, percent(r.target), r.attackers.map(percent).join(" ")];
  };
  table(
    "8. Nhiều đạo đánh một",
    ["", "giây", "bên bị vây còn", "các bên vây còn"],
    [
      row("1 đạo 2.000 đánh 2.000", [one(2_000)], one(2_000)),
      row("2 đạo 1.000 đánh 2.000", [one(1_000), one(1_000)], one(2_000)),
      row("2 đạo 2.000 đánh 2.000", [one(2_000), one(2_000)], one(2_000)),
      row("3 đạo 2.000 đánh 2.000", [one(2_000), one(2_000), one(2_000)], one(2_000)),
      row("3 đạo 2.000 đánh 4.000 giữ nhà, tường 10", [one(2_000), one(2_000), one(2_000)], { ...one(4_000), at: { home: true, wall: 10 } }),
      row("2.000 và 2 đạo mồi 1 người đánh 2.000", [one(2_000), one(1), one(1)], one(2_000)),
    ],
  );
}

table(
  "9. Sơn tặc: phần quân người chơi mất (kể cả bị thương). Chính Điện và hiệp khách cùng cấp, đạo trộn đều",
  ["cấp", "sơn tặc", "cỡ đạo", "đầy đạo", "nửa đạo", "1/3 đạo", "đầy đạo, kém 2 cấp", "giây"],
  Array.from({ length: 10 }, (_, i) => {
    const level = i + 1;
    const spec = bandit(level);
    const foe: Build = { count: spec.troops, tier: spec.tier, heroes: [{ id: "nhat_dau", level: spec.heroLevel, techniques: [] }] };
    const mine = (share: number, hall = level): Build => ({
      count: Math.round(armySizePerLevel * hall * share),
      tier: hall >= 7 ? 2 : 1,
      heroes: plain(hall)!,
    });
    const lost = (me: Build) => {
      const result = fight(me, foe);
      return result.won ? percent(1 - result.mine) : "thua";
    };
    return [level, spec.troops, armySizePerLevel * level, lost(mine(1)), lost(mine(0.5)), lost(mine(1 / 3)), level > 2 ? lost(mine(1, level - 2)) : "-", fight(mine(1), foe).seconds];
  }),
);

{
  const seconds: number[] = [];
  for (const sect of SECTS) {
    for (const level of [1, 10, 20]) {
      for (const count of [200, 2_000]) for (const branch of BRANCHES) seconds.push(fight({ count, mix: { [branch]: 1 }, heroes: lineup(sect, level) }, { count, heroes: lineup("hoa_son", level) }).seconds);
    }
  }
  seconds.sort((a, b) => a - b);
  console.log(`\n10. Độ dài trận ngang quân (giây): ngắn nhất ${seconds[0]}, giữa ${seconds[seconds.length >> 1]}, dài nhất ${seconds.at(-1)}`);
}
console.log(`\nXong trong ${((performance.now() - started) / 1000).toFixed(1)} giây.`);
