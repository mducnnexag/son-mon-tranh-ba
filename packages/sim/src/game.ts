import {
  BUILDINGS,
  economy,
  hero as heroConfig,
  type HeroId,
  heroXpToNext,
  type ItemId,
  type Modifiers,
  raid,
  RESOURCES,
  type Resources,
  relocate as relocateConfig,
  type Reward,
  SECT_HEROES,
  type SectId,
  sects,
  TECHNIQUES,
  technique as techniqueConfig,
  type TechniqueId,
  techniques as techniqueSpecs,
  type Troops,
  unlocks,
  world as worldConfig,
} from "@smtb/config";
import type {
  ArmyView,
  CommandArgs,
  CommandName,
  CommandResults,
  Effect,
  GuildSummary,
  GuildView,
  MapObject,
  Notice,
  PlayerView,
  ProfileView,
  ReportBody,
  StrongholdView,
  Target,
  UnitTick,
  WorldActivity,
} from "@smtb/protocol";
import { activities as defaultActivities } from "./activities/index.ts";
import { abandonTarget, armyCommands, armyTick, runArmyTimer, runWarning, scheduleArmy, targetPoint } from "./armies.ts";
import { battleTick } from "./battles.ts";
import type {
  ActivityModule,
  Army,
  GameCore,
  GameEvent,
  GameOutput,
  GameState,
  Guild,
  Player,
  Rally,
  Structure,
  VirtualResult,
  VirtualSide,
  WorldObject,
  WorldState,
} from "./contract.ts";
import { sendConvoy } from "./convoys.ts";
import { npcStance } from "./duels.ts";
import { economyCommands, finishBuilds, finishHealing, finishTraining } from "./economy.ts";
import * as forces from "./forces.ts";
import { guildCommands, startRally } from "./guilds.ts";
import { innCommands } from "./inn.ts";
import { Land } from "./land.ts";
import { npcTick } from "./npc.ts";
import { armySizeOf, basePower, exactInfamy, fail, HOUR, infamyAt, isWanted, nextRandom, resourcesAt } from "./rules.ts";
import { flattenTraps, homeReach, structureCommands } from "./structures.ts";
import { techniqueCommands } from "./techniques.ts";
import { Timers } from "./timers.ts";
import { addTroops, countTroops, hasTroops, scoreTroops, splitTroops } from "./troops.ts";
import * as views from "./views.ts";
import { canSee } from "./watch.ts";
import { respawn, scheduleRespawn } from "./world.ts";

export type GameModules = { activities: ActivityModule };
type PlayerKey = keyof PlayerView;

/** Lệnh do lõi xử lý. Phải kiểm tra xong hết rồi mới sửa trạng thái. */
export type Commands = { [K in CommandName]?: (game: Game, player: Player, args: CommandArgs[K]) => CommandResults[K] };
/** Ghép khi cần lần đầu, vì các file này nạp vòng lẫn nhau. */
let commands: Commands | null = null;
const allCommands = (): Commands => (commands ??= {
  ...economyCommands,
  ...techniqueCommands,
  ...armyCommands,
  ...guildCommands,
  ...innCommands,
  ...structureCommands,
});

/** Phần này đổi thì các phần kia cũng đổi theo. */
const DERIVED: Partial<Record<PlayerKey, readonly PlayerKey[]>> = {
  res: ["resAt"],
  buildings: ["res", "resAt", "perHour", "storage", "protected", "armySize", "maxArmies", "learnCost", "power"],
  troops: ["power"],
  heroes: ["power", "structureLimit"],
  learned: ["power", "learnCost"],
};
/** Phần mà người khác cũng nhìn thấy qua `StrongholdView`. */
const PUBLIC: readonly PlayerKey[] = ["name", "x", "y", "power", "shieldUntil", "infamy", "guildId"];
/** Phần mà người cùng bang nhìn thấy trong danh sách thành viên. */
const ROSTER: readonly PlayerKey[] = ["name", "power", "wounded"];

