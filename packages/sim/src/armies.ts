/** Quân ngoài bản đồ: xuất phát, đổi hướng, rút, tới nơi, nấp, thu thập, đuổi theo, về nhà, chim câu do thám. */
import {
  army as armyConfig,
  auraRadius,
  combat as combatConfig,
  escort as escortConfig,
  guild as guildConfig,
  type HeroId,
  heroes as heroSpecs,
  maxArmies,
  maxScouts,
  type Modifiers,
  npc as npcConfig,
  RESOURCES,
  type Resources,
  sectRules,
  type StanceId,
  type TechniqueId,
  type Troops,
} from "@smtb/config";
import type { ArmyMode, NoticeCode, Target } from "@smtb/protocol";
import { engage, joinDefense, leaveFight } from "./battles.ts";
import { isHeld, standUp } from "./combat.ts";
import type { Army, Player, WorldObject } from "./contract.ts";
import { planConvoy } from "./convoys.ts";
import { stanceOr } from "./duels.ts";
import { admitTroops, admitWounded } from "./economy.ts";
import type { Commands, Game } from "./game.ts";
import { bestOf } from "./household.ts";
import { heroModifiers, type EquippedHero } from "./modifiers.ts";
import { findPath, terrainSpeed, travelSpeed } from "./path.ts";
import { fail, HOUR, noResources, resourcesAt, sumResources } from "./rules.ts";
import { pathLength, positionAt } from "./shared.ts";
import { finishDemolish, startDemolish } from "./structures.ts";
import { Ground } from "./terrain.ts";
import { addTroops, carryCapacity, countTroops, shareOf, splitTroops, subtractTroops } from "./troops.ts";
import { updateSight, watchTick } from "./watch.ts";
import { queueRespawn } from "./world.ts";

type Point = { x: number; y: number };

/** Khoảng cách từ tâm mục tiêu tới chỗ quân dừng lại để đánh. */
const STOP_STRONGHOLD = 2.4;
const STOP_OBJECT = 1;
/** Mục tiêu đang đi xa hơn chừng này ô so với đích đã tính thì tính lại đường. */
const CHASE_SLACK = 0.75;
/** Chim câu bay tới mà đạo quân đã đi quá chừng này ô thì bay tiếp theo. */
const SCOUT_REACH = 3;

// ───────────── Tra cứu ─────────────

const isScout = (army: Army): boolean => army.mode === "scout";
export const isAssault = (mode: ArmyMode): boolean => mode === "attack" || mode === "rally";

export function locate(army: Army, now: number): { x: number; y: number; angle: number } {
  return positionAt(army, now);
}

export function arriveAt(army: Army): number {
  return army.start + Math.ceil((pathLength(army.path) / army.speed) * 1000);
}

/** Người đang bị đạo này nhắm vào sơn môn, quân hoặc tháp. */
export function targetPlayer(game: Game, target: Target | null): string | null {
  if (target?.kind === "stronghold") return target.id;
  if (target?.kind === "army") return game.state.armies.get(target.id)?.owner ?? null;
  if (target?.kind === "structure") return game.structures.get(target.id)?.owner ?? null;
  return null;
}

/** Đang đi đánh một người chơi khác. */
export function isHostile(game: Game, army: Army): boolean {
  if (!isAssault(army.mode) || army.target === null) return false;
  const victim = targetPlayer(game, army.target);
  return victim !== null && victim !== army.owner;
}

export function equip(player: Player, heroes: readonly HeroId[]): (EquippedHero & { techniques: TechniqueId[] })[] {
  return heroes.flatMap((id) => {
    const hero = player.heroes[id];
    return hero ? [{ id, level: hero.level, techniques: Object.values(hero.slots) }] : [];
  });
}

export function armyModifiers(game: Game, army: Army): Modifiers {
  const owner = army.owner === null ? undefined : game.state.players.get(army.owner);
  return owner ? heroModifiers(equip(owner, army.heroes)) : {};
}

/** Quân tập kết đi theo đạo chậm nhất. */
function paceOf(game: Game, army: Army, returning: boolean): number {
  if (isScout(army)) return armyConfig.scoutSpeed * (1 + bestOf(game.idleHeroes(game.player(army.owner!)), "scoutSpeed"));
  const trip = { returning, laden: returning && sumResources(army.cargo) >= 1, reinforcing: army.mode === "reinforce" };
  const own = travelSpeed(army.troops, armyModifiers(game, army), trip) * (1 - approachSlow(game, army));
  if (army.escort) return own * escortConfig.tiers[army.escort.tier]!.speed;
  if (!army.parts) return own;
  return Math.min(
    ...army.parts.map((part) => travelSpeed(part.troops, heroModifiers(equip(game.player(part.player), part.heroes)), trip)),
  ) * (1 - approachSlow(game, army));
}

/** Tô Cẩm Tú trấn giữ thì quân địch kéo tới đi chậm lại, tính cho cả chuyến theo người trấn giữ lúc nó lên đường. */
function approachSlow(game: Game, { mode, target }: Army): number {
  if (!isAssault(mode) || target?.kind !== "stronghold") return 0;
  const keeper = game.state.players.get(target.id)?.garrisonHero;
  return keeper ? (heroSpecs[keeper].passive?.approachSlow ?? 0) : 0;
}

