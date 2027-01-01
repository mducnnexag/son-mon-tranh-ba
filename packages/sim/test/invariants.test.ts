/** Chuỗi lệnh ngẫu nhiên: những điều phải luôn đúng dù người chơi làm gì. */
import { BUILDINGS, convoy as convoyConfig, HEROES, type HeroId, ITEMS, maxArmies, type SectId, SLOTS, STANCES, TECHNIQUES, TROOPS, type Troops } from "@smtb/config";
import type { PlayerView, Target } from "@smtb/protocol";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { GameError, type GameEvent, type GameState } from "../src/contract.ts";
import { sendConvoy } from "../src/convoys.ts";
import { Game } from "../src/game.ts";
import { terrainOf } from "../src/land.ts";
import { limitOf, structuresOf } from "../src/structures.ts";
import { Ground } from "../src/terrain.ts";
import { addBandit, addNode, count, fakeActivities, HOUR, join, SEED, setup, SIZE } from "./helpers.ts";

const PLAYERS = ["a", "b", "c", "d"];
/** Những phái có lệnh riêng. */
const SECT_OF: readonly SectId[] = ["mac_gia", "nga_mi", "duong_mon", "cai_bang"];

/** Việc nào hay tạo ra giao chiến thì được chọn nhiều hơn. */
const ACTIONS = [
  ...["build", "buildCancel", "buildFinish", "train", "trainCancel", "heal", "garrison", "relocate", "item", "track", "learn", "equip"],
  ...["send", "send", "send", "send", "send", "send", "send", "redirect", "redirect", "recall", "recall", "scout"],
  ...["guildCreate", "guildJoin", "guildJoin", "guildLeave", "guildKick", "help", "rally", "rally", "rallyJoin", "rallyJoin", "rallyCancel"],
  ...["escort", "npcArmy", "chase", "chase", "wait", "wait"],
  ...["lurk", "lurk", "lurk", "trap", "trap", "tower", "unbuild", "demolish", "demolish", "aid", "aid", "recruit", "recruit"],
  ...["convoy", "convoy", "hunt", "hunt"],
] as const;
type Action = (typeof ACTIONS)[number];

/** Một bước: một người làm một việc với các số chọn ngẫu nhiên, rồi thế giới chạy thêm một lúc. */
const step = fc.record({
  action: fc.constantFrom(...ACTIONS),
  who: fc.nat(PLAYERS.length - 1),
  a: fc.nat(1_000),
  b: fc.nat(1_000),
  c: fc.nat(1_000),
  pause: fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, { weight: 3, arbitrary: fc.nat(20_000) }, { weight: 1, arbitrary: fc.nat(300_000) }),
});
type Step = { action: Action; who: number; a: number; b: number; c: number; pause: number };

