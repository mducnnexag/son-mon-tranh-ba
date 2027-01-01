/**
 * Máy chủ giả để làm giao diện và cảnh 3D khi chưa có máy chủ thật: `npm run dev:mock` rồi mở `?mock`.
 * Chỉ dựng dữ liệu trông hợp lý, KHÔNG phải luật chơi. Lệnh nào chưa giả lập thì trả lời "ok" sau 150 ms.
 *
 * `?mock=guest`: chưa có nhân vật. `?mock=new`: vừa tạo, chưa có gì. `?mock=late`: cuối mùa, số lớn, tên dài, đủ mọi trạng thái.
 * Thêm `&sect=mac_gia` để vào vai phái khác. Các trận quanh nhà do `mock-battles.ts` bày, `&cast=…` để chọn người diễn.
 */
import {
  hermitAid,
  BUILDINGS,
  buildSeconds,
  daily,
  economy,
  ENCOUNTERS,
  healSeconds,
  HEROES,
  heroes,
  map as mapConfig,
  productionPerHour,
  raid,
  recruit,
  RESOURCES,
  SECT_HEROES,
  sectRules,
  SECTS,
  sects,
  structures,
  TECHNIQUES,
  techniques,
  trainSeconds,
  TROOPS,
  type BuildingId,
  type HeroId,
  type SectId,
  type StanceId,
  type Troops,
} from "@smtb/config";
import type {
  ArmyMode,
  ArmyView,
  CommandArgs,
  CommandName,
  CommandResults,
  GuildView,
  MapObject,
  OwnArmy,
  PlayerView,
  ReportView,
  SideReport,
  StrongholdView,
  Target,
} from "@smtb/protocol";
import { countTroops, generateTerrain, Ground, pathLength, positionAt } from "@smtb/sim/shared";
import { CommandError, useLink, type Link } from "../net/link.ts";
import { SessionError } from "../net/session.ts";
import { apply, armies, guild as guildNow, me, phase, status, units, worldNow, objects as seen } from "../state/game.ts";
import { startBattles } from "./mock-battles.ts";
import { activityCommand, advance, moreReports, pollReach, seedGuild, seedPlayer } from "./mock-activities.ts";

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

const NAMES = ["Thanh Phong Trại", "Lạc Nhạn Môn", "Bạch Vân Quán", "Ô Thạch Động", "Tùng Sơn Viện", "Xích Diễm Đường", "Vọng Nguyệt Lâu", "Cô Trúc Am"];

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

/** Vừa tạo nhân vật: đúng những gì máy chủ cho lúc đầu. */
function freshPlayer(sect: SectId): Partial<PlayerView> {
  const first = SECT_HEROES[sect][0];
  const external = TECHNIQUES.find((id) => techniques[id].sect === sect && techniques[id].slot === "external")!;
  const each = productionPerHour(1);
  const perHour = { food: each, wood: each, iron: each, silver: 0 };
  return {
    power: 2_800,
    res: { ...economy.start },
    perHour,
    storage: { food: each * 24, wood: each * 24, iron: each * 24, silver: 0 },
    protected: { food: each * 4, wood: each * 4, iron: each * 4, silver: 400 },
    buildings: Object.fromEntries(BUILDINGS.map((b) => [b, 1])) as Record<BuildingId, number>,
    builds: [],
    training: null,
    healing: null,
    troops: { ...economy.startTroops },
    wounded: {},
    heroes: [{ id: first, level: 1, xp: 0, slots: { external }, armyId: null }],
    garrisonHero: first,
    garrisonStance: sects[sect].stance,
    structures: [],
    armySize: 200,
    maxArmies: 1,
    items: {},
    fragments: {},
    learned: [external],
    tracking: null,
    learnCost: 1_455,
    infamy: 0,
    shieldUntil: START + 8 * HOUR,
    guildId: null,
    incoming: [],
  };
}

/** Chỉ Cái Bang nghe được trong đạo địch có ai và bao nhiêu quân. */
const spied = (sect: SectId, n: number) =>
  sect === "cai_bang" ? { detail: { heroes: [{ id: "do_tam_dao" as const, level: 9 }, { id: "quy_tieu_that" as const, level: 7 }], troops: { guard1: Math.round(n * 0.2), swift1: Math.round(n * 0.55), ranged1: Math.round(n * 0.25) } } } : {};
/** Mặc Gia đặt được bẫy và tháp; phái khác mời được Mặc Linh thì đặt được một bẫy. */
const limitOf = (player: PlayerView): PlayerView["structureLimit"] => {
  const base = player.sect === "mac_gia" ? sectRules.mac_gia.structures : { trap: 0, tower: 0 };
  const extra = player.heroes.some((h) => h.id === "mac_linh") ? (heroes.mac_linh.passive?.extraTraps ?? 0) : 0;
  return { trap: base.trap + extra, tower: base.tower };
};

