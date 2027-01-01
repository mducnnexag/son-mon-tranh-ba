/**
 * Người chơi giả để thử tải: mỗi bot đăng ký, nối vào và chơi như người thật.
 *
 *   RELAX_LIMITS=1 node apps/server/src/main.ts
 *   node tools/bots.ts --url http://127.0.0.1:3000 --count 100 --minutes 1
 *
 * Muốn thử với thế giới đã phát triển thì thêm `--accounts bots.json`: lần đầu lưu phiên đăng nhập của các bot
 * vào đó, lần sau dùng lại đúng các bot ấy.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  army,
  buildCost,
  BUILDINGS,
  economy,
  guild as guildConfig,
  HEROES,
  heroes as heroSpecs,
  recruit,
  RESOURCES,
  sectRules,
  SECTS,
  STANCES,
  structures,
  troops as troopSpecs,
  unlocks,
  world,
  type BuildingId,
  type HeroId,
  type Resources,
  type StructureId,
  type Troops,
} from "@smtb/config";
import {
  PROTOCOL_VERSION,
  type ArmyView,
  type CommandArgs,
  type CommandErrorCode,
  type CommandName,
  type GuildSummary,
  type GuildView,
  type MapObject,
  type PlayerView,
  type ServerMessage,
  type StrongholdView,
  type Target,
} from "@smtb/protocol";
import { generateTerrain, Ground, type Terrain } from "@smtb/sim/shared";
import { WebSocket } from "ws";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://127.0.0.1:3000" },
    count: { type: "string", default: "100" },
    minutes: { type: "string", default: "1" },
    invite: { type: "string", default: "" },
    accounts: { type: "string", default: "" },
    /** Nghỉ trung bình giữa hai lệnh, mili giây. */
    pace: { type: "string", default: "2000" },
  },
});
const base = new URL(values.url);
const COUNT = Number(values.count);
const DURATION_MS = Number(values.minutes) * 60_000;
const PACE_MS = Number(values.pace);

/** Phản hồi lệnh và nhịp mô phỏng phải nằm trong các ngưỡng ở mục 3 của spec. */
const LIMITS = { commandP95Ms: 200, tickP99Ms: 50, kbPerSecond: 5 };

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
const chance = (share: number) => Math.random() < share;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

