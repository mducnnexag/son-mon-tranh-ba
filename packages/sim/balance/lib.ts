import {
  armySizePerLevel,
  type BranchId,
  BRANCHES,
  type HeroId,
  heroes,
  type Modifiers,
  openingDuel,
  SECT_HEROES,
  type SectId,
  SECTS,
  sectRules,
  SLOTS,
  STANCES,
  type TechniqueId,
  TECHNIQUES,
  techniques as techniqueSpecs,
  type Troops,
  unlocks,
} from "@smtb/config";
import { type SideOptions, simulateBattle, stepCombat, virtualCombatant } from "../src/combat.ts";
import type { Combatant, VirtualSide } from "../src/contract.ts";
import { countTroops, troopId } from "../src/troops.ts";

export type Mix = Partial<Record<BranchId, number>>;
export const EVEN: Mix = { guard: 1, swift: 1, ranged: 1 };
export const MIXES: Record<string, Mix> = {
  "Hộ Pháp": { guard: 1 },
  "Khinh Công": { swift: 1 },
  "Ám Khí": { ranged: 1 },
  "Cơ Quan": { siege: 1 },
  "Trộn đều": EVEN,
};
/** Mọi cách pha ba nhánh đánh nhau, theo bước 25%. */
export const FIELD_MIXES: Mix[] = [];
for (let guard = 0; guard <= 4; guard++) {
  for (let swift = 0; guard + swift <= 4; swift++) FIELD_MIXES.push({ guard, swift, ranged: 4 - guard - swift });
}
/** Thay chừng này phần quân bằng Cơ Quan. */
export function withSiege(mix: Mix, share: number): Mix {
  const total = BRANCHES.reduce((sum, branch) => sum + (mix[branch] ?? 0), 0);
  return { guard: (mix.guard ?? 0) * (1 - share), swift: (mix.swift ?? 0) * (1 - share), ranged: (mix.ranged ?? 0) * (1 - share), siege: total * share };
}

export type Team = VirtualSide["heroes"];
export type Build = {
  /** Phái của người chơi. Bỏ trống thì theo phái của chủ tướng. */
  sect?: SectId | null;
  mix?: Mix;
  count?: number;
  tier?: 1 | 2;
  heroes?: Team;
  extra?: Modifiers;
  at?: SideOptions;
};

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