/** Cuối mùa: số lớn, hàng chờ kín, ác danh cao, đủ các trạng thái cùng lúc. */
function latePlayer(base: PlayerView): Partial<PlayerView> {
  const each = productionPerHour(10);
  const now = START;
  const own = SECT_HEROES[base.sect];
  const guests = (["luc_doan_thuy", "mac_linh", "lao_thiet"] as const).filter((id) => heroes[id].sect !== base.sect);
  return {
    power: 1_284_500,
    res: { food: 1_284_000, wood: 986_400, iron: 412_700, silver: 128_950 },
    perHour: { food: each, wood: each, iron: each, silver: 0 },
    storage: { food: each * 24, wood: each * 24, iron: each * 24, silver: 0 },
    protected: { food: each * 4, wood: each * 4, iron: each * 4, silver: 4_000 },
    buildings: { main_hall: 9, farm: 9, lumber: 9, mine: 8, training: 9, clinic: 8, library: 9, wall: 9 },
    builds: [
      { id: "q1", building: "main_hall", level: 10, start: now - 2 * HOUR, end: now + 4.4 * HOUR, helps: 10 },
      { id: "q2", building: "clinic", level: 9, start: now - HOUR, end: now + 45_000, helps: 4 },
    ],
    training: { troop: "ranged2", count: 2_000, start: now - HOUR, end: now + 3.5 * HOUR },
    healing: { troops: { guard2: 812, swift1: 64 }, start: now - 600_000, end: now + 1_500_000 },
    troops: { guard1: 5_210, swift1: 3_900, ranged1: 4_450, siege1: 620, guard2: 2_840, swift2: 1_990, ranged2: 2_310, siege2: 240 },
    wounded: { guard1: 1_204, swift2: 380 },
    heroes: [
      { id: own[0], level: 14, xp: 1_200, slots: { lightness: "thach_giai_bo", external: "moc_con_phap" }, armyId: "a1" },
      { id: own[1], level: 20, xp: 0, slots: { external: "lien_phong_kiem", internal: "huyet_diem_cong", lightness: "van_dai_bo" }, armyId: "a0" },
      { id: own[2], level: 9, xp: 210, slots: {}, armyId: null },
      { id: own[3], level: 15, xp: 2_050, slots: {}, armyId: "a2" },
      { id: own[4], level: 17, xp: 4_300, slots: { internal: "tinh_tam_cong" }, armyId: null },
      ...guests.map((id, i) => ({ id, level: 12 - i * 4, xp: 400, slots: {}, armyId: null })),
    ],
    garrisonHero: own[4],
    armySize: 1_800,
    maxArmies: 3,
    items: { speed_5m: 128, speed_1h: 41, xp_small: 999, xp_big: 36, res_pack: 12, shield_8h: 3, relocate: 1, fragment_any: 7, token: 46 },
    fragments: { da_hanh_bo: 2, doat_menh_trao: 5, han_tung_quyet: 1 },
    learned: ["moc_con_phap", "thach_giai_bo", "tinh_tam_cong", "lien_phong_kiem", "van_dai_bo", "huyet_diem_cong"],
    tracking: "da_hanh_bo",
    learnCost: 8_310,
    infamy: 72,
    shieldUntil: now + 3 * HOUR,
    relocations: 0,
    incoming: [
      ...base.incoming,
      { army: "a6", fromName: "Cửu Thiên Tuyệt Kiếm", fromSect: "hoa_son", arriveAt: now + 210_000, target: { kind: "army", id: "a1" }, rally: false },
      { army: "a7", fromName: "Hắc Kỳ Chúng", fromSect: "minh_giao", arriveAt: now + 330_000, target: { kind: "stronghold" }, rally: true },
      { army: "a8", fromName: "Xích Diễm Đường", fromSect: "duong_mon", arriveAt: now + 65_000, target: { kind: "ally", id: "p3", name: "Lạc Nhạn Môn" }, rally: false, ...spied(base.sect, 1_450) },
    ],
  };
}

export type MockStage = "mid" | "new" | "late";

const asked = new URLSearchParams(location.search).get("sect");
const askedSect = SECTS.find((id) => id === asked) ?? "thieu_lam";
const param = () => new URLSearchParams(location.search).get("mock");
let chosen: { name: string; sect: SectId } | null = null;
/** Đăng nhập giả. Danh hiệu "Trùng Tên", mã mời "SAI" và mã khôi phục bắt đầu bằng "SAI" thì bị từ chối, để xem câu báo lỗi. */
export const mockAccount = {
  async getSession() {
    return { player: param() === "guest" ? null : { id: ME, name: "Tĩnh Viễn Môn", sect: askedSect }, inviteRequired: true };
  },
  async register(input: { invite: string; name: string; sect: SectId }) {
    await new Promise((done) => setTimeout(done, 500));
    if (input.invite.toUpperCase() === "SAI") throw new SessionError("bad_invite");
    if (input.name === "Trùng Tên") throw new SessionError("name_taken");
    chosen = { name: input.name, sect: input.sect };
    return { player: { id: ME, ...chosen }, recoveryCode: "7Q2M-9XKD-VT4R-3HNA-W8CE", inviteRequired: true };
  },
  async recover(code: string) {
    await new Promise((done) => setTimeout(done, 500));
    if (code.toUpperCase().startsWith("SAI")) throw new SessionError("bad_code");
    return { player: { id: ME, name: "Tĩnh Viễn Môn", sect: askedSect }, inviteRequired: true };
  },
  async logout() {
    return { player: null, inviteRequired: true };
  },
  enter() {
    const stage = param();
    if (me.value) {
      status.value = "online";
      phase.value = "playing";
    } else startMock(chosen ? { stage: "new", ...chosen } : { stage: stage === "new" || stage === "late" ? stage : "mid" });
  },
};

