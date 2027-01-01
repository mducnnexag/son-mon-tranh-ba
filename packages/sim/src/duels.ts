/** Tỷ võ đầu trận trên bản đồ. Cách so thế nằm ở `combat.ts`, ở đây lo ai ra mặt và báo cho ai. */
import { type SectId, sects, sectStanceChance, type StanceId, STANCES } from "@smtb/config";
import { type Duelist, resolveDuel } from "./combat.ts";
import type { Army, FightState, Player } from "./contract.ts";
import type { Game } from "./game.ts";

/** Thế dùng khi người chơi không chọn. `null` là họ chủ động từ chối. */
export function stanceOr(chosen: StanceId | null | undefined, sect: SectId): StanceId | null {
  return chosen === undefined ? sects[sect].stance : chosen;
}

/** Môn phái máy ra thế quen tay nhiều hơn hai thế kia. Thế giữ nhà thì do thám là thấy. */
export function npcStance(game: Game, sect: SectId): StanceId {
  const favourite = sects[sect].stance;
  return game.random() < sectStanceChance ? favourite : game.pick(STANCES.filter((stance) => stance !== favourite));
}

type Champion = { duelist: Duelist; player: Player; fight: FightState; x: number; y: number };

/** Chủ tướng của đạo; đạo tập kết do người lập ra mặt. `null` nếu là quân máy. */
export function armyChampion(game: Game, army: Army): Champion | null {
  const player = army.owner === null ? undefined : game.state.players.get(army.owner);
  if (!player || !army.fight) return null;
  const [x, y] = army.path[0]!;
  return { duelist: { id: army.id, sect: player.sect, hero: army.heroes[0] ?? null, stance: army.stance }, player, fight: army.fight, x, y };
}

/** Người trấn giữ sơn môn. */
export function hostChampion(player: Player, fight: FightState): Champion {
  const { id, sect, garrisonHero, garrisonStance, x, y } = player;
  return { duelist: { id, sect, hero: garrisonHero, stance: garrisonStance }, player, fight, x, y };
}

/** Gọi một lần, lúc hai bên vừa vào trận. Một bên không có hiệp khách hoặc từ chối thì thôi. */
export function openDuel(game: Game, a: Champion | null, b: Champion | null): void {
  const result = a && b && resolveDuel(a.duelist, b.duelist);
  if (!result) return;
  const { winner } = result;
  Object.assign(a.fight, result.a);
  Object.assign(b.fight, result.b);
  for (const { duelist, player } of [a, b]) game.emit({ type: "duel", player: player.id, won: winner === duelist.id });
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const show = ({ id, hero, stance }: Duelist) => ({ unit: id, hero: hero!, stance: stance! });
  game.effect({ kind: "duel", x, y, a: show(a.duelist), b: show(b.duelist), winner }, x, y);
}
