/**
 * Phần nhiệm vụ, hoạt động và xã hội của máy chủ giả. Nội dung lấy từ `@smtb/config` nên đổi cấu hình là đổi theo.
 * Giống `mock.ts`: chỉ dựng dữ liệu trông hợp lý, KHÔNG phải luật chơi.
 */
import {
  arena,
  BOONS,
  BOUNTIES,
  bounty,
  CHAPTERS,
  daily,
  DAILIES,
  DAILY_CHESTS,
  DEFENSE_REWARD,
  dungeon,
  dungeonChest,
  ENCOUNTERS,
  goalOf,
  guild as guildRules,
  guildDefense,
  HEROES,
  heroes as heroSpecs,
  questsOf,
  scaledGoal,
  scaledReward,
  SECT_HEROES,
  sects,
  STAGES,
  STANCES,
  TROOPS,
  type HeroId,
  type Objective,
  type Resources,
  type Modifiers,
  type Reward,
  type SectId,
  type StanceId,
  type Troops,
} from "@smtb/config";
import type { CommandArgs, CommandName, FightResult, GuildView, NoticeCode, PlayerView, RankingRow, ReportView, SideReport, StrongholdView } from "@smtb/protocol";
import { countTroops } from "@smtb/sim/shared";
import { simulateBattle } from "../../../../packages/sim/src/combat.ts";
import { CommandError } from "../net/link.ts";
import { apply, guild, me, reports, strongholds, worldNow } from "../state/game.ts";
import { enemyAsSide } from "../ui/activities/odds.ts";
import { stanceEdge } from "../ui/activities/stance.tsx";

const HOUR = 3_600_000;
const rnd = Math.random;
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
const notify = (code: NoticeCode, params: Record<string, string | number> = {}) => apply({ t: "notice", d: { code, params } });

// ───────────── Dữ liệu ban đầu ─────────────

type Stage = "mid" | "new" | "late";

const chapter = (index: number, sect: SectId, state: (i: number, goal: number) => { progress: number; claimed?: boolean }) =>
  questsOf(CHAPTERS[index], sect).map((q, i) => {
    const goal = goalOf(q.objective);
    return { id: q.id, goal, claimed: false, ...state(i, goal) };
  });

export function seedPlayer(player: PlayerView, stage: Stage, now: number): void {
  const level = player.buildings.main_hall;
  const open = DAILIES.filter((d) => d.minMainHall <= level).slice(0, daily.count);
  const progress = (i: number, goal: number) => (stage === "new" ? 0 : i < 2 ? goal : i === 2 ? Math.floor(goal * 0.6) : 0);
  player.daily = {
    quests: open.map((d, i) => {
      const goal = scaledGoal(d.objective.count, d.scale ?? 0, level);
      return { id: d.id, progress: progress(i, goal), goal, claimed: stage !== "new" && i === 0, points: d.points };
    }),
    points: stage === "new" ? 0 : 65,
    chests: daily.chests.map((_, i) => stage !== "new" && i === 0),
    resetsAt: now + 9 * HOUR,
  };
  if (stage === "new") {
    player.quests = { chapter: 0, main: chapter(0, player.sect, () => ({ progress: 0 })), chapterClaimable: false };
    player.encounters = [];
    player.campaign = { stars: [], sweeps: 10 };
    player.dungeon = { runs: dungeon.runsPerDay, best: 0, run: null };
    player.arena = { rank: null, attempts: arena.attemptsPerDay, heroes: [], stances: ["attack", "defend", "break"], won: false };
    player.contest = { score: 0 };
    return;
  }
  const index = stage === "late" ? 5 : 2;
  player.quests = { chapter: index, main: chapter(index, player.sect, (i, goal) => (i === 0 ? { progress: goal, claimed: true } : i === 1 ? { progress: goal } : { progress: Math.floor(goal * 0.4) })), chapterClaimable: false };
  const fit = BOUNTIES.filter((b) => b.minMainHall <= level);
  const board = [fit[0], fit[Math.floor(fit.length / 2)], fit.at(-1)].flatMap((b) => (b ? [b] : []));
  player.bounties = {
    board: board.map((b, slot) => {
      const goal = scaledGoal(b.objective.count, b.scale ?? 0, level);
      const state = (["done", "active", "open"] as const)[slot]!;
      return { slot, id: b.id, rarity: b.rarity, goal, progress: state === "done" ? goal : state === "active" ? Math.floor(goal / 2) : 0, state, endsAt: state === "active" ? now + 2.4 * HOUR : null };
    }),
    refreshAt: now + 2 * HOUR,
  };
  player.encounters = ENCOUNTERS.filter((e) => e.minMainHall <= level)
    .slice(0, 2)
    .map((e, i) => ({ uid: `e${i}`, id: e.id, expiresAt: now + (i + 3) * HOUR }));
  player.campaign = { stars: stage === "late" ? STAGES.map((_, i) => (i < 20 ? 3 : 2)).slice(0, 24) : [3, 3, 2, 3, 2, 1, 3], sweeps: 8 };
  player.contest = { score: stage === "late" ? 1_284_000 : 12_400 };
  if (stage === "late") {
    player.dungeon = {
      runs: 1,
      best: 9,
      run: { floor: 7, heroes: ["vien_dung"], troops: { guard2: 620, swift2: 410, ranged1: 380 }, initial: 1_800, boons: BOONS.slice(0, 4).map((b) => b.id), offers: BOONS.slice(4, 7).map((b) => b.id) },
    };
  }
}