/** Đạo đồn trú đang ở trong sơn môn này, kể cả khi đang cùng thủ. */
export function isStationedAt(army: Army, host: Player): boolean {
  if (army.mode !== "reinforce" || army.target?.kind !== "stronghold" || army.target.id !== host.id) return false;
  if (army.state !== "station" && army.state !== "fight") return false;
  const [at] = army.path;
  return army.path.length === 1 && at![0] === host.x && at![1] === host.y;
}

/** Đạo viện binh đang cùng thủ trong sơn môn nó tới giúp. */
function isInside(game: Game, army: Army): boolean {
  const host = army.target?.kind === "stronghold" ? game.state.players.get(army.target.id) : undefined;
  return host !== undefined && isStationedAt(army, host);
}

// ───────────── Đường đi ─────────────

/** Cắt bớt cuối đường để dừng cách tâm đích chừng này ô. */
function shorten(path: [number, number][], stop: number): [number, number][] {
  if (stop <= 0) return path;
  const [cx, cy] = path[path.length - 1]!;
  const out = [...path];
  while (out.length > 1) {
    const [bx, by] = out[out.length - 1]!;
    const [ax, ay] = out[out.length - 2]!;
    const inner = Math.hypot(ax - cx, ay - cy);
    if (inner <= stop) {
      out.pop();
      continue;
    }
    const outer = Math.hypot(bx - cx, by - cy);
    if (outer >= stop) break;
    // Điểm trên đoạn A→B cách tâm đúng `stop`: giải phương trình bậc hai theo tham số t.
    const dx = bx - ax;
    const dy = by - ay;
    const fx = ax - cx;
    const fy = ay - cy;
    const a = dx * dx + dy * dy;
    const b = fx * dx + fy * dy;
    const c = fx * fx + fy * fy - stop * stop;
    const t = (-b - Math.sqrt(Math.max(0, b * b - a * c))) / a;
    out[out.length - 1] = [ax + dx * t, ay + dy * t];
    break;
  }
  return out;
}

function stopDistance(army: Pick<Army, "mode">, target: Target): number {
  if (!isAssault(army.mode) || target.kind === "cell") return 0;
  return target.kind === "stronghold" ? STOP_STRONGHOLD : STOP_OBJECT;
}

/** Ô đích của mục tiêu, `null` nếu nó không còn. */
export function targetPoint(game: Game, target: Target): Point | null {
  switch (target.kind) {
    case "cell":
      return target;
    case "stronghold":
      return game.state.players.get(target.id) ?? null;
    case "army": {
      const army = game.state.armies.get(target.id);
      return army ? locate(army, game.now) : null;
    }
    default:
      return game.state.objects.get(target.id) ?? null;
  }
}

type Course = { path: [number, number][]; speed: number };

function plot(game: Game, army: Army, from: Point, to: Point, stop: number, returning = false): Course | null {
  const pace = paceOf(game, army, returning);
  if (isScout(army)) return { path: from.x === to.x && from.y === to.y ? [[from.x, from.y]] : [[from.x, from.y], [to.x, to.y]], speed: pace };
  const full = findPath(game.land.terrain, from, to);
  if (!full) return null;
  const path = shorten(full, stop);
  return { path, speed: pace * terrainSpeed(game.land.terrain, path) };
}

/** Đang kẹt trong bẫy: chưa tới giờ đi tiếp. Nhờ `start` nằm ở tương lai mà `positionAt` cho đứng yên tới lúc đó. */
export const isStuck = (game: Game, army: Army): boolean => army.start > game.now;

function setCourse(game: Game, army: Army, course: Course): void {
  army.path = course.path;
  army.speed = course.speed;
  // Đổi hướng hay rút lui thì vẫn phải gỡ xong bẫy đã.
  army.start = Math.max(army.start, game.now);
  scheduleArmy(game, army);
  game.touchArmy(army);
}

/** Đứng lại đúng chỗ đang đi tới. */
export function halt(game: Game, army: Army): void {
  const { x, y } = locate(army, game.now);
  army.path = [[x, y]];
  army.start = game.now;
  scheduleArmy(game, army);
  game.touchArmy(army);
}

/** Giữ chân đạo đang đi tại chỗ chừng này, rồi nó tự đi tiếp đúng đường cũ. */
export function holdBack(game: Game, army: Army, ms: number): void {
  const { x, y } = locate(army, game.now);
  let left = ((game.now - army.start) / 1000) * army.speed;
  let next = 1;
  for (; next < army.path.length - 1; next++) {
    const [[ax, ay], [bx, by]] = [army.path[next - 1]!, army.path[next]!];
    left -= Math.hypot(bx - ax, by - ay);
    if (left < 0) break;
  }
  army.path = [[x, y], ...army.path.slice(next)];
  army.start = game.now + ms;
  scheduleArmy(game, army);
  game.touchArmy(army);
  touchTarget(game, army.target);
}

/** Đặt lại giờ hẹn của đạo theo trạng thái hiện tại. */
export function scheduleArmy(game: Game, army: Army): void {
  let at: number | null = null;
  if (army.state === "gather") at = gatherEndsAt(game, army);
  else if (army.state === "return") at = arriveAt(army);
  else if (army.state === "ambush") at = army.ambushAt! + sectRules.duong_mon.ambushMaxMs;
  else if (army.state === "demolish") at = army.demolishAt!;
  // Đuổi theo quân đang đi thì xét mỗi giây, không hẹn giờ.
  else if (army.state === "march" && (army.target?.kind !== "army" || isScout(army))) at = arriveAt(army);
  game.timers.set(`army:${army.id}`, at);
  game.timers.set(`convoy:${army.id}`, (army.state === "ambush" && army.convoyAt) || null);
  game.timers.set(`warn:${army.id}`, (army.warnAt ?? 0) > game.now ? army.warnAt! : null);
}