const latencies: number[] = [];
const commandCounts = new Map<string, number>();
const errors = new Map<string, number>();
const closes = new Map<number, number>();
const sizes = new Map<string, number>();
const bump = <K>(map: Map<K, number>, key: K, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

/** Mọi bot chung một thế giới nên chỉ dựng địa hình một lần. */
let terrain: Terrain | null = null;

class CommandFailed extends Error {
  readonly code: CommandErrorCode;
  constructor(code: CommandErrorCode) {
    super(code);
    this.code = code;
  }
}

class Bot {
  me!: PlayerView;
  readonly objects = new Map<string, MapObject>();
  readonly armies = new Map<string, ArmyView>();
  readonly strongholds = new Map<string, StrongholdView>();
  readonly guilds = new Map<string, GuildSummary>();
  guild: GuildView | null = null;
  #socket!: WebSocket;
  #mapSize = 0;
  #clockOffset = 0;
  #nextId = 1;
  #waiting = new Map<string, { done: (value: unknown) => void; fail: (error: Error) => void; at: number }>();
  #bytesAtStart = 0;
  /** Số byte đã nhận sau khi giải nén, để so với số byte thật trên đường truyền. */
  textBytes = 0;

  /** Byte thật trên đường truyền kể từ `startCounting`. */
  get wireBytes(): number {
    return this.#rawBytes() - this.#bytesAtStart;
  }
  startCounting(): void {
    this.#bytesAtStart = this.#rawBytes();
    this.textBytes = 0;
  }
  #rawBytes(): number {
    return (this.#socket as unknown as { _socket?: { bytesRead: number } })._socket?.bytesRead ?? this.#bytesAtStart;
  }

  async register(index: number): Promise<string> {
    const name = `Bot ${index} ${Math.random().toString(36).slice(2, 6)}`;
    const response = await fetch(new URL("/api/register", base), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ invite: values.invite, name, sect: SECTS[index % SECTS.length] }),
    });
    if (!response.ok) throw new Error(`đăng ký ${name}: ${response.status} ${await response.text()}`);
    return response.headers.get("set-cookie")!.split(";")[0]!;
  }

  async join(cookie: string): Promise<void> {
    const url = new URL("/ws", base);
    url.protocol = base.protocol === "https:" ? "wss:" : "ws:";
    this.#socket = new WebSocket(url, { headers: { cookie } });
    this.#socket.on("close", (code) => {
      bump(closes, code);
      for (const { fail } of this.#waiting.values()) fail(new Error("đứt kết nối"));
      this.#waiting.clear();
    });
    await new Promise((done, fail) => this.#socket.once("open", done).once("error", fail));
    await new Promise<void>((done) => {
      this.#socket.on("message", (data) => {
        const raw = data.toString();
        const message = JSON.parse(raw) as ServerMessage;
        this.textBytes += raw.length;
        bump(sizes, message.t, raw.length);
        this.#apply(message);
        if (message.t === "welcome") done();
      });
      this.#post({ t: "hello", d: { v: PROTOCOL_VERSION } });
    });
    this.#look(this.me.x, this.me.y);
  }

  leave(): void {
    this.#socket.removeAllListeners("close");
    this.#socket.close();
  }

  #apply(message: ServerMessage): void {
    switch (message.t) {
      case "welcome":
        this.me = message.d.me;
        this.#mapSize = message.d.world.mapSize;
        this.#clockOffset = message.d.clock.worldMs - performance.now();
        for (const s of message.d.strongholds) this.strongholds.set(s.id, s);
        for (const g of message.d.guilds) this.guilds.set(g.id, g);
        this.guild = message.d.guild;
        terrain ??= generateTerrain(message.d.world.seed, message.d.world.mapSize);
        break;
      case "me":
        Object.assign(this.me, message.d);
        break;
      case "strongholds":
        for (const s of message.d.set ?? []) this.strongholds.set(s.id, s);
        for (const id of message.d.gone ?? []) this.strongholds.delete(id);
        break;
      case "guilds":
        for (const g of message.d.set ?? []) this.guilds.set(g.id, g);
        for (const id of message.d.gone ?? []) this.guilds.delete(id);
        break;
      case "guild":
        this.guild = message.d;
        break;
      case "see":
        for (const o of message.d.objects ?? []) this.objects.set(o.id, o);
        for (const a of message.d.armies ?? []) this.armies.set(a.id, a);
        for (const id of message.d.gone ?? []) {
          this.objects.delete(id);
          this.armies.delete(id);
        }
        break;
      case "ok":
      case "fail": {
        const waiting = this.#waiting.get(message.id);
        if (!waiting) break;
        this.#waiting.delete(message.id);
        latencies.push(performance.now() - waiting.at);
        if (message.t === "ok") waiting.done(message.d);
        else waiting.fail(new CommandFailed(message.d.code));
        break;
      }
    }
  }

  #post(message: object): void {
    if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }

  async #command<K extends CommandName>(t: K, d: CommandArgs[K]): Promise<void> {
    const id = `b${this.#nextId++}`;
    bump(commandCounts, t);
    await new Promise((done, fail) => {
      this.#waiting.set(id, { done, fail, at: performance.now() });
      this.#post({ t, id, d });
    });
  }

  #look(x: number, y: number): void {
    const clamp = (v: number) => Math.max(0, Math.min(this.#mapSize - 1, Math.round(v)));
    this.#post({ t: "view.set", d: { x0: clamp(x - 12), y0: clamp(y - 20), x1: clamp(x + 12), y1: clamp(y + 20) } });
  }

  get #now(): number {
    return performance.now() + this.#clockOffset;
  }

  async play(until: number): Promise<void> {
    // Lệch nhau để không phải ai cũng ra lệnh cùng lúc.
    await sleep(Math.random() * PACE_MS);
    while (performance.now() < until && this.#socket.readyState === WebSocket.OPEN) {
      try {
        await this.#act();
      } catch (error) {
        if (error instanceof CommandFailed) bump(errors, error.code);
        else throw error;
      }
      await sleep(PACE_MS * (0.5 + Math.random()));
    }
  }

  /** Việc đầu tiên làm được thì làm, như người chơi lướt qua các nút đang sáng. */
  async #act(): Promise<void> {
    if (chance(0.25)) return this.#pan();
    if (chance(0.05)) return this.#command("chat.send", { channel: "world", text: pick(["Chào cả nhà", "Ai lập bang không?", "Mỏ phía bắc còn trống", "Đừng cướp ta nữa!"])! });
    if (chance(0.05)) return this.#command("ranking.get", { board: pick(["power", "raids", "bandits", "guilds"] as const)! });
    const claimable = this.me.quests?.main?.find((q) => q.progress >= q.goal && !q.claimed);
    if (claimable) return this.#command("quest.claim", { quest: claimable.id });
    if (this.me.quests?.chapterClaimable) return this.#command("chapter.claim", {});
    const almost = this.me.builds.find((q) => q.end - this.#now < economy.freeFinishSec * 1_000);
    if (almost) return this.#command("build.finish", { queue: almost.id });
    if (!this.me.tracking) return this.#command("technique.track", { technique: pick(["tinh_tam_cong", "han_tung_quyet", "huyet_diem_cong"] as const)! });
    const social = chance(0.3) && this.#social();
    if (social) return social;
    const special = chance(0.4) && this.#special();
    if (special) return special;
    const march = this.#march();
    if (march) return this.#command("army.send", march);
    const building = this.#affordableBuilding();
    if (building) return this.#command("build.start", { building });
    if (!this.me.training && this.#affords(scale(troopSpecs.siege1.cost, 20))) {
      const kinds = ["guard1", "swift1", "ranged1", ...(this.me.buildings.training >= unlocks.siege ? (["siege1"] as const) : [])] as const;
      return this.#command("train.start", { troop: pick(kinds)!, count: 20 });
    }
    if (chance(0.1)) return this.#command("garrison.set", { hero: this.me.garrisonHero, stance: pick(STANCES)! });
    const wounded = Object.values(this.me.wounded).reduce((sum, n) => sum + n, 0);
    if (!this.me.healing && wounded > 0 && this.#affords(scale(troopSpecs.guard2.cost, wounded * army.healShare))) {
      return this.#command("heal.start", { troops: this.me.wounded });
    }
    return this.#pan();
  }

  /** Nhìn quanh nhà, thỉnh thoảng đi xem nơi khác. */
  async #pan(): Promise<void> {
    if (chance(0.3)) this.#look(Math.random() * this.#mapSize, Math.random() * this.#mapSize);
    else this.#look(this.me.x + (Math.random() - 0.5) * 30, this.me.y + (Math.random() - 0.5) * 30);
  }

  #affords(cost: Resources): boolean {
    return RESOURCES.every((key) => this.me.res[key] >= cost[key]);
  }

  #affordableBuilding(): BuildingId | undefined {
    const { buildings, builds } = this.me;
    if (builds.length >= economy.buildQueues) return undefined;
    return pick(
      BUILDINGS.filter((id) => {
        const level = buildings[id] + 1;
        return (id === "main_hall" || level <= buildings.main_hall) && !builds.some((q) => q.building === id) && this.#affords(buildCost(id, level));
      }),
    );
  }

  /** Vào bang, giúp bang, mời hiệp khách phái khác. */
  #social(): Promise<void> | null {
    const { me, guild } = this;
    const mainHall = me.buildings.main_hall;
    if (!guild) {
      const open = pick([...this.guilds.values()].filter((g) => g.members < guildConfig.maxMembers));
      if (open && chance(0.9)) return this.#command("guild.join", { guild: open.id });
      if (mainHall < unlocks.guild || me.res.silver < guildConfig.createCost) return null;
      const tag = Math.random().toString(36).slice(2, 6).toUpperCase();
      return this.#command("guild.create", { name: `Bang ${tag}`, tag });
    }
    if (me.sect === "nga_mi" && me.aidReadyAt < this.#now) {
      const hurt = pick(guild.roster.filter((m) => m.id !== me.id && m.wounded > 0));
      if (hurt) return this.#command("guild.aid", { player: hurt.id });
    }
    if (guild.helps.some((h) => !h.mine && !h.helped)) return this.#command("guild.help", {});
    const hero = pick(HEROES.filter((id) => heroSpecs[id].sect !== me.sect && !me.heroes.some((h) => h.id === id) && recruit.cost[heroSpecs[id].rank] <= (me.items.token ?? 0)));
    return hero && mainHall >= recruit.minMainHall ? this.#command("hero.recruit", { hero }) : null;
  }

  /** Nghề riêng của phái: đặt bẫy, dựng tháp, nấp trong rừng. */
  #special(): Promise<void> | null {
    const { me } = this;
    const around = (reach: number) => ({ x: Math.round(me.x + (Math.random() - 0.5) * 2 * reach), y: Math.round(me.y + (Math.random() - 0.5) * 2 * reach) });
    const ground = ({ x, y }: { x: number; y: number }) => (x >= 0 && y >= 0 && x < this.#mapSize && y < this.#mapSize ? terrain!.ground[y * this.#mapSize + x] : undefined);
    const free = (["tower", "trap"] satisfies StructureId[]).find((kind) => me.structures.filter((s) => s.kind === kind).length < me.structureLimit[kind] && this.#affords(structures[kind].cost));
    if (free) {
      const cell = Array.from({ length: 10 }, () => around(10)).find((c) => distance(c, me) > structures.clear && ground(c) === Ground.plain);
      if (cell) return this.#command("structure.build", { kind: free, ...cell });
    }
    if (me.sect !== "duong_mon") return null;
    const force = this.#force();
    const cell = force && Array.from({ length: 30 }, () => around(12)).find((c) => distance(c, me) > sectRules.duong_mon.ambushRadius && ground(c) === Ground.forest);
    return force && cell ? this.#command("army.send", { ...force, target: { kind: "cell", ...cell }, mode: "ambush" }) : null;
  }

  /** Một đạo đầy đủ rảnh tay, `null` nếu chưa đi được. */
  #force(): { heroes: HeroId[]; troops: Troops; stance?: CommandArgs["army.send"]["stance"] } | null {
    const { me } = this;
    const idle = me.heroes.filter((h) => h.armyId === null);
    const out = [...this.armies.values()].filter((a) => a.owner === me.id && a.mode !== "scout").length;
    // Đang bị vây thì không ra khỏi sơn môn được.
    if (!idle[0] || out >= me.maxArmies || this.strongholds.get(me.id)?.underAttack) return null;
    const troops: Troops = {};
    let room = me.armySize;
    for (const [troop, count] of Object.entries(me.troops) as [keyof Troops, number][]) {
      // Mỗi loại một phần, để đạo nào cũng có vài loại quân.
      troops[troop] = Math.min(room, count, Math.ceil(me.armySize / 3));
      room -= troops[troop]!;
    }
    if (me.armySize - room < 50) return null;
    // Đủ người thì thêm phó tướng. Thỉnh thoảng đổi thế tỷ võ hoặc từ chối.
    const heroes = idle.slice(0, idle.length > me.maxArmies - out ? 2 : 1).map((h) => h.id);
    return { heroes, troops, ...(chance(0.5) && { stance: pick([...STANCES, null]) ?? null }) };
  }

  /** Chọn một việc xuất quân: thu thập, đánh sơn tặc, phá tháp hoặc cướp. */
  #march(): CommandArgs["army.send"] | null {
    const { me } = this;
    const force = this.#force();
    if (!force) return null;
    const near = (range: number) => [...this.objects.values()].filter((o) => distance(o, me) < range).sort((a, b) => distance(a, me) - distance(b, me));
    const send = (target: Target, mode: "attack" | "gather") => ({ ...force, target, mode });
    const roll = Math.random();
    if (roll < 0.35) {
      const node = pick(near(30).filter((o) => o.kind === "node" && o.by === null).slice(0, 4));
      if (node) return send({ kind: "node", id: node.id }, "gather");
    }
    if (roll < 0.75) {
      const bandit = pick(near(30).filter((o) => o.kind === "bandit" && o.level <= 2).slice(0, 4));
      if (bandit) return send({ kind: "bandit", id: bandit.id }, "attack");
    }
    const tower = roll < 0.85 && near(30).find((o) => o.kind === "tower" && o.owner !== me.id && (!o.guild || o.guild !== this.guild?.tag));
    if (tower) return send({ kind: "structure", id: tower.id }, "attack");
    const victims = [...this.strongholds.values()].filter((s) => s.id !== me.id && s.shieldUntil < this.#now && (!s.guild || s.guild !== this.guild?.tag) && distance(s, me) < 60);
    const victim = victims.sort((a, b) => distance(a, me) - distance(b, me))[0];
    return victim ? send({ kind: "stronghold", id: victim.id }, "attack") : null;
  }
}