export function seedGuild(guild: GuildView, others: StrongholdView[], stage: Stage, now: number): void {
  const names = stage === "late" ? ["Cửu Thiên Tuyệt Kiếm", "Vô Ảnh Thần Châm", "Lão Ngư Bán Nón"] : [];
  const count = stage === "late" ? 24 : 7;
  guild.roster = others.slice(0, count).map((s, i) => ({
    id: s.id,
    name: i > 0 ? (names[i - 1] ?? s.name) : s.name,
    sect: s.sect,
    wounded: [46, 212, 0, 1_340, 78][i % 5]!,
    role: i === 0 ? "leader" : i < 3 ? "deputy" : "member",
    power: stage === "late" ? 1_300_000 - i * 41_500 : s.power,
    online: i % 3 !== 1,
  }));
  // Người trong bang thì sơn môn trên bản đồ cũng phải mang hiệu của bang.
  for (const s of others.slice(0, count)) s.guild = guild.tag;
  guild.members = guild.roster.length;
  guild.power = guild.roster.reduce((sum, m) => sum + m.power, 0);
  const at = (i: number) => guild.roster[i]!;
  guild.helps = [
    { player: at(1).id, name: at(1).name, queue: "q9", building: "mine", level: 6, helps: 3, mine: false, helped: false },
    { player: at(2).id, name: at(2).name, queue: "q10", building: "main_hall", level: 7, helps: 8, mine: false, helped: false },
    { player: at(0).id, name: at(0).name, queue: "q1", building: "farm", level: 5, helps: 2, mine: true, helped: false },
  ];
  const foe = others.at(-1)!;
  guild.rallies = [
    {
      id: "ra1",
      leader: at(1).id,
      target: { kind: "stronghold", id: foe.id },
      targetName: foe.name,
      startsAt: now + 210_000,
      armies: [
        { player: at(1).id, hero: "lao_thiet", count: 1_450 },
        { player: at(3).id, hero: "do_tam_dao", count: 820 },
      ],
    },
  ];
  guild.reinforcements = [
    { host: at(0).id, player: at(2).id, hero: "giac_hai", count: 640 },
    { host: at(3).id, player: at(0).id, hero: "nhat_dau", count: 300 },
  ];
  if (stage === "late") guild.defense = { wave: 4, nextWaveAt: now + 48_000, points: 21, host: at(1).id };
}

type Battle = Extract<ReportView, { kind: "battle" }>;
type Setup = Parameters<typeof simulateBattle>[2];
const force = (name: string, sect: SideReport["sect"], heroes: [HeroId, number][], troops: Troops) => ({ name, sect, troops, heroes: heroes.map(([id, level]) => ({ id, level, techniques: [] })) });
/** Trận tính bằng đúng công thức giao tranh thật, để chiến báo và màn diễn có số liệu khớp nhau. */
function clash(mine: ReturnType<typeof force>, foe: ReturnType<typeof force>, setup: Setup = {}): Pick<Battle, "outcome" | "me" | "foe" | "log" | "duel"> {
  const { won, me: my, foe: their, log } = simulateBattle(mine, foe, setup);
  const [a, b] = [setup.me?.stance, setup.foe?.stance];
  return { outcome: won ? "win" : "loss", me: my, foe: their, log, ...(a && b && { duel: { mine: a, theirs: b, result: stanceEdge(a, b) > 0 ? "win" : stanceEdge(a, b) < 0 ? "loss" : "tie" } }) };
}
/** Người giỏi nhất của phái có tuyệt kỹ tự tung. */
const champion = (sect: SectId): HeroId => SECT_HEROES[sect].filter((id) => heroSpecs[id].active).sort((a, b) => heroSpecs[b].rank - heroSpecs[a].rank)[0]!;