export function runWarning(game: Game, army: Army): void {
  touchTarget(game, army.target);
}

/** Danh sách kẻ đang tới của người bị nhắm vào vừa đổi. Cái Bang trong bang họ cũng thấy danh sách ấy. */
export function touchTarget(game: Game, target: Target | null): void {
  const victim = targetPlayer(game, target);
  const player = victim === null ? undefined : game.state.players.get(victim);
  if (!player) return;
  game.touch(player.id, "incoming");
  if (target!.kind === "stronghold" && player.guildId !== null) touchListeners(game, player.guildId);
}

/** Người Cái Bang trong một bang: họ nghe ngóng được quân đang kéo tới đồng bang. */
export function touchListeners(game: Game, guild: string): void {
  for (const { id } of game.state.guilds.get(guild)?.members ?? []) if (game.player(id).sect === "cai_bang") game.touch(id, "incoming");
}

// ───────────── Chọn mục tiêu ─────────────

type Aim = { mode: ArmyMode; target: Target; to: Point };

/** Kiểm tra lệnh xuất quân có hợp lệ không. `self` là đạo đang đổi hướng. */
export function aim(game: Game, player: Player, mode: ArmyMode, target: Target, self?: Army): Aim {
  const { players, armies, objects } = game.state;
  if (mode === "ambush") {
    if (player.sect !== "duong_mon") fail("wrong_sect");
    if (target.kind !== "cell") fail("bad_target");
    const ground = game.land.groundAt(target.x, target.y);
    if (ground !== Ground.forest && ground !== Ground.pass) fail("bad_place");
  }
  switch (target.kind) {
    case "cell":
      if (!game.land.isWalkable(target.x, target.y)) fail("no_path");
      return { mode, target, to: target };
    case "stronghold": {
      const host = players.get(target.id) ?? fail("target_gone");
      if (mode === "reinforce") {
        if (!game.allies(player.id, host.id)) fail("bad_target");
        const others = [...armies.values()].filter(
          (army) => army !== self && army.mode === "reinforce" && army.state !== "return" && army.target?.kind === "stronghold" && army.target.id === host.id,
        );
        if (others.length >= guildConfig.maxReinforcements) fail("target_occupied");
      } else if (isAssault(mode)) {
        if (host === player || game.allies(player.id, host.id)) fail("bad_target");
        if (host.shieldUntil > game.now) fail("target_shielded");
      } else fail("bad_target");
      return { mode, target, to: host };
    }
    case "army": {
      if (!isAssault(mode)) fail("bad_target");
      const foe = armies.get(target.id) ?? fail("target_gone");
      if (!game.canSee(player.id, foe.id)) fail("target_gone");
      if (foe.owner === player.id || foe.parts?.some((part) => part.player === player.id)) fail("bad_target");
      if (foe.owner !== null && game.allies(player.id, foe.owner)) fail("bad_target");
      if (isScout(foe) || countTroops(foe.troops) === 0) fail("bad_target");
      // Quân đang đồn trú thì phải đánh cả sơn môn.
      const host = foe.target?.kind === "stronghold" ? players.get(foe.target.id) : undefined;
      if (host && isStationedAt(foe, host)) fail("bad_target");
      return { mode, target, to: locate(foe, game.now) };
    }
    case "node": {
      const node = objects.get(target.id);
      if (node?.kind !== "node") fail("target_gone");
      const occupant = gatherer(game, node);
      if (mode === "gather") {
        if (occupant && occupant !== self) fail("target_occupied");
        return { mode, target, to: node };
      }
      // Đánh vào mỏ nghĩa là đánh đạo đang khai thác ở đó.
      if (!isAssault(mode) || !occupant) fail("bad_target");
      return aim(game, player, mode, { kind: "army", id: occupant.id }, self);
    }
    case "bandit":
    case "boss": {
      if (!isAssault(mode)) fail("bad_target");
      const object = objects.get(target.id);
      if (object?.kind !== target.kind) fail("target_gone");
      return { mode, target, to: object };
    }
    case "structure": {
      const structure = game.structures.get(target.id);
      if (!structure || !game.canSee(player.id, structure.id)) fail("target_gone");
      // Bẫy thì chỉ có tránh, không phá được.
      if (mode !== "attack" || structure.kind !== "tower") fail("bad_target");
      if (structure.owner === player.id || game.allies(player.id, structure.owner)) fail("bad_target");
      return { mode, target, to: structure };
    }
    case "post":
      return fail("bad_target");
  }
}

/** Đạo đang chiếm mỏ, kể cả khi đang bị đánh ở đó. */
export function gatherer(game: Game, node: WorldObject & { kind: "node" }): Army | null {
  if (node.by === null) return null;
  return game.armiesOf(node.by).find((army) => army.gatherAt !== null && army.target?.kind === "node" && army.target.id === node.id) ?? null;
}

/** Ra tay với người chơi thật thì mất khiên. */
export function dropShield(game: Game, player: Player, target: Target): void {
  const victim = targetPlayer(game, target);
  if (victim === null || player.shieldUntil <= game.now || game.state.players.get(victim)?.npc) return;
  player.shieldUntil = game.now;
  game.touch(player.id, "shieldUntil");
  game.notify(player.id, { code: "shield_lost" });
}

