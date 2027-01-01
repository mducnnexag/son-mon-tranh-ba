/** Bẫy và tháp trên bản đồ: đặt, gỡ, sập, che chở, bị phá. Ai thấy được bẫy thì hỏi `watch.ts`. */
import { army as armyConfig, type HeroId, map, structures as config } from "@smtb/config";
import { abandonTarget, armyModifiers, halt, holdBack, isAssault, isStuck, participants, scheduleArmy, sendHome } from "./armies.ts";
import type { Army, Player, Structure } from "./contract.ts";
import type { Commands, Game } from "./game.ts";
import { bestOf, structureLimit } from "./household.ts";
import { fail } from "./rules.ts";
import { addTroops, branchShares, countTroops, subtractTroops, takeTroops } from "./troops.ts";
import { BANDIT_NAME } from "./views.ts";

type Point = { x: number; y: number };

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const heroesOf = (player: Player): HeroId[] => Object.keys(player.heroes) as HeroId[];
const nameOf = (game: Game, army: Army): string => (army.owner === null ? BANDIT_NAME : game.player(army.owner).name);

export const structuresOf = (game: Game, player: string): Structure[] => [...game.structures.values()].filter((structure) => structure.owner === player);
export const limitOf = (player: Player) => structureLimit(player.sect, heroesOf(player));

// ───────────── Lệnh ─────────────

export const structureCommands: Commands = {
  "structure.build"(game, player, { kind, x, y }) {
    const limit = limitOf(player)[kind];
    if (limit <= 0) fail("wrong_sect");
    if (structuresOf(game, player.id).filter((structure) => structure.kind === kind).length >= limit) fail("structure_limit");
    const at = { x, y };
    const homes = [...game.state.players.values()];
    const near = homes.some((home) => (home === player || game.allies(home.id, player.id)) && distance(home, at) <= config.reach);
    if (!near) fail("too_far");
    if (!game.land.canBuildAt(x, y) || seesTrap(game, player.id, at, 1) || homes.some((home) => distance(home, at) < config.clear)) fail("bad_place");
    const { cost, buildSec, lifeMs } = config[kind];
    game.spend(player.id, cost);
    const readyAt = game.now + buildSec * 1000;
    const structure: Structure = { id: game.newId("s"), kind, owner: player.id, x, y, readyAt, expiresAt: readyAt + lifeMs };
    if (kind === "tower") flattenTraps(game, at, 0, player);
    game.addObject(structure);
    if (kind === "trap") game.emit({ type: "trap", player: player.id });
    game.track(player.id, "structure_build", { kind });
    return { structure: structure.id };
  },

  /** Gỡ thì không được hoàn lại gì. */
  "structure.remove"(game, player, { structure: id }) {
    const structure = game.structures.get(id);
    if (!structure || !game.canSee(player.id, id)) fail("target_gone");
    if (structure.owner !== player.id) fail("not_yours");
    game.removeObject(id);
    return null;
  },
};

// ───────────── Bẫy ─────────────

/** Sơn môn chiếm chừng này ô về mỗi phía. */
export const homeReach = (map.strongholdSize - 1) / 2;

const trapsAround = (game: Game, { x, y }: Point, reach: number): Structure[] =>
  [...game.structures.values()].filter((trap) => trap.kind === "trap" && Math.max(Math.abs(trap.x - x), Math.abs(trap.y - y)) <= reach);

/** Trong chừng này ô có bẫy mà người này đang thấy. Bẫy họ không thấy thì không được chặn họ, kẻo họ dò ra. */
export const seesTrap = (game: Game, viewer: string, at: Point, reach: number): boolean =>
  trapsAround(game, at, reach).some(({ id }) => game.canSee(viewer, id));

/** Nhà hoặc tháp dựng lên thì bẫy bên dưới hỏng. Chỉ chủ bẫy được báo, người dựng không hề biết ở đó từng có bẫy. */
export function flattenTraps(game: Game, at: Point, reach: number, by: Player): void {
  for (const trap of trapsAround(game, at, reach)) {
    game.removeObject(trap.id);
    game.notify(trap.owner, { code: "trap_lost", params: { by: by.name } });
  }
}