const none: Resources = { food: 0, wood: 0, iron: 0, silver: 0 };

export function moreReports(player: PlayerView, others: StrongholdView[], now: number): ReportView[] {
  const foe = others.at(-1)!;
  const mine = { guard1: 520, swift1: 260, ranged1: 180 };
  const lead = champion(player.sect);
  const home = { kind: "stronghold" as const, x: player.x, y: player.y, level: player.buildings.main_hall, name: player.name };
  const host = { kind: "stronghold" as const, x: foe.x, y: foe.y, level: foe.level, name: foe.name };
  const spoils = { loot: none, fragment: null, infamy: 0, xp: 64 };
  return [
    {
      id: "rb2",
      at: now - 1_200_000,
      read: false,
      kind: "battle",
      role: "defend",
      place: home,
      // Sơn môn bị liên quân Ma giáo phá, lại thua cả tỷ võ.
      ...clash(force(player.name, player.sect, [[lead, 12]], mine), force(foe.name, "minh_giao", [["da_vo_nguyet", 16], ["hong_yen", 11]], { ranged1: 620, ranged2: 420, siege1: 160 }), {
        me: { home: true, wall: 0.05 * home.level, stance: "attack" },
        foe: { stance: "defend" },
      }),
      ...spoils,
      loot: { food: 3_120, wood: 2_405, iron: 980, silver: 410 },
      xp: 90,
    },
    {
      id: "rb4",
      at: now - 1_800_000,
      read: false,
      kind: "battle",
      role: "attack",
      place: host,
      ...clash(force(player.name, player.sect, [[lead, 18], ["hoa_tam_nuong", 12]], { guard2: 520, swift2: 480, ranged1: 260, siege2: 240 }), force(foe.name, "thieu_lam", [["vien_dung", 14]], { guard1: 540, guard2: 180, ranged1: 120 }), {
        me: { stance: "break" },
        foe: { home: true, wall: 0.05 * host.level, stance: "defend" },
      }),
      ...spoils,
      loot: { food: 8_400, wood: 6_120, iron: 2_240, silver: 905 },
      fragment: "moc_con_phap",
      infamy: 4,
    },
    {
      id: "rb5",
      at: now - 2_100_000,
      read: true,
      kind: "battle",
      role: "defend",
      place: { kind: "army", x: player.x + 9, y: player.y - 7, name: foe.name },
      ambush: true,
      ...clash(force(player.name, player.sect, [[lead, 12]], mine), force(foe.name, "duong_mon", [["duong_vo_anh", 15]], { ranged2: 520, swift1: 240 }), { me: { stance: "defend" }, foe: { ambush: true, stance: "break" } }),
      ...spoils,
    },
    {
      id: "rb3",
      at: now - 2_400_000,
      read: false,
      kind: "battle",
      role: "attack",
      place: { kind: "bandit", x: player.x + 4, y: player.y - 2, level: 3 },
      ...clash(force(player.name, player.sect, [[lead, 8]], { guard1: 300, swift1: 200 }), force("", null, [], { ranged1: 320 }), { foe: { bandit: true } }),
      ...spoils,
    },
    {
      id: "rs1",
      at: now - 3_000_000,
      read: true,
      kind: "scout",
      target: { kind: "stronghold", x: foe.x, y: foe.y, level: foe.level, name: foe.name },
      sect: foe.sect,
      troops: { guard1: 210, swift1: 640, ranged1: 180 },
      heroes: [{ id: SECT_HEROES[foe.sect][0], level: 7 }],
      res: { food: 12_400, wood: 9_800, iron: 3_100, silver: 820 },
      wall: 5,
      stance: sects[foe.sect].stance,
      reinforcements: 240,
      away: 120,
      learned: ["doat_menh_trao"],
    },
    { id: "re1", at: now - 4_000_000, read: true, kind: "escort", outcome: "robbed", silver: 260, byName: "Xích Diễm Đường" },
    { id: "re2", at: now - 5_000_000, read: true, kind: "escort", outcome: "done", silver: 840 },
    { id: "rm1", at: now - 7 * HOUR, read: true, kind: "boss", rank: 3, damage: 18_240, reward: { items: { xp_big: 1, fragment_any: 1 }, res: { silver: 900 } }, defeated: true },
    { id: "rc1", at: now - 20 * HOUR, read: true, kind: "contest", board: "bandit", rank: 7, reward: { items: { speed_1h: 2 }, res: { silver: 600 } } },
    { id: "rg1", at: now - 26 * HOUR, read: true, kind: "guild_defense", waves: guildDefense.waves, points: 86, reward: scaledReward(DEFENSE_REWARD, player.buildings.main_hall) },
  ];
}