/** Chưa báo cho người bị nhắm tới trước mốc này. */
function warningTime(game: Game, army: Army): number {
  return isAssault(army.mode) ? game.now + (armyModifiers(game, army).warningDelay ?? 0) * 1000 : game.now;
}

// ───────────── Lệnh ─────────────

/** Số đạo đang ngoài sơn môn, kể cả phần quân góp vào tập kết. Chim câu không tính. */
export function armiesOut(game: Game, player: string): number {
  let total = game.armiesOf(player).filter((army) => !isScout(army)).length;
  for (const rally of game.state.rallies.values()) if (rally.parts.some((part) => part.player === player)) total++;
  return total;
}

/** Số đệ tử lành lặn của người này đang ở ngoài, kể cả phần góp vào tập kết chưa lên đường. */
function troopsOut(game: Game, player: string): number {
  let total = 0;
  for (const army of game.armiesOf(player)) total += countTroops(shareOf(army, player));
  for (const rally of game.state.rallies.values()) for (const part of rally.parts) if (part.player === player) total += countTroops(part.troops);
  return total;
}

/** Điều kiện chung để đưa quân ra khỏi sơn môn. */
export function checkDeparture(game: Game, player: Player, heroes: HeroId[], troops: Troops): void {
  if (game.state.world.sieges[player.id]) fail("busy");
  if (armiesOut(game, player.id) >= maxArmies(player.buildings.main_hall)) fail("army_limit");
  game.checkForce(player.id, heroes, troops);
}

/** Rút quân và hiệp khách ra khỏi sơn môn. */
export function takeForce(game: Game, player: Player, heroes: readonly HeroId[], troops: Troops): void {
  player.troops = subtractTroops(player.troops, troops);
  if (player.garrisonHero !== null && heroes.includes(player.garrisonHero)) {
    player.garrisonHero = null;
    game.touch(player.id, "garrisonHero");
  }
  game.touch(player.id, "troops", "heroes");
}

type Launch = {
  owner: string | null;
  mode: ArmyMode;
  heroes?: HeroId[];
  heroLevel?: number;
  troops: Troops;
  target: Target;
  /** Thế tỷ võ. Bỏ trống là thế quen tay của phái. */
  stance?: StanceId | null | undefined;
  from: Point;
  to: Point;
  /** Phần cố định của riêng vài loại đạo. */
  extra?: Pick<Army, "parts" | "escort" | "tag" | "convoy">;
};

/** Tạo một đạo và cho lên đường. Quân phải được lấy ra khỏi sơn môn từ trước. Ném lỗi nếu không có đường. */
export function prepareArmy(game: Game, { owner, mode, heroes = [], heroLevel = 0, troops, target, stance, from, to, extra }: Launch): Army {
  const clean = addTroops(troops, {});
  const sect = owner === null || mode === "scout" ? null : game.player(owner).sect;
  const army: Army = {
    id: "",
    owner,
    mode,
    state: "march",
    heroes,
    heroLevel,
    troops: clean,
    initial: { ...clean },
    wounded: {},
    dead: {},
    cargo: noResources(),
    target,
    path: [[from.x, from.y]],
    start: game.now,
    speed: 1,
    gatherAt: null,
    home: { x: from.x, y: from.y },
    stance: sect && stanceOr(stance, sect),
    ...extra,
  };
  const course = plot(game, army, from, to, stopDistance(army, target)) ?? fail("no_path");
  army.path = course.path;
  army.speed = course.speed;
  return army;
}

export function dispatch(game: Game, army: Army): void {
  army.id = game.newId("a");
  army.start = game.now;
  army.warnAt = warningTime(game, army);
  game.addArmy(army);
  scheduleArmy(game, army);
  touchTarget(game, army.target);
  if (army.owner !== null) game.touch(army.owner, "heroes");
}

export const armyCommands: Commands = {
  "army.send"(game, player, { heroes, troops, target: wanted, mode: wantedMode, stance }) {
    const { mode, target, to } = aim(game, player, wantedMode, wanted);
    checkDeparture(game, player, heroes, troops);
    const army = prepareArmy(game, {
      owner: player.id,
      mode,
      heroes,
      heroLevel: player.heroes[heroes[0]!]!.level,
      troops,
      target,
      stance,
      from: player,
      to,
    });
    if (isAssault(mode)) dropShield(game, player, target);
    takeForce(game, player, heroes, troops);
    dispatch(game, army);
    if (mode === "reinforce" && player.guildId !== null) game.touchGuild(player.guildId);
    game.track(player.id, "army_send", { mode, target: target.kind });
    return { army: army.id };
  },

  "army.redirect"(game, player, { army: id, target: wanted, mode: wantedMode }) {
    const army = ownArmy(game, player, id);
    if (army.mode === "rally" || army.mode === "escort" || isScout(army)) fail("bad_target");
    if (countTroops(army.troops) === 0) fail("army_empty");
    if (isHeld(army.fight, game.now)) fail("busy");
    const { mode, target, to } = aim(game, player, wantedMode, wanted, army);
    const from = locate(army, game.now);
    const course = plot(game, { ...army, mode, target }, from, to, stopDistance({ mode }, target)) ?? fail("no_path");
    if (isAssault(mode)) dropShield(game, player, target);
    leavePlace(game, army);
    // Trúng đòn cuối lúc rút mà tan cả đạo thì không đi đâu được nữa.
    if (countTroops(army.troops) === 0) return null;
    army.mode = mode;
    army.target = target;
    army.state = "march";
    army.warnAt = warningTime(game, army);
    setCourse(game, army, course);
    touchTarget(game, target);
    game.touch(player.id, "heroes");
    return null;
  },

  "army.recall"(game, player, { army: id }) {
    const army = ownArmy(game, player, id);
    if (army.state === "return") fail("nothing_to_do");
    if (isHeld(army.fight, game.now)) fail("busy");
    leavePlace(game, army);
    if (countTroops(army.troops) > 0 || isScout(army)) sendHome(game, army);
    return null;
  },

  "scout.send"(game, player, { target }) {
    if (target.kind !== "stronghold" && target.kind !== "army") fail("bad_target");
    const victim = targetPlayer(game, target);
    if (target.kind === "army" && !(game.state.armies.has(target.id) && game.canSee(player.id, target.id))) fail("target_gone");
    if (victim === null) fail("bad_target");
    if (!game.state.players.has(victim)) fail("target_gone");
    if (victim === player.id || game.allies(player.id, victim)) fail("bad_target");
    if (target.kind === "army" && isScout(game.state.armies.get(target.id)!)) fail("bad_target");
    if (game.armiesOf(player.id).filter(isScout).length >= maxScouts) fail("army_limit");
    dispatch(game, prepareArmy(game, { owner: player.id, mode: "scout", troops: {}, target, from: player, to: targetPoint(game, target)! }));
    return null;
  },
};