/**
 * Đạo đang ở chỗ này có làm bẫy sập không. Môn phái máy đi khai thác không có ý gì với ai nên đi qua được. Đạo đang
 * kẹt ở bẫy khác thì chưa đi vào đâu cả.
 */
export function triggers(game: Game, trap: Structure, army: Army, at: Point): boolean {
  if (trap.readyAt > game.now || distance(at, trap) > config.trap.radius || isStuck(game, army)) return false;
  const { owner, mode } = army;
  if (owner === null) return true;
  return owner !== trap.owner && !game.allies(owner, trap.owner) && (isAssault(mode) || !game.player(owner).npc);
}

/** Mỗi bẫy chỉ bắt một đạo rồi hỏng. */
export function springTrap(game: Game, trap: Structure, army: Army): void {
  const owner = game.player(trap.owner);
  const count = countTroops(army.troops);
  const share = config.trap.hurt * (1 + bestOf(heroesOf(owner), "trapDamage"));
  // Bẫy làm bị thương chứ không xóa sổ đạo nào.
  const hurt = takeTroops(army.troops, Math.min(count - 1, Math.round(count * share)));
  const lost = countTroops(hurt);
  army.troops = subtractTroops(army.troops, hurt);
  army.wounded = addTroops(army.wounded, hurt);
  game.removeObject(trap.id);
  holdBack(game, army, config.trap.holdSec * 1000);
  game.effect({ kind: "trap", x: trap.x, y: trap.y, unit: army.id, lost }, trap.x, trap.y);
  for (const id of participants(army)) {
    game.touch(id, "power");
    game.notify(id, { code: "trap_hit", params: { by: owner.name, lost } });
  }
  game.notify(owner.id, { code: "trap_sprung", params: { victim: nameOf(game, army), lost } });
  game.track(owner.id, "trap_sprung", { lost });
}

// ───────────── Tháp ─────────────

/** Tháp đã dựng xong, lấy một lần mỗi nhịp rồi hỏi `guardAt` cho từng đạo. */
export const readyTowers = (game: Game): Structure[] =>
  [...game.structures.values()].filter((structure) => structure.kind === "tower" && structure.readyAt <= game.now);

/** Phần sát thương được tháp của mình hoặc của đồng bang đỡ giúp ở chỗ này. */
export function guardAt(game: Game, towers: readonly Structure[], owner: string, at: Point): number {
  const covered = towers.some((tower) => (tower.owner === owner || game.allies(tower.owner, owner)) && distance(tower, at) <= config.tower.radius);
  return covered ? config.tower.guard : 0;
}

/** Đạo càng nhiều Cơ Quan thì phá càng nhanh: toàn Cơ Quan còn một phần ba thời gian. */
function demolishMs(game: Game, army: Army): number {
  const siege = branchShares(army.troops).siege * armyConfig.siegeWallBreak * (1 + (armyModifiers(game, army).wallBreak ?? 0));
  return Math.ceil((config.tower.demolishSec * 1000) / (1 + siege));
}

/** Tới chân tháp thì bắt tay vào phá. Chủ tháp được báo ngay để còn kịp tới đánh. */
export function startDemolish(game: Game, army: Army): void {
  const tower = army.target?.kind === "structure" ? game.structures.get(army.target.id) : undefined;
  if (!tower || army.owner === null || tower.owner === army.owner || game.allies(tower.owner, army.owner)) return abandonTarget(game, army);
  halt(game, army);
  army.state = "demolish";
  army.demolishAt = game.now + demolishMs(game, army);
  scheduleArmy(game, army);
  game.touch(army.owner, "heroes");
  game.notify(tower.owner, { code: "tower_attacked", params: { by: nameOf(game, army), x: tower.x, y: tower.y } });
}

export function finishDemolish(game: Game, army: Army): void {
  const tower = army.target?.kind === "structure" ? game.structures.get(army.target.id) : undefined;
  if (!tower) return abandonTarget(game, army);
  army.target = null;
  game.effect({ kind: "structure_down", x: tower.x, y: tower.y, structure: tower.kind }, tower.x, tower.y);
  game.notify(tower.owner, { code: "tower_down", params: { by: nameOf(game, army) } });
  game.track(army.owner, "tower_down");
  game.removeObject(tower.id);
  sendHome(game, army);
}