const scale = (cost: Resources, by: number): Resources => Object.fromEntries(RESOURCES.map((key) => [key, cost[key] * by])) as Resources;

const percentile = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
type Health = { worldMs: number; online: number; tickMs: { p50: number; p99: number; max: number } };
const health = async () => (await (await fetch(new URL("/healthz", base))).json()) as Health;

console.log(`${COUNT} bot vào ${base.origin}, chơi ${values.minutes} phút, quân đi ${army.baseSpeed} ô/giây, nhịp ${world.tickMs} ms`);
const bots: Bot[] = [];
const cookies: string[] = values.accounts && existsSync(values.accounts) ? (JSON.parse(readFileSync(values.accounts, "utf8")) as string[]) : [];
const joinStartedAt = performance.now();
// Mỗi đợt 10 bot, như người chơi vào dồn dập lúc mở máy chủ.
for (let i = 0; i < COUNT; i += 10) {
  const group = Array.from({ length: Math.min(10, COUNT - i) }, () => new Bot());
  await Promise.all(group.map(async (bot, j) => bot.join((cookies[i + j] ??= await bot.register(i + j)))));
  bots.push(...group);
}
if (values.accounts) writeFileSync(values.accounts, JSON.stringify(cookies));
console.log(`đã vào đủ sau ${((performance.now() - joinStartedAt) / 1000).toFixed(1)} giây`);
await sleep(1_500);