function ownArmy(game: Game, player: Player, id: string): Army {
  const army = game.state.armies.get(id) ?? fail("target_gone");
  if (army.owner !== player.id) fail("not_yours");
  return army;
}

/** Thôi nấp, thôi phá tháp. */
export function stopWork(army: Army): void {
  delete army.ambushAt;
  delete army.convoyAt;
  delete army.seenBy;
  delete army.demolishAt;
}

/** Thôi việc đang làm ở chỗ hiện tại: dừng khai thác, rời trận (chịu thêm một đòn), rời nơi đồn trú, rời chỗ nấp. */
function leavePlace(game: Game, army: Army): void {
  const previous = army.target;
  stopWork(army);
  if (army.state === "fight") leaveFight(game, army);
  if (army.gatherAt !== null) stopGathering(game, army);
  if (army.mode === "reinforce") touchHost(game, previous);
  army.target = null;
  touchTarget(game, previous);
}

function touchHost(game: Game, target: Target | null): void {
  if (target?.kind !== "stronghold") return;
  const guild = game.state.players.get(target.id)?.guildId;
  if (guild != null) game.touchGuild(guild);
}

// ───────────── Về nhà ─────────────

export function sendHome(game: Game, army: Army): void {
  const previous = army.target;
  const from = locate(army, game.now);
  army.target = null;
  army.state = "return";
  standUp(army);
  stopWork(army);
  delete army.fight;
  delete army.escort;
  const back = plot(game, army, from, army.home, 0, true);
  setCourse(game, army, back ?? { path: [[from.x, from.y], [army.home.x, army.home.y]], speed: paceOf(game, army, true) });
  touchTarget(game, previous);
  for (const id of participants(army)) game.touch(id, "heroes");
}

/** Mục tiêu không còn đánh hoặc giúp được nữa: báo cho chủ quân rồi về. Đang bị chặn đánh giữa đường thì đánh xong mới về. */
export function abandonTarget(game: Game, army: Army, notice: NoticeCode = "target_gone"): void {
  // Trận vừa xong thì `fight` đã gỡ dù `state` chưa kịp đổi, nên phải hỏi cả hai, kẻo đạo đứng lại đó mãi.
  if (army.state === "fight" && army.fight && !army.fight.attacking && army.gatherAt === null && !isInside(game, army)) {
    for (const id of participants(army)) game.notify(id, { code: notice });
    const previous = army.target;
    if (army.mode === "reinforce") touchHost(game, previous);
    army.target = null;
    game.touchArmy(army);
    return touchTarget(game, previous);
  }
  leavePlace(game, army);
  if (countTroops(army.troops) === 0 && !isScout(army)) return;
  for (const id of participants(army)) game.notify(id, { code: notice });
  sendHome(game, army);
}

/** Mọi người có quân trong đạo. */
export function participants(army: Army): string[] {
  if (army.parts) return [...new Set(army.parts.map((part) => part.player))];
  return army.owner === null ? [] : [army.owner];
}

/** Quân, người bị thương và hàng hóa về tới sơn môn. Quân tập kết thì chia theo phần góp. */
function disband(game: Game, army: Army): void {
  game.removeArmy(army);
  if (army.tag !== undefined) game.emit({ type: "tagged_army_end", army: army.id, tag: army.tag, won: false });
  if (army.owner === null || isScout(army)) return;

  const parts = army.parts ?? [{ player: army.owner, heroes: army.heroes, troops: army.initial }];
  const contributions = parts.map((part) => part.troops);
  const troops = splitTroops(army.troops, contributions);
  const wounded = splitTroops(army.wounded, contributions);
  const total = contributions.reduce((sum, part) => sum + countTroops(part), 0);
  parts.forEach((part, i) => {
    const player = game.state.players.get(part.player);
    if (!player) return;
    const share = total > 0 ? countTroops(part.troops) / total : 1 / parts.length;
    const cargo = noResources();
    for (const key of RESOURCES) cargo[key] = Math.floor(army.cargo[key] * share);
    admitTroops(game, player, troops[i]!);
    admitWounded(game, player, wounded[i]!);
    if (sumResources(cargo) > 0) {
      game.addResources(player, cargo);
      game.notify(player.id, { code: "army_returned", reward: { res: cargo } });
    }
    if (player.garrisonHero === null && part.heroes[0]) {
      player.garrisonHero = part.heroes[0];
      game.touch(player.id, "garrisonHero");
    }
    game.touch(player.id, "troops", "heroes");
  });
}

