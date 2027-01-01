/** Những gì trình duyệt được thấy. Chỉ đọc trạng thái. */
import { guild as guildConfig, HEROES, maxArmies } from "@smtb/config";
import type {
  ArmyView,
  GuildSummary,
  GuildView,
  IncomingView,
  MapObject,
  PlayerView,
  ProfileView,
  RallyView,
  StrongholdView,
  Target,
} from "@smtb/protocol";
import { arriveAt, gatherEndsAt, isHostile, nodeLeft, targetPlayer } from "./armies.ts";
import type { Army, Guild, Player, Rally, WorldObject } from "./contract.ts";
import type { Game } from "./game.ts";
import { armySizeOf, infamyAt, isWanted, learnCost, perHour, protectedResources, storage } from "./rules.ts";
import { countTroops } from "./troops.ts";

/** Số quân để vẽ 1, 2, 3, 4 hay 5 nhóm đệ tử. */
const SIZE_STEPS = [200, 500, 1_000, 1_700];
export const BANDIT_NAME = "Sơn tặc";

const round = <T extends Record<string, number>>(res: T): T =>
  Object.fromEntries(Object.entries(res).map(([key, value]) => [key, Math.floor(value)])) as T;

export function playerView(game: Game, player: Player): PlayerView {
  const { id, name, sect, x, y, resAt, buildings, training, healing, troops, wounded, garrisonHero } = player;
  const { items, fragments, learned, tracking, shieldUntil, moraleUntil, relocations, guildId, blocked } = player;
  return {
    id,
    name,
    sect,
    x,
    y,
    power: game.power(id),
    res: round(player.res),
    resAt,
    perHour: perHour(player),
    storage: storage(player),
    protected: protectedResources(player),
    buildings,
    builds: player.builds.map(({ helpedBy, ...queue }) => ({ ...queue, helps: helpedBy.length })),
    training,
    healing,
    troops,
    wounded,
    heroes: heroViews(game, player),
    garrisonHero,
    armySize: armySizeOf(player),
    maxArmies: maxArmies(buildings.main_hall),
    items,
    fragments,
    learned,
    tracking,
    learnCost: learnCost(player),
    infamy: infamyAt(player, game.now),
    shieldUntil,
    moraleUntil,
    relocations,
    guildId,
    incoming: incoming(game, player),
    blocked,
    ...game.activities.playerView(game, player),
  };
}

function heroViews(game: Game, player: Player): PlayerView["heroes"] {
  const owned = HEROES.filter((hero) => player.heroes[hero]);
  return owned.map((hero) => ({ id: hero, ...player.heroes[hero]!, armyId: game.whereIsHero(player.id, hero) }));
}

function incoming(game: Game, player: Player): IncomingView[] {
  const list: IncomingView[] = [];
  for (const army of game.state.armies.values()) {
    if (army.state !== "march" || (army.warnAt ?? 0) > game.now || !isHostile(game, army)) continue;
    if (targetPlayer(game, army.target) !== player.id) continue;
    const owner = army.owner === null ? null : game.state.players.get(army.owner);
    list.push({
      army: army.id,
      fromName: owner?.name ?? BANDIT_NAME,
      fromSect: owner?.sect ?? null,
      arriveAt: arriveAt(army),
      target: army.target!.kind === "army" ? { kind: "army", id: army.target!.id } : { kind: "stronghold" },
      rally: army.mode === "rally",
    });
  }
  return list.sort((a, b) => a.arriveAt - b.arriveAt);
}

export function guildTag(game: Game, player: Player): string | null {
  return player.guildId === null ? null : (game.state.guilds.get(player.guildId)?.tag ?? null);
}

export function strongholdView(game: Game, player: Player): StrongholdView {
  const { id, name, sect, x, y, buildings, shieldUntil, npc } = player;
  return {
    id,
    name,
    sect,
    x,
    y,
    level: buildings.main_hall,
    guild: guildTag(game, player),
    shieldUntil,
    wanted: isWanted(player, game.now),
    power: game.power(id),
    underAttack: game.state.world.sieges[id] !== undefined,
    npc,
  };
}

export function profileView(game: Game, player: Player): ProfileView {
  const guild = player.guildId === null ? undefined : game.state.guilds.get(player.guildId);
  return {
    ...strongholdView(game, player),
    guildName: guild?.name ?? null,
    raids: player.stats.raids,
    bandits: player.stats.bandits,
    heroes: HEROES.filter((hero) => player.heroes[hero]).map((hero) => ({ id: hero, level: player.heroes[hero]!.level })),
    learned: player.learned.length,
  };
}

