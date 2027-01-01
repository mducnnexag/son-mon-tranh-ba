/** Dựng thế giới mới, và cho mỏ với sơn tặc mọc lại. */
import { map, npc as npcConfig } from "@smtb/config";
import { activities } from "./activities/index.ts";
import type { GameState, WorldObject } from "./contract.ts";
import { Game, type GameModules } from "./game.ts";
import { terrainOf } from "./land.ts";
import { addNpc, npcSites } from "./npc.ts";
import { nextRandom } from "./rules.ts";
import { footprint, populate } from "./spawn.ts";

export function newWorld(
  { seed, mapSize, now }: { seed: number; mapSize: number; now: number },
  modules: GameModules = { activities },
): GameState {
  const world: GameState["world"] = {
    seed,
    mapSize,
    now: Math.floor(now),
    rng: seed >>> 0,
    nextId: 1,
    respawns: [],
    sieges: {},
    act: modules.activities.createWorldState(now),
  };
  const rng = () => nextRandom(world);
  const terrain = terrainOf(seed, mapSize);
  const walkable = terrain.ground.reduce((sum, _, i) => sum + (terrain.ground[i] !== 0 && terrain.ground[i] !== 3 ? 1 : 0), 0);

  // Môn phái máy chọn đất trước vì cần chỗ rộng, rồi mới rải mỏ và sơn tặc.
  const sites = npcSites(terrain, rng, Math.round(walkable / npcConfig.cellsPerSect));
  const occupied = new Set(sites.flatMap((site) => footprint(terrain, site, true)));
  const spawned = populate(terrain, rng, occupied);
  const id = (prefix: string) => `${prefix}${(world.nextId++).toString(36)}`;
  const objects: WorldObject[] = [
    ...spawned.posts.map((post) => ({ id: id("t"), kind: "post" as const, ...post })),
    ...spawned.nodes.map((node) => ({ id: id("n"), kind: "node" as const, ...node, by: null })),
    ...spawned.bandits.map((bandit) => ({ id: id("b"), kind: "bandit" as const, ...bandit })),
  ];

  const game = new Game({ world, players: [], armies: [], objects, guilds: [], rallies: [] }, modules);
  sites.forEach((site, i) => addNpc(game, site, i));
  return game.snapshot();
}

/** Hẹn giờ mọc lại một mỏ hoặc trại sơn tặc ở nơi khác. */
export function queueRespawn(game: Game, kind: "node" | "bandit"): void {
  const [min, max] = map.respawnMs;
  game.state.world.respawns.push({ at: game.now + game.randomInt(min, max), kind });
  scheduleRespawn(game);
}

export function scheduleRespawn(game: Game): void {
  const { respawns } = game.state.world;
  game.timers.set("respawn:", respawns.length > 0 ? Math.min(...respawns.map((entry) => entry.at)) : null);
}

export function respawn(game: Game): void {
  const { world } = game.state;
  const due = world.respawns.filter((entry) => entry.at <= game.now);
  world.respawns = world.respawns.filter((entry) => entry.at > game.now);
  for (const { kind } of due) game.land.spawn(game, kind);
  scheduleRespawn(game);
}