/** Đi tiếp tới mục tiêu cũ sau khi bị chặn giữa đường. */
export function continueMarch(game: Game, army: Army): void {
  const target = army.target!;
  const to = targetPoint(game, target);
  const course = to && plot(game, army, locate(army, game.now), to, stopDistance(army, target));
  standUp(army);
  delete army.fight;
  if (!course) return abandonTarget(game, army);
  army.state = "march";
  setCourse(game, army, course);
  touchTarget(game, target);
  for (const id of participants(army)) game.touch(id, "heroes");
}

/** Đóng quân ngay tại chỗ: trong sơn môn đồng minh hoặc ở một ô trống. */
export function stationAt(game: Game, army: Army): void {
  army.state = "station";
  delete army.fight;
  scheduleArmy(game, army);
  game.touchArmy(army);
  if (army.mode === "reinforce") touchHost(game, army.target);
  for (const id of participants(army)) game.touch(id, "heroes");
}

// ───────────── Tới nơi ─────────────

export function runArmyTimer(game: Game, army: Army): void {
  if (army.state === "return") disband(game, army);
  else if (army.state === "ambush") sendHome(game, army);
  else if (army.state === "demolish") finishDemolish(game, army);
  else if (army.state === "gather") {
    stopGathering(game, army);
    sendHome(game, army);
  } else if (army.state === "march") arrive(game, army);
}

/**
 * Khiên có cản đạo vừa tới cổng này không. Quân Thủ Sơn do chính bang mở nên không bị cản. Môn phái máy vừa bị người khác
 * cướp trong lúc đạo này đang đi thì vẫn đánh được, để không ai đi cả chuyến rồi về tay không. Chính người vừa cướp thì phải
 * đợi hết khiên, không thì cho hai đạo nối đuôi nhau là cướp được hai lần.
 */
function isTurnedAway(game: Game, army: Army, host: Player): boolean {
  if (host.shieldUntil <= game.now || army.tag !== undefined) return false;
  if (!host.npc || army.owner === null) return true;
  const raiders = [army.owner, ...(army.parts ?? []).map((part) => part.player)];
  const since = game.now - npcConfig.raidedShieldMs;
  return raiders.some((id) => game.state.players.get(id)?.raidLog.some((entry) => entry.victim === host.id && entry.at > since));
}

function arrive(game: Game, army: Army): void {
  const { players, objects } = game.state;
  const target = army.target!;
  if (isScout(army)) {
    arriveScout(game, army, target);
    return;
  }
  switch (target.kind) {
    case "stronghold": {
      const host = players.get(target.id);
      if (!host) return abandonTarget(game, army);
      if (army.mode === "reinforce") {
        if (army.owner === null || !game.allies(army.owner, host.id)) return abandonTarget(game, army);
        army.path = [[host.x, host.y]];
        stationAt(game, army);
        game.emit({ type: "reinforce", player: army.owner, host: host.id });
        joinDefense(game, army, host);
        return;
      }
      if (isTurnedAway(game, army, host) || (army.owner !== null && game.allies(army.owner, host.id))) return abandonTarget(game, army);
      engage(game, army);
      return;
    }
    case "bandit":
    case "boss":
      if (objects.has(target.id)) engage(game, army);
      else abandonTarget(game, army);
      return;
    case "node": {
      const node = objects.get(target.id);
      // Quân máy không khai thác: mỏ ghi người chiếm theo tên môn phái.
      if (node?.kind !== "node" || army.owner === null || gatherer(game, node)) return abandonTarget(game, army);
      startGathering(game, army);
      return;
    }
    case "post": {
      const { escort } = army;
      if (escort && army.owner !== null) {
        delete army.escort;
        game.emit({ type: "escort_done", player: army.owner, army: army.id, tier: escort.tier, silver: escort.silver });
      }
      sendHome(game, army);
      return;
    }
    case "cell":
      // Đoàn sơn tặc đi hết đường mà không ai chặn.
      if (army.owner === null) return game.removeArmy(army);
      halt(game, army);
      if (army.mode === "ambush") hide(game, army);
      else stationAt(game, army);
      return;
    case "structure":
      startDemolish(game, army);
      return;
    case "army":
      return;
  }
}

/** Vào chỗ nấp. Từ lúc này chỉ người cùng bang và ai nhận ra được mới thấy, nên xét ngay để người đang thấy không bị chớp mất. */
function hide(game: Game, army: Army): void {
  army.state = "ambush";
  army.ambushAt = game.now;
  planConvoy(game, army);
  updateSight(game, [army]);
  scheduleArmy(game, army);
  game.touchArmy(army);
  for (const id of participants(army)) game.touch(id, "heroes");
}

// ───────────── Thu thập ─────────────