// ───────────── Lệnh ─────────────

/** Cộng tiến độ nhiệm vụ đang mở, để đi thử trọn phần hướng dẫn. */
export function advance(what: Extract<Objective, { kind: "count" }>["what"], amount = 1): void {
  const player = me.value;
  if (!player) return;
  const defs = CHAPTERS[player.quests.chapter]?.quests ?? [];
  const main = player.quests.main.map((q) => {
    const objective = defs.find((d) => d.id === q.id)?.objective;
    if (objective?.kind !== "count" || objective.what !== what || q.progress >= q.goal) return q;
    const progress = Math.min(q.goal, q.progress + amount);
    if (progress === q.goal) notify("quest_done", { kind: "main", id: q.id, count: 1 });
    return { ...q, progress };
  });
  if (main.some((q, i) => q !== player.quests.main[i])) apply({ t: "me", d: { quests: { ...player.quests, main } } });
}

let polled = false;
/** Nhiệm vụ "đạt tới": đọc lại trạng thái mỗi giây như máy chủ thật. */
export function pollReach(): void {
  const player = me.value;
  if (!player) return;
  const announce = polled;
  polled = true;
  const defs = CHAPTERS[player.quests.chapter]?.quests ?? [];
  const main = player.quests.main.map((q) => {
    const objective = defs.find((d) => d.id === q.id)?.objective;
    if (objective?.kind !== "reach" || q.progress >= q.goal) return q;
    const now = objective.what === "building" ? player.buildings[objective.building] : objective.what === "tracking" ? (player.tracking ? 1 : 0) : objective.what === "guild" ? (player.guildId ? 1 : 0) : q.progress;
    const progress = Math.min(q.goal, now);
    if (progress === q.progress) return q;
    if (announce && progress === q.goal) notify("quest_done", { kind: "main", id: q.id, count: 1 });
    return { ...q, progress };
  });
  if (main.some((q, i) => q !== player.quests.main[i])) apply({ t: "me", d: { quests: { ...player.quests, main } } });
}

function pay(reward: Reward): { reward: Reward } {
  const player = me.value!;
  const res = { ...player.res };
  for (const [id, n] of Object.entries(reward.res ?? {})) res[id as keyof Resources] += n;
  const items = { ...player.items };
  for (const [id, n] of Object.entries(reward.items ?? {})) items[id as keyof typeof items] = (items[id as keyof typeof items] ?? 0) + n;
  apply({ t: "me", d: { res, items } });
  return { reward };
}

function fight(name: string, lineup: HeroId[], troops: Troops, foe: ReturnType<typeof force>, reward: Reward, extra: Modifiers = {}): FightResult {
  const player = me.value!;
  const mine = force(name, player.sect, lineup.map((id) => [id, player.heroes.find((h) => h.id === id)?.level ?? 1]), troops);
  const { won, me: my, foe: their, log } = simulateBattle(mine, { ...foe, extra });
  const left = my.left / Math.max(1, my.initial);
  return { won, stars: won ? (left > 0.6 ? 3 : left > 0.4 ? 2 : 1) : 0, me: my, foe: their, log, reward };
}