function build(events: GameEvent[]): Game {
  const { game } = setup();
  // Một dải rừng ở giữa bốn nhà, để có chỗ nấp.
  const { ground } = terrainOf(SEED, SIZE);
  for (let y = 19; y <= 21; y++) for (let x = 12; x <= 28; x++) ground[y * SIZE + x] = Ground.forest;
  const spots = [[14, 14], [26, 14], [14, 26], [26, 26]] as const;
  PLAYERS.forEach((id, i) => {
    const player = join(game, id, SECT_OF[i]!, spots[i]![0], spots[i]![1], {
      level: 8,
      troops: { guard1: 300, swift1: 300, ranged1: 300, guard2: 50, siege1: 100 },
      res: { food: 50_000, wood: 50_000, iron: 50_000, silver: 20_000 },
    });
    player.items = { speed_5m: 5, speed_1h: 5, xp_small: 5, res_pack: 2, shield_8h: 1, relocate: 1, fragment_any: 4, token: 50 };
    player.fragments = { lien_phong_kiem: 3, da_hanh_bo: 3, huyet_diem_cong: 3 };
    player.wounded = { guard1: 40 };
  });
  game.execute("a", "guild.create", { name: "Liên Minh Núi", tag: "LMN" });
  game.execute("b", "guild.join", { guild: [...game.state.guilds.keys()][0]! });
  join(game, "npc1", "hoa_son", 40, 20, { level: 2, npc: true, troops: { swift1: 120 }, res: { food: 20_000, silver: 3_000 } });
  for (const [x, y] of [[20, 8], [20, 20], [8, 20], [33, 20]] as const) addNode(game, x, y, 2_000, "silver");
  for (const [x, y] of [[20, 32], [32, 32], [32, 8]] as const) addBandit(game, x, y, 2);
  game.addObject({ id: "post", kind: "post", x: 30, y: 40 });
  game.spawnBoss({ level: 1, hp: 3_000, endsAt: HOUR, near: { x: 40, y: 34 } });
  // Bẫy và tháp dựng sẵn trên đường đi lại giữa bốn nhà.
  for (const [kind, x, y] of [["trap", 14, 19], ["trap", 20, 24], ["tower", 18, 17]] as const) game.execute("a", "structure.build", { kind, x, y });
  for (const structure of game.structures.values()) structure.readyAt = 0;
  // Dựng lại để ghi sự kiện từ đây, bỏ phần chuẩn bị.
  return new Game(game.snapshot(), { activities: fakeActivities(events) });
}

const at = <T>(list: readonly T[], i: number): T | undefined => list[i % Math.max(1, list.length)];

/** Lệnh riêng của phái nào thì phần lớn giao cho người phái đó. */
const EXPERTS: Partial<Record<Action, string>> = { lurk: "c", trap: "a", tower: "a", unbuild: "a", aid: "b", convoy: "c" };