export class Game implements GameCore {
  readonly state: {
    world: WorldState;
    players: Map<string, Player>;
    armies: Map<string, Army>;
    objects: Map<string, WorldObject>;
    guilds: Map<string, Guild>;
    rallies: Map<string, Rally>;
  };
  readonly activities: ActivityModule;
  readonly timers = new Timers();
  /** Ô nào đi được, ô nào đã có chủ. */
  readonly land: Land;
  /** Bẫy và tháp, lọc sẵn từ các thứ trên bản đồ vì nhịp nào cũng hỏi tới. */
  readonly structures = new Map<string, Structure>();
  #output = emptyOutput();
  /** Người thật và môn phái máy, để khỏi lọc lại mỗi nhịp. */
  readonly people: Player[] = [];
  readonly npcs: Player[] = [];
  /** Các đạo có phần quân của mỗi người, kể cả phần góp vào quân tập kết. */
  #armiesOf = new Map<string, Set<string>>();

  constructor(state: GameState, modules: GameModules = { activities: defaultActivities }) {
    const index = <T extends { id: string }>(list: T[]) => new Map(list.map((item) => [item.id, item]));
    this.state = {
      world: state.world,
      players: index(state.players),
      armies: index(state.armies),
      objects: index(state.objects),
      guilds: index(state.guilds),
      rallies: index(state.rallies),
    };
    this.activities = modules.activities;
    this.land = new Land(this.state);
    for (const player of this.state.players.values()) (player.npc ? this.npcs : this.people).push(player);
    for (const army of this.state.armies.values()) this.#indexArmy(army);
    for (const player of this.state.players.values()) this.schedulePlayer(player);
    for (const army of this.state.armies.values()) scheduleArmy(this, army);
    for (const rally of this.state.rallies.values()) this.timers.set(`rally:${rally.id}`, rally.startsAt);
    for (const object of this.state.objects.values()) {
      if (object.kind === "boss") this.timers.set(`boss:${object.id}`, object.endsAt);
      if (isStructure(object)) this.#indexStructure(object);
    }
    scheduleRespawn(this);
  }

  get now(): number {
    return this.state.world.now;
  }

  // ───────────── Thời gian ─────────────

  advance(to: number): void {
    const { world } = this.state;
    const end = Math.floor(to);
    this.#output.world = true;
    for (;;) {
      const tick = (Math.floor(world.now / worldConfig.tickMs) + 1) * worldConfig.tickMs;
      const timer = this.timers.peek();
      if (timer && timer.at <= end && timer.at <= tick) {
        this.timers.take();
        world.now = Math.max(world.now, timer.at);
        this.#runTimer(timer.key);
      } else if (tick <= end) {
        world.now = tick;
        armyTick(this);
        battleTick(this);
        npcTick(this);
        this.activities.onTick(this);
      } else break;
    }
    world.now = Math.max(world.now, end);
  }