export function armyView(game: Game, army: Army, viewer: string): ArmyView {
  const owner = army.owner === null ? undefined : game.state.players.get(army.owner);
  const count = countTroops(army.troops);
  const mine = army.owner === viewer || army.parts?.some((part) => part.player === viewer);
  const friendly = mine || (army.owner !== null && game.allies(army.owner, viewer));
  return {
    id: army.id,
    owner: army.owner,
    ownerName: owner?.name ?? BANDIT_NAME,
    sect: owner?.sect ?? null,
    guild: owner ? guildTag(game, owner) : null,
    hero: army.heroes[0] ?? null,
    mode: army.mode,
    state: army.state,
    path: army.path,
    start: army.start,
    speed: army.speed,
    size: 1 + SIZE_STEPS.filter((step) => count >= step).length,
    ...(friendly && {
      own: {
        heroes: army.heroes,
        troops: army.troops,
        initial: countTroops(army.initial),
        target: army.target,
        cargo: round(army.cargo),
        gatherEndsAt: army.state === "gather" ? gatherEndsAt(game, army) : null,
        arriveAt: army.state === "march" || army.state === "return" ? arriveAt(army) : null,
      },
    }),
  };
}

export function objectView(game: Game, object: WorldObject): MapObject {
  switch (object.kind) {
    case "node": {
      const { id, kind, resource, level, x, y, by } = object;
      return { id, kind, resource, level, x, y, left: Math.floor(nodeLeft(game, object)), by };
    }
    case "bandit": {
      const { id, kind, level, x, y, fight } = object;
      return { id, kind, level, x, y, fighting: fight !== undefined };
    }
    case "boss": {
      const { id, kind, level, x, y, hp, maxHp, endsAt } = object;
      return { id, kind, level, x, y, hp: Math.ceil(hp), maxHp, endsAt };
    }
    case "post": {
      const { id, kind, x, y } = object;
      return { id, kind, x, y };
    }
  }
}

// ───────────── Bang hội ─────────────

export function guildSummary(game: Game, guild: Guild): GuildSummary {
  const leader = guild.members.find((member) => member.role === "leader")!;
  return {
    id: guild.id,
    name: guild.name,
    tag: guild.tag,
    members: guild.members.length,
    power: guild.members.reduce((sum, member) => sum + game.power(member.id), 0),
    leader: game.player(leader.id).name,
  };
}

export function guildView(game: Game, guild: Guild, viewer: string, online: ReadonlySet<string>): GuildView {
  const members = guild.members.map((member) => ({ ...member, player: game.player(member.id) }));
  const ids = new Set(guild.members.map((member) => member.id));
  return {
    ...guildSummary(game, guild),
    roster: members.map(({ id, role, player }) => ({ id, name: player.name, role, power: game.power(id), online: online.has(id) })),
    helps: members.flatMap(({ player }) =>
      player.builds
        .filter((queue) => queue.helpedBy.length < guildConfig.maxHelps)
        .map((queue) => ({
          player: player.id,
          name: player.name,
          queue: queue.id,
          building: queue.building,
          level: queue.level,
          helps: queue.helpedBy.length,
          mine: player.id === viewer,
          helped: queue.helpedBy.includes(viewer),
        })),
    ),
    rallies: [...game.state.rallies.values()].filter((rally) => rally.guildId === guild.id).map((rally) => rallyView(game, rally)),
    reinforcements: [...game.state.armies.values()].flatMap((army) =>
      army.mode === "reinforce" && army.owner !== null && army.target?.kind === "stronghold" && ids.has(army.target.id) && army.state !== "return"
        ? [{ host: army.target.id, player: army.owner, hero: army.heroes[0]!, count: countTroops(army.troops) }]
        : [],
    ),
    defense: guild.defense && { wave: guild.defense.wave, nextWaveAt: guild.defense.nextWaveAt, points: guild.defense.points, host: guild.defense.hostPlayer },
    defenseReadyAt: guild.defenseReadyAt,
  };
}

function rallyView(game: Game, rally: Rally): RallyView {
  return {
    id: rally.id,
    leader: rally.leader,
    target: rally.target,
    targetName: targetName(game, rally.target),
    startsAt: rally.startsAt,
    armies: rally.parts.map((part) => ({ player: part.player, hero: part.heroes[0]!, count: countTroops(part.troops) })),
  };
}

export function targetName(game: Game, target: Target): string {
  switch (target.kind) {
    case "stronghold":
      return game.state.players.get(target.id)?.name ?? "";
    case "army": {
      const army = game.state.armies.get(target.id);
      return army?.owner ? game.player(army.owner).name : BANDIT_NAME;
    }
    case "bandit":
    case "boss": {
      const object = game.state.objects.get(target.id);
      const level = object && "level" in object ? object.level : 1;
      return `${target.kind === "bandit" ? BANDIT_NAME : "Ma đầu"} cấp ${level}`;
    }
    default:
      return "";
  }
}

