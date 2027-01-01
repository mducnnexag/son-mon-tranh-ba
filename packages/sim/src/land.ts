import type { Game } from "./game.ts";
import type { Player, WorldObject } from "./contract.ts";
import { canSettle, type Cell, cellKey, findStrongholdSite, footprint, freeCellNear, spawnBandit, spawnNode, starterSpawns } from "./spawn.ts";
import { generateTerrain, isWalkable, type Terrain } from "./terrain.ts";

/** Dựng địa hình tốn thời gian, mà mỗi cặp hạt giống và kích thước luôn cho cùng kết quả. */
const cache = new Map<string, Terrain>();
export function terrainOf(seed: number, size: number): Terrain {
  const key = `${seed}:${size}`;
  let terrain = cache.get(key);
  if (!terrain) {
    terrain = generateTerrain(seed, size);
    if (cache.size >= 4) cache.delete(cache.keys().next().value!);
    cache.set(key, terrain);
  }
  return terrain;
}

/** Địa hình cùng những ô đã có vật. */
export class Land {
  readonly terrain: Terrain;
  readonly #occupied = new Set<number>();

  constructor({ world, players, objects }: Game["state"]) {
    this.terrain = terrainOf(world.seed, world.mapSize);
    for (const player of players.values()) this.addStronghold(player);
    for (const object of objects.values()) this.addObject(object);
  }

  isWalkable(x: number, y: number): boolean {
    return isWalkable(this.terrain, x, y);
  }

  addStronghold(at: Cell): void {
    for (const key of footprint(this.terrain, at, true)) this.#occupied.add(key);
  }

  removeStronghold(at: Cell): void {
    for (const key of footprint(this.terrain, at, true)) this.#occupied.delete(key);
  }

  addObject(object: WorldObject): void {
    this.#occupied.add(cellKey(this.terrain, object.x, object.y));
  }

  removeObject(object: WorldObject): void {
    this.#occupied.delete(cellKey(this.terrain, object.x, object.y));
  }

  /** Dời sơn môn tới đây được không. Chỗ đang ở không tính là vướng. */
  canPlaceStronghold(game: Game, x: number, y: number, self: string): boolean {
    const mover = game.player(self);
    if (mover.x === x && mover.y === y) return false;
    this.removeStronghold(mover);
    const others = [...game.state.players.values()].filter((player) => player !== mover);
    const ok = canSettle(this.terrain, others, this.#occupied, x, y);
    this.addStronghold(mover);
    return ok;
  }

  strongholdPlace(game: Game): Cell | null {
    return findStrongholdSite(this.terrain, () => game.random(), [...game.state.players.values()], this.#occupied);
  }

  freeCellNear(game: Game, x: number, y: number, radius: number): Cell | null {
    return freeCellNear(this.terrain, () => game.random(), this.#occupied, x, y, radius);
  }

  /** Người mới luôn có mỏ và sơn tặc vừa sức ở gần. */
  ensureStarterObjects(game: Game, player: Player): void {
    const objects = [...game.state.objects.values()];
    const nodes = objects.filter((object) => object.kind === "node");
    const bandits = objects.filter((object) => object.kind === "bandit");
    const spawns = starterSpawns(this.terrain, () => game.random(), player, nodes, bandits, this.#occupied);
    for (const node of spawns.nodes) game.addObject({ id: game.newId("n"), kind: "node", ...node, by: null });
    for (const bandit of spawns.bandits) game.addObject({ id: game.newId("b"), kind: "bandit", ...bandit });
  }

  /** Mọc một mỏ hoặc trại sơn tặc ở chỗ trống bất kỳ. */
  spawn(game: Game, kind: "node" | "bandit"): void {
    const rng = () => game.random();
    if (kind === "node") {
      const node = spawnNode(this.terrain, rng, this.#occupied);
      if (node) game.addObject({ id: game.newId("n"), kind, ...node, by: null });
    } else {
      const bandit = spawnBandit(this.terrain, rng, this.#occupied);
      if (bandit) game.addObject({ id: game.newId("b"), kind, ...bandit });
    }
  }
}

