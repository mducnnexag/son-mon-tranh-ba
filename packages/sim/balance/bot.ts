/**
 * Một người chơi siêng năng làm theo nhiệm vụ trên `Game` thật, mỗi thao tác tốn vài giây. Dùng để đo nhịp chơi
 * (`pacing.ts`) và làm hàng xóm trong bản chơi một mình (`apps/client/solo`).
 */
import {
  arena,
  army as armyConfig,
  armySizePerLevel,
  bandit,
  BUILDINGS,
  type BuildingId,
  CHAPTERS,
  campaign,
  campaignStars,
  ENCOUNTERS,
  HEROES,
  type HeroId,
  heroes as heroSpecs,
  maxArmies,
  npc as npcConfig,
  type Objective,
  raid,
  recruit,
  type SectId,
  STAGES,
  type StanceId,
  STANCES,
  structures,
  TECHNIQUES,
  techniques,
  type Troops,
  TROOPS,
  troops as troopSpecs,
  unlocks,
} from "@smtb/config";
import type { CommandArgs, CommandName } from "@smtb/protocol";
import { type Game, GameError, type Player, type WorldObject } from "../src/index.ts";
import { Ground } from "../src/terrain.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Đọc, nghĩ rồi bấm: trong chương hướng dẫn chậm hơn. */
const THINK_MS = { first: 9_000, later: 5_000 };

/** Thế thắng được thế này. */
const COUNTER: Record<StanceId, StanceId> = { break: "attack", defend: "break", attack: "defend" };

const total = (troops: Troops) => TROOPS.reduce((sum, id) => sum + (troops[id] ?? 0), 0);

/** Giờ trong ngày có mặt: hai giờ đầu chơi liền, sau đó thức 16 giờ, ghé 8 phút mỗi 75 phút và một giờ buổi tối. */
function online(now: number): boolean {
  if (now < 2 * HOUR) return true;
  const hour = (now % DAY) / HOUR;
  if (hour >= 16) return false;
  return (hour >= 12 && hour < 13) || (now % (75 * MINUTE)) < 8 * MINUTE;
}

/** Cách nhập vai, chỉ cần khi làm hàng xóm của người thật. */
type Part = {
  name?: string;
  /** Vào thế giới lúc nào, khi chơi tiếp một môn phái đã có. */
  joined?: number;
  /** Tên và hiệu của bang sẽ lập nếu chưa có bang nào để vào. */
  guild?: { name: string; tag: string };
  /** Mã của người thật: họ lập bang thì xin vào, họ phất cờ tập kết thì theo. */
  friend?: string;
  /** Không có gì để làm thì nghỉ chừng này rồi mới nhìn lại. Nghĩ hoài tốn máy. */
  idleMs?: number;
};

export class Bot {
  readonly game: Game;
  readonly player: Player;
  readonly chapters: { done: number; played: number }[] = [];
  readonly halls: { done: number; played: number }[] = [];
  readonly quests = new Map<string, number>();
  /** Số thao tác trong từng phút của giờ đầu. */
  readonly busy = Array.from({ length: 60 }, () => 0);
  /** Lúc mời được từng người, và lúc học được chiêu phái khác đầu tiên, tính từ khi vào. */
  readonly recruits: { at: number; hero: HeroId }[] = [];
  foreign: number | null = null;
  firstRaid: number | null = null;
  played = 0;
  readonly #joined: number;
  #nextHelp = 0;
  #nextVisit = 0;
  #nextAt = 0;
  #scouted = new Map<string, number>();

  readonly #as: Part;

  /** Mã này đã có trong thế giới thì chơi tiếp môn phái đó. */
  constructor(game: Game, sect: SectId, id = "me", as: Part = {}) {
    this.game = game;
    this.player = game.state.players.get(id) ?? game.addPlayer({ id, name: as.name ?? `Siêng năng ${id}`, sect });
    this.#joined = as.joined ?? game.now;
    this.#as = as;
  }

  run(until: number): void {
    while (this.game.now < until) {
      this.game.advance(this.game.now + 1_000);
      this.game.takeOutput();
      this.step();
    }
  }