  #runTimer(key: string): void {
    const colon = key.indexOf(":");
    const kind = key.slice(0, colon);
    const id = key.slice(colon + 1);
    const { players, armies, rallies } = this.state;
    switch (kind) {
      case "army":
        runArmyTimer(this, armies.get(id)!);
        break;
      case "boss":
        this.endBoss(id, false);
        break;
      case "build":
        finishBuilds(this, players.get(id)!);
        break;
      case "convoy":
        sendConvoy(this, armies.get(id)!);
        break;
      case "heal":
        finishHealing(this, players.get(id)!);
        break;
      case "infamy": {
        const player = players.get(id)!;
        this.#setInfamy(player, Math.round(exactInfamy(player, this.now)));
        break;
      }
      case "rally":
        startRally(this, rallies.get(id)!);
        break;
      case "respawn":
        respawn(this);
        break;
      case "structure":
        this.removeObject(id);
        break;
      case "train":
        finishTraining(this, players.get(id)!);
        break;
      case "warn":
        runWarning(this, armies.get(id)!);
        break;
    }
  }

  /** Đặt lại mọi giờ hẹn của một người chơi theo trạng thái hiện tại. */
  schedulePlayer(player: Player): void {
    const { id } = player;
    const builds = player.builds.map((queue) => queue.end);
    this.timers.set(`build:${id}`, builds.length > 0 ? Math.min(...builds) : null);
    this.timers.set(`train:${id}`, player.training?.end ?? null);
    this.timers.set(`heal:${id}`, player.healing?.end ?? null);
    const infamy = infamyAt(player, this.now);
    this.timers.set(
      `infamy:${id}`,
      infamy > 0 ? Math.ceil(player.infamyAt + ((player.infamy - (infamy - 1)) / raid.infamyDecayPerHour) * HOUR) : null,
    );
  }

  // ───────────── Lệnh ─────────────

  execute<K extends CommandName>(player: string, name: K, args: CommandArgs[K]): CommandResults[K] {
    const actor = this.player(player);
    const command = allCommands()[name] as Commands[K];
    const result = command ? command(this, actor, args) : this.activities.execute(this, player, name, args);
    if (result === undefined) fail("unknown");
    this.touchQuietly(player);
    return result;
  }

  addPlayer(input: { id: string; name: string; sect: SectId; npc?: boolean; at?: { x: number; y: number } }): Player {
    if (this.state.players.has(input.id)) fail("unknown");
    const { now } = this;
    const at = input.at ?? this.land.strongholdPlace(this) ?? fail("bad_place");
    const first = SECT_HEROES[input.sect][0];
    const external = TECHNIQUES.find((id) => techniqueSpecs[id].sect === input.sect && techniqueSpecs[id].slot === "external")!;
    const startWith = techniqueConfig.startWithOwnExternal;
    const player: Player = {
      id: input.id,
      name: input.name,
      sect: input.sect,
      npc: input.npc ?? false,
      createdAt: now,
      x: at.x,
      y: at.y,
      res: { ...economy.start },
      resAt: now,
      buildings: Object.fromEntries(BUILDINGS.map((building) => [building, 1])) as Player["buildings"],
      builds: [],
      training: null,
      healing: null,
      troops: { ...economy.startTroops },
      wounded: {},
      heroes: { [first]: { level: 1, xp: 0, slots: startWith ? { external } : {} } },
      garrisonHero: first,
      garrisonStance: input.npc ? npcStance(this, input.sect) : sects[input.sect].stance,
      items: {},
      fragments: {},
      learned: startWith ? [external] : [],
      tracking: null,
      raidMisses: 0,
      infamy: 0,
      infamyAt: now,
      shieldUntil: input.npc ? 0 : now + raid.newbieShieldMs,
      relocations: relocateConfig.free,
      guildId: null,
      blocked: [],
      raidLog: [],
      stats: { raids: 0, raided: 0, bandits: 0, fieldWins: 0, gathered: 0 },
      aidReadyAt: 0,
      act: {} as Player["act"],
    };
    this.state.players.set(player.id, player);
    (player.npc ? this.npcs : this.people).push(player);
    this.land.addStronghold(player);
    flattenTraps(this, player, homeReach, player);
    player.act = this.activities.createPlayerState(this, player);
    if (!player.npc) this.land.ensureStarterObjects(this, player);
    this.touchAll(player.id);
    return player;
  }

  // ───────────── Đầu ra ─────────────

  takeOutput(): GameOutput {
    const output = this.#output;
    this.#output = emptyOutput();
    const { fights, ...rest } = output;
    return { ...rest, fights: [...fights.values()] };
  }

  snapshot(): GameState {
    const { world, players, armies, objects, guilds, rallies } = this.state;
    return structuredClone({
      world,
      players: [...players.values()],
      armies: [...armies.values()],
      objects: [...objects.values()],
      guilds: [...guilds.values()],
      rallies: [...rallies.values()],
    });
  }

  touch(player: string, ...keys: PlayerKey[]): void {
    const set = this.#touched(player);
    for (const key of keys) {
      set.add(key);
      for (const other of DERIVED[key] ?? []) set.add(other);
    }
    const { guildId } = this.player(player);
    if (guildId !== null && ROSTER.some((key) => set.has(key))) this.touchGuild(guildId);
    if (PUBLIC.some((key) => set.has(key))) this.#output.strongholds.add(player);
  }

  /** Ghi nhận thay đổi mỗi giây trong trận mà không báo cho cả bản đồ. */
  touchQuietly(player: string, ...keys: PlayerKey[]): void {
    const set = this.#touched(player);
    for (const key of keys) set.add(key);
  }

  touchAll(player: string): void {
    this.touch(player, ...(Object.keys(this.playerView(player)) as PlayerKey[]));
  }

  #touched(player: string): Set<PlayerKey> {
    let set = this.#output.players.get(player);
    if (!set) this.#output.players.set(player, (set = new Set()));
    return set;
  }

  touchStronghold(player: string): void {
    this.#output.strongholds.add(player);
  }

  touchGuild(guild: string): void {
    if (this.state.guilds.has(guild)) this.#output.guilds.add(guild);
  }

  touchActivity(): void {
    this.#output.activity = true;
  }

  touchArmy(army: Army): void {
    if (this.state.armies.has(army.id)) this.#output.armies.add(army.id);
  }

  touchObject(object: WorldObject): void {
    if (this.state.objects.has(object.id)) this.#output.objects.add(object.id);
  }

  touchRally(rally: Rally): void {
    this.#output.rallies.add(rally.id);
    this.touchGuild(rally.guildId);
  }

  emit(event: GameEvent): void {
    if ("player" in event) {
      if (this.state.players.get(event.player)?.npc) return;
      // Hoạt động có thể ghi lại điều không hiện ra màn hình, nhưng vẫn phải được lưu.
      this.touchQuietly(event.player);
    }
    this.activities.onEvent(this, event);
  }

  notify(player: string | "all", notice: Notice): void {
    if (this.state.players.get(player)?.npc) return;
    this.#output.notices.push({ player, notice });
  }

  report(player: string, body: ReportBody): void {
    if (this.state.players.get(player)?.npc) return;
    this.#output.reports.push({ player, body });
  }

  track(player: string | null, name: string, data?: Record<string, string | number | boolean>): void {
    if (player !== null && this.state.players.get(player)?.npc) return;
    this.#output.analytics.push({ player, name, ...(data && { data }) });
  }

  effect(effect: Effect, x: number, y: number): void {
    this.#output.effects.push({ effect, x, y });
  }

  showFight(unit: UnitTick, x: number, y: number): void {
    this.#output.fights.set(unit[0], { unit, x, y });
  }

  /** Con số đã ghi cho bên này kể từ lần lấy đầu ra trước. */
  fightOf(id: string): UnitTick | undefined {
    return this.#output.fights.get(id)?.unit;
  }

  // ───────────── Tra cứu ─────────────

  random(): number {
    return nextRandom(this.state.world);
  }

  /** Số nguyên trong `[min, max]`. */
  randomInt(min: number, max: number): number {
    return min + Math.floor(this.random() * (max - min + 1));
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.random() * list.length)]!;
  }

  newId(prefix: string): string {
    return `${prefix}${(this.state.world.nextId++).toString(36)}`;
  }

  player(id: string): Player {
    return this.state.players.get(id) ?? fail("unknown");
  }

  targetPoint(target: Target): { x: number; y: number } | null {
    return targetPoint(this, target);
  }

  /** Người chơi cùng bang, không tính chính mình. */
  allies(a: string, b: string): boolean {
    const guild = this.state.players.get(a)?.guildId;
    return a !== b && guild != null && guild === this.state.players.get(b)?.guildId;
  }

  armiesOf(player: string): Army[] {
    return [...(this.#armiesOf.get(player) ?? [])].map((id) => this.state.armies.get(id)!);
  }

  #indexArmy(army: Army): void {
    const owners = new Set(army.parts?.map((part) => part.player) ?? []);
    if (army.owner !== null) owners.add(army.owner);
    for (const owner of owners) {
      let set = this.#armiesOf.get(owner);
      if (!set) this.#armiesOf.set(owner, (set = new Set()));
      set.add(army.id);
    }
  }

  addArmy(army: Army): void {
    this.state.armies.set(army.id, army);
    this.#indexArmy(army);
    this.touchArmy(army);
  }

  removeArmy(army: Army): void {
    this.state.armies.delete(army.id);
    for (const set of this.#armiesOf.values()) set.delete(army.id);
    for (const kind of ["army", "convoy", "warn"]) this.timers.set(`${kind}:${army.id}`, null);
    this.#output.armies.delete(army.id);
    this.#output.removed.armies.push(army.id);
    // Kẻ đang đuổi theo nó không còn nhắm vào ai nữa.
    const hunted = [...this.state.armies.values()].some((other) => other.target?.kind === "army" && other.target.id === army.id);
    if (hunted && army.owner !== null) this.touch(army.owner, "incoming");
  }

  addObject(object: WorldObject): void {
    this.state.objects.set(object.id, object);
    this.land.addObject(object);
    this.touchObject(object);
    if (!isStructure(object)) return;
    this.#indexStructure(object);
    this.touch(object.owner, "structures");
  }

  #indexStructure(structure: Structure): void {
    this.structures.set(structure.id, structure);
    this.timers.set(`structure:${structure.id}`, structure.expiresAt);
  }

  removeObject(id: string): void {
    const object = this.state.objects.get(id);
    if (!object) return;
    this.state.objects.delete(id);
    this.land.removeObject(object);
    this.timers.set(`boss:${id}`, null);
    this.#output.objects.delete(id);
    this.#output.removed.objects.push(id);
    if (isStructure(object)) {
      this.structures.delete(id);
      this.timers.set(`structure:${id}`, null);
      this.touch(object.owner, "structures");
    }
    const kind = isStructure(object) ? "structure" : object.kind;
    for (const army of [...this.state.armies.values()]) {
      const { target } = army;
      if (target?.kind === kind && target.id === id && countTroops(army.troops) > 0) abandonTarget(this, army);
    }
  }

  removeGuild(id: string): void {
    this.state.guilds.delete(id);
    this.#output.guilds.delete(id);
    this.#output.removed.guilds.push(id);
  }

  removeRally(rally: Rally): void {
    this.state.rallies.delete(rally.id);
    this.timers.set(`rally:${rally.id}`, null);
    this.#output.rallies.delete(rally.id);
    this.#output.removed.rallies.push(rally.id);
    this.touchGuild(rally.guildId);
  }

  // ───────────── Tài nguyên và phần thưởng ─────────────

  /** Cộng sản lượng mỏ nhà tới lúc này vào `res`. Gọi trước khi đổi tài nguyên hoặc cấp mỏ. */
  settle(player: Player): void {
    player.res = resourcesAt(player, this.now);
    player.resAt = this.now;
    this.touchQuietly(player.id, "res", "resAt");
  }

  /** Ném `GameError` nếu không đủ, không đổi gì. */
  checkCost(player: Player, cost: Partial<Resources>): void {
    const res = resourcesAt(player, this.now);
    if ((cost.silver ?? 0) > res.silver) fail("not_enough_silver");
    if (RESOURCES.some((key) => (cost[key] ?? 0) > res[key])) fail("not_enough_resources");
  }

  spend(player: string, cost: Partial<Resources>): void {
    const payer = this.player(player);
    this.checkCost(payer, cost);
    this.settle(payer);
    for (const key of RESOURCES) payer.res[key] = Math.max(0, payer.res[key] - (cost[key] ?? 0));
  }

  addResources(player: Player, res: Partial<Resources>): void {
    this.settle(player);
    for (const key of RESOURCES) player.res[key] += res[key] ?? 0;
  }

  give(player: string, reward: Reward, heroes?: HeroId[]): Reward {
    const receiver = this.player(player);
    const got: Reward = {};
    if (reward.res) {
      const res: Partial<Resources> = {};
      for (const key of RESOURCES) if (reward.res[key]) res[key] = Math.round(reward.res[key]);
      this.addResources(receiver, res);
      got.res = res;
    }
    if (reward.items) {
      for (const [item, count] of Object.entries(reward.items) as [keyof Player["items"], number][]) {
        receiver.items[item] = (receiver.items[item] ?? 0) + count;
      }
      got.items = { ...reward.items };
      this.touch(player, "items");
    }
    if (reward.xp) {
      this.giveXp(receiver, heroes ?? (Object.keys(receiver.heroes) as HeroId[]), reward.xp);
      got.xp = reward.xp;
    }
    if (reward.fragments) {
      for (let i = 0; i < reward.fragments; i++) {
        const foreign = TECHNIQUES.filter((id) => techniqueSpecs[id].sect !== receiver.sect);
        this.giveFragment(receiver, receiver.tracking ?? this.pickFragment(receiver, foreign));
      }
      got.fragments = reward.fragments;
    }
    if (reward.infamy) {
      this.addInfamy(player, reward.infamy);
      got.infamy = reward.infamy;
    }
    return got;
  }

  takeItem(player: Player, item: ItemId, count: number): void {
    player.items[item] = player.items[item]! - count;
    if (player.items[item] === 0) delete player.items[item];
    this.touch(player.id, "items");
  }

  /** Ưu tiên chiêu chưa học, để mảnh nhận được luôn có ích. */
  pickFragment(player: Player, choices: readonly TechniqueId[]): TechniqueId {
    const fresh = choices.filter((id) => !player.learned.includes(id));
    return this.pick(fresh.length > 0 ? fresh : choices);
  }

  giveFragment(player: Player, technique: TechniqueId): void {
    player.fragments[technique] = (player.fragments[technique] ?? 0) + 1;
    this.touch(player.id, "fragments");
    this.notify(player.id, { code: "fragment_gained", params: { technique, count: player.fragments[technique] } });
    this.track(player.id, "fragment", { technique });
    this.emit({ type: "fragment", player: player.id, technique });
  }

  /** Chia đều cho các hiệp khách. */
  giveXp(player: Player, heroes: readonly HeroId[], xp: number): void {
    // Hiệp khách của môn phái máy giữ nguyên cấp, để bản đồ không khó dần lên.
    if (player.npc) return;
    const receivers = heroes.filter((id) => player.heroes[id]);
    const each = Math.floor(xp / Math.max(1, receivers.length));
    if (each <= 0) return;
    for (const id of receivers) {
      const hero = player.heroes[id]!;
      if (hero.level >= heroConfig.maxLevel) continue;
      const before = hero.level;
      hero.xp += each;
      while (hero.level < heroConfig.maxLevel && hero.xp >= heroXpToNext(hero.level)) {
        hero.xp -= heroXpToNext(hero.level);
        hero.level++;
      }
      if (hero.level >= heroConfig.maxLevel) hero.xp = 0;
      if (hero.level > before) {
        this.notify(player.id, { code: "hero_level", params: { hero: id, level: hero.level } });
        this.emit({ type: "hero_level", player: player.id, hero: id, level: hero.level });
      }
    }
    this.touch(player.id, "heroes");
  }

  /** Mở hiệp khách theo cấp Chính Điện. */
  unlockHeroes(player: Player): void {
    SECT_HEROES[player.sect].forEach((hero, i) => {
      if (player.buildings.main_hall < unlocks.heroes[i]! || player.heroes[hero]) return;
      player.heroes[hero] = { level: 1, xp: 0, slots: {} };
      this.touch(player.id, "heroes");
      this.notify(player.id, { code: "hero_joined", params: { hero } });
    });
  }

  addInfamy(player: string, amount: number): void {
    const target = this.player(player);
    const before = exactInfamy(target, this.now);
    if (amount === 0 || (amount < 0 && before === 0)) return;
    const wanted = isWanted(target, this.now);
    this.#setInfamy(target, before + amount);
    if (!wanted && isWanted(target, this.now)) this.notify(player, { code: "wanted" });
  }

  #setInfamy(player: Player, value: number): void {
    player.infamy = Math.min(raid.infamyMax, Math.max(0, value));
    player.infamyAt = this.now;
    this.schedulePlayer(player);
    this.touch(player.id, "infamy");
  }

  infamyOf(player: string): number {
    return infamyAt(this.player(player), this.now);
  }

  // ───────────── Lực lượng ─────────────

  power(player: string): number {
    const owner = this.player(player);
    let total = basePower(owner) + scoreTroops(owner.troops);
    for (const army of this.armiesOf(player)) total += scoreTroops(shareOf(army, player));
    for (const rally of this.state.rallies.values()) {
      for (const part of rally.parts) if (part.player === player) total += scoreTroops(part.troops);
    }
    return Math.round(total);
  }

  armySize(player: string): number {
    return armySizeOf(this.player(player));
  }

  /** Nơi hiệp khách đang ở nếu không ở nhà: mã đạo quân hoặc mã tập kết. */
  whereIsHero(player: string, hero: HeroId): string | null {
    for (const army of this.armiesOf(player)) {
      const heroes = army.parts ? army.parts.find((part) => part.player === player)?.heroes : army.heroes;
      if (heroes?.includes(hero)) return army.id;
    }
    for (const rally of this.state.rallies.values()) {
      if (rally.parts.some((part) => part.player === player && part.heroes.includes(hero))) return rally.id;
    }
    return null;
  }

  /** Hiệp khách không dẫn quân, kể cả người đang trấn giữ sơn môn. */
  idleHeroes(player: Player): HeroId[] {
    return (Object.keys(player.heroes) as HeroId[]).filter((hero) => this.whereIsHero(player.id, hero) === null);
  }

  checkForce(player: string, heroes: HeroId[], troops: Troops, options: { virtual?: boolean } = {}): void {
    const owner = this.player(player);
    if (heroes.length === 0 || new Set(heroes).size !== heroes.length || heroes.some((id) => !owner.heroes[id])) {
      fail("hero_unknown");
    }
    if (heroes.some((id) => this.whereIsHero(player, id) !== null)) fail("hero_busy");
    const count = countTroops(troops);
    if (count <= 0) fail("army_empty");
    if (count > armySizeOf(owner)) fail("army_too_big");
    if (!options.virtual && !hasTroops(owner.troops, troops)) fail("not_enough_troops");
  }

  sideOf(player: string, heroes: HeroId[], troops: Troops, extra?: Modifiers): VirtualSide {
    return forces.sideOf(this.player(player), heroes, troops, extra);
  }

  enemySide: GameCore["enemySide"] = forces.enemySide;

  simulate(me: VirtualSide, foe: VirtualSide): VirtualResult {
    return forces.simulate(me, foe);
  }

  // ───────────── Cho hoạt động ─────────────

  spawnBoss(input: { level: number; hp: number; endsAt: number; near?: { x: number; y: number } }): string {
    return forces.spawnBoss(this, input);
  }

  endBoss(id: string, defeated: boolean): void {
    const boss = this.state.objects.get(id);
    if (!boss) return;
    if (defeated) this.effect({ kind: "boss_down", x: boss.x, y: boss.y }, boss.x, boss.y);
    this.emit({ type: "boss_end", boss: id, defeated });
    this.removeObject(id);
  }

  launchNpcArmy(input: Parameters<GameCore["launchNpcArmy"]>[0]): string {
    return forces.launchNpcArmy(this, input);
  }

  launchEscort(input: Parameters<GameCore["launchEscort"]>[0]): string {
    return forces.launchEscort(this, input);
  }

  freeCellNear(x: number, y: number, radius: number): { x: number; y: number } | null {
    return this.land.freeCellNear(this, x, y, radius);
  }

  // ───────────── Phần trình duyệt nhìn thấy ─────────────

  canSee(viewer: string, id: string): boolean {
    return canSee(this, viewer, id);
  }

  playerView(id: string): PlayerView {
    return views.playerView(this, this.player(id));
  }
  strongholdView(id: string): StrongholdView {
    return views.strongholdView(this, this.player(id));
  }
  armyView(id: string, viewer: string): ArmyView {
    return views.armyView(this, this.state.armies.get(id) ?? fail("unknown"), viewer);
  }
  objectView(id: string): MapObject {
    return views.objectView(this, this.state.objects.get(id) ?? fail("unknown"));
  }
  profile(id: string): ProfileView {
    return views.profileView(this, this.player(id));
  }
  guildSummary(id: string): GuildSummary {
    return views.guildSummary(this, this.state.guilds.get(id) ?? fail("unknown"));
  }
  guildView(id: string, viewer: string, online: ReadonlySet<string>): GuildView {
    return views.guildView(this, this.state.guilds.get(id) ?? fail("unknown"), viewer, online);
  }
  activityView(): WorldActivity {
    return this.activities.worldView(this);
  }
}

const isStructure = (object: WorldObject): object is Structure => object.kind === "trap" || object.kind === "tower";

/** Phần quân của một người trong đạo, kể cả khi đạo gồm quân của nhiều người. */
export function shareOf(army: Army, player: string): Troops {
  if (!army.parts) return army.troops;
  const shares = splitTroops(army.troops, army.parts.map((part) => part.troops));
  return army.parts.reduce<Troops>((sum, part, i) => (part.player === player ? addTroops(sum, shares[i]!) : sum), {});
}

type Output = Omit<GameOutput, "fights"> & { fights: Map<string, GameOutput["fights"][number]> };
function emptyOutput(): Output {
  return {
    players: new Map(),
    strongholds: new Set(),
    armies: new Set(),
    objects: new Set(),
    guilds: new Set(),
    rallies: new Set(),
    removed: { armies: [], objects: [], guilds: [], rallies: [] },
    world: false,
    activity: false,
    fights: new Map(),
    effects: [],
    reports: [],
    notices: [],
    analytics: [],
  };
}