function perform(game: Game, { action, who, a, b, c }: Step): void {
  const id = (c % 5 > 0 && EXPERTS[action]) || PLAYERS[who]!;
  const player = game.player(id);
  const heroes = Object.keys(player.heroes) as HeroId[];
  const hero = at(heroes, a)!;
  const leaders = c % 3 === 0 ? [hero, at(heroes, a + 1)!] : [hero];
  // Lấy từ quân đang có ở nhà, đôi khi nhiều hơn số đó để lệnh bị từ chối.
  const [first, second] = [b, b + 1].map((i) => at(TROOPS.filter((troop) => player.troops[troop]), i) ?? "guard1");
  const troops: Troops = { [second!]: c % 40, [first!]: 1 + Math.floor((player.troops[first!] ?? 0) * ((a % 11) / 10)) };
  const armies = [...game.state.armies.values()];
  const objects = [...game.state.objects.values()].filter((object) => object.kind !== "post");
  const mine = at(armies.filter((army) => army.owner === id), a)?.id ?? "x";
  const foe = at(armies.filter((army) => army.owner !== id && army.mode !== "scout"), b);
  const object = at(objects, b);
  const host = at([...PLAYERS, "npc1"], a)!;
  const house: Target = { kind: "stronghold", id: host };
  const target = at<Target>([house, house, ...(object ? [{ kind: object.kind === "trap" || object.kind === "tower" ? ("structure" as const) : object.kind, id: object.id }] : []), { kind: "cell", x: 5 + (a % 50), y: 5 + (b % 50) }], c)!;
  const mode = target.kind === "node" ? "gather" : target.kind === "stronghold" && game.allies(id, target.id) ? "reinforce" : "attack";
  const guild = [...game.state.guilds.keys()][0] ?? "x";
  const rally = at([...game.state.rallies.keys()], b) ?? "x";
  const queue = player.builds[0]?.id ?? "x";
  const stance = at([undefined, null, ...STANCES], a + c);
  const around = { x: player.x - 6 + (a % 13), y: player.y - 6 + (b % 13) };
  switch (action) {
    case "build": return void game.execute(id, "build.start", { building: at(BUILDINGS, a)! });
    case "buildCancel": return void game.execute(id, "build.cancel", { queue });
    case "buildFinish": return void game.execute(id, "build.finish", { queue });
    case "train": return void game.execute(id, "train.start", { troop: at(TROOPS, a)!, count: 1 + (b % 200) });
    case "trainCancel": return void game.execute(id, "train.cancel", {});
    case "heal": return void game.execute(id, "heal.start", { troops: { [at(TROOPS, a)!]: 1 + (b % 50) } });
    case "garrison": return void game.execute(id, "garrison.set", { hero: c % 4 === 0 ? null : hero, stance });
    case "relocate": return void game.execute(id, "relocate", { x: 5 + (a % 50), y: 5 + (b % 50) });
    case "item": return void game.execute(id, "item.use", {
      item: at(ITEMS, a)!,
      count: 1 + (b % 2),
      on: at([{ kind: "build", queue }, { kind: "train" }, { kind: "heal" }, { kind: "hero", hero }] as const, c)!,
    });
    case "track": return void game.execute(id, "technique.track", { technique: at(TECHNIQUES, a)! });
    case "learn": return void game.execute(id, "technique.learn", { technique: at(TECHNIQUES, a)! });
    case "equip": return void game.execute(id, "technique.equip", { hero, slot: at(SLOTS, b)!, technique: c % 5 === 0 ? null : at(TECHNIQUES, c)! });
    case "send": return void game.execute(id, "army.send", { heroes: leaders, troops, target, mode, stance });
    case "chase": return void game.execute(id, "army.send", { heroes: leaders, troops, target: { kind: "army", id: foe?.id ?? "x" }, mode: "attack" });
    case "redirect": return void game.execute(id, "army.redirect", { army: mine, target: foe && c % 2 === 0 ? { kind: "army", id: foe.id } : target, mode });
    case "recall": return void game.execute(id, "army.recall", { army: mine });
    case "scout": return void game.execute(id, "scout.send", { target });
    case "guildCreate": return void game.execute(id, "guild.create", { name: `Bang ${id} ${a}`, tag: `${id}${a % 90}` });
    case "guildJoin": return void game.execute(id, "guild.join", { guild });
    case "guildLeave": return void game.execute(id, "guild.leave", {});
    case "guildKick": return void game.execute(id, "guild.kick", { player: host });
    case "help": return void game.execute(id, "guild.help", {});
    case "rally": return void game.execute(id, "rally.create", { target, heroes: leaders, troops, waitSec: 120, stance });
    case "rallyJoin": return void game.execute(id, "rally.join", { rally, heroes: leaders, troops });
    case "rallyCancel": return void game.execute(id, "rally.cancel", { rally });
    case "escort": return void game.launchEscort({ player: id, tier: a % 3, silver: 300, post: "post", heroes: leaders, troops, speed: 1 });
    case "npcArmy": return void game.launchNpcArmy({ from: { x: 30, y: 20 }, target, troops: { guard1: 1 + b }, heroLevel: 3, ...(c % 2 === 0 && { tag: "wave" }) });
    case "lurk": {
      const spot: Target = { kind: "cell", x: 12 + (a % 17), y: 18 + (b % 5) };
      if (c % 3 === 0) return void game.execute(id, "army.redirect", { army: mine, target: spot, mode: "ambush" });
      return void game.execute(id, "army.send", { heroes: leaders, troops, target: spot, mode: "ambush" });
    }
    case "trap": return void game.execute(id, "structure.build", { kind: "trap", ...around });
    case "tower": return void game.execute(id, "structure.build", { kind: "tower", ...around });
    case "unbuild": return void game.execute(id, "structure.remove", { structure: at([...game.structures.keys()], a) ?? "x" });
    case "demolish": {
      const tower = [...game.structures.values()].find((structure) => structure.kind === "tower")?.id ?? "x";
      return void game.execute(id, "army.send", { heroes: leaders, troops, target: { kind: "structure", id: tower }, mode: "attack" });
    }
    case "aid": return void game.execute(id, "guild.aid", { player: host });
    case "convoy": {
      // Cho đoàn chở của lên đường ngay, khỏi chờ tới giờ hẹn.
      const lurking = at(armies.filter((army) => army.state === "ambush" && army.owner === id), a);
      if (lurking) sendConvoy(game, lurking);
      return;
    }
    case "hunt": {
      const band = at(armies.filter((army) => army.convoy), b)?.id ?? foe?.id ?? "x";
      if (c % 3 === 0) return void game.execute(id, "army.redirect", { army: mine, target: { kind: "army", id: band }, mode: "attack" });
      return void game.execute(id, "army.send", { heroes: leaders, troops, target: { kind: "army", id: band }, mode: "attack" });
    }
    case "recruit": return void game.execute(id, "hero.recruit", { hero: at(HEROES, a)! });
    case "wait": return;
  }
}