function toSide({ sect, mix = EVEN, count = 2_000, tier = 1, heroes: leaders = [], extra }: Build): VirtualSide {
  const leader = leaders[0];
  return { name: "", sect: sect !== undefined ? sect : leader ? heroes[leader.id].sect : null, heroes: leaders, troops: army(mix, count, tier), ...(extra && { extra }) };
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

// ───────────── Các mốc phát triển ─────────────

/** Người chơi ở một cấp Chính Điện: cỡ đạo, bậc quân, cấp hiệp khách thường gặp và số võ công phái mình đã có. */
export type Stage = { hall: number; level: number; tier: 1 | 2; techniques: number };
export const STAGES: Stage[] = [
  { hall: 3, level: 4, tier: 1, techniques: 1 },
  { hall: 6, level: 9, tier: 2, techniques: 2 },
  { hall: 8, level: 13, tier: 2, techniques: 3 },
  { hall: 10, level: 17, tier: 2, techniques: 3 },
];
export const sizeOf = (stage: Stage): number => armySizePerLevel * stage.hall;

/** Hiệp khách phái này đã gia nhập ở cấp Chính Điện đó. */
export function roster(sect: SectId, hall: number): HeroId[] {
  return SECT_HEROES[sect].filter((_, i) => hall >= unlocks.heroes[i]!);
}

/** Võ công phái mình theo thứ tự người ta học: ngoại công có sẵn, rồi nội công, rồi khinh công. */
function ownTechniques(sect: SectId, count: number): TechniqueId[] {
  const order = [SLOTS[1], SLOTS[0], SLOTS[2]];
  return order.map((slot) => TECHNIQUES.find((id) => techniqueSpecs[id].sect === sect && techniqueSpecs[id].slot === slot)!).slice(0, count);
}

export function team(sect: SectId, stage: Stage, ids: readonly HeroId[]): Team {
  return ids.map((id, i) => ({ id, level: stage.level, techniques: i === 0 ? ownTechniques(sect, stage.techniques) : [] }));
}

/** Mọi cách chọn chủ tướng và phó tướng. Một mình một người thì `deputy` là `false`. */
function choices(ids: readonly HeroId[], deputy: boolean): HeroId[][] {
  if (!deputy || ids.length < 2) return ids.map((id) => [id]);
  return ids.flatMap((leader) => ids.filter((id) => id !== leader).map((id) => [leader, id]));
}

export type Scene = "field" | "raid" | "home";
export const wallAt = (stage: Stage, scene: Scene): SideOptions | undefined => (scene === "home" ? { home: true, wall: stage.hall } : undefined);
/** Phần Cơ Quan đáng thử khi đi cướp. */
const SIEGE_SHARES = [0, 0.125, 0.25, 0.375];
/** Vòng đầu thử với bốn kiểu chủ tướng: đánh thẳng, che chở, kìm chân, hút máu. */
const SPARRING: HeroId[] = ["duong_co_hong", "vien_dung", "han_bich_van", "da_vo_nguyet"];
/** Vòng hai chỉ thử lại chừng này đội đứng đầu. */
const FINALISTS = 5;

export type Pick = { heroes: Team; siege: number };
const chosen = new Map<string, Pick>();
/**
 * Đội hình tốt nhất của một phái cho một cảnh. Vòng đầu thử mọi cặp hiệp khách đã có (và phần Cơ Quan khi đi cướp)
 * với vài chủ tướng mẫu, vòng hai cho các đội đứng đầu gặp đội vòng một của cả tám phái.
 */
export function bestTeam(sect: SectId, stage: Stage, scene: Scene): Pick {
  const key = `${sect}/${stage.hall}/${scene}`;
  let best = chosen.get(key);
  if (!best) {
    const against = SECTS.map((other) => toBuild(other, stage, opposite(scene), shortlist(other, stage, opposite(scene))[0]!));
    chosen.set(key, (best = rank(shortlist(sect, stage, scene), sect, stage, scene, against)[0]!));
  }
  return best;
}
const opposite = (scene: Scene): Scene => (scene === "raid" ? "home" : scene === "home" ? "raid" : "field");

const shortlists = new Map<string, Pick[]>();
function shortlist(sect: SectId, stage: Stage, scene: Scene): Pick[] {
  const key = `${sect}/${stage.hall}/${scene}`;
  let list = shortlists.get(key);
  if (!list) {
    const all = choices(roster(sect, stage.hall), scene !== "home").flatMap((ids) =>
      (scene === "raid" ? SIEGE_SHARES : [0]).map((siege) => ({ heroes: team(sect, stage, ids), siege })),
    );
    const against = SPARRING.map((id) => toBuild(null, stage, opposite(scene), { heroes: [{ id, level: stage.level, techniques: [] }], siege: 0 }));
    shortlists.set(key, (list = rank(all, sect, stage, scene, against).slice(0, FINALISTS)));
  }
  return list;
}

function toBuild(sect: SectId | null, stage: Stage, scene: Scene, { heroes, siege }: Pick): Build {
  const at = wallAt(stage, scene);
  return { sect, heroes, tier: stage.tier, count: sizeOf(stage), mix: withSiege(EVEN, siege), ...(at && { at }) };
}

/** Xếp theo phần quân còn lại của mình trừ của địch, cộng mọi đối thủ. */
function rank(list: readonly Pick[], sect: SectId, stage: Stage, scene: Scene, against: readonly Build[]): Pick[] {
  const value = (pick: Pick): number =>
    against.reduce((sum, foe) => {
      const { mine, theirs } = fight(toBuild(sect, stage, scene, pick), foe);
      return sum + mine - theirs;
    }, 0);
  return list
    .map((pick) => ({ pick, value: value(pick) }))
    .sort((a, b) => b.value - a.value)
    .map(({ pick }) => pick);
}

// ───────────── Lấy mẫu trận ngang sức ─────────────

/** Số giả ngẫu nhiên cố định theo hạt giống, để lần chạy nào cũng ra cùng kết quả. */
export function randomOf(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export type Sample = { mine: Mix; theirs: Mix; ratio: number; stances: readonly [(typeof STANCES)[number], (typeof STANCES)[number]] };
/** Số mẫu để đi hết mọi cặp cách pha quân, kể cả bản đổi chỗ. */
export const FULL_GRID = 2 * FIELD_MIXES.length ** 2;
/**
 * Các hoàn cảnh ngang sức: cách pha quân bất kỳ, quân lệch trong ±10%, thế tỷ võ bất kỳ. Cứ mỗi hoàn cảnh lại có
 * bản đổi chỗ, nên hai phái giống hệt nhau thì ra đúng 50%. Mẫu rải đều chứ không bốc hú họa: mỗi lượt 15 hoàn cảnh dùng
 * mỗi cách pha quân đúng một lần cho từng bên, đủ `FULL_GRID` mẫu thì gặp mọi cặp. Bốc hú họa thì phái có quân tinh nhuệ
 * khắc nhánh gặp nhiều sẽ lệch tới mười điểm. Số mẫu làm tròn lên bội của 30.
 */
export function samples(count: number, seed = 1): Sample[] {
  const random = randomOf(seed);
  const shuffled = <T>(list: readonly T[]): T[] =>
    list
      .map((value) => ({ value, at: random() }))
      .sort((a, b) => a.at - b.at)
      .map(({ value }) => value);
  const kinds = FIELD_MIXES.length;
  const [mine, theirs, shifts] = [shuffled(FIELD_MIXES), shuffled(FIELD_MIXES), shuffled([...FIELD_MIXES.keys()])];
  const start = random();
  return Array.from({ length: Math.ceil(count / 2 / kinds) * kinds }, (_, n) => {
    const i = n % kinds;
    const round = Math.floor(n / kinds);
    const one: Sample = {
      mine: mine[i]!,
      theirs: theirs[(i + shifts[round % kinds]!) % kinds]!,
      // Bước nhảy tỷ lệ vàng: bao nhiêu mẫu cũng rải đều trong khoảng.
      ratio: 0.9 + 0.2 * ((start + n * 0.618034) % 1),
      stances: [STANCES[n % STANCES.length]!, STANCES[Math.floor(random() * STANCES.length)]!],
    };
    return [one, { mine: one.theirs, theirs: one.mine, ratio: 1 / one.ratio, stances: [one.stances[1], one.stances[0]] as const }];
  }).flat();
}

/** Tỷ lệ thắng ngoài đồng của `a` trước `b`. */
export function fieldRate(a: SectId, b: SectId, stage: Stage, list: readonly Sample[], duel: boolean): number {
  const [mine, theirs] = [bestTeam(a, stage, "field"), bestTeam(b, stage, "field")];
  const base = { tier: stage.tier };
  let wins = 0;
  for (const { mine: mix, theirs: other, ratio, stances } of list) {
    wins += score(
      { ...base, sect: a, heroes: mine.heroes, mix, count: sizeOf(stage), ...(duel && { at: { stance: stances[0] } }) },
      { ...base, sect: b, heroes: theirs.heroes, mix: other, count: Math.round(sizeOf(stage) * ratio), ...(duel && { at: { stance: stances[1] } }) },
    );
  }
  return wins / list.length;
}

/**
 * Tỷ lệ thắng của bên cướp `a` khi đánh sơn môn của `b`, tường ngang cấp Chính Điện, người giữ nhà giỏi nhất.
 * `force` là quân công so với quân thủ để chung cuộc hai vai ngang nhau.
 */
export function raidRate(a: SectId, b: SectId, stage: Stage, list: readonly Sample[], duel: boolean, force: number): number {
  const attack = bestTeam(a, stage, "raid");
  const guard = bestTeam(b, stage, "home");
  let wins = 0;
  for (const { mine: mix, theirs: other, ratio, stances } of list) {
    wins += score(
      { sect: a, heroes: attack.heroes, tier: stage.tier, mix: withSiege(mix, attack.siege), count: Math.round((sizeOf(stage) * force) / ratio), ...(duel && { at: { stance: stances[0] } }) },
      { sect: b, heroes: guard.heroes, tier: stage.tier, mix: other, count: sizeOf(stage), at: { ...wallAt(stage, "home"), ...(duel && { stance: stances[1] }) } },
    );
  }
  return wins / list.length;
}

/** Tìm `force` sao cho gộp các phái thì bên cướp thắng khoảng một nửa. Mỗi phái chỉ thử với ba phái khác cho nhanh. */
export function fairForce(stage: Stage, list: readonly Sample[]): number {
  const pairs = SECTS.flatMap((a, i) => [1, 3, 6].map((step) => [a, SECTS[(i + step) % SECTS.length]!] as const));
  let low = 0.8;
  let high = 1.25;
  for (let i = 0; i < 6; i++) {
    const force = (low + high) / 2;
    const wins = pairs.reduce((sum, [a, b]) => sum + raidRate(a, b, stage, list, false, force), 0);
    if (wins / pairs.length > 0.5) high = force;
    else low = force;
  }
  return (low + high) / 2;
}

// ───────────── Nhiều đạo ─────────────

/** Nhiều đạo cùng đánh một đạo. Trả về số giây và phần quân còn lại của từng bên. */
export function gang(attackers: Build[], target: Build, maxSeconds = 900) {
  const sides = new Map<string, Combatant>();
  const pairs: [string, string][] = [];
  sides.set("target", virtualCombatant("target", toSide(target), target.at));
  attackers.forEach((build, i) => {
    const angle = (i * 2 * Math.PI) / attackers.length;
    sides.set(`a${i}`, { ...virtualCombatant(`a${i}`, toSide(build), build.at), x: Math.cos(angle) * 1.5, y: Math.sin(angle) * 1.5 });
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

/** Sĩ khí của người thắng tỷ võ. */
export const duelMorale = (sect: SectId | null): number => openingDuel.morale * (sect === "hoa_son" ? sectRules.hoa_son.duelTimes : 1);

// ───────────── In bảng ─────────────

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