export function startMock({ stage = "mid", name = stage === "late" ? "Vô Danh Lão Trượng" : "Tĩnh Viễn Môn", sect = askedSect }: { stage?: MockStage; name?: string; sect?: SectId } = {}): void {
  const home = cell({ x: 64, y: 64 }, 8);
  const strongholds: StrongholdView[] = [];
  const place = (id: string, name: string, sect: SectId, at: { x: number; y: number }, npc: boolean) => {
    const level = id === ME ? 5 : npc ? int(1, 8) : int(3, 10);
    strongholds.push({
      id,
      name,
      sect,
      ...at,
      level,
      guild: rnd() < 0.5 ? pick(["TLM", "HKC"]) : null,
      shieldUntil: rnd() < 0.2 ? START + 4 * HOUR : 0,
      wanted: id !== ME && rnd() < 0.12,
      power: Math.round(380 * level ** 2 * (0.7 + 0.6 * rnd())),
      underAttack: false,
      npc,
    });
  };
  place(ME, name, sect, home, false);
  for (let i = 0; i < 40; i++) {
    const at = i < 5 ? cell(home, 18) : cell();
    if (strongholds.some((s) => Math.hypot(s.x - at.x, s.y - at.y) < 7)) continue;
    place(`p${i + 2}`, NAMES[i % NAMES.length]! + (i >= NAMES.length ? ` ${i}` : ""), SECTS[i % SECTS.length]!, at, i % 2 === 0);
  }

  const objects: MapObject[] = [];
  for (let i = 0; i < 170; i++) {
    const resource = RESOURCES[i % 4]!;
    const level = int(1, 6);
    const left = Math.round(mapConfig.nodeBase * level * mapConfig.nodeShare[resource] * (i % 3 ? 1 : rnd()));
    objects.push({ id: `n${i}`, kind: "node", resource, level, ...(i < 12 ? cell(home) : cell()), left, by: null });
  }
  for (let i = 0; i < 90; i++) objects.push({ id: `b${i}`, kind: "bandit", level: i < 8 ? int(1, 3) : int(1, 10), ...(i < 8 ? cell(home) : cell()), fighting: false });
  for (let i = 0; i < 5; i++) objects.push({ id: `t${i}`, kind: "post", ...(i ? cell() : cell(home, 20)) });
  const bossAt = cell(home, 22);
  objects.push({ id: "boss1", kind: "boss", level: 5, ...bossAt, hp: 62_000, maxHp: 100_000, endsAt: START + 0.5 * HOUR });

  const buildings = { main_hall: 5, farm: 4, lumber: 5, mine: 3, training: 4, clinic: 2, library: 3, wall: 4 } as Record<BuildingId, number>;
  const perHour = { food: productionPerHour(4), wood: productionPerHour(5), iron: productionPerHour(3), silver: 0 };
  const scale = (k: number) => ({ food: perHour.food * k, wood: perHour.wood * k, iron: perHour.iron * k, silver: 2_000 });
  const heroIds = SECT_HEROES[sect];
  const player: PlayerView = {
    id: ME,
    name,
    sect,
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
    troops: { guard1: 420, swift1: 310, ranged1: 260, siege1: 90 },
    wounded: { guard1: 46, swift1: 12 },
    heroes: [
      { id: heroIds[0], level: 6, xp: 120, slots: { lightness: "thach_giai_bo" }, armyId: null },
      { id: heroIds[1], level: 8, xp: 300, slots: { external: "moc_con_phap" }, armyId: "a0" },
      { id: heroIds[2], level: 3, xp: 40, slots: {}, armyId: null },
    ],
    garrisonHero: heroIds[0],
    garrisonStance: sects[sect].stance,
    armySize: 1_000,
    maxArmies: 2,
    items: { speed_5m: 6, speed_1h: 1, xp_small: 9, xp_big: 1, res_pack: 2, shield_8h: 1, fragment_any: 1, token: 24 },
    fragments: { lien_phong_kiem: 2, doat_menh_trao: 1, tinh_tam_cong: 3 },
    learned: ["moc_con_phap", "thach_giai_bo"],
    tracking: "lien_phong_kiem",
    learnCost: 2_100,
    infamy: 23,
    shieldUntil: 0,
    aidReadyAt: START + 12 * 60_000,
    structures: [],
    structureLimit: { trap: 0, tower: 0 },
    relocations: 2,
    guildId: "g1",
    incoming: [{ army: "a5", fromName: "Ô Thạch Động", fromSect: "minh_giao", arriveAt: START + 95_000, target: { kind: "stronghold" }, rally: false, ...spied(sect, 620) }],
    quests: {
      chapter: 0,
      main: Array.from({ length: 5 }, (_, i) => ({ id: `c1_${i + 1}`, progress: i < 2 ? 1 : 0, goal: 1, claimed: i === 0 })),
      chapterClaimable: false,
    },
    daily: { quests: [], points: 50, chests: daily.chests.map((_, i) => i === 0), resetsAt: START + 9 * HOUR },
    bounties: { board: [], refreshAt: START + 2 * HOUR },
    encounters: [],
    arena: { rank: 23, attempts: 4, heroes: [heroIds[1], heroIds[0]], stances: ["attack", "defend", "break"], won: false },
    campaign: { stars: [3, 3, 2, 1], sweeps: 10 },
    dungeon: { runs: 2, best: 5, run: null },
    escort: { left: 3 },
    contest: { score: 12_400 },
    blocked: [],
  };

  if (stage === "new") Object.assign(player, freshPlayer(sect));
  if (stage === "late") Object.assign(player, latePlayer(player));
  seedPlayer(player, stage, START);
  player.structureLimit = limitOf(player);
  if (player.structureLimit.trap && stage !== "new") {
    const put = (id: string, kind: "trap" | "tower", readyAt: number) => {
      const at = cell(home, 7);
      const expiresAt = readyAt + structures[kind].lifeMs;
      player.structures.push({ id, kind, ...at, readyAt, expiresAt });
      objects.push({ id, kind, owner: ME, ownerName: name, guild: "TLM", ...at, readyAt, expiresAt });
    };
    put("s1", "trap", START - 3 * HOUR);
    if (player.structureLimit.tower) put("s2", "tower", START + 150_000);
  }
  Object.assign(strongholds[0]!, { level: player.buildings.main_hall, power: player.power, guild: player.guildId && "TLM", shieldUntil: player.shieldUntil, wanted: player.infamy >= 50 });

  const guild: GuildView = {
    id: "g1",
    name: "Thanh Long Minh",
    tag: "TLM",
    members: 4,
    power: 42_000,
    leader: "Tĩnh Viễn Môn",
    roster: strongholds.slice(0, 4).map((s, i) => ({ id: s.id, name: s.name, sect: s.sect, wounded: i * 64, role: i === 0 ? "leader" : i === 1 ? "deputy" : "member", power: s.power, online: i < 2 })),
    helps: [{ player: "p2", name: NAMES[0]!, queue: "q9", building: "mine", level: 6, helps: 3, mine: false, helped: false }],
    rallies: [],
    reinforcements: [],
    defense: null,
    defenseReadyAt: START - HOUR,
  };

  seedGuild(guild, strongholds, stage, START);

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
    { id: "r3", at: START - 2_000_000, read: true, kind: "scouted", byName: "Ô Thạch Động" },
    ...moreReports(player, strongholds, START),
  ];

  const startedAt = performance.now();
  const serverNow = () => START + performance.now() - startedAt;
  apply({
    t: "welcome",
    d: {
      world: { seed: SEED, mapSize: SIZE },
      posts: objects.filter((o) => o.kind === "post"),
      clock: { worldMs: START, running: true },
      me: player,
      strongholds,
      guilds: [...(player.guildId ? [guild] : []), { id: "g2", name: "Hắc Kỳ Chúng", tag: "HKC", members: 12, power: 88_000, leader: "Ô Thạch Động" }],
      guild: player.guildId ? guild : null,
      activity: { boss: { id: "boss1", ...bossAt, level: 5, endsAt: START + 0.5 * HOUR }, nextBossAt: START + 8 * HOUR, contest: { board: "gather", endsAt: START + 9 * HOUR } },
      reports: stage === "new" ? [] : reports,
      chat: [
        { id: "m1", at: START - 90_000, channel: "world", from: "p3", name: NAMES[1]!, sect: "minh_giao", guild: "HKC", text: "Ai thấy Ma Đầu chưa?" },
        { id: "m2", at: START - 40_000, channel: "world", from: "p4", name: NAMES[2]!, sect: "thieu_lam", guild: "TLM", text: "Ở phía nam, gần trạm tiêu cục." },
      ],
    },
  });
  apply({ t: "see", d: { objects } });

  let next = 0;
  const launch = (
    own: boolean,
    mode: ArmyMode = pick(["attack", "gather", "reinforce", "escort", "scout"]),
    to?: { x: number; y: number },
    force?: { heroes: HeroId[]; troops: Troops; target: Target; stance?: StanceId | null | undefined },
  ) => {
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
      hero: mode === "scout" ? null : own ? (force?.heroes[0] ?? player.heroes.find((h) => h.armyId === id)?.id ?? player.heroes[0]!.id) : pick(HEROES.filter((h) => heroes[h].sect === from.sect)),
      mode,
      state: "march",
      path,
      start: serverNow() - (own ? 0 : rnd() * 60_000),
      speed,
      size: int(1, 5),
      branch: pick(["guard", "swift", "ranged", "siege", "mixed"]),
      ...(own && {
        own: {
          heroes: force?.heroes ?? [player.heroes.find((h) => h.armyId === id)?.id ?? player.heroes[0]!.id],
          troops: force?.troops ?? { guard1: 300, swift1: 200 },
          initial: countTroops(force?.troops ?? { guard1: 300, swift1: 200 }),
          target: force?.target ?? { kind: "cell", ...target },
          cargo: { food: 0, wood: 0, iron: 0, silver: 0 },
          gatherEndsAt: null,
          arriveAt: serverNow() + (pathLength(path) / speed) * 1000,
          stance: force?.stance === undefined ? sects[sect].stance : force.stance,
        },
      }),
    };
    apply({ t: "see", d: { armies: [army] } });
    return id;
  };
  for (let i = 0; i < { new: 0, mid: 1, late: 3 }[stage]; i++) launch(true, (["attack", "gather", "escort"] as const)[i]);
  for (let i = 0; i < 45; i++) launch(false);
  const near = (kind: "bandit" | "boss") => objects.filter((o) => o.kind === kind).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0]?.id;
  let battleSerial = 0;
  const { besiege } = startBattles({
    home,
    cell,
    free,
    serial: () => `x${battleSerial++}`,
    victim: strongholds.slice(1).find((s) => s.guild !== "TLM"),
    camp: near("bandit"),
    boss: near("boss"),
  });
  // Địch tới nơi thì đánh thật, để thấy cảnh sơn môn bị vây.
  setInterval(() => {
    for (const { target, arriveAt, fromSect } of me.value!.incoming) {
      if (arriveAt > worldNow()) continue;
      apply({ t: "me", d: { incoming: me.value!.incoming.filter((i) => i.arriveAt !== arriveAt) } });
      if (target.kind === "stronghold") besiege(ME, SECT_HEROES[fromSect ?? "minh_giao"][1]);
    }
  }, 1_000);

  setInterval(() => {
    // Quân của bãi tập (mã `x…`) tự lo lấy.
    const done = [...armies.values()].filter((a) => a.id.startsWith("a") && a.state === "march" && serverNow() - a.start > (pathLength(a.path) / a.speed) * 1000).map((a) => a.id);
    for (const id of done) {
      const army = armies.get(id)!;
      if (army.own) arrive(army);
      else {
        apply({ t: "see", d: { gone: [id] } });
        launch(false);
      }
    }
    for (const army of armies.values()) if (army.own && army.state !== "march") comeBack(army);
    const fighting = [...armies.values()].filter((a) => a.own && a.state === "fight");
    if (fighting.length) {
      apply({
        t: "fight",
        d: {
          units: fighting.map((a) => {
            const unit = units.get(a.id) ?? { left: 1000, rage: 0 };
            const gone = int(3, 12);
            return [a.id, Math.max(80, unit.left - gone), (unit.rage + 9) % 101, gone, 0, 0];
          }),
        },
      });
    }
  }, 1_000);

  const placeOf = (target: Target): { x: number; y: number } | undefined => {
    if (target.kind === "cell") return target;
    if (target.kind === "stronghold") return strongholds.find((s) => s.id === target.id);
    if (target.kind === "army") {
      const army = armies.get(target.id);
      return army && positionAt(army, worldNow());
    }
    return objects.find((o) => o.id === target.id) ?? seen.get(target.id);
  };
  const ownArmy = (army: ArmyView, change: Partial<ArmyView>, own: Partial<OwnArmy>) =>
    apply({ t: "see", d: { armies: [{ ...army, ...change, own: { ...army.own!, ...own } }] } });
  /** Tới nơi: thu thập thì ở lại một lúc, đánh thì giao chiến ít giây, còn lại thì về. */
  function arrive(army: ArmyView): void {
    const at = army.path.at(-1)!;
    const now = worldNow();
    const tower = army.own!.target?.kind === "structure";
    const stay = { gather: 180_000, attack: 15_000, reinforce: 600_000, ambush: sectRules.duong_mon.ambushMaxMs, rally: 0, escort: 0, scout: 0 }[army.mode];
    const state = army.mode === "gather" ? "gather" : army.mode === "ambush" ? "ambush" : tower ? "demolish" : army.mode === "attack" ? "fight" : "station";
    ownArmy(army, { state, path: [at], start: now, ...(state === "ambush" && { hidden: true as const }) }, { gatherEndsAt: now + stay, arriveAt: null });
  }
  function goHome(army: ArmyView): void {
    const now = worldNow();
    const at = positionAt(army, now);
    const path: [number, number][] = [[at.x, at.y], [home.x, home.y]];
    const { hidden, ...shown } = army;
    ownArmy(shown, { state: "return", path, start: now }, { target: null, gatherEndsAt: null, arriveAt: now + (pathLength(path) / army.speed) * 1000 });
  }
  function comeBack(army: ArmyView): void {
    const now = worldNow();
    if (army.state !== "return") {
      if (army.own!.gatherEndsAt && army.own!.gatherEndsAt <= now) goHome(army);
      return;
    }
    if (!positionAt(army, now).arrived) return;
    if (army.mode === "gather") advance("gather", 2_000);
    if (army.mode === "attack") {
      advance("bandit");
      if (stage === "new" && me.value!.encounters.length === 0) apply({ t: "me", d: { encounters: [{ uid: `e${now}`, id: ENCOUNTERS[0]!.id, expiresAt: now + 4 * HOUR }] } });
    }
    apply({ t: "see", d: { gone: [army.id] } });
    apply({ t: "me", d: { heroes: me.value!.heroes.map((h) => (h.armyId === army.id ? { ...h, armyId: null } : h)) } });
    apply({ t: "notice", d: { code: "army_returned" } });
  }

  const finishBuild = (id: string) => {
    const current = me.value!;
    const done = current.builds.find((b) => b.id === id);
    if (!done) return;
    apply({ t: "me", d: { builds: current.builds.filter((b) => b !== done), buildings: { ...current.buildings, [done.building]: done.level } } });
    apply({ t: "notice", d: { code: "build_done", params: { building: done.building, level: done.level } } });
    apply({ t: "effects", d: { list: [{ kind: "build_done", stronghold: ME, building: done.building }] } });
  };
  setInterval(() => {
    pollReach();
    const { builds, training, healing, troops } = me.value!;
    for (const b of builds) if (b.end <= worldNow()) finishBuild(b.id);
    if (training && training.end <= worldNow()) {
      apply({ t: "me", d: { training: null, troops: { ...troops, [training.troop]: (troops[training.troop] ?? 0) + training.count } } });
      advance("train", training.count);
    }
    if (healing && healing.end <= worldNow()) apply({ t: "me", d: { healing: null } });
  }, 1_000);

  const link: Link = {
    setView() {},
    async send<K extends CommandName>(name: K, args: CommandArgs[K]): Promise<CommandResults[K]> {
      await new Promise((done) => setTimeout(done, 150));
      console.info("[mock]", name, args);
      const reply = (value: unknown) => value as CommandResults[K];
      const current = me.value!;
      const handled = activityCommand(name, args);
      if (handled) return reply(handled.value);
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
          apply({ t: "me", d: { builds: current.builds.filter((b) => b.id !== (args as { queue: string }).queue) } });
          return reply(null);
        case "build.finish":
          finishBuild((args as CommandArgs["build.finish"]).queue);
          return reply(null);
        case "train.start": {
          const { troop, count } = args as CommandArgs["train.start"];
          if (current.training) throw new CommandError("queue_full");
          const now = worldNow();
          apply({ t: "me", d: { training: { troop, count, start: now, end: now + trainSeconds(troop, count, current.buildings.training) * 1000 } } });
          return reply(null);
        }
        case "train.cancel":
          apply({ t: "me", d: { training: null } });
          return reply(null);
        case "heal.start": {
          const { troops } = args as CommandArgs["heal.start"];
          if (current.healing) throw new CommandError("queue_full");
          const now = worldNow();
          const wounded = { ...current.wounded };
          for (const id of TROOPS) if (troops[id]) wounded[id] = (wounded[id] ?? 0) - troops[id];
          apply({ t: "me", d: { wounded, healing: { troops, start: now, end: now + healSeconds(troops, current.buildings.training) * 1000 } } });
          return reply(null);
        }
        case "garrison.set": {
          const { hero, stance } = args as CommandArgs["garrison.set"];
          apply({ t: "me", d: { garrisonHero: hero, garrisonStance: stance === undefined ? sects[current.sect].stance : stance } });
          return reply(null);
        }
        case "hero.recruit": {
          const { hero } = args as CommandArgs["hero.recruit"];
          const price = recruit.cost[heroes[hero].rank];
          if (current.buildings.main_hall < recruit.minMainHall) throw new CommandError("requires_main_hall");
          if (heroes[hero].sect === current.sect) throw new CommandError("wrong_sect");
          if (sects[heroes[hero].sect].alignment === "right" && current.infamy >= raid.wantedAt) throw new CommandError("hero_refuses");
          if ((current.items.token ?? 0) < price) throw new CommandError("not_enough_tokens");
          const next = [...current.heroes, { id: hero, level: 1, xp: 0, slots: {}, armyId: null }];
          apply({ t: "me", d: { heroes: next, items: { ...current.items, token: current.items.token! - price }, structureLimit: limitOf({ ...current, heroes: next }) } });
          apply({ t: "notice", d: { code: "hero_recruited", params: { hero } } });
          return reply(null);
        }
        case "structure.build": {
          const { kind, x, y } = args as CommandArgs["structure.build"];
          const rule = structures[kind];
          if (current.structures.filter((s) => s.kind === kind).length >= current.structureLimit[kind]) throw new CommandError("structure_limit");
          if (RESOURCES.some((r) => current.res[r] < rule.cost[r])) throw new CommandError("not_enough_resources");
          const id = `s${worldNow()}`;
          const readyAt = worldNow() + rule.buildSec * 1000;
          const made = { id, kind, x, y, readyAt, expiresAt: readyAt + rule.lifeMs };
          objects.push({ ...made, owner: ME, ownerName: current.name, guild: current.guildId ? "TLM" : null });
          apply({ t: "see", d: { objects: [objects.at(-1)!] } });
          const res = { ...current.res };
          for (const r of RESOURCES) res[r] -= rule.cost[r];
          apply({ t: "me", d: { res, structures: [...current.structures, made] } });
          return reply({ structure: id });
        }
        case "structure.remove": {
          const { structure } = args as CommandArgs["structure.remove"];
          apply({ t: "see", d: { gone: [structure] } });
          apply({ t: "me", d: { structures: current.structures.filter((s) => s.id !== structure) } });
          return reply(null);
        }
        case "guild.aid": {
          const { player: whom } = args as CommandArgs["guild.aid"];
          if (current.aidReadyAt > worldNow()) throw new CommandError("on_cooldown");
          const hermit = strongholds.find((s) => s.id === whom);
          if (hermit?.npc) {
            if (current.sect !== "nga_mi") throw new CommandError("wrong_sect");
            if (hermit.underAttack) throw new CommandError("busy");
            const { healed, silver, reward } = hermitAid(current.buildings.clinic, hermit.level);
            const res = { ...current.res, silver: current.res.silver - silver };
            if (res.silver < 0) throw new CommandError("not_enough_silver");
            for (const id of RESOURCES) res[id] += reward.res?.[id] ?? 0;
            const infamy = Math.max(reward.infamy ?? 0, -current.infamy);
            apply({ t: "me", d: { res, infamy: current.infamy + infamy, aidReadyAt: worldNow() + sectRules.nga_mi.aidCooldownMs } });
            advance("aid");
            return reply({ healed, reward: { res: reward.res, ...(infamy && { infamy }) } });
          }
          const patient = guildNow.value!.roster.find((m) => m.id === whom);
          if (!patient?.wounded) throw new CommandError("nothing_to_do");
          const healed = Math.min(patient.wounded, sectRules.nga_mi.aidPerClinic * current.buildings.clinic);
          const silver = current.res.silver - healed * sectRules.nga_mi.aidSilverPerTroop;
          if (silver < 0) throw new CommandError("not_enough_silver");
          apply({ t: "guild", d: { ...guildNow.value!, roster: guildNow.value!.roster.map((m) => (m.id === whom ? { ...m, wounded: m.wounded - healed } : m)) } });
          apply({ t: "me", d: { res: { ...current.res, silver }, aidReadyAt: worldNow() + sectRules.nga_mi.aidCooldownMs } });
          return reply({ healed });
        }
        case "technique.learn": {
          const { technique } = args as CommandArgs["technique.learn"];
          if (current.res.silver < current.learnCost) throw new CommandError("not_enough_silver");
          apply({
            t: "me",
            d: {
              learned: [...current.learned, technique],
              fragments: { ...current.fragments, [technique]: (current.fragments[technique] ?? 0) - 3 },
              tracking: current.tracking === technique ? null : current.tracking,
              res: { ...current.res, silver: current.res.silver - current.learnCost },
            },
          });
          return reply(null);
        }
        case "technique.equip": {
          const { hero, slot, technique } = args as CommandArgs["technique.equip"];
          const change = (slots: PlayerView["heroes"][number]["slots"]) => {
            const next = { ...slots };
            if (technique) next[slot] = technique;
            else delete next[slot];
            return next;
          };
          apply({ t: "me", d: { heroes: current.heroes.map((h) => (h.id === hero ? { ...h, slots: change(h.slots) } : h)) } });
          return reply(null);
        }
        case "item.use": {
          const { item, count, on } = args as CommandArgs["item.use"];
          const left = (current.items[item] ?? 0) - count;
          if (left < 0) throw new CommandError("not_enough_items");
          if (item === "fragment_any" && !current.tracking) throw new CommandError("no_tracking");
          const ms = (item === "speed_5m" ? 300_000 : item === "speed_1h" ? HOUR : 0) * count;
          const change: Partial<PlayerView> = { items: { ...current.items, [item]: left } };
          if (on?.kind === "build") change.builds = current.builds.map((b) => (b.id === on.queue ? { ...b, end: b.end - ms } : b));
          if (on?.kind === "train" && current.training) change.training = { ...current.training, end: current.training.end - ms };
          if (on?.kind === "heal" && current.healing) change.healing = { ...current.healing, end: current.healing.end - ms };
          if (on?.kind === "hero") change.heroes = current.heroes.map((h) => (h.id === on.hero ? { ...h, xp: h.xp + 100 * count } : h));
          if (item === "shield_8h") change.shieldUntil = Math.max(worldNow(), current.shieldUntil) + 8 * HOUR * count;
          if (item === "relocate") change.relocations = current.relocations + count;
          if (item === "fragment_any") change.fragments = { ...current.fragments, [current.tracking!]: (current.fragments[current.tracking!] ?? 0) + count };
          apply({ t: "me", d: change });
          return reply({ reward: item === "res_pack" ? { res: { food: 3_000, wood: 4_000, iron: 2_200 } } : {} });
        }
        case "army.recall": {
          const army = armies.get((args as CommandArgs["army.recall"]).army);
          if (!army?.own) throw new CommandError("target_gone");
          goHome(army);
          return reply(null);
        }
        case "relocate": {
          const at = args as CommandArgs["relocate"];
          Object.assign(home, at);
          apply({ t: "strongholds", d: { set: [{ ...strongholds[0]!, ...at }] } });
          apply({ t: "me", d: { ...at, relocations: Math.max(0, current.relocations - 1) } });
          return reply(null);
        }
        case "army.send":
        case "escort.send":
        case "rally.create": {
          const { heroes: leaders, troops } = args as { heroes: HeroId[]; troops: Troops };
          const target: Target = name === "escort.send" ? { kind: "post", id: (args as CommandArgs["escort.send"]).post } : (args as CommandArgs["army.send"]).target;
          const mode = name === "escort.send" ? "escort" : name === "rally.create" ? "rally" : (args as CommandArgs["army.send"]).mode;
          const at = placeOf(target);
          if (!at) throw new CommandError("target_gone");
          const stance = name === "escort.send" ? undefined : (args as CommandArgs["army.send"]).stance;
          const id = launch(true, mode, at, { heroes: leaders, troops, target, stance });
          const camp = { ...current.troops };
          for (const key of TROOPS) if (troops[key]) camp[key] = (camp[key] ?? 0) - troops[key];
          apply({ t: "me", d: { troops: camp, heroes: current.heroes.map((h) => (leaders.includes(h.id) ? { ...h, armyId: id } : h)) } });
          return reply({ army: id });
        }
        case "army.redirect": {
          const { army: id, target, mode } = args as CommandArgs["army.redirect"];
          const army = armies.get(id);
          const at = placeOf(target);
          if (!army?.own || !at) throw new CommandError("target_gone");
          const now = worldNow();
          const from = positionAt(army, now);
          const path: [number, number][] = [[from.x, from.y], [at.x, at.y]];
          ownArmy(army, { state: "march", mode, path, start: now }, { target, gatherEndsAt: null, arriveAt: now + (pathLength(path) / army.speed) * 1000 });
          return reply(null);
        }
        case "scout.send": {
          const at = placeOf((args as CommandArgs["scout.send"]).target);
          if (!at) throw new CommandError("target_gone");
          launch(true, "scout", at);
          return reply(null);
        }
        case "technique.track":
          apply({ t: "me", d: { tracking: (args as CommandArgs["technique.track"]).technique } });
          return reply(null);
        case "arena.opponents":
          return reply({ list: strongholds.slice(1, 5).map((s, i) => ({ id: s.id, name: s.name, sect: s.sect, rank: 20 - i, power: s.power, heroes: SECT_HEROES[s.sect].slice(0, 2).map((id) => ({ id, level: 5 })) })) });
        case "profile.get": {
          const s = strongholds.find((x) => x.id === (args as CommandArgs["profile.get"]).player) ?? strongholds[5]!;
          return reply({ ...s, guildName: s.guild === "TLM" ? "Thanh Long Minh" : s.guild && "Hắc Kỳ Chúng", raids: 12, bandits: 88, heroes: SECT_HEROES[s.sect].map((id) => ({ id, level: 7 })), learned: 3 });
        }
        case "chat.send": {
          const { channel, text } = args as CommandArgs["chat.send"];
          apply({ t: "chat", d: { id: `m${worldNow()}`, at: worldNow(), channel, from: ME, name: current.name, sect: current.sect, guild: "TLM", text } });
          return reply(null);
        }
        default:
          return reply(name.endsWith(".claim") || name === "daily.chest" || name === "item.use" ? { reward: { res: { silver: 500 }, items: { xp_small: 1 } } } : null);
      }
    },
  };
  useLink(link);
  status.value = "online";
  phase.value = "playing";
}
