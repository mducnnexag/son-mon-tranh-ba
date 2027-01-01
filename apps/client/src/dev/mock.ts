/**
 * Máy chủ giả để làm giao diện và cảnh 3D khi chưa có máy chủ thật: `npm run dev:mock` rồi mở `?mock`.
 * Chỉ dựng dữ liệu trông hợp lý, KHÔNG phải luật chơi. Lệnh nào chưa giả lập thì trả lời "ok" sau 150 ms.
 */
import {
  buildSeconds,
  daily,
  HEROES,
  heroes,
  productionPerHour,
  RESOURCES,
  SECT_HEROES,
  SECTS,
  STANCES,
  type BuildingId,
  type SectId,
} from "@smtb/config";
import type {
  ArmyMode,
  ArmyView,
  CommandArgs,
  CommandName,
  CommandResults,
  FightResult,
  GuildView,
  MapObject,
  PlayerView,
  ReportView,
  SideReport,
  StrongholdView,
} from "@smtb/protocol";
import { generateTerrain, Ground, pathLength } from "@smtb/sim/shared";
import { CommandError, useLink, type Link } from "../net/link.ts";
import { apply, armies, me, phase, status, units, worldNow } from "../state/game.ts";

const SIZE = 128;
const SEED = 20270101;
const HOUR = 3_600_000;
const START = 30 * HOUR;
const ME = "p1";

let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;

const terrain = generateTerrain(SEED, SIZE);
const free = (x: number, y: number) => {
  const kind = terrain.ground[y * SIZE + x];
  return kind === Ground.plain || kind === Ground.forest;
};
function cell(near?: { x: number; y: number }, radius = 14): { x: number; y: number } {
  for (let i = 0; i < 500; i++) {
    const x = near ? near.x + int(-radius, radius) : int(4, SIZE - 5);
    const y = near ? near.y + int(-radius, radius) : int(4, SIZE - 5);
    if (x > 2 && y > 2 && x < SIZE - 3 && y < SIZE - 3 && free(x, y)) return { x, y };
  }
  return { x: SIZE / 2, y: SIZE / 2 };
}

const NAMES = ["Thanh Phong Trại", "Lạc Nhạn Môn", "Bạch Vân Quán", "Hắc Mộc Nhai", "Tùng Sơn Viện", "Xích Diễm Đường", "Vọng Nguyệt Lâu", "Cô Trúc Am"];

function side(name: string, sect: SectId | null, initial: number, left: number): SideReport {
  const lost = initial - left;
  return {
    name,
    sect,
    heroes: [{ id: sect ? SECT_HEROES[sect][1] : "nhat_dau", level: int(3, 9) }],
    troops: { guard1: Math.round(initial * 0.5), swift1: Math.round(initial * 0.3), ranged1: Math.round(initial * 0.2) },
    initial,
    wounded: Math.round(lost * 0.85),
    dead: lost - Math.round(lost * 0.85),
    left,
  };
}

const log = {
  points: Array.from({ length: 20 }, (_, i) => [i * 5, 1000 - i * 24, 1000 - i * 52] as [number, number, number]),
  signatures: [
    { at: 30, mine: true, hero: "giac_hai" as const },
    { at: 44, mine: false, hero: "do_tam_dao" as const },
    { at: 62, mine: true, hero: "giac_hai" as const },
  ],
};

function fakeFight(): FightResult {
  return { won: true, stars: 2, me: side("Bạn", "thieu_lam", 900, 540), foe: side("Sơn tặc", null, 700, 0), log, reward: { res: { silver: 300 }, items: { xp_small: 2 } } };
}