function gatherPlan(game: Game, army: Army): { node: WorldObject & { kind: "node" }; perHour: number; limit: number } | null {
  const node = army.target?.kind === "node" ? game.state.objects.get(army.target.id) : undefined;
  if (node?.kind !== "node") return null;
  const modifiers = armyModifiers(game, army);
  const room = Math.max(0, carryCapacity(army.troops, modifiers) - sumResources(army.cargo));
  const beggar = army.owner !== null && game.player(army.owner).sect === "cai_bang";
  const bonus =
    (beggar ? sectRules.cai_bang.gatherSpeed : 0) +
    (modifiers.gatherSpeed ?? 0) +
    (node.resource === "food" ? (modifiers.gatherFood ?? 0) : 0) +
    (node.resource === "iron" ? (modifiers.gatherIron ?? 0) : 0) +
    (army.aura ?? 0);
  return { node, perHour: armyConfig.gatherPerHour * (1 + bonus), limit: Math.min(room, node.left) };
}

/** Hà Bán Thành giúp quanh chỗ đạo của ông đang đứng yên: đang thu thập hoặc đóng quân. */
const auraOf = (army: Army): number =>
  (army.state === "gather" || army.state === "station") && army.heroes[0] ? (heroSpecs[army.heroes[0]].passive?.gatherAura ?? 0) : 0;

/** Phần nhanh hơn mà đạo này được hưởng từ các đạo đang giúp quanh nó. Không cộng dồn. */
function auraAt(game: Game, army: Army, helpers: readonly Army[]): number {
  let best = 0;
  const [x, y] = army.path[0]!;
  for (const helper of helpers) {
    if (helper.owner === null || army.owner === null || (helper.owner !== army.owner && !game.allies(helper.owner, army.owner))) continue;
    const [hx, hy] = helper.path[0]!;
    if (Math.hypot(hx - x, hy - y) <= auraRadius) best = Math.max(best, auraOf(helper));
  }
  return best;
}

/** Người giúp vừa tới hoặc vừa đi thì tốc độ của các đạo quanh đó đổi từ lúc này. */
function refreshAuras(game: Game, armies: readonly Army[]): void {
  const helpers = armies.filter((army) => auraOf(army) > 0);
  for (const army of armies) {
    if (army.state !== "gather" || (helpers.length === 0 && !army.aura)) continue;
    const aura = auraAt(game, army, helpers);
    if (aura === (army.aura ?? 0)) continue;
    changeGathering(game, army, () => setAura(army, aura));
  }
}

function setAura(army: Army, aura: number): void {
  if (aura > 0) army.aura = aura;
  else delete army.aura;
}

/** Đổi thứ gì đó làm tốc độ thu thập đổi theo: phần đã khai thác tính theo tốc độ cũ, từ đây tính theo tốc độ mới. */
export function changeGathering(game: Game, army: Army, change: () => void): void {
  bankGathered(game, army);
  change();
  scheduleArmy(game, army);
  game.touchArmy(army);
}

export function gatherEndsAt(game: Game, army: Army): number {
  const plan = gatherPlan(game, army);
  return (army.gatherAt ?? game.now) + (plan ? Math.ceil((plan.limit / plan.perHour) * HOUR) : 0);
}

function gathered(game: Game, army: Army, plan: NonNullable<ReturnType<typeof gatherPlan>>): number {
  return Math.min(plan.limit, (plan.perHour * (game.now - army.gatherAt!)) / HOUR);
}

/** Trữ lượng còn lại của mỏ lúc này, đã trừ phần đang được khai thác. */
export function nodeLeft(game: Game, node: WorldObject & { kind: "node" }): number {
  const army = gatherer(game, node);
  const plan = army?.state === "gather" ? gatherPlan(game, army) : null;
  return plan ? node.left - gathered(game, army!, plan) : node.left;
}

export function startGathering(game: Game, army: Army): void {
  const plan = gatherPlan(game, army);
  if (!plan) return abandonTarget(game, army);
  army.state = "gather";
  army.gatherAt = game.now;
  halt(game, army);
  const helpers = [...game.state.armies.values()].filter((other) => auraOf(other) > 0);
  setAura(army, auraAt(game, army, helpers));
  scheduleArmy(game, army);
  plan.node.by = army.owner;
  game.touchObject(plan.node);
  for (const id of participants(army)) game.touch(id, "heroes");
}

/** Cộng phần đã khai thác tới lúc này vào hàng mang theo, chưa báo cáo. */
function bankGathered(game: Game, army: Army): void {
  const plan = army.state === "gather" ? gatherPlan(game, army) : null;
  if (!plan) return;
  const amount = gathered(game, army, plan);
  const { node } = plan;
  army.cargo[node.resource] += amount;
  army.dug = (army.dug ?? 0) + amount;
  army.gatherAt = game.now;
  node.left -= amount;
  game.touchArmy(army);
  game.touchObject(node);
}

/** Chốt phần đã khai thác và báo cáo. Vẫn giữ mỏ. */
export function settleGathering(game: Game, army: Army): void {
  const node = army.target?.kind === "node" ? game.state.objects.get(army.target.id) : undefined;
  if (army.state !== "gather" || node?.kind !== "node" || army.owner === null) return;
  bankGathered(game, army);
  const whole = Math.floor(army.dug ?? 0);
  delete army.dug;
  if (whole <= 0) return;
  const owner = game.player(army.owner);
  owner.stats.gathered += whole;
  game.touchQuietly(owner.id);
  game.emit({ type: "gather", player: owner.id, resource: node.resource, amount: whole });
  game.report(owner.id, { kind: "gather", resource: node.resource, amount: whole, x: node.x, y: node.y });
}

