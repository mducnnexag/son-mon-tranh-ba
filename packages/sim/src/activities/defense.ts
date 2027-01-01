/** Thủ Sơn: tám đợt quân máy kéo tới sơn môn của người mở, cả bang đồn trú cùng giữ, điểm chung cho cả bang. */
import { defense, DEFENSE_MILESTONES, DEFENSE_REWARD, guildDefense, type Troops, unlocks } from "@smtb/config";
import type { Notice } from "@smtb/protocol";
import { type GameCore, GameError, type GameEvent, type Guild } from "../contract.ts";
import { dayEnd } from "./day.ts";
import { fail, type Handlers, mergeRewards, scaledFor } from "./shared.ts";

const TAG = "defense:";
const tagOf = (guild: string, wave: number) => `${TAG}${guild}:${wave}`;

function tellGuild(game: GameCore, guild: Guild, notice: Notice): void {
  for (const member of guild.members) game.notify(member.id, notice);
}

export const defenseCommands: Handlers = {
  "defense.start"(game, player) {
    const guild = (player.guildId !== null && game.state.guilds.get(player.guildId)) || fail("not_in_guild");
    const role = guild.members.find((member) => member.id === player.id)?.role;
    if (role !== "leader" && role !== "deputy") fail("no_permission");
    if (guild.defense) fail("busy");
    if (guild.defenseReadyAt > game.now) fail("on_cooldown");
    if (guild.members.length < guildDefense.minMembers) fail("no_permission");

    const others = Math.min(defense.maxMembersCounted, guild.members.length - 1);
    const firstWave = game.now + defense.prepareMs;
    guild.defense = { wave: 0, nextWaveAt: firstWave, points: 0, hostPlayer: player.id };
    guild.defenseReadyAt = dayEnd(game.now);
    game.state.world.act.defenses[guild.id] = {
      size: Math.round(game.armySize(player.id) * (1 + defense.perMember * others)),
      repelled: 0,
      endsAt: firstWave + (guildDefense.waves - 1) * guildDefense.waveGapMs + defense.timeoutMs,
    };
    game.touchGuild(guild.id);
    tellGuild(game, guild, { code: "defense_wave", params: { wave: 0, host: player.name } });
    game.track(player.id, "defense_start", { members: guild.members.length });
    return null;
  },
};

/** Mỗi đợt trộn cả ba nhánh nhưng nghiêng về một nhánh, xoay vòng để người giữ phải đổi quân. */
function waveTroops(size: number, wave: number, second: boolean): Troops {
  const count = Math.max(10, Math.round(size * defense.waves[wave - 1]!));
  const order = (["guard", "swift", "ranged"] as const).map((branch, i) => ({ branch, share: (wave - 1) % 3 === i ? 0.6 : 0.2 }));
  return Object.fromEntries(order.map(({ branch, share }) => [`${branch}${second ? 2 : 1}`, Math.round(count * share)]));
}

/** Nơi quân kéo tới, xoay quanh sơn môn theo từng đợt. Chỗ đó bị chặn thì thử hướng kế bên, rồi lùi gần lại. */
function wavePlace(game: GameCore, host: { x: number; y: number }, wave: number): { x: number; y: number } | null {
  for (const distance of [defense.distance, defense.distance / 2]) {
    for (let turn = 0; turn < 8; turn++) {
      const angle = ((wave * 3 + turn) * Math.PI) / 4;
      const cell = game.freeCellNear(Math.round(host.x + Math.cos(angle) * distance), Math.round(host.y + Math.sin(angle) * distance), 4);
      if (cell) return cell;
    }
  }
  return null;
}

export function tickDefenses(game: GameCore): void {
  const { defenses } = game.state.world.act;
  for (const id of Object.keys(defenses)) {
    const guild = game.state.guilds.get(id);
    const state = defenses[id]!;
    const host = guild?.defense && game.state.players.get(guild.defense.hostPlayer);
    if (!guild?.defense || !host) {
      // Bang đã giải tán giữa trận.
      delete defenses[id];
      continue;
    }
    if (guild.defense.wave < guildDefense.waves && game.now >= guild.defense.nextWaveAt) launchWave(game, guild, host, state.size);
    const waiting = [...game.state.armies.values()].some((army) => army.tag?.startsWith(tagOf(id, 0).slice(0, -1)));
    if ((guild.defense.wave >= guildDefense.waves && !waiting) || game.now >= state.endsAt) finishDefense(game, guild);
  }
}

function launchWave(game: GameCore, guild: Guild, host: { id: string; x: number; y: number; buildings: { main_hall: number } }, size: number): void {
  const state = guild.defense!;
  const wave = ++state.wave;
  state.nextWaveAt = game.now + guildDefense.waveGapMs;
  game.touchGuild(guild.id);
  const level = host.buildings.main_hall;
  if (sendWave(game, guild, host, waveTroops(size, wave, level > unlocks.secondTier), wave, level + Math.floor(wave / 2))) {
    tellGuild(game, guild, { code: "defense_wave", params: { wave } });
  } else {
    // Không có đường tới sơn môn: coi như đợt này lạc đường, bang vẫn được điểm.
    repel(game, guild, wave);
  }
}

function sendWave(game: GameCore, guild: Guild, host: { id: string; x: number; y: number }, troops: Troops, wave: number, heroLevel: number): boolean {
  const from = wavePlace(game, host, wave);
  if (!from) return false;
  try {
    game.launchNpcArmy({ from, target: { kind: "stronghold", id: host.id }, troops, heroLevel, tag: tagOf(guild.id, wave) });
    return true;
  } catch (error) {
    if (error instanceof GameError) return false;
    throw error;
  }
}

function repel(game: GameCore, guild: Guild, wave: number): void {
  const state = game.state.world.act.defenses[guild.id];
  if (!guild.defense || !state) return;
  guild.defense.points += defense.points[wave - 1] ?? 0;
  state.repelled++;
  game.touchGuild(guild.id);
}

/** Đạo quân máy của Thủ Sơn vừa tan. Nó thua nghĩa là bang đã giữ được. */
export function endTaggedArmy(game: GameCore, event: GameEvent & { type: "tagged_army_end" }): void {
  if (!event.tag.startsWith(TAG)) return;
  const [guildId, wave] = event.tag.slice(TAG.length).split(":") as [string, string];
  const guild = game.state.guilds.get(guildId);
  if (guild && !event.won) repel(game, guild, Number(wave));
}

function finishDefense(game: GameCore, guild: Guild): void {
  const { defenses } = game.state.world.act;
  const { points } = guild.defense!;
  const waves = defenses[guild.id]!.repelled;
  guild.defense = null;
  delete defenses[guild.id];
  for (const army of [...game.state.armies.values()]) {
    if (army.tag?.startsWith(`${TAG}${guild.id}:`)) army.tag = "defense_over";
  }
  game.touchGuild(guild.id);
  const gifts = DEFENSE_MILESTONES.filter((milestone) => points >= milestone.points).map((milestone) => milestone.reward);
  for (const { id } of guild.members) {
    const player = game.state.players.get(id);
    if (!player || points === 0) continue;
    const reward = game.give(id, mergeRewards(scaledFor(player, DEFENSE_REWARD, points / 100), ...gifts));
    game.report(id, { kind: "guild_defense", waves, points, reward });
  }
  tellGuild(game, guild, { code: "defense_end", params: { waves, points } });
  game.track(null, "defense_end", { waves, points, members: guild.members.length });
}
