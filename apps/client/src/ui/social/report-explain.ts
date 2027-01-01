/**
 * "Vì sao thắng, vì sao thua": rút từ số liệu của chiến báo và luật trong `@smtb/config`, không đoán điều dữ liệu không có.
 *
 * Mọi yếu tố đo bằng cùng một thước: lôgarit của phần quân số tương đương. Đông gấp đôi là `ln 2`. Đánh mạnh gấp đôi
 * thì chỉ bằng nửa chừng ấy, vì sát thương tỷ lệ với căn của quân số (xem `ratio` trong `odds.ts`).
 */
import {
  army,
  bondEffects,
  bondOf,
  combat,
  elite,
  hero as heroRules,
  heroes as heroSpecs,
  type HeroId,
  type Modifiers,
  sectRules,
  sects,
  troops as specs,
  TROOPS,
  type Troops,
  wallDefensePerLevel,
} from "@smtb/config";
import type { ReportBody, SideReport } from "@smtb/protocol";
import { branchShares, countTroops } from "@smtb/sim/shared";
import { bondNames, branches, heroes as heroText, stances, troopName } from "@smtb/text";
import { branchOrder, counterFactor } from "../activities/odds.ts";
import { duelBonus } from "../activities/stance.tsx";
import { counterOf, mainBranch } from "../logic/force.ts";
import { explain as text } from "../text-b.ts";

export type Battle = Extract<ReportBody, { kind: "battle" }>;
export type Reason = { good: boolean; /** Ảnh hưởng ước lượng, xem đầu file. */ weight: number; text: string };
export type Explanation = { reasons: Reason[]; /** Điều đáng kể nhất đi ngược kết quả. */ but: Reason | null; advice: string[] };

const pct = (share: number): number => Math.round(share * 100);
const inner = (troops: Troops): number => {
  const total = countTroops(troops);
  return total ? TROOPS.reduce((sum, t) => sum + (specs[t].tier === 2 ? (troops[t] ?? 0) : 0), 0) / total : 0;
};
const main = (troops: Troops) => branches[branchOrder(troops)[0]!].name;
/** Đánh mạnh hơn chừng này lần thì bằng đông hơn bao nhiêu. */
const force = (times: number): number => Math.log(times) / 2;
/** Cấp của chủ tướng và phần góp của phó tướng. */
const levels = ({ heroes: [lead, deputy] }: SideReport): number => (lead?.level ?? 0) + (deputy?.level ?? 0) * heroRules.deputyShare;
const levelForce = (level: number): number => force((1 + level * heroRules.damagePerLevel) / Math.max(combat.minDamageTaken, 1 - level * heroRules.toughnessPerLevel));
const passive = ({ heroes: [lead] }: SideReport): Modifiers => (lead && heroSpecs[lead.id].passive) ?? {};

/** Một người tung tuyệt kỹ `times` lần trong trận dài `seconds` giây: đáng bao nhiêu, và đã làm được gì. */
export function castWorth(hero: HeroId, times: number, seconds: number, home: boolean): { weight: number; effect: string } {
  const skill = heroSpecs[hero].active;
  if (!skill) return { weight: 0, effect: "" };
  /** Phần thời gian của trận mà hiệu ứng có mặt. */
  const cover = (duration: number) => Math.min(1, (times * duration) / Math.max(1, seconds));
  const blow = (each: number) => force(1 + (times * each) / Math.max(1, seconds));
  const say = text.cast;
  switch (skill.kind) {
    case "guard": {
      const share = home ? skill.home : skill.field;
      return { weight: -force(1 - share * cover(skill.durationSec)), effect: say.guard(pct(share), skill.durationSec) };
    }
    case "sweep":
    case "frontal":
      return { weight: blow(skill.seconds), effect: say.blow(skill.seconds) };
    case "lifesteal":
      return { weight: force(1 + skill.share * cover(skill.durationSec)), effect: say.lifesteal(pct(skill.share), skill.durationSec) };
    case "reflect":
      return { weight: force(1 + skill.share * cover(skill.durationSec)), effect: say.reflect(pct(skill.share), skill.durationSec) };
    case "renew":
      return { weight: Math.log(1 + times * skill.share), effect: say.renew(pct(skill.share)) };
    case "poison":
      return { weight: blow(skill.durationSec * skill.perSec), effect: say.poison(skill.durationSec) };
    case "hinder":
      return { weight: blow(skill.seconds) - force(1 - skill.weaken * cover(skill.durationSec)), effect: say.hinder(pct(skill.weaken), skill.rage, !!skill.hold, skill.durationSec) };
  }
}