/** Gửi lệnh; bị từ chối thì trạng thái phải y nguyên. Mọi lỗi khác là lỗi thật. */
function attempt(game: Game, step: Step): void {
  const before = JSON.stringify(game.snapshot());
  try {
    perform(game, step);
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    expect(JSON.stringify(game.snapshot())).toBe(before);
  }
}

/** Mọi người thật còn sống, kể cả bị thương, ở bất cứ đâu. */
function headcount(state: GameState): number {
  const real = new Set(PLAYERS);
  let total = 0;
  for (const player of state.players) if (real.has(player.id)) total += count(player.troops) + count(player.wounded) + count(player.healing?.troops ?? {});
  for (const army of state.armies) if (army.owner && real.has(army.owner)) total += count(army.troops) + count(army.wounded);
  for (const rally of state.rallies) for (const part of rally.parts) total += count(part.troops);
  for (const [id, siege] of Object.entries(state.world.sieges)) if (real.has(id)) total += count(siege.wounded);
  return total;
}

function checkState(state: GameState): void {
  const whole = (troops: Troops) => Object.values(troops).every((n) => Number.isInteger(n) && n >= 0);
  const places = new Map<string, string[]>();
  const put = (player: string, heroes: readonly HeroId[], where: string) => {
    for (const hero of heroes) places.set(`${player}:${hero}`, [...(places.get(`${player}:${hero}`) ?? []), where]);
  };
  for (const player of state.players) {
    expect(Math.min(...Object.values(player.res))).toBeGreaterThanOrEqual(0);
    expect(whole(player.troops) && whole(player.wounded)).toBe(true);
    expect(Object.values(player.items).every((n) => n > 0)).toBe(true);
    if (player.garrisonHero) put(player.id, [player.garrisonHero], "nhà");
    // Đoàn của lần đầu được tính thêm ngoài số mỗi ngày.
    expect(player.convoys?.count ?? 0).toBeLessThanOrEqual(convoyConfig.perDay + 1);
    const out =
      state.armies.filter((army) => army.mode !== "scout" && (army.parts ? army.parts.some((part) => part.player === player.id) : army.owner === player.id)).length +
      state.rallies.filter((rally) => rally.parts.some((part) => part.player === player.id)).length;
    expect(out).toBeLessThanOrEqual(maxArmies(player.buildings.main_hall));
  }
  for (const army of state.armies) {
    expect(Math.min(...Object.values(army.cargo))).toBeGreaterThanOrEqual(0);
    expect(whole(army.troops) && whole(army.wounded) && whole(army.dead)).toBe(true);
    expect(army.state === "fight").toBe(army.fight !== undefined);
    expect(army.state === "ambush").toBe(army.ambushAt !== undefined);
    expect(army.state === "demolish").toBe(army.demolishAt !== undefined);
    if (army.seenBy) expect(army.state).toBe("ambush");
    expect(army.convoyAt !== undefined).toBe(army.state === "ambush");
    if (army.convoy) expect([army.owner, ["march", "fight"].includes(army.state)]).toEqual([null, true]);
    if (army.parts) for (const part of army.parts) put(part.player, part.heroes, army.id);
    else if (army.owner) put(army.owner, army.heroes, army.id);
  }
  for (const rally of state.rallies) for (const part of rally.parts) put(part.player, part.heroes, rally.id);
  for (const [, where] of places) expect(where).toHaveLength(1);
  // Nhà và tháp dựng lên thì bẫy bên dưới đã hỏng, kể cả bẫy mà người dựng không thấy.
  const traps = state.objects.filter((object) => object.kind === "trap");
  for (const trap of traps) {
    for (const home of state.players) expect(Math.max(Math.abs(home.x - trap.x), Math.abs(home.y - trap.y))).toBeGreaterThan(1);
    expect(state.objects.some((object) => object.kind === "tower" && object.x === trap.x && object.y === trap.y)).toBe(false);
  }
  for (const object of state.objects) {
    if (object.kind !== "node") continue;
    expect(object.left).toBeGreaterThan(0);
    const miners = state.armies.filter((army) => army.gatherAt !== null && army.target?.kind === "node" && army.target.id === object.id);
    expect(miners.map((army) => army.owner)).toEqual(object.by === null ? [] : [object.by]);
  }
  for (const guild of state.guilds) expect(guild.members.filter((member) => member.role === "leader")).toHaveLength(1);
}