/** Rời mỏ. Mỏ cạn thì mất và mọc lại nơi khác. */
export function stopGathering(game: Game, army: Army): void {
  settleGathering(game, army);
  army.gatherAt = null;
  delete army.aura;
  const node = army.target?.kind === "node" ? game.state.objects.get(army.target.id) : undefined;
  if (node?.kind !== "node") return;
  node.by = null;
  game.touchObject(node);
  if (node.left < 1) {
    army.target = null;
    game.removeObject(node.id);
    queueRespawn(game, "node");
  }
}

// ───────────── Đuổi theo ─────────────

export function armyTick(game: Game): void {
  const armies = [...game.state.armies.values()];
  for (const army of armies) {
    if (army.state === "march" && army.target?.kind === "army" && !isScout(army) && !isStuck(game, army)) chase(game, army, army.target.id);
  }
  refreshAuras(game, armies);
  watchTick(game);
}

function chase(game: Game, army: Army, targetId: string): void {
  const foe = game.state.armies.get(targetId);
  const host = foe?.target?.kind === "stronghold" ? game.state.players.get(foe.target.id) : undefined;
  const allied = foe?.owner != null && army.owner !== null && game.allies(army.owner, foe.owner);
  const lost = !foe || (army.owner !== null && !game.canSee(army.owner, foe.id));
  if (lost || allied || countTroops(foe.troops) === 0 || (host && isStationedAt(foe, host))) return abandonTarget(game, army);

  const me = locate(army, game.now);
  const at = locate(foe, game.now);
  if (Math.hypot(at.x - me.x, at.y - me.y) <= combatConfig.reach) return engage(game, army);

  const to = meetingPoint(game, army, me, foe);
  const [ex, ey] = army.path[army.path.length - 1]!;
  const arrived = arriveAt(army) <= game.now;
  if (!arrived && Math.hypot(to.x - ex, to.y - ey) <= CHASE_SLACK) return;
  const course = plot(game, army, me, to, 0);
  if (!course) return abandonTarget(game, army);
  // Đã đứng ở chỗ đón sẵn thì chờ.
  if (arrived && course.path.length === 1) return;
  setCourse(game, army, course);
  touchTarget(game, army.target);
}

/** Chỗ đón đầu: điểm sớm nhất trên đường của mục tiêu mà mình tới kịp, tính theo đường chim bay. */
function meetingPoint(game: Game, army: Army, me: Point, foe: Army): Point {
  const now = locate(foe, game.now);
  if (foe.state !== "march" && foe.state !== "return") return now;
  const left = (arriveAt(foe) - game.now) / 1000;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const seconds = (left * i) / steps;
    const at = locate(foe, game.now + seconds * 1000);
    if (Math.hypot(at.x - me.x, at.y - me.y) <= army.speed * seconds + combatConfig.reach) return at;
  }
  return locate(foe, arriveAt(foe));
}

// ───────────── Do thám ─────────────

function arriveScout(game: Game, bird: Army, target: Target): void {
  const at = targetPoint(game, target);
  const spy = game.player(bird.owner!);
  const foe = target.kind === "army" ? game.state.armies.get(target.id) : undefined;
  const victimId = targetPlayer(game, target);
  const victim = victimId === null ? undefined : game.state.players.get(victimId);
  if (!at || !victim || (target.kind === "army" && !(foe && game.canSee(spy.id, foe.id)))) return abandonTarget(game, bird);

  const me = locate(bird, game.now);
  if (Math.hypot(at.x - me.x, at.y - me.y) > SCOUT_REACH) {
    setCourse(game, bird, plot(game, bird, me, at, 0)!);
    return;
  }
  const levels = (player: Player, heroes: readonly HeroId[]) => heroes.map((id) => ({ id, level: player.heroes[id]?.level ?? 1 }));
  const floor = (res: Resources): Resources => ({
    food: Math.floor(res.food),
    wood: Math.floor(res.wood),
    iron: Math.floor(res.iron),
    silver: Math.floor(res.silver),
  });
  if (foe) {
    game.report(spy.id, {
      kind: "scout",
      target: { kind: "army", x: Math.round(at.x), y: Math.round(at.y), name: victim.name },
      sect: victim.sect,
      troops: { ...foe.troops },
      heroes: levels(victim, foe.heroes),
      res: floor(foe.cargo),
      wall: null,
      stance: foe.stance,
      reinforcements: 0,
      away: 0,
      learned: [],
    });
  } else {
    const guests = [...game.state.armies.values()].filter((army) => isStationedAt(army, victim));
    game.report(spy.id, {
      kind: "scout",
      target: { kind: "stronghold", x: victim.x, y: victim.y, level: victim.buildings.main_hall, name: victim.name },
      sect: victim.sect,
      troops: { ...victim.troops },
      heroes: levels(victim, victim.garrisonHero === null ? [] : [victim.garrisonHero]),
      res: floor(resourcesAt(victim, game.now)),
      wall: victim.buildings.wall,
      stance: victim.garrisonHero === null ? null : victim.garrisonStance,
      reinforcements: guests.reduce((sum, army) => sum + countTroops(army.troops), 0),
      away: troopsOut(game, victim.id),
      learned: [...victim.learned],
    });
  }
  // Hắc Nha đang ở nhà lo chim câu thì không ai hay.
  if (bestOf(game.idleHeroes(spy), "quietScout") < 1) {
    game.report(victim.id, { kind: "scouted", byName: spy.name });
    game.notify(victim.id, { code: "scouted", params: { by: spy.name } });
  }
  game.emit({ type: "scout", player: spy.id });
  sendHome(game, bird);
}