function ranks(board: string): { rows: RankingRow[]; me: RankingRow | null } {
  const top = { power: 1_284_500, raids: 214, bandits: 1_830, arena: 0, contest: 96_400, boss: 41_200, guilds: 9_800_000 }[board] ?? 1_000;
  const list = [...strongholds.values()].slice(0, 30);
  const rows: RankingRow[] = list.map((s, i) => ({
    rank: i + 1,
    id: s.id,
    name: board === "guilds" ? `${s.name.split(" ")[0]} Minh ${i + 1}` : s.name,
    sect: board === "guilds" ? null : s.sect,
    guild: s.guild,
    score: board === "arena" ? i + 1 : Math.max(1, Math.round(top * 0.86 ** i)),
  }));
  const mine = rows.find((r) => r.id === me.value!.id);
  if (mine) {
    // Mình đứng ngoài tốp để thấy cả dòng "hạng của bạn".
    rows.splice(rows.indexOf(mine), 1);
    rows.forEach((r, i) => (r.rank = i + 1));
    return { rows, me: { ...mine, rank: 86, score: board === "contest" ? me.value!.contest.score : board === "arena" ? 86 : Math.round(top * 0.02) } };
  }
  return { rows, me: null };
}

const guildMate = (change: Partial<GuildView>) => apply({ t: "guild", d: { ...guild.value!, ...change } });