const script = fc.array(step, { minLength: 20, maxLength: 90 });

test("tài nguyên không âm, quân chỉ tăng nhờ luyện, mỗi hiệp khách ở một nơi, lệnh hỏng không đổi gì", { timeout: 60_000 }, async () => {
  await fc.assert(
    fc.property(script, (steps) => {
      const events: GameEvent[] = [];
      const game = build(events);
      let people = headcount(game.snapshot());
      for (const item of steps) {
        events.length = 0;
        attempt(game, item);
        game.advance(game.now + item.pause);
        const state = game.snapshot();
        checkState(state);
        for (const id of PLAYERS) {
          const limit = limitOf(game.player(id));
          for (const kind of ["trap", "tower"] as const) {
            expect(structuresOf(game, id).filter((structure) => structure.kind === kind).length).toBeLessThanOrEqual(limit[kind]);
          }
        }
        const trained = events.reduce((sum, event) => (event.type === "train" ? sum + event.count : sum), 0);
        const now = headcount(state);
        expect(now).toBeLessThanOrEqual(people + trained);
        people = now;
      }
    }),
    { numRuns: 120 },
  );
});

test("lưu rồi nạp lại ở bất cứ lúc nào thì chạy tiếp giống hệt", { timeout: 60_000 }, async () => {
  await fc.assert(
    fc.property(script, fc.nat(60), (steps, cut) => {
      const game = build([]);
      steps.slice(0, cut).forEach((item) => {
        attempt(game, item);
        game.advance(game.now + item.pause);
      });
      const saved = JSON.parse(JSON.stringify(game.snapshot())) as GameState;
      expect(saved).toEqual(game.snapshot());
      const copy = new Game(saved, { activities: fakeActivities() });
      game.takeOutput();
      for (const item of steps.slice(cut)) {
        for (const world of [game, copy]) {
          attempt(world, item);
          world.advance(world.now + item.pause);
        }
        expect(copy.takeOutput()).toEqual(game.takeOutput());
      }
      expect(JSON.stringify(copy.snapshot())).toBe(JSON.stringify(game.snapshot()));
    }),
    { numRuns: 80 },
  );
});

/** Những phần tự đổi theo giờ mà trình duyệt tự tính, nên không cần báo. */
function steady(view: PlayerView): PlayerView {
  return structuredClone(view);
}

