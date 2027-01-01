import { type BranchId, BRANCHES, type HeroId, heroes, type Modifiers, SECT_HEROES, type SectId, type TechniqueId, type Troops } from "@smtb/config";
import { newFight, simulateBattle, type SimulateOptions, stepCombat } from "../src/combat.ts";
import type { Combatant, VirtualSide } from "../src/contract.ts";
import { countTroops, troopId } from "../src/troops.ts";

export type Mix = Partial<Record<BranchId, number>>;
export const MIXES: Record<string, Mix> = {
  "Hộ Pháp": { guard: 1 },
  "Khinh Công": { swift: 1 },
  "Ám Khí": { ranged: 1 },
  "Trộn đều": { guard: 1, swift: 1, ranged: 1 },
};

export type Build = { mix?: Mix; count?: number; tier?: 1 | 2; heroes?: VirtualSide["heroes"]; extra?: Modifiers; at?: SimulateOptions["me"] };

export function army(mix: Mix, count: number, tier: 1 | 2 = 1): Troops {
  const total = BRANCHES.reduce((sum, branch) => sum + (mix[branch] ?? 0), 0);
  const troops: Troops = {};
  let given = 0;
  let share = 0;
  for (const branch of BRANCHES) {
    share += (mix[branch] ?? 0) / total;
    const upTo = Math.round(count * share);
    if (upTo > given) troops[troopId(branch, tier)] = upTo - given;
    given = upTo;
  }
  return troops;
}

function toSide({ mix = MIXES["Trộn đều"]!, count = 2_000, tier = 1, heroes: leaders = [], extra }: Build): VirtualSide {
  const leader = leaders[0];
  return { name: "", sect: leader ? heroes[leader.id].sect : null, heroes: leaders, troops: army(mix, count, tier), ...(extra && { extra }) };
}

export function fight(me: Build, foe: Build) {
  const result = simulateBattle(toSide(me), toSide(foe), { ...(me.at && { me: me.at }), ...(foe.at && { foe: foe.at }) });
  return { ...result, mine: result.me.left / result.me.initial, theirs: result.foe.left / result.foe.initial };
}

/** 1 thắng, 0 thua, 0,5 nếu hai bên cùng tan. */
export function score(me: Build, foe: Build): number {
  const { mine, theirs } = fight(me, foe);
  return mine > theirs ? 1 : mine < theirs ? 0 : 0.5;
}

/** `foe` cần đông gấp mấy lần `me` để hòa. Trên 1 nghĩa là `me` mạnh hơn. */
export function edge(me: Build, foe: Build, count = 2_000): number {
  let low = 0.2;
  let high = 5;
  for (let i = 0; i < 14; i++) {
    const ratio = (low + high) / 2;
    if (score({ ...me, count }, { ...foe, count: Math.round(count * ratio) }) > 0.5) low = ratio;
    else high = ratio;
  }
  return (low + high) / 2;
}

/** Bộ hiệp khách mạnh nhất của một phái ở một cấp: chủ tướng chủ lực, phó tướng, đủ ba võ công phái mình. */
export function lineup(sect: SectId, level: number, count: 1 | 2 = 2, techniques = true): VirtualSide["heroes"] {
  const own: Record<SectId, TechniqueId[]> = {
    thieu_lam: ["tinh_tam_cong", "moc_con_phap", "thach_giai_bo"],
    hoa_son: ["han_tung_quyet", "lien_phong_kiem", "van_dai_bo"],
    minh_giao: ["huyet_diem_cong", "doat_menh_trao", "da_hanh_bo"],
  };
  const [, second, third] = SECT_HEROES[sect];
  const order: HeroId[] = sect === "thieu_lam" ? [second, third] : [third, second];
  return order.slice(0, count).map((id, i) => ({ id, level, techniques: techniques && i === 0 ? own[sect] : [] }));
}

/** Đổi chỗ chủ tướng và phó tướng, võ công vẫn theo chủ tướng. */
export function swapLeader([leader, deputy]: VirtualSide["heroes"]): VirtualSide["heroes"] {
  return [{ ...deputy!, techniques: leader!.techniques }, { ...leader!, techniques: deputy!.techniques }];
}

/** Nhiều đạo cùng đánh một đạo. Trả về số giây và phần quân còn lại của từng bên. */
export function gang(attackers: Build[], target: Build, maxSeconds = 900) {
  const combatant = (id: string, build: Build, angle: number): Combatant => {
    const side = toSide(build);
    const { backstab: _, ...at } = build.at ?? {};
    return {
      id,
      sect: side.sect,
      heroes: side.heroes,
      troops: side.troops,
      wounded: {},
      dead: {},
      fight: newFight(countTroops(side.troops), 0),
      x: Math.cos(angle) * 1.5,
      y: Math.sin(angle) * 1.5,
      home: false,
      wall: 0,
      gathering: false,
      morale: false,
      ...at,
    };
  };
  const sides = new Map<string, Combatant>();
  const pairs: [string, string][] = [];
  sides.set("target", { ...combatant("target", target, 0), x: 0, y: 0 });
  attackers.forEach((build, i) => {
    sides.set(`a${i}`, combatant(`a${i}`, build, (i * 2 * Math.PI) / attackers.length));
    pairs.push([`a${i}`, "target"], ["target", `a${i}`]);
  });
  const left = (id: string) => countTroops(sides.get(id)!.troops) / sides.get(id)!.fight.initial;
  let seconds = 0;
  while (seconds < maxSeconds && left("target") > 0 && attackers.some((_, i) => left(`a${i}`) > 0)) {
    stepCombat(sides, pairs, seconds * 1000);
    seconds++;
  }
  return { seconds, target: left("target"), attackers: attackers.map((_, i) => left(`a${i}`)) };
}

export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const signed = (share: number) => `${share >= 0 ? "+" : ""}${Math.round(share * 100)}%`;

export function table(title: string, head: string[], rows: (string | number)[][]): void {
  const text = [head, ...rows].map((row) => row.map(String));
  const widths = head.map((_, i) => Math.max(...text.map((row) => (row[i] ?? "").length)));
  const line = (row: string[]) => row.map((cell, i) => (i === 0 ? cell.padEnd(widths[i]!) : cell.padStart(widths[i]!))).join("  ");
  console.log(`\n${title}`);
  console.log(line(text[0]!));
  console.log(widths.map((w) => "─".repeat(w)).join("  "));
  for (const row of text.slice(1)) console.log(line(row));
}