/** Mọi yếu tố nhận ra được trong trận, mạnh nhất đứng đầu. */
export function factors({ me, foe, role, place, log, duel, ambush }: Battle): Reason[] {
  const list: Reason[] = [];
  const add = (weight: number, good: string, bad: string, floor = 0.05) => {
    if (Math.abs(weight) >= floor) list.push({ good: weight > 0, weight: Math.abs(weight), text: weight > 0 ? good : bad });
  };
  const atGate = place.kind === "stronghold";
  const home = atGate && role === "defend";
  const away = atGate && role === "attack";
  const seconds = Math.max(1, log.points.at(-1)?.[0] ?? 0);
  const both = [[me, foe, 1], [foe, me, -1]] as const;

  // Ma Đầu có máu chứ không có quân, nên không so số đông được.
  if (place.kind !== "boss" && me.initial > 0) {
    const ratio = me.initial / Math.max(1, foe.initial);
    if (away && foe.initial < me.initial * 0.1) add(2, text.empty, "");
    else if (home && me.initial < foe.initial * 0.1) add(-2, "", text.emptyBad);
    else add(Math.log(ratio), text.moreGood(pct(ratio - 1)), text.moreBad(pct(1 / ratio - 1)));
  }

  if (countTroops(me.troops) > 0 && countTroops(foe.troops) > 0) {
    const edge = counterFactor(me.troops, foe.troops) / counterFactor(foe.troops, me.troops);
    add(force(edge), text.counterGood(main(me.troops), main(foe.troops), pct(edge - 1)), text.counterBad(main(me.troops), main(foe.troops), pct(1 / edge - 1)), 0.03);
    add((inner(me.troops) - inner(foe.troops)) * 0.3, text.tierGood, text.tierBad);
  }
  // Đệ tử đặc biệt mạnh hơn cả công lẫn thủ.
  for (const [side, , sign] of both) {
    const id = side.sect && sects[side.sect].elite;
    const count = id ? (side.troops[id] ?? 0) : 0;
    if (id && count) add(sign * 2 * force(1 + (elite.bonus * count) / countTroops(side.troops)), text.eliteGood(troopName(id, side.sect), pct(elite.bonus)), text.eliteBad(troopName(id, side.sect), pct(elite.bonus)), 0.015);
  }

  if (me.heroes.length && foe.heroes.length) {
    const ahead = me.heroes[0]!.level - foe.heroes[0]!.level;
    add(levelForce(me.heroes[0]!.level) - levelForce(foe.heroes[0]!.level), text.heroGood(ahead), text.heroBad(-ahead));
    if (me.heroes.length !== foe.heroes.length) add(levelForce(levels(me)) - levelForce(me.heroes[0]!.level) - levelForce(levels(foe)) + levelForce(foe.heroes[0]!.level), text.deputyGood, text.deputyBad, 0.02);
  }
  for (const [side, , sign] of both) {
    const [lead, deputy] = side.heroes;
    const bond = lead && deputy ? bondOf(lead.id, deputy.id) : null;
    if (!bond) continue;
    const { damage = 0, damageTaken = 0 } = bondEffects[bond];
    const said = text.bond(heroText[lead!.id].name, heroText[deputy!.id].name, bondNames[bond].toLowerCase(), pct(damage), sign > 0);
    add(sign * force((1 + damage) / (1 + damageTaken)), said, said, 0.01);
  }

  if (duel && duel.result !== "tie") {
    const won = duel.result === "win";
    const [winner, sign] = won ? [me, 1] : [foe, -1];
    const bonus = duelBonus(winner.sect);
    const [up, down] = won ? [duel.mine, duel.theirs] : [duel.theirs, duel.mine];
    const said = [stances[up].name, stances[down].name, pct(bonus), winner.sect === "hoa_son"] as const;
    add(sign * force(1 + bonus), text.duelGood(...said), text.duelBad(...said), 0);
  }
  if (ambush) {
    const sign = role === "attack" ? 1 : -1;
    add(sign * force(1 + sectRules.duong_mon.ambushBonus * Math.min(1, combat.backstabSec / seconds)), text.ambushGood(combat.backstabSec, pct(sectRules.duong_mon.ambushBonus)), text.ambushBad(combat.backstabSec, pct(sectRules.duong_mon.ambushBonus)), 0);
  }

  const times = (mine: boolean) => {
    const count = new Map<HeroId, number>();
    for (const s of log.signatures) if (s.mine === mine) count.set(s.hero, (count.get(s.hero) ?? 0) + 1);
    return count;
  };
  for (const [side, rival, sign] of both) {
    let received = 0;
    for (const [hero, n] of times(sign < 0)) {
      const skill = heroSpecs[hero].active;
      received += n * (!skill ? 0 : skill.kind === "poison" ? skill.durationSec * skill.perSec : "seconds" in skill ? skill.seconds : 0);
    }
    for (const [hero, n] of times(sign > 0)) {
      const { weight, effect } = castWorth(hero, n, seconds, sign > 0 ? home : away);
      const { name, skill } = heroText[hero];
      add(sign * weight, text.signatureGood(name, skill, n, effect), text.signatureBad(name, skill, n, effect), 0.02);
    }
    // Luật Võ Đang: dội lại một phần sát thương tuyệt kỹ nhận vào.
    const share = sectRules.vo_dang.reflect;
    if (side.sect === "vo_dang" && received > 0) add(sign * force(1 + (share * received) / seconds), text.reflectGood(pct(share)), text.reflectBad(pct(share)), 0.005);
    // Chủ tướng có nghề riêng đúng với loại đối thủ này.
    const { damageVsBandit = 0, damageVsHome = 0 } = passive(side);
    const lead = side.heroes[0];
    if (lead && damageVsBandit && (place.kind === "bandit" || place.kind === "boss") && !rival.heroes.length) add(sign * force(1 + damageVsBandit), text.banditHero(heroText[lead.id].name, pct(damageVsBandit)), "", 0.01);
    if (lead && damageVsHome && (sign > 0 ? away : home)) add(sign * force(1 + damageVsHome), text.siegeHero(heroText[lead.id].name, pct(damageVsHome)), text.siegeHero(heroText[lead.id].name, pct(damageVsHome)), 0.01);
  }

  // Tường núi, và phần bị Cơ Quan của bên công phá mất.
  if (home || (away && foe.initial > 0)) {
    const [holder, raider] = home ? [me, foe] : [foe, me];
    const sign = home ? 1 : -1;
    const wall = (place.level ?? 1) * wallDefensePerLevel * (1 + (passive(holder).wallBonus ?? 0));
    const broken = Math.min(1, branchShares(raider.troops).siege * army.siegeWallBreak * (1 + (passive(raider).wallBreak ?? 0)));
    const stand = force(1 + wall * (1 - broken));
    add(sign * stand, text.wallGood, text.wallBad, 0.01);
    add(-sign * (force(1 + wall) - stand), text.siegeGood(pct(broken)), text.siegeBad(pct(broken)), 0.005);
    if (holder.sect === "thieu_lam") add(sign * Math.log(1 + sectRules.thieu_lam.regen * seconds), text.regenGood, text.regenBad, 0.01);
  }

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
function advise({ me, foe, role, place, duel, ambush }: Battle): string[] {
  const advice: string[] = [];
  const away = role === "attack" && place.kind === "stronghold";
  // Địch trộn đều thì không có nhánh nào để khắc riêng. Cơ Quan thì không nhánh nào khắc.
  const strong = mainBranch(foe.troops);
  const answer = strong && counterOf(strong);
  if (strong && answer && mainBranch(me.troops) !== answer) advice.push(text.adviceBranch(branches[answer].name, branches[strong].name));
  if (ambush && role === "defend") advice.push(text.adviceAmbush);
  else if (role === "defend" && place.kind === "stronghold") advice.push(text.adviceHome);
  else if (me.initial < foe.initial) advice.push(text.adviceMore);
  else if (away && (place.level ?? 1) >= 5 && branchShares(me.troops).siege < 0.15) advice.push(text.adviceSiege);
  else if (me.heroes.length === 1 && foe.heroes.length > 1) advice.push(text.adviceDeputy);
  else if ((me.heroes[0]?.level ?? 0) < (foe.heroes[0]?.level ?? 0) || !me.heroes.some((h) => heroSpecs[h.id].active)) advice.push(text.adviceHero);
  else if (duel?.result === "loss") advice.push(text.adviceStance);
  else advice.push(text.adviceScout);
  return advice;
}