sizes.clear();
for (const bot of bots) bot.startCounting();
const startedAt = performance.now();
let mostArmies = 0;
let mostFights = 0;
let mostHidden = 0;
const watcher = setInterval(() => {
  const all = new Map(bots.flatMap((bot) => [...bot.armies]));
  mostArmies = Math.max(mostArmies, all.size);
  mostFights = Math.max(mostFights, [...all.values()].filter((a) => a.state === "fight").length);
  const traps = new Set(bots.flatMap((bot) => [...bot.objects.values()].filter((o) => o.kind === "trap").map((o) => o.id)));
  mostHidden = Math.max(mostHidden, traps.size + [...all.values()].filter((a) => a.hidden).length);
}, 1_000);
await Promise.all(bots.map((bot) => bot.play(startedAt + DURATION_MS)));
clearInterval(watcher);
const seconds = (performance.now() - startedAt) / 1000;
const { tickMs, online } = await health();

const sorted = latencies.toSorted((a, b) => a - b);
const perBot = (bytes: number) => bytes / 1024 / seconds / bots.length;
const wire = perBot(bots.reduce((sum, bot) => sum + bot.wireBytes, 0));
const text = perBot(bots.reduce((sum, bot) => sum + bot.textBytes, 0));
const ms = (n: number) => `${n.toFixed(1)} ms`;
const list = (map: Map<unknown, number>) => [...map].sort((a, b) => b[1] - a[1]).map(([key, n]) => `${key} ${n}`).join(", ") || "không";
const p95 = percentile(sorted, 0.95);