  /** Một giây của người chơi này. Thế giới do bên gọi cho chạy. */
  step(): void {
    const { game, player } = this;
    const done = game.now - this.#joined;
    // Bạn bè thì lúc nào gọi cũng có mặt.
    if (this.#as.friend && game.now >= this.#nextVisit) {
      this.#nextVisit = game.now + game.randomInt(8_000, 20_000);
      this.#befriend(this.#as.friend);
    }
    if (online(done)) {
      this.played += 1_000;
      if (game.now >= this.#nextAt) {
        const acted = this.#act();
        const think = player.act.chapter === 0 ? THINK_MS.first : THINK_MS.later;
        this.#nextAt = game.now + (acted ? think : (this.#as.idleMs ?? think));
        const minute = Math.floor(done / MINUTE);
        if (acted && minute < 60) this.busy[minute]!++;
      }
    }
    if (this.firstRaid === null && player.stats.raids > 0) this.firstRaid = done;
    if (this.foreign === null && player.learned.some((id) => techniques[id].sect !== player.sect)) this.foreign = done;
    while (this.chapters.length < player.act.chapter) this.chapters.push({ done, played: this.played });
    while (this.halls.length < player.buildings.main_hall) this.halls.push({ done, played: this.played });
  }

  #try<K extends CommandName>(name: K, args: CommandArgs[K]): boolean {
    try {
      this.game.execute(this.player.id, name, args);
      return true;
    } catch (error) {
      if (error instanceof GameError) return false;
      throw error;
    }
  }

  /** Làm việc đáng làm nhất lúc này. Trả về `false` nếu không có gì để bấm. */
  #act(): boolean {
    return (
      this.#claim() || this.#items() || this.#learn() || this.#recruit() || this.#build() || this.#train() || this.#heal() || this.#help() || this.#quests() || this.#routine()
    );
  }

  /** Mọi Tín Vật đã kiếm được, kể cả phần đã tiêu. */
  get tokens(): number {
    return this.recruits.reduce((sum, { hero }) => sum + recruit.cost[heroSpecs[hero].rank], this.player.items.token ?? 0);
  }

  /** Đủ là mời ngay người rẻ nhất lần đầu, sau đó để dành cho người từ phẩm hai trở lên. */
  #recruit(): boolean {
    const { player, game } = this;
    const tokens = player.items.token ?? 0;
    const rank = this.recruits.length === 0 ? 1 : tokens >= recruit.cost[3] ? 3 : 2;
    if (tokens < recruit.cost[rank]) return false;
    const hero = HEROES.find((id) => heroSpecs[id].rank === rank && !player.heroes[id] && this.#try("hero.recruit", { hero: id }));
    if (hero) this.recruits.push({ at: game.now - this.#joined, hero });
    return hero !== undefined;
  }

  /** Người thật lập bang thì sang theo, người thật phất cờ tập kết thì góp nửa số quân. */
  #befriend(friend: string): void {
    const { player, game } = this;
    const guildId = game.state.players.get(friend)?.guildId;
    if (!guildId) return;
    if (player.guildId !== guildId) {
      if (player.guildId !== null) this.#try("guild.leave", {});
      this.#try("guild.join", { guild: guildId });
      return;
    }
    const rally = [...game.state.rallies.values()].find((entry) => entry.guildId === guildId && entry.leader === friend && !entry.parts.some((part) => part.player === player.id));
    const force = rally && this.#force(Math.ceil(total(player.troops) / 2));
    if (force) this.#try("rally.join", { rally: rally.id, ...force });
  }

  /** Việc trong bang: bấm giúp đỡ vài phút một lần, Nga Mi thì chữa giúp. */
  #help(): boolean {
    const { player, game } = this;
    const guild = game.state.guilds.get(player.guildId ?? "");
    if (!guild || game.now < this.#nextHelp) return false;
    this.#nextHelp = game.now + 3 * MINUTE;
    if (player.sect === "nga_mi" && guild.members.some(({ id }) => this.#try("guild.aid", { player: id }))) return true;
    return this.#try("guild.help", {});
  }

  #claim(): boolean {
    const { act, builds } = this.player;
    for (const quest of act.main) {
      if (!quest.claimed && this.#try("quest.claim", { quest: quest.id })) {
        this.quests.set(quest.id, this.played);
        return true;
      }
    }
    if (this.#try("chapter.claim", {})) return true;
    if (builds.some((queue) => this.#try("build.finish", { queue: queue.id }))) return true;
    if (act.daily.quests.some((quest) => !quest.claimed && this.#try("daily.claim", { quest: quest.id }))) return true;
    if (act.daily.chests.some((opened, index) => !opened && this.#try("daily.chest", { index }))) return true;
    for (const { slot, state } of act.bounties.board) {
      if (state === "done" && this.#try("bounty.claim", { slot })) return true;
      if (state === "open" && this.#try("bounty.accept", { slot })) return true;
    }
    for (const { uid, id } of act.encounters.pending) {
      const choices = ENCOUNTERS.find((def) => def.id === id)?.choices ?? [];
      if (choices.some((choice) => this.#try("encounter.choose", { uid, choice: choice.id }))) return true;
    }
    return false;
  }

  #items(): boolean {
    const { items, tracking, builds } = this.player;
    if (items.fragment_any && tracking && this.#try("item.use", { item: "fragment_any", count: items.fragment_any })) return true;
    const hero = this.#leaders()[0];
    if (hero) {
      for (const item of ["xp_big", "xp_small"] as const) {
        const count = items[item];
        if (count && this.#try("item.use", { item, count: Math.min(count, 100), on: { kind: "hero", hero } })) return true;
      }
    }
    if (items.res_pack && this.player.res.food < 1_000 && this.#try("item.use", { item: "res_pack", count: 1 })) return true;
    // Chỉ dùng thẻ tăng tốc khi dùng hết được thẻ, và để dành cho Chính Điện.
    const hall = builds.find((queue) => queue.building === "main_hall");
    if (!hall) return false;
    const left = hall.end - this.game.now;
    for (const [item, ms] of [["speed_1h", HOUR], ["speed_5m", 5 * MINUTE]] as const) {
      const count = Math.min(items[item] ?? 0, Math.floor(left / ms));
      if (count > 0 && this.#try("item.use", { item, count, on: { kind: "build", queue: hall.id } })) return true;
    }
    return false;
  }

  #learn(): boolean {
    const { player } = this;
    for (const technique of TECHNIQUES) {
      if ((player.fragments[technique] ?? 0) >= 3 && this.#try("technique.learn", { technique })) return true;
    }
    if (player.tracking === null) {
      const own = (id: (typeof TECHNIQUES)[number]) => Number(techniques[id].sect === player.sect);
      const foreignFirst = this.#wants("foreign_techniques") ? 1 : -1;
      const next = TECHNIQUES.filter((id) => !player.learned.includes(id)).sort((a, b) => foreignFirst * (own(a) - own(b)))[0];
      if (next && this.#try("technique.track", { technique: next })) return true;
    }
    for (const id of player.learned) {
      const { sect, slot } = techniques[id];
      const hero = this.#leaders().find((entry) => player.heroes[entry]!.slots[slot] === undefined);
      if (hero && sect === player.sect && this.#try("technique.equip", { hero, slot, technique: id })) return true;
    }
    return false;
  }

  #build(): boolean {
    const { buildings } = this.player;
    const wanted = this.#open().flatMap(({ objective }) => (objective.kind === "reach" && objective.what === "building" ? [objective.building] : []));
    const rest = BUILDINGS.filter((id) => id !== "main_hall").sort((a, b) => buildings[a] - buildings[b]);
    const order: BuildingId[] = [...wanted, "main_hall", ...rest];
    return order.some((building) => this.#try("build.start", { building }));
  }

  #train(): boolean {
    const { player } = this;
    if (player.training) return false;
    const size = armySizePerLevel * player.buildings.main_hall;
    const quest = this.#open().find(({ objective }) => objective.kind === "reach" && objective.what === "troops")?.objective;
    const need = quest?.kind === "reach" && quest.what === "troops" ? quest.count : 0;
    const have = this.#owned();
    if (have >= Math.max(need, size * (maxArmies(player.buildings.main_hall) + 1)) && !this.#wants("train")) return false;
    const tier = player.buildings.training >= unlocks.secondTier ? 2 : 1;
    const least = (["guard", "swift", "ranged"] as const).reduce((least, id) => (this.#branch(id) < this.#branch(least) ? id : least));
    // Chỉ Mặc Gia luyện Cơ Quan, chừng một phần bảy số quân.
    const engines = player.sect === "mac_gia" && player.buildings.training >= unlocks.siege && this.#branch("siege") < this.#branch(least) / 2;
    const branch = engines ? "siege" : least;
    // Nhiệm vụ đòi đủ quân thì luyện đúng chỗ thiếu cho mau xong, còn lại thì mẻ càng lớn càng tốt.
    const short = need > have ? [need - have] : [];
    for (const count of [...short, size, size / 2, size / 4, 30].map(Math.round)) {
      if (player.act.chapter === 0 && count > 50) continue;
      if (this.#try("train.start", { troop: `${branch}${tier}`, count })) return true;
    }
    return false;
  }

  #heal(): boolean {
    const { wounded, healing } = this.player;
    return !healing && total(wounded) > 0 && this.#try("heal.start", { troops: { ...wounded } });
  }

  // ───────────── Quân ─────────────

  #branch(id: "guard" | "swift" | "ranged" | "siege"): number {
    return (this.player.troops[`${id}1`] ?? 0) + 2 * (this.player.troops[`${id}2`] ?? 0);
  }

  #owned(): number {
    const { player, game } = this;
    const out = game.armiesOf(player.id).reduce((sum, entry) => sum + total(entry.troops), 0);
    return total(player.troops) + total(player.wounded) + total(player.healing?.troops ?? {}) + out;
  }

  /** Hiệp khách đang rảnh, người đánh giỏi đứng trước. */
  #leaders(): HeroId[] {
    const { player, game } = this;
    return game.idleHeroes(player).sort((a, b) => player.heroes[b]!.level - player.heroes[a]!.level);
  }

  /** Lấy tối đa `limit` quân ở nhà, mỗi loại theo tỷ lệ đang có. */
  #force(limit: number): { heroes: HeroId[]; troops: Troops } | null {
    const { player } = this;
    // Việc đang làm là giữ nhà mà khách đã lên đường thì không cho ai đi đâu.
    if (this.#wants("defend") && [...this.game.state.armies.values()].some((entry) => entry.target?.kind === "stronghold" && entry.target.id === player.id)) return null;
    const heroes = this.#leaders();
    const have = total(player.troops);
    const count = Math.min(limit, have, armySizePerLevel * player.buildings.main_hall);
    if (heroes.length === 0 || count < 20) return null;
    const troops: Troops = {};
    for (const id of TROOPS) if (player.troops[id]) troops[id] = Math.floor((player.troops[id] * count) / have);
    const many = maxArmies(player.buildings.main_hall) > 1;
    return { heroes: heroes.slice(0, many ? 1 : 2), troops };
  }

  #virtual(): { heroes: HeroId[]; troops: Troops } {
    const { player } = this;
    const size = armySizePerLevel * player.buildings.main_hall;
    const tier = player.buildings.training >= unlocks.secondTier ? 2 : 1;
    const each = Math.floor(size / 3);
    const heroes = (Object.keys(player.heroes) as HeroId[]).sort((a, b) => player.heroes[b]!.level - player.heroes[a]!.level);
    return { heroes: heroes.slice(0, 2), troops: { [`guard${tier}`]: each, [`swift${tier}`]: each, [`ranged${tier}`]: each } };
  }

  #near<K extends WorldObject["kind"]>(kind: K, fits: (object: Extract<WorldObject, { kind: K }>) => boolean): Extract<WorldObject, { kind: K }> | undefined {
    const { x, y } = this.player;
    return [...this.game.state.objects.values()]
      .filter((object): object is Extract<WorldObject, { kind: K }> => object.kind === kind && fits(object as Extract<WorldObject, { kind: K }>))
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  }

  #bandit(minLevel = 1): boolean {
    const mine = Math.min(total(this.player.troops), armySizePerLevel * this.player.buildings.main_hall);
    const camp = this.#near("bandit", ({ level, fight }) => !fight && level >= minLevel && bandit(level).troops * 1.5 <= mine);
    const force = camp && this.#force(mine);
    return !!force && this.#try("army.send", { mode: "attack", target: { kind: "bandit", id: camp.id }, ...force });
  }

  /** Cử vừa đủ người để về trong chừng mười phút, chừa quân cho việc khác. Lúc sắp nghỉ thì gánh đầy. */
  #gather(amount = online(this.game.now + 10 * MINUTE) ? armyConfig.gatherPerHour / 6 : Infinity): boolean {
    const { res } = this.player;
    const least = (["food", "wood", "iron"] as const).reduce((a, b) => (res[b] < res[a] ? b : a));
    const node = this.#near("node", ({ by, resource }) => by === null && resource === (this.#wants("techniques") && res.silver < 1_500 ? "silver" : least));
    const force = node && this.#force(Math.min(Math.ceil((amount * 1.05) / troopSpecs.guard1.load), armySizePerLevel * this.player.buildings.main_hall));
    return !!force && this.#try("army.send", { mode: "gather", target: { kind: "node", id: node.id }, ...force });
  }

  /** Do thám trước, rồi đánh môn phái ẩn cư gần nhất mà mình chắc thắng. `bold`: dốc hết quân, ngang sức cũng đánh. */
  #raid(bold = false): boolean {
    const { player, game } = this;
    const mine = Math.min(total(player.troops), armySizePerLevel * player.buildings.main_hall);
    // Do thám thấy được quân số, nên ước theo đúng cấp của môn phái đó.
    const [low, high] = npcConfig.troopShare;
    const guess = (level: number) => armySizePerLevel * level * (low + ((high - low) * (level - 1)) / (npcConfig.maxLevel - 1)) * (1 + 0.03 * level);
    const victim = [...game.state.players.values()]
      .filter((other) => other.npc && other.shieldUntil <= game.now && other.buildings.main_hall >= player.buildings.main_hall * raid.tiers[1].ratio)
      .filter((other) => guess(other.buildings.main_hall) * (bold ? 0.8 : 1.15) <= mine)
      .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
    if (!victim) return false;
    const target = { kind: "stronghold" as const, id: victim.id };
    if ((this.#scouted.get(victim.id) ?? -HOUR) < game.now - HOUR && this.#try("scout.send", { target })) {
      this.#scouted.set(victim.id, game.now);
      return true;
    }
    const force = this.#force(mine);
    // Do thám đã thấy thế của người giữ nhà.
    const stance = COUNTER[victim.garrisonStance ?? "attack"];
    return !!force && this.#try("army.send", { mode: "attack", target, stance, ...force });
  }

  /** Chỉ cần thắng tỷ võ thì mang hai chục người tới nhà gần nhất có hiệp khách trấn giữ, với thế khắc lại. */
  #duel(): boolean {
    const { player, game } = this;
    const host = game.npcs
      .filter((other) => other.garrisonHero && other.shieldUntil <= game.now && other.buildings.main_hall <= 4)
      .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
    if (!host) return false;
    const target = { kind: "stronghold" as const, id: host.id };
    if ((this.#scouted.get(host.id) ?? -HOUR) < game.now - HOUR && this.#try("scout.send", { target })) {
      this.#scouted.set(host.id, game.now);
      return true;
    }
    const force = this.#force(20);
    return !!force && this.#try("army.send", { mode: "attack", target, stance: COUNTER[host.garrisonStance ?? "attack"], ...force });
  }

  /** Đặt đủ bẫy và tháp quanh nhà khi của cải dư dả. Đang cần cho nhiệm vụ thì vừa đủ tiền là đặt. */
  #fortify(wanted?: "trap"): boolean {
    const { player, game } = this;
    const { structures: placed, structureLimit } = game.playerView(player.id);
    return (wanted ? [wanted] : (["tower", "trap"] as const)).some((kind) => {
      if (placed.filter((entry) => entry.kind === kind).length >= structureLimit[kind]) return false;
      if (!wanted && (player.res.wood < structures[kind].cost.wood * 2 || player.res.iron < structures[kind].cost.iron * 2)) return false;
      const angle = game.random() * 2 * Math.PI;
      const at = { x: Math.round(player.x + 5 * Math.cos(angle)), y: Math.round(player.y + 5 * Math.sin(angle)) };
      return at.x >= 0 && at.y >= 0 && this.#try("structure.build", { kind, ...at });
    });
  }

  /** Đường Môn sắp nghỉ thì cho một đạo nấp ở bìa rừng gần nhà, tự về sau vài giờ. */
  #lurk(): boolean {
    if (maxArmies(this.player.buildings.main_hall) < 2 || online(this.game.now - this.#joined + 3 * MINUTE)) return false;
    return this.#hide();
  }

  #hide(): boolean {
    const { player, game } = this;
    if (player.sect !== "duong_mon" || game.armiesOf(player.id).some((entry) => entry.mode === "ambush" && entry.state !== "return")) return false;
    const force = this.#force(armySizePerLevel * player.buildings.main_hall);
    if (!force) return false;
    for (let i = 0; i < 40; i++) {
      const at = { x: player.x + game.randomInt(-12, 12), y: player.y + game.randomInt(-12, 12) };
      const ground = game.land.groundAt(at.x, at.y);
      if (ground === Ground.forest || ground === Ground.pass) return this.#try("army.send", { mode: "ambush", target: { kind: "cell", ...at }, ...force });
    }
    return false;
  }

  #hermit(): Player {
    const { x, y } = this.player;
    return this.game.npcs.toSorted((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!;
  }

  #scout(): boolean {
    const near = this.#hermit();
    return this.game.armiesOf(this.player.id).every((entry) => entry.mode !== "scout") && this.#try("scout.send", { target: { kind: "stronghold", id: near.id } });
  }

  #rally(): boolean {
    const camp = this.#near("bandit", ({ level, fight }) => !fight && bandit(level).troops * 1.5 <= total(this.player.troops));
    const force = camp && this.#force(armySizePerLevel * this.player.buildings.main_hall);
    return !!force && this.#try("rally.create", { target: { kind: "bandit", id: camp.id }, waitSec: 120, ...force });
  }

  #boss(): boolean {
    const { boss } = this.game.state.world.act;
    const force = boss && boss.endsAt - this.game.now > 5 * MINUTE && this.#force(armySizePerLevel * this.player.buildings.main_hall);
    return !!force && this.#try("army.send", { mode: "attack", target: { kind: "boss", id: boss.id }, ...force });
  }

  #escort(): boolean {
    const post = this.#near("post", () => true)!;
    const force = this.#force(armySizePerLevel * this.player.buildings.main_hall);
    return !!force && [2, 1, 0].some((tier) => this.#try("escort.send", { tier, post: post.id, ...force }));
  }

  // ───────────── Hoạt động ─────────────

  #arena(): boolean {
    const { game, player } = this;
    if (player.act.arena.attempts <= 0) return false;
    let list: { id: string }[] = [];
    try {
      ({ list } = game.execute(player.id, "arena.opponents", {}));
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
    }
    const heroes = (Object.keys(player.heroes) as HeroId[]).sort((a, b) => player.heroes[b]!.level - player.heroes[a]!.level).slice(0, arena.rounds);
    const stances = Array.from({ length: arena.rounds }, () => STANCES[Math.floor(game.random() * STANCES.length)]!);
    return list.length > 0 && this.#try("arena.fight", { opponent: list[Math.floor(game.random() * list.length)]!.id, heroes, stances });
  }

  /** Đánh ải kế tiếp. Chỉ thử khi tính nhẩm thấy thắng được, như người chơi nhìn lực chiến hai bên. */
  #campaign(): boolean {
    const { game, player } = this;
    const { stars, sweeps } = player.act.campaign;
    const force = this.#virtual();
    if (force.heroes.length === 0) return false;
    const stage = STAGES[stars.length];
    if (stage && player.buildings.main_hall >= stage.minMainHall) {
      const result = game.simulate(game.sideOf(player.id, force.heroes, force.troops), game.enemySide("", stage.enemy));
      if (result.won && total(result.left) / total(force.troops) > campaignStars[1] && this.#try("campaign.fight", { stage: stars.length, ...force })) return true;
    }
    return sweeps > campaign.sweepsPerDay - 5 && stars.lastIndexOf(3) >= 0 && this.#try("campaign.sweep", { stage: stars.lastIndexOf(3) });
  }

  #dungeon(): boolean {
    const { run } = this.player.act.dungeon;
    if (run?.offers) return this.#try("dungeon.choose", { index: 0 });
    if (run) return this.#try("dungeon.fight", {});
    const force = this.#virtual();
    return force.heroes.length > 0 && this.#try("dungeon.start", force);
  }

  #open(): { id: string; objective: Objective }[] {
    const { act } = this.player;
    const chapter = CHAPTERS[act.chapter];
    return act.main.flatMap(({ id, progress, goal, claimed }) => {
      const quest = claimed || progress >= goal ? undefined : chapter?.quests.find((def) => def.id === id);
      return quest ? [{ id, objective: quest.objective }] : [];
    });
  }

  #wants(what: Objective["what"]): boolean {
    return this.#open().some(({ objective }) => objective.what === what);
  }

  #quests(): boolean {
    return this.#open().some(({ objective }) => {
      switch (objective.what) {
        case "bandit":
          return this.#bandit(objective.minLevel);
        case "encounter":
          return this.#bandit();
        case "heal":
          return total(this.player.wounded) + total(this.player.healing?.troops ?? {}) === 0 && this.#bandit(2);
        case "gather":
          return this.#gather(objective.kind === "count" ? objective.count : undefined);
        case "scout":
          return this.#scout();
        case "aid":
          return this.#try("guild.aid", { player: this.#hermit().id });
        case "ambush":
          return this.#hide();
        case "trap":
          return this.#fortify("trap");
        case "duel":
          return this.#duel();
        case "raid":
          // Việc của Minh Giáo ở hồi 2: cướp được một môn phái cấp 2 thì chừng hai trăm quân là đủ.
          return this.#raid(this.player.act.chapter === 1);
        case "fragment":
        case "techniques":
        case "foreign_techniques":
          return this.#raid();
        case "arena":
          return this.#arena();
        case "campaign":
          return this.#campaign();
        case "dungeon_floor":
          return this.#dungeon();
        case "escort":
          return this.#escort();
        case "rally":
          return this.#rally();
        case "boss":
          return this.#boss();
        case "guild":
          return [...this.game.state.guilds.values()].some((guild) => this.#try("guild.join", { guild: guild.id })) || this.#try("guild.create", this.#as.guild ?? { name: `Hội ${this.player.id}`, tag: `H${this.game.state.guilds.size}X`.slice(0, 4) });
        default:
          return false;
      }
    });
  }

  /** Nhiệm vụ không còn việc nào làm ngay được thì làm việc thường ngày. */
  #routine(): boolean {
    const { game } = this;
    // Mấy hồi đầu mà còn một trận cướp thì giữ quân ở nhà cho đủ sức đánh, không cho đi vác đồ.
    if (this.player.act.chapter <= 2 && this.#wants("raid")) return this.#dungeon() || this.#arena() || this.#campaign();
    return this.#lurk() || this.#fortify() || this.#boss() || this.#dungeon() || this.#arena() || this.#campaign() || this.#escort() || (game.random() < 0.5 ? this.#raid() : this.#bandit()) || this.#gather() || this.#bandit();
  }
}
