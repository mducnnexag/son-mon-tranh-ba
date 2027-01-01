/** "Vì sao thắng, vì sao thua": rút từ số liệu của chiến báo, không đoán thêm điều dữ liệu không có. */
import { combat, heroes as heroSpecs, troops as specs, TROOPS, wallDefensePerLevel, type HeroId, type Troops } from "@smtb/config";
import type { ReportBody, SideReport } from "@smtb/protocol";
import { countTroops } from "@smtb/sim/shared";
import { branches, heroes as heroText } from "@smtb/text";
import { branchOrder, counterFactor } from "../activities/odds.ts";
import { counterOf, mainBranch } from "../logic/force.ts";
import { explain as text } from "../text-b.ts";

export type Battle = Extract<ReportBody, { kind: "battle" }>;
export type Reason = { good: boolean; /** Ảnh hưởng ước lượng, theo thang log của tỷ số sức mạnh. */ weight: number; text: string };
export type Explanation = { reasons: Reason[]; /** Điều đáng kể nhất đi ngược kết quả. */ but: Reason | null; advice: string[] };

const pct = (ratio: number): number => Math.round((ratio - 1) * 100);
const level = (side: SideReport): number => Math.max(0, ...side.heroes.map((h) => h.level));
const inner = (troops: Troops): number => {
  const total = countTroops(troops);
  return total ? TROOPS.reduce((sum, t) => sum + (specs[t].tier === 2 ? (troops[t] ?? 0) : 0), 0) / total : 0;
};
const main = (troops: Troops) => branches[branchOrder(troops)[0]!].name;

/** Mọi yếu tố nhận ra được trong trận, mạnh nhất đứng đầu. */
export function factors({ me, foe, role, place, log }: Battle): Reason[] {
  const list: Reason[] = [];
  const add = (weight: number, good: string, bad: string, floor = 0.05) => {
    if (Math.abs(weight) >= floor) list.push({ good: weight > 0, weight: Math.abs(weight), text: weight > 0 ? good : bad });
  };
  const atGate = place.kind === "stronghold";
  const home = atGate && role === "defend";
  const away = atGate && role === "attack";

  // Ma Đầu có máu chứ không có quân, nên không so số đông được.
  if (place.kind !== "boss" && me.initial > 0) {
    const ratio = me.initial / Math.max(1, foe.initial);
    if (away && foe.initial < me.initial * 0.1) add(2, text.empty, "");
    else if (home && me.initial < foe.initial * 0.1) add(-2, "", text.emptyBad);
    else add(Math.log(ratio), text.moreGood(pct(ratio)), text.moreBad(pct(1 / ratio)));
  }

  if (countTroops(me.troops) > 0 && countTroops(foe.troops) > 0) {
    const edge = counterFactor(me.troops, foe.troops) / counterFactor(foe.troops, me.troops);
    add(Math.log(edge) / 2, text.counterGood(main(me.troops), main(foe.troops), pct(edge)), text.counterBad(main(me.troops), main(foe.troops), pct(1 / edge)), 0.03);
    add((inner(me.troops) - inner(foe.troops)) * 0.3, text.tierGood, text.tierBad);
  }

  const levels = level(me) - level(foe);
  if (me.heroes.length && foe.heroes.length) add(levels * 0.03, text.heroGood(levels), text.heroBad(-levels), 0.08);

  if (me.heroes.length && foe.heroes.length) add((me.heroes.length - foe.heroes.length) * 0.08, text.deputyGood, text.deputyBad);

  const cast = (mine: boolean) => {
    const count = new Map<HeroId, number>();
    for (const s of log.signatures) if (s.mine === mine) count.set(s.hero, (count.get(s.hero) ?? 0) + 1);
    return { total: [...count.values()].reduce((a, b) => a + b, 0), top: [...count].sort((a, b) => b[1] - a[1])[0] };
  };
  const [ours, theirs] = [cast(true), cast(false)];
  const ahead = ours.total - theirs.total;
  const top = ahead > 0 ? ours.top : theirs.top;
  if (ahead !== 0 && top) {
    const [hero, times] = top;
    const { name, skill } = heroText[hero];
    add(ahead * 0.12, text.signatureGood(name, skill, times), text.signatureBad(name, skill, times));
  }

  const wall = (place.level ?? 1) * wallDefensePerLevel;
  if (home) add(wall / 2, text.wallGood, "", 0);
  if (away && foe.initial > 0) add(-wall / 2, "", text.wallBad, 0);
  const regen = combat.thieuLamRegen * (log.points.at(-1)?.[0] ?? 0);
  if (home && me.sect === "thieu_lam") add(regen, text.regenGood, "", 0.01);
  if (away && foe.sect === "thieu_lam") add(-regen, "", text.regenBad, 0.01);

  return list.sort((a, b) => b.weight - a.weight);
}

export function explainBattle(battle: Battle): Explanation {
  const all = factors(battle);
  const won = battle.outcome === "win";
  const draw = battle.outcome === "draw";
  const reasons = (draw ? all : all.filter((r) => r.good === won)).slice(0, 3);
  if (reasons.length === 0) reasons.push({ good: won, weight: 0, text: text.close });
  return { reasons, but: (!draw && all.find((r) => r.good !== won)) || null, advice: won ? [] : advise(battle) };
}

/** Một hai việc làm được ngay, theo đúng chỗ đã thua. */
function advise({ me, foe, role, place }: Battle): string[] {
  const advice: string[] = [];
  // Địch trộn đều thì không có nhánh nào để khắc riêng.
  const strong = mainBranch(foe.troops);
  if (strong) {
    const answer = counterOf(strong);
    if (mainBranch(me.troops) !== answer) advice.push(text.adviceBranch(branches[answer].name, branches[strong].name));
  }
  if (role === "defend" && place.kind === "stronghold") advice.push(text.adviceHome);
  else if (me.initial < foe.initial) advice.push(text.adviceMore);
  else if (me.heroes.length === 1 && foe.heroes.length > 1) advice.push(text.adviceDeputy);
  else if (level(me) < level(foe) || !me.heroes.some((h) => heroSpecs[h.id].active)) advice.push(text.adviceHero);
  else advice.push(text.adviceScout);
  return advice;
}