console.log(`
Lệnh          ${latencies.length} (${(latencies.length / seconds).toFixed(1)}/giây): ${list(commandCounts)}
Độ trễ lệnh   p50 ${ms(percentile(sorted, 0.5))}, p95 ${ms(p95)}, p99 ${ms(percentile(sorted, 0.99))}, lâu nhất ${ms(sorted.at(-1) ?? 0)}
Nhịp máy chủ  p50 ${ms(tickMs.p50)}, p99 ${ms(tickMs.p99)}, lâu nhất ${ms(tickMs.max)}
Băng thông    ${wire.toFixed(2)} KB/giây mỗi người trên đường truyền (${text.toFixed(2)} KB/giây sau giải nén)
  theo loại   ${[...sizes].sort((a, b) => b[1] - a[1]).map(([t, bytes]) => `${t} ${perBot(bytes).toFixed(2)}`).join(", ")}
Đông nhất     ${mostArmies} đạo, ${mostFights} đạo đang đánh, ${mostHidden} bẫy và đạo đang nấp, ${online} người còn nối
Lỗi lệnh      ${list(errors)}
Đứt kết nối   ${list(closes)}`);

const failures = [
  p95 > LIMITS.commandP95Ms && `95% lệnh phải dưới ${LIMITS.commandP95Ms} ms`,
  tickMs.p99 > LIMITS.tickP99Ms && `99% nhịp phải dưới ${LIMITS.tickP99Ms} ms`,
  wire > LIMITS.kbPerSecond && `băng thông phải dưới ${LIMITS.kbPerSecond} KB/giây`,
  closes.size > 0 && "không được đứt kết nối nào",
  errors.has("unknown") && "có lệnh gặp lỗi không rõ",
].filter(Boolean);
console.log(failures.length ? `\nKHÔNG ĐẠT: ${failures.join("; ")}` : "\nĐẠT các ngưỡng ở mục 3 của spec");
for (const bot of bots) bot.leave();
process.exitCode = failures.length ? 1 : 0;