export function startMock(): void {
  const home = cell({ x: 64, y: 64 }, 8);
  const strongholds: StrongholdView[] = [];
  const place = (id: string, name: string, sect: SectId, at: { x: number; y: number }, npc: boolean) =>
    strongholds.push({
      id,
      name,
      sect,
      ...at,
      level: id === ME ? 5 : int(1, 10),
      guild: rnd() < 0.5 ? pick(["TLM", "HKC"]) : null,
      shieldUntil: rnd() < 0.2 ? START + 4 * HOUR : 0,
      wanted: id !== ME && rnd() < 0.12,
      power: int(800, 30_000),
      underAttack: false,
      npc,
    });
  place(ME, "Tĩnh Viễn Môn", "thieu_lam", home, false);
  for (let i = 0; i < 40; i++) {
    const at = i < 5 ? cell(home, 18) : cell();
    if (strongholds.some((s) => Math.hypot(s.x - at.x, s.y - at.y) < 7)) continue;
    place(`p${i + 2}`, NAMES[i % NAMES.length]! + (i >= NAMES.length ? ` ${i}` : ""), SECTS[i % 3]!, at, i % 2 === 0);
  }

  const objects: MapObject[] = [];
  for (let i = 0; i < 170; i++) objects.push({ id: `n${i}`, kind: "node", resource: RESOURCES[i % 4]!, level: int(1, 6), ...(i < 12 ? cell(home) : cell()), left: int(2_000, 40_000), by: null });
  for (let i = 0; i < 90; i++) objects.push({ id: `b${i}`, kind: "bandit", level: i < 8 ? int(1, 3) : int(1, 10), ...(i < 8 ? cell(home) : cell()), fighting: false });
  for (let i = 0; i < 5; i++) objects.push({ id: `t${i}`, kind: "post", ...cell() });
  const bossAt = cell(home, 22);
  objects.push({ id: "boss1", kind: "boss", level: 5, ...bossAt, hp: 62_000, maxHp: 100_000, endsAt: START + 0.5 * HOUR });

  const buildings = { main_hall: 5, farm: 4, lumber: 5, mine: 3, training: 4, clinic: 2, library: 3, wall: 4 } as Record<BuildingId, number>;
  const perHour = { food: productionPerHour(4), wood: productionPerHour(5), iron: productionPerHour(3), silver: 0 };
  const scale = (k: number) => ({ food: perHour.food * k, wood: perHour.wood * k, iron: perHour.iron * k, silver: 2_000 });
  const player: PlayerView = {
    id: ME,
    name: "Tĩnh Viễn Môn",
    sect: "thieu_lam",
    ...home,
    power: 9_420,
    res: { food: 8_200, wood: 6_450, iron: 3_120, silver: 2_780 },
    resAt: START,
    perHour,
    storage: scale(24),
    protected: scale(4),
    buildings,
    builds: [{ id: "q1", building: "farm", level: 5, start: START - 200_000, end: START - 200_000 + buildSeconds("farm", 5) * 1000, helps: 2 }],
    training: { troop: "guard1", count: 120, start: START - 60_000, end: START + 500_000 },
    healing: null,
    troops: { guard1: 420, swift1: 310, ranged1: 260 },
    wounded: { guard1: 46, swift1: 12 },
    heroes: [
      { id: "nhat_dau", level: 6, xp: 120, slots: { lightness: "thach_giai_bo" }, armyId: null },
      { id: "giac_hai", level: 8, xp: 300, slots: { external: "moc_con_phap" }, armyId: "a0" },
    ],
    garrisonHero: "nhat_dau",
    armySize: 1_000,
    maxArmies: 2,
    items: { speed_5m: 6, speed_1h: 1, xp_small: 9, xp_big: 1, res_pack: 2, shield_8h: 1, fragment_any: 1 },
    fragments: { lien_phong_kiem: 2, doat_menh_trao: 1, tinh_tam_cong: 3 },
    learned: ["moc_con_phap", "thach_giai_bo"],
    tracking: "lien_phong_kiem",
    learnCost: 2_100,
    infamy: 23,
    shieldUntil: 0,
    moraleUntil: 0,
    relocations: 2,
    guildId: "g1",
    incoming: [{ army: "a5", fromName: "Hắc Mộc Nhai", fromSect: "minh_giao", arriveAt: START + 95_000, target: { kind: "stronghold" }, rally: false }],
    quests: {
      chapter: 0,
      main: Array.from({ length: 5 }, (_, i) => ({ id: `c1_${i + 1}`, progress: i < 2 ? 1 : 0, goal: 1, claimed: i === 0 })),
      chapterClaimable: false,
    },
    daily: { quests: [], points: 50, chests: daily.chests.map((_, i) => i === 0), resetsAt: START + 9 * HOUR },
    bounties: { board: [], refreshAt: START + 2 * HOUR },
    encounters: [],
    arena: { rank: 23, attempts: 4, heroes: ["giac_hai", "nhat_dau"], stances: ["attack", "defend", "break"] },
    campaign: { stars: [3, 3, 2, 1], sweeps: 10 },
    dungeon: { runs: 2, best: 5, run: null },
    escort: { left: 3 },
    contest: { score: 12_400 },
    blocked: [],
  };

  const guild: GuildView = {
    id: "g1",
    name: "Thanh Long Minh",
    tag: "TLM",
    members: 4,
    power: 42_000,
    leader: "Tĩnh Viễn Môn",
    roster: strongholds.slice(0, 4).map((s, i) => ({ id: s.id, name: s.name, role: i === 0 ? "leader" : i === 1 ? "deputy" : "member", power: s.power, online: i < 2 })),
    helps: [{ player: "p2", name: NAMES[0]!, queue: "q9", building: "mine", level: 6, helps: 3, mine: false, helped: false }],
    rallies: [],
    reinforcements: [],
    defense: null,
    defenseReadyAt: START - HOUR,
  };

  const reports: ReportView[] = [
    {
      id: "r1",
      at: START - 600_000,
      read: false,
      kind: "battle",
      outcome: "win",
      role: "attack",
      place: { kind: "stronghold", x: strongholds[3]!.x, y: strongholds[3]!.y, level: 4, name: strongholds[3]!.name },
      me: side("Tĩnh Viễn Môn", "thieu_lam", 980, 560),
      foe: side(strongholds[3]!.name, strongholds[3]!.sect, 860, 0),
      loot: { food: 2_400, wood: 1_900, iron: 800, silver: 350 },
      fragment: "lien_phong_kiem",
      infamy: 8,
      xp: 180,
      log,
    },
    { id: "r2", at: START - 1_500_000, read: true, kind: "gather", resource: "wood", amount: 9_800, x: home.x + 5, y: home.y - 3 },
    { id: "r3", at: START - 2_000_000, read: true, kind: "scouted", byName: "Hắc Mộc Nhai" },
  ];

  const startedAt = performance.now();
  const serverNow = () => START + performance.now() - startedAt;
  apply({
    t: "welcome",
    d: {
      world: { seed: SEED, mapSize: SIZE },
      clock: { worldMs: START, running: true },
      me: player,
      strongholds,
      guilds: [guild, { id: "g2", name: "Hắc Kỳ Chúng", tag: "HKC", members: 12, power: 88_000, leader: "Hắc Mộc Nhai" }],
      guild,
      activity: { boss: { id: "boss1", ...bossAt, level: 5, endsAt: START + 0.5 * HOUR }, nextBossAt: START + 8 * HOUR, contest: { board: "gather", endsAt: START + 9 * HOUR } },
      reports,
      chat: [
        { id: "m1", at: START - 90_000, channel: "world", from: "p3", name: NAMES[1]!, sect: "minh_giao", guild: "HKC", text: "Ai thấy Ma Đầu chưa?" },
        { id: "m2", at: START - 40_000, channel: "world", from: "p4", name: NAMES[2]!, sect: "thieu_lam", guild: "TLM", text: "Ở phía nam, gần trạm tiêu cục." },
      ],
    },
  });
  apply({ t: "see", d: { objects } });

  let next = 0;
  const launch = (own: boolean, mode: ArmyMode = pick(["attack", "gather", "reinforce", "escort", "scout"]), to?: { x: number; y: number }) => {
    const from = own ? strongholds[0]! : pick(strongholds);
    const target = to ?? cell(from, 22);
    const mid = cell({ x: Math.round((from.x + target.x) / 2), y: Math.round((from.y + target.y) / 2) }, 3);
    const id = `a${next++}`;
    const path: [number, number][] = [[from.x, from.y], [mid.x, mid.y], [target.x, target.y]];
    const speed = mode === "scout" ? 1.5 : 0.25;
    const army: ArmyView = {
      id,
      owner: from.id,
      ownerName: from.name,
      sect: from.sect,
      guild: from.guild,
      hero: mode === "scout" ? null : pick(HEROES.filter((h) => heroes[h].sect === from.sect)),
      mode,
      state: "march",
      path,
      start: serverNow() - (own ? 10_000 : rnd() * 60_000),
      speed,
      size: int(1, 5),
      ...(own && {
        own: {
          heroes: ["giac_hai"],
          troops: { guard1: 300, swift1: 200 },
          initial: 500,
          target: { kind: "cell", ...target },
          cargo: { food: 0, wood: 0, iron: 0, silver: 0 },
          gatherEndsAt: null,
          arriveAt: serverNow() + (pathLength(path) / speed) * 1000,
        },
      }),
    };
    apply({ t: "see", d: { armies: [army] } });
  };
  launch(true);
  for (let i = 0; i < 45; i++) launch(false);
  for (const army of [...armies.values()].slice(8, 16)) {
    const at = army.path.at(-1)!;
    apply({ t: "see", d: { armies: [{ ...army, state: "fight", path: [at] }] } });
    units.set(army.id, { left: 1000, rage: 0, at: serverNow() });
  }

  setInterval(() => {
    const done = [...armies.values()].filter((a) => a.state === "march" && serverNow() - a.start > (pathLength(a.path) / a.speed) * 1000).map((a) => a.id);
    if (done.length) apply({ t: "see", d: { gone: done } });
    for (const id of done) launch(id === "a0");
    const fighting = [...armies.values()].filter((a) => a.state === "fight");
    apply({
      t: "fight",
      d: {
        units: fighting.map((a) => {
          const unit = units.get(a.id) ?? { left: 1000, rage: 0 };
          return [a.id, unit.left < 60 ? 1000 : unit.left - int(3, 12), (unit.rage + 3) % 101];
        }),
      },
    });
    if (rnd() < 0.3 && fighting.length > 1) {
      const [a, b] = [pick(fighting), pick(fighting)];
      apply({ t: "effects", d: { list: [{ kind: "signature", unit: a.id, hero: a.hero ?? "giac_hai", targets: [b.id] }] } });
    }
  }, 1_000);

  const link: Link = {
    setView() {},
    async send<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K]> {
      await new Promise((done) => setTimeout(done, 150));
      console.info("[mock]", name, args);
      const reply = (value: unknown) => value as CommandResults[K];
      const current = me.value!;
      switch (name) {
        case "build.start": {
          const { building } = args as CommandArgs["build.start"];
          if (current.builds.length >= 2) throw new CommandError("queue_full");
          const level = current.buildings[building] + 1;
          const now = worldNow();
          apply({ t: "me", d: { builds: [...current.builds, { id: `q${now}`, building, level, start: now, end: now + buildSeconds(building, level) * 1000, helps: 0 }] } });
          return reply(null);
        }
        case "build.cancel":
        case "build.finish":
          apply({ t: "me", d: { builds: current.builds.filter((b) => b.id !== (args as { queue: string }).queue) } });
          return reply(null);
        case "army.send": {
          const { target } = args as CommandArgs["army.send"];
          const at = target.kind === "cell" ? target : objects.find((o) => "id" in target && o.id === target.id) ?? strongholds.find((s) => "id" in target && s.id === target.id);
          launch(true, (args as CommandArgs["army.send"]).mode, at ? { x: at.x, y: at.y } : undefined);
          return reply({ army: `a${next - 1}` });
        }
        case "technique.track":
          apply({ t: "me", d: { tracking: (args as CommandArgs["technique.track"]).technique } });
          return reply(null);
        case "campaign.fight":
        case "dungeon.fight":
          return reply(fakeFight());
        case "arena.opponents":
          return reply({ list: strongholds.slice(1, 5).map((s, i) => ({ id: s.id, name: s.name, sect: s.sect, rank: 20 - i, power: s.power, heroes: SECT_HEROES[s.sect].slice(0, 2).map((id) => ({ id, level: 5 })) })) });
        case "arena.fight":
          return reply({
            won: true,
            rankBefore: 23,
            rankAfter: 19,
            reward: { res: { silver: 200 } },
            rounds: STANCES.map((myStance, i) => ({ mine: "giac_hai", theirs: "co_kiem_no", myStance, theirStance: STANCES[(i + 1) % 3]!, myScore: 120 + i * 10, theirScore: 118, won: i !== 1 })),
          });
        case "ranking.get":
          return reply({ rows: strongholds.slice(0, 20).map((s, i) => ({ rank: i + 1, id: s.id, name: s.name, sect: s.sect, guild: s.guild, score: 50_000 - i * 1_700 })), me: null });
        case "profile.get": {
          const s = strongholds.find((x) => x.id === (args as CommandArgs["profile.get"]).player)!;
          return reply({ ...s, guildName: "Thanh Long Minh", raids: 12, bandits: 88, heroes: SECT_HEROES[s.sect].map((id) => ({ id, level: 7 })), learned: 3 });
        }
        case "chat.send": {
          const { channel, text } = args as CommandArgs["chat.send"];
          apply({ t: "chat", d: { id: `m${worldNow()}`, at: worldNow(), channel, from: ME, name: current.name, sect: current.sect, guild: "TLM", text } });
          return reply(null);
        }
        case "encounter.choose":
          return reply({ outcome: "ok", reward: { res: { silver: 500 } }, lost: 0 });
        default:
          return reply(name.endsWith(".claim") || name === "daily.chest" || name === "item.use" ? { reward: { res: { silver: 500 }, items: { xp_small: 1 } } } : null);
      }
    },
  };
  useLink(link);
  status.value = "online";
  phase.value = "playing";
}