test("đầu ra đủ để bản sao ở trình duyệt và ở kho dữ liệu không bao giờ cũ", { timeout: 60_000 }, async () => {
  await fc.assert(
    fc.property(script, (steps) => {
      const game = build([]);
      const mine = new Map(PLAYERS.map((id) => [id, steady(game.playerView(id))]));
      const houses = new Map([...game.state.players.keys()].map((id) => [id, game.strongholdView(id)]));
      const things = new Map([...game.state.objects.keys()].map((id) => [id, structuredClone(game.objectView(id))]));
      const start = game.snapshot();
      const stored = {
        players: new Map(start.players.map((row) => [row.id, row as object])),
        armies: new Map(start.armies.map((row) => [row.id, row as object])),
        objects: new Map(start.objects.map((row) => [row.id, row as object])),
        guilds: new Map(start.guilds.map((row) => [row.id, row as object])),
        rallies: new Map(start.rallies.map((row) => [row.id, row as object])),
      };
      const armies = new Map<string, unknown>();
      /** Ai đang thấy gì, chỉ cập nhật khi được báo là thứ đó vừa đổi. */
      const sight = new Map<string, boolean>();
      const look = (id: string) => PLAYERS.forEach((viewer) => sight.set(`${viewer}:${id}`, game.canSee(viewer, id)));
      for (const id of game.structures.keys()) look(id);
      game.takeOutput();
      for (const item of steps) {
        attempt(game, item);
        game.advance(game.now + item.pause);
        const out = game.takeOutput();
        for (const [id, keys] of out.players) {
          stored.players.set(id, structuredClone(game.player(id)));
          const copy = mine.get(id);
          if (!copy) continue;
          const fresh = steady(game.playerView(id));
          for (const key of keys) (copy as Record<string, unknown>)[key] = fresh[key];
        }
        for (const id of out.strongholds) houses.set(id, game.strongholdView(id));
        for (const group of ["armies", "objects", "guilds", "rallies"] as const) {
          for (const id of out[group]) stored[group].set(id, structuredClone(game.state[group].get(id)!));
          for (const id of out.removed[group]) stored[group].delete(id);
        }
        for (const id of out.armies) armies.set(id, structuredClone(game.armyView(id, "a")));
        for (const id of out.removed.armies) armies.delete(id);
        for (const id of out.objects) things.set(id, structuredClone(game.objectView(id)));
        for (const id of out.removed.objects) things.delete(id);
        for (const id of [...out.armies, ...out.objects]) look(id);
        for (const id of [...game.state.armies.keys(), ...game.structures.keys()]) {
          for (const viewer of PLAYERS) expect(sight.get(`${viewer}:${id}`)).toBe(game.canSee(viewer, id));
        }

        const fighting = [...game.state.armies.values()].some((army) => army.state === "fight");
        for (const id of PLAYERS) {
          const fresh = steady(game.playerView(id));
          // Trong trận, lực chiến đổi mỗi giây và chỉ báo khi trận xong.
          if (fighting) mine.get(id)!.power = fresh.power;
          expect(mine.get(id)).toEqual(fresh);
        }
        for (const [id, copy] of houses) {
          const fresh = game.strongholdView(id);
          expect(copy).toEqual(fighting ? { ...fresh, power: copy.power } : fresh);
        }
        // Trữ lượng mỏ đang khai thác giảm liên tục, trình duyệt chỉ cần số gần đúng.
        const still = (view: unknown) => ({ ...(view as object), left: 0 });
        expect(new Map([...things].map(([id, view]) => [id, still(view)]))).toEqual(
          new Map([...game.state.objects.keys()].map((id) => [id, still(game.objectView(id))])),
        );
        expect(armies).toEqual(new Map([...game.state.armies.keys()].map((id) => [id, game.armyView(id, "a")])));
        const now = game.snapshot();
        for (const group of ["players", "armies", "objects", "guilds", "rallies"] as const) {
          expect(Object.fromEntries(stored[group])).toEqual(Object.fromEntries(now[group].map((row) => [row.id, row])));
        }
      }
    }),
    { numRuns: 80 },
  );
});