/** Trả về `undefined` khi lệnh không thuộc phần này. */
export function activityCommand(name: CommandName, args: unknown): { value: unknown } | undefined {
  const player = me.value!;
  const level = player.buildings.main_hall;
  const a = <K extends CommandName>() => args as CommandArgs[K];
  switch (name) {
    case "quest.claim": {
      const { quest } = a<"quest.claim">();
      const main = player.quests.main.map((q) => (q.id === quest ? { ...q, claimed: true } : q));
      apply({ t: "me", d: { quests: { ...player.quests, main, chapterClaimable: main.every((q) => q.claimed) } } });
      return { value: pay(CHAPTERS[player.quests.chapter]?.quests.find((q) => q.id === quest)?.reward ?? {}) };
    }
    case "chapter.claim": {
      const next = player.quests.chapter + 1;
      const reward = CHAPTERS[player.quests.chapter]?.reward ?? {};
      apply({ t: "me", d: { quests: { chapter: next, main: chapter(next, player.sect, () => ({ progress: 0 })), chapterClaimable: false } } });
      const joining = SECT_HEROES[player.sect].find((id) => !player.heroes.some((h) => h.id === id));
      if (player.quests.chapter === 0 && joining) {
        apply({ t: "me", d: { heroes: [...player.heroes, { id: joining, level: 1, xp: 0, slots: {}, armyId: null }] } });
        setTimeout(() => notify("hero_joined", { hero: joining }), 300);
      }
      return { value: pay(reward) };
    }
    case "daily.claim": {
      const { quest } = a<"daily.claim">();
      const def = DAILIES.find((d) => d.id === quest);
      const { daily: today } = player;
      apply({ t: "me", d: { daily: { ...today, points: today.points + (def?.points ?? 0), quests: today.quests.map((q) => (q.id === quest ? { ...q, claimed: true } : q)) } } });
      return { value: pay(scaledReward(def?.reward ?? {}, level)) };
    }
    case "daily.chest": {
      const { index } = a<"daily.chest">();
      apply({ t: "me", d: { daily: { ...player.daily, chests: player.daily.chests.map((c, i) => c || i === index) } } });
      return { value: pay(scaledReward(DAILY_CHESTS[index] ?? {}, level)) };
    }
    case "bounty.accept": {
      const { slot } = a<"bounty.accept">();
      if (player.bounties.board.filter((b) => b.state === "active").length >= bounty.maxActive) throw new CommandError("queue_full");
      const board = player.bounties.board.map((b) => (b.slot === slot ? { ...b, state: "active" as const, endsAt: worldNow() + 4 * HOUR } : b));
      apply({ t: "me", d: { bounties: { ...player.bounties, board } } });
      return { value: null };
    }
    case "bounty.claim": {
      const { slot } = a<"bounty.claim">();
      const done = player.bounties.board.find((b) => b.slot === slot);
      apply({ t: "me", d: { bounties: { ...player.bounties, board: player.bounties.board.filter((b) => b.slot !== slot) } } });
      return { value: pay(scaledReward(BOUNTIES.find((b) => b.id === done?.id)?.reward ?? {}, level)) };
    }
    case "encounter.choose": {
      const { uid, choice } = a<"encounter.choose">();
      const meeting = player.encounters.find((e) => e.uid === uid);
      const option = ENCOUNTERS.find((e) => e.id === meeting?.id)?.choices.find((c) => c.id === choice);
      const outcome = option && pick(option.outcomes);
      apply({ t: "me", d: { encounters: player.encounters.filter((e) => e.uid !== uid) } });
      advance("encounter");
      return { value: { outcome: outcome?.id ?? "?", lost: outcome?.loseTroopsShare ? Math.round(countTroops(player.troops) * outcome.loseTroopsShare) : 0, ...pay(scaledReward(outcome?.reward ?? {}, level)) } };
    }
    case "arena.lineup": {
      apply({ t: "me", d: { arena: { ...player.arena, ...a<"arena.lineup">() } } });
      return { value: null };
    }
    case "arena.fight": {
      const { heroes, stances } = a<"arena.fight">();
      if (player.arena.attempts <= 0) throw new CommandError("no_attempts");
      const beats: Record<StanceId, StanceId> = { attack: "break", break: "defend", defend: "attack" };
      const rounds = stances.map((myStance, i) => {
        const theirStance = pick(STANCES);
        const edge = beats[myStance] === theirStance ? 1.25 : beats[theirStance] === myStance ? 0.75 : 1;
        const mine = heroes[i] ?? null;
        const myScore = mine ? Math.round(int(440, 560) * edge) : 0;
        const theirScore = int(430, 540);
        return { mine, theirs: pick(HEROES), myStance, theirStance, myScore, theirScore, won: myScore >= theirScore };
      });
      const won = rounds.filter((r) => r.won).length >= 2;
      const rankBefore = player.arena.rank;
      const rankAfter = won ? Math.max(1, (rankBefore ?? 40) - 4) : rankBefore;
      apply({ t: "me", d: { arena: { rank: rankAfter, attempts: player.arena.attempts - 1, heroes, stances, won: player.arena.won || won } } });
      advance("arena");
      return { value: { won, rounds, rankBefore, rankAfter, ...pay(won ? { res: { silver: 260 }, items: { xp_small: 1 } } : { res: { silver: 90 } }) } };
    }
    case "campaign.fight": {
      const { stage, heroes, troops } = a<"campaign.fight">();
      const def = STAGES[stage]!;
      const before = player.campaign.stars[stage] ?? 0;
      const { enemy } = def;
      const result = fight(player.name, heroes, troops, force("", enemy.hero ? heroSpecs[enemy.hero].sect : null, enemy.hero ? [[enemy.hero, enemy.heroLevel]] : [], enemyAsSide(enemy).troops), {}, enemyAsSide(enemy).extra);
      if (result.stars > before) {
        const stars = [...player.campaign.stars];
        stars[stage] = result.stars;
        apply({ t: "me", d: { campaign: { ...player.campaign, stars } } });
        result.reward = pay(before ? def.repeatReward : def.firstReward).reward;
      }
      return { value: result };
    }
    case "campaign.sweep": {
      const { stage } = a<"campaign.sweep">();
      if (player.campaign.sweeps <= 0) throw new CommandError("no_attempts");
      apply({ t: "me", d: { campaign: { ...player.campaign, sweeps: player.campaign.sweeps - 1 } } });
      return { value: pay(STAGES[stage]?.repeatReward ?? {}) };
    }
    case "dungeon.start": {
      const { heroes, troops } = a<"dungeon.start">();
      apply({ t: "me", d: { dungeon: { ...player.dungeon, runs: player.dungeon.runs - 1, run: { floor: 1, heroes, troops, initial: countTroops(troops), boons: [], offers: null } } } });
      return { value: null };
    }
    case "dungeon.fight": {
      const { run, best } = player.dungeon;
      if (!run) throw new CommandError("nothing_to_do");
      const tier = run.floor > 6 ? 2 : 1;
      const foe = force("", null, run.floor % 3 ? [] : [[pick(HEROES.filter((h) => heroSpecs[h].active)), 4 * run.floor]], { [`guard${tier}`]: 60 * run.floor, [`ranged${tier}`]: 40 * run.floor, [`siege${tier}`]: 20 * run.floor });
      const result = fight(player.name, run.heroes, run.troops, foe, {});
      const { won } = result;
      const left = result.me.left / Math.max(1, result.me.initial);
      if (won) advance("dungeon_floor");
      if (won && run.floor < dungeon.floors) {
        const troops = Object.fromEntries(TROOPS.flatMap((t) => (run.troops[t] ? [[t, Math.round(run.troops[t] * left)]] : []))) as Troops;
        const offers = [...BOONS].sort(() => rnd() - 0.5).slice(0, 3).map((b) => b.id);
        apply({ t: "me", d: { dungeon: { ...player.dungeon, best: Math.max(best, run.floor), run: { ...run, troops, floor: run.floor + 1, offers } } } });
      } else {
        const cleared = won ? run.floor : run.floor - 1;
        apply({ t: "me", d: { dungeon: { ...player.dungeon, best: Math.max(best, cleared), run: null } } });
        result.reward = pay(dungeonChest(Math.floor(won ? cleared : cleared / 2))).reward;
      }
      return { value: result };
    }
    case "dungeon.choose": {
      const { run } = player.dungeon;
      const chosen = run?.offers?.[a<"dungeon.choose">().index];
      if (run && chosen) apply({ t: "me", d: { dungeon: { ...player.dungeon, run: { ...run, boons: [...run.boons, chosen], offers: null } } } });
      return { value: null };
    }
    case "dungeon.leave": {
      const cleared = (player.dungeon.run?.floor ?? 1) - 1;
      apply({ t: "me", d: { dungeon: { ...player.dungeon, run: null } } });
      return { value: pay(dungeonChest(cleared)) };
    }
    case "ranking.get":
      return { value: ranks(a<"ranking.get">().board) };
    case "report.read": {
      const { ids } = a<"report.read">();
      reports.value = reports.value.map((r) => (ids.includes(r.id) ? { ...r, read: true } : r));
      return { value: null };
    }
    case "chat.block": {
      const { player: id, blocked } = a<"chat.block">();
      apply({ t: "me", d: { blocked: blocked ? [...player.blocked, id] : player.blocked.filter((x) => x !== id) } });
      return { value: null };
    }
    case "defense.start":
      guildMate({ defense: { wave: 0, nextWaveAt: worldNow() + 60_000, points: 0, host: player.id } });
      return { value: null };
    case "guild.help":
      guildMate({ helps: guild.value!.helps.map((h) => (h.mine ? h : { ...h, helped: true, helps: Math.min(guildRules.maxHelps, h.helps + 1) })) });
      return { value: null };
    case "guild.kick":
      guildMate({ roster: guild.value!.roster.filter((m) => m.id !== a<"guild.kick">().player) });
      return { value: null };
    case "guild.role": {
      const { player: id, role } = a<"guild.role">();
      guildMate({ roster: guild.value!.roster.map((m) => (m.id === id ? { ...m, role } : role === "leader" && m.id === player.id ? { ...m, role: "deputy" } : m)) });
      return { value: null };
    }
    case "guild.leave":
      apply({ t: "guild", d: null });
      apply({ t: "me", d: { guildId: null } });
      return { value: null };
    case "guild.create":
    case "guild.join": {
      const made = name === "guild.create" ? a<"guild.create">() : { name: "Hắc Kỳ Chúng", tag: "HKC" };
      const roster: GuildView["roster"] = [{ id: player.id, name: player.name, sect: player.sect, wounded: countTroops(player.wounded), role: name === "guild.create" ? "leader" : "member", power: player.power, online: true }];
      apply({ t: "guild", d: { id: "g9", ...made, members: 1, power: player.power, leader: player.name, roster, helps: [], rallies: [], reinforcements: [], defense: null, defenseReadyAt: 0 } });
      apply({ t: "me", d: { guildId: "g9" } });
      return { value: null };
    }
    case "rally.join": {
      const { rally, heroes, troops } = a<"rally.join">();
      guildMate({ rallies: guild.value!.rallies.map((r) => (r.id === rally ? { ...r, armies: [...r.armies, { player: player.id, hero: heroes[0]!, count: countTroops(troops) }] } : r)) });
      return { value: { army: "ax" } };
    }
    case "rally.cancel":
      guildMate({ rallies: guild.value!.rallies.filter((r) => r.id !== a<"rally.cancel">().rally) });
      return { value: null };
    default:
      return undefined;
  }
}
