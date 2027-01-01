/**
 * Mô phỏng cân bằng: `node packages/sim/balance/run.ts [số mẫu mỗi cặp phái, mặc định 150]`. In bảng, không ghi file.
 * So với 450 mẫu (đi hết mọi cặp cách pha quân), 150 mẫu lệch tới 3 điểm ở số gộp của một phái và 6 điểm ở một cặp.
 * Đừng đo bằng phần quân còn lại sau trận: Huyết Diễm Công trả người bị thương về sau khi thắng nên số đó đẹp hơn sức thật.
 */
import { armySizePerLevel, bandit, HEROES, type HeroId, heroes, sectRules, SECTS, type SectId, TECHNIQUES, techniques } from "@smtb/config";
import type { SideOptions } from "../src/combat.ts";
import {
  bestTeam,
  type Build,
  duelMorale,
  edge,
  EVEN,
  fairForce,
  FIELD_MIXES,
  fieldRate,
  fight,
  gang,
  MIXES,
  type Mix,
  percent,
  raidRate,
  samples,
  type Scene,
  score,
  signed,
  sizeOf,
  type Stage,
  STAGES,
  table,
  wallAt,
  withSiege,
} from "./lib.ts";

const names: Record<SectId, string> = {
  thieu_lam: "Thiếu Lâm",
  vo_dang: "Võ Đang",
  nga_mi: "Nga Mi",
  hoa_son: "Hoa Sơn",
  cai_bang: "Cái Bang",
  duong_mon: "Đường Môn",
  minh_giao: "Minh Giáo",
  mac_gia: "Mặc Gia",
};
const count = Number(process.argv[2] ?? 150);
const mixes = Object.entries(MIXES);
const started = performance.now();
const mean = (list: readonly number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;
const geometric = (list: readonly number[]) => Math.exp(mean(list.map(Math.log)));
/** Đội tốt nhất của một phái ngoài đồng, đủ cỡ đạo. */
const fielded = (sect: SectId, stage: Stage, mix: Mix = EVEN): Build => ({ sect, heroes: bestTeam(sect, stage, "field").heroes, tier: stage.tier, count: sizeOf(stage), mix });

// ───────────── Nhánh ─────────────

table(
  "1. Các nhánh khi ngang quân, không hiệp khách: phần quân còn lại của hàng trừ của cột (giây)",
  ["", ...mixes.map(([name]) => name)],
  mixes.map(([name, mix]) => [
    name,
    ...mixes.map(([, other]) => {
      const { mine, theirs, seconds } = fight({ mix }, { mix: other });
      return `${signed(mine - theirs)} (${seconds})`;
    }),
  ]),
);

{
  const ratios = [0.925, 0.975, 1.025, 1.075];
  const rate = (mix: Mix, stage: Stage) =>
    mean(
      SECTS.flatMap((sect) =>
        SECTS.flatMap((other, j) =>
          FIELD_MIXES.map((theirs, i) => {
            const foe = fielded(other, stage, theirs);
            return score(fielded(sect, stage, mix), { ...foe, count: Math.round(foe.count! * ratios[(i + j) % ratios.length]!) });
          }),
        ),
      ),
    );
  table(
    "2. Tỷ lệ thắng ngoài đồng của từng nhánh, gộp mọi cặp phái và 15 cách pha quân của địch, quân lệch ±10%",
    ["", ...STAGES.map((stage) => `CĐ ${stage.hall}`)],
    [...mixes, ["Trộn, 1/4 Cơ Quan", withSiege(EVEN, 0.25)] as const].map(([name, mix]) => [name, ...STAGES.map((stage) => percent(rate(mix, stage)))]),
  );
}

{
  const shares = [0.125, 0.25, 0.375, 0.5, 1];
  const plain = (at?: SideOptions, mix: Mix = EVEN): Build => ({ sect: null, tier: 2, mix, ...(at && { at }) });
  table(
    "3. Thay một phần quân bằng Cơ Quan: đạo mạnh gấp mấy lần so với không mang",
    ["", ...shares.map(percent)],
    [undefined, 3, 6, 8, 10].map((wall) => {
      const foe = plain(wall === undefined ? undefined : { home: true, wall });
      const base = edge(plain(), foe);
      return [wall === undefined ? "Ngoài đồng" : `Sơn Môn cấp ${wall}`, ...shares.map((share) => (edge(plain(undefined, withSiege(EVEN, share)), foe) / base).toFixed(3))];
    }),
  );
}

// ───────────── Tám phái ─────────────

for (const stage of STAGES) {
  const list = samples(count, 7);
  const force = fairForce(stage, samples(30, 3));
  const field = (duel: boolean) => {
    const rates = new Map<string, number>();
    SECTS.forEach((a, i) => {
      for (const b of SECTS.slice(i + 1)) {
        const rate = fieldRate(a, b, stage, list, duel);
        rates.set(`${a}/${b}`, rate).set(`${b}/${a}`, 1 - rate);
      }
    });
    return (a: SectId, b: SectId) => rates.get(`${a}/${b}`) ?? 0.5;
  };
  const raid = (duel: boolean) => {
    const rates = new Map(SECTS.flatMap((a) => SECTS.map((b) => [`${a}/${b}`, a === b ? 0.5 : raidRate(a, b, stage, list, duel, force)] as const)));
    return {
      attack: (a: SectId, b: SectId) => rates.get(`${a}/${b}`)!,
      defend: (a: SectId, b: SectId) => 1 - rates.get(`${b}/${a}`)!,
    };
  };
  const [raids, duelRaids] = [raid(false), raid(true)];
  const columns = [field(false), field(true), raids.attack, raids.defend, duelRaids.attack, duelRaids.defend];
  const weights = [2, 2, 1, 1, 1, 1];
  const pair = (a: SectId, b: SectId) => columns.reduce((sum, column, i) => sum + column(a, b) * weights[i]!, 0) / 8;
  const overall = (a: SectId, column: (a: SectId, b: SectId) => number) => percent(mean(SECTS.filter((b) => b !== a).map((b) => column(a, b))));
  table(
    `4. Chính Điện ${stage.hall}: tỷ lệ thắng của từng phái (quân công bằng ${force.toFixed(2)} quân thủ), rồi của hàng trước từng phái`,
    ["", "đồng", "+tỷ võ", "cướp", "giữ", "cướp+tv", "giữ+tv", "GỘP", ...SECTS.map((sect) => names[sect])],
    SECTS.map((a) => [names[a], ...columns.map((column) => overall(a, column)), overall(a, pair), ...SECTS.map((b) => (a === b ? "-" : percent(pair(a, b))))]),
  );
  const scenes: Scene[] = ["field", "raid", "home"];
  table(
    `   Đội hình tốt nhất ở Chính Điện ${stage.hall}, và độ dài trận gặp chính mình`,
    ["", "ngoài đồng", "đi cướp (phần Cơ Quan)", "giữ nhà", "giây"],
    SECTS.map((sect) => [
      names[sect],
      ...scenes.map((scene) => {
        const { heroes: ids, siege } = bestTeam(sect, stage, scene);
        return ids.map(({ id }) => id).join(" + ") + (scene === "raid" ? ` (${percent(siege)})` : "");
      }),
      fight(fielded(sect, stage), fielded(sect, stage)).seconds,
    ]),
  );
}

// ───────────── Từng hiệp khách, từng võ công ─────────────

const SPARRING: HeroId[] = ["duong_co_hong", "vien_dung", "han_bich_van", "nhat_dau"];
const alone = (id: HeroId, at?: SideOptions, known: Build["heroes"] = [{ id, level: 10, techniques: [] }]): Build => ({ sect: null, tier: 2, heroes: known, ...(at && { at }) });
/** `make` mạnh gấp mấy lần `base`, tính trung bình trước vài đối thủ mẫu. */
const gain = (make: (at?: SideOptions) => Build, base: (at?: SideOptions) => Build, mine?: SideOptions, theirs?: SideOptions) =>
  geometric(SPARRING.map((foe) => edge(make(mine), alone(foe, theirs)) / edge(base(mine), alone(foe, theirs)))).toFixed(3);
{
  const home = { home: true, wall: 8 };
  const scenes: [string, SideOptions | undefined, SideOptions | undefined][] = [
    ["đồng", undefined, undefined],
    ["giữ nhà", home, undefined],
    ["đi cướp", undefined, home],
    ["thắng tỷ võ", { stance: "attack" }, { stance: "break" }],
    ["đánh úp", { ambush: true }, undefined],
    ["sau lưng", { backstab: true }, undefined],
    ["đuổi kịp", { pursuit: true }, undefined],
    ["tập kết", { rally: true }, undefined],
    ["đánh mỏ", undefined, { gathering: true }],
  ];
  const fighters = HEROES.filter((id) => heroes[id].active || Object.keys(heroes[id].passive ?? {}).some((key) => key.startsWith("damage")));
  table(
    "5. Hiệp khách làm chủ tướng, cấp 10: mạnh gấp mấy lần người cùng cấp không có tuyệt kỹ giao tranh",
    ["", "phẩm", ...scenes.map(([name]) => name)],
    [...fighters]
      .sort((a, b) => heroes[a].rank - heroes[b].rank)
      .map((id) => [`${id} (${names[heroes[id].sect]})`, heroes[id].rank, ...scenes.map(([, mine, theirs]) => gain((at) => alone(id, at), (at) => alone("nhat_dau", at), mine, theirs))]),
  );
  table(
    "6. Võ công: có thì đạo mạnh gấp mấy lần",
    ["", "loại", "đồng", "giữ nhà", "đi cướp"],
    TECHNIQUES.filter((id) => techniques[id].slot !== "lightness").map((id) => [
      `${id} (${names[techniques[id].sect]})`,
      techniques[id].slot,
      ...scenes
        .slice(0, 3)
        .map(([, mine, theirs]) => gain((at) => alone("duong_co_hong", at, [{ id: "duong_co_hong", level: 10, techniques: [id] }]), (at) => alone("duong_co_hong", at), mine, theirs)),
    ]),
  );
}

// ───────────── Chênh lệch, vây, sơn tặc ─────────────

const plain = (level: number): NonNullable<Build["heroes"]> => [{ id: "nhat_dau", level, techniques: [] }];
table(
  "7. Chênh cấp, chênh bậc, thắng tỷ võ: bên kia phải đông gấp mấy lần mới hòa",
  ["", "gấp"],
  [
    ["Hiệp khách cấp 5 và cấp 1", edge({ heroes: plain(5) }, { heroes: plain(1) }).toFixed(2)],
    ["Hiệp khách cấp 20 và cấp 1", edge({ heroes: plain(20) }, { heroes: plain(1) }).toFixed(2)],
    ["Hiệp khách cấp 20 và cấp 10", edge({ heroes: plain(20) }, { heroes: plain(10) }).toFixed(2)],
    ["Nội Môn và Ngoại Môn", edge({ tier: 2 }, { tier: 1 }).toFixed(2)],
    ["Thắng tỷ võ", edge({ at: { morale: duelMorale(null) } }, {}).toFixed(3)],
    [`Hoa Sơn thắng tỷ võ (×${sectRules.hoa_son.duelTimes})`, edge({ at: { morale: duelMorale("hoa_son") } }, {}).toFixed(3)],
    ["Giữ Sơn Môn cấp 5", edge({ at: { home: true, wall: 5 } }, {}).toFixed(2)],
    ["Giữ Sơn Môn cấp 10", edge({ at: { home: true, wall: 10 } }, {}).toFixed(2)],
  ],
);

{
  const one = (size: number): Build => ({ ...fielded("minh_giao", STAGES[3]!), count: size });
  const row = (name: string, attackers: Build[], target: Build) => {
    const r = gang(attackers, target);
    return [name, r.seconds, percent(r.target), r.attackers.map(percent).join(" ")];
  };
  const big = armySizePerLevel * 10;
  table(
    `8. Nhiều đạo đánh một (một đạo đầy là ${big})`,
    ["", "giây", "bên bị vây còn", "các bên vây còn"],
    [
      row("1 đạo đánh 1", [one(big)], one(big)),
      row("2 đạo nửa quân đánh 1", [one(big / 2), one(big / 2)], one(big)),
      row("2 đạo đánh 1", [one(big), one(big)], one(big)),
      row("3 đạo đánh 1", [one(big), one(big), one(big)], one(big)),
      row("3 đạo đánh gấp đôi giữ nhà, tường 10", [one(big), one(big), one(big)], { ...one(big * 2), at: wallAt(STAGES[3]!, "home")! }),
      row("1 đạo và 2 đạo mồi 1 người đánh 1", [one(big), one(1), one(1)], one(big)),
    ],
  );
}

table(
  "9. Sơn tặc: phần quân người chơi mất (kể cả bị thương). Chính Điện và hiệp khách cùng cấp, đạo trộn đều",
  ["cấp", "sơn tặc", "cỡ đạo", "đầy đạo", "nửa đạo", "1/3 đạo", "đầy đạo, kém 2 cấp", "giây"],
  Array.from({ length: 10 }, (_, i) => {
    const level = i + 1;
    const spec = bandit(level);
    const foe: Build = { count: spec.troops, tier: spec.tier, heroes: plain(spec.heroLevel), at: { bandit: true } };
    const mine = (share: number, hall = level): Build => ({
      count: Math.round(armySizePerLevel * hall * share),
      tier: hall >= 7 ? 2 : 1,
      heroes: plain(hall),
    });
    const lost = (me: Build) => {
      const result = fight(me, foe);
      return result.won ? percent(1 - result.mine) : "thua";
    };
    return [level, spec.troops, armySizePerLevel * level, lost(mine(1)), lost(mine(0.5)), lost(mine(1 / 3)), level > 2 ? lost(mine(1, level - 2)) : "-", fight(mine(1), foe).seconds];
  }),
);
console.log(`\nXong trong ${((performance.now() - started) / 1000).toFixed(1)} giây.`);
