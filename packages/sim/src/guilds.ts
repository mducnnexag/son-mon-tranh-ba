/** Bang hội: thành viên, giúp đỡ, tập kết. Thủ Sơn do hoạt động lo. */
import { guild as config, hermitAid, type Reward, sectRules, unlocks } from "@smtb/config";
import type { Target } from "@smtb/protocol";
import { abandonTarget, aim, checkDeparture, dispatch, dropShield, prepareArmy, takeForce, touchListeners } from "./armies.ts";
import { type Army, GameError, type Guild, type Player, type Rally } from "./contract.ts";
import { stanceOr } from "./duels.ts";
import { admitTroops, takeUpTo } from "./economy.ts";
import type { Commands, Game } from "./game.ts";
import { fail } from "./rules.ts";
import { addTroops, countTroops, subtractTroops } from "./troops.ts";
import { targetName } from "./views.ts";
import { touchSecrets } from "./watch.ts";

const fold = (text: string): string => text.normalize("NFC").toLocaleLowerCase("vi");

function guildOf(game: Game, player: Player): Guild {
  return (player.guildId === null ? undefined : game.state.guilds.get(player.guildId)) ?? fail("not_in_guild");
}

const memberOf = (guild: Guild, player: string) => guild.members.find((member) => member.id === player) ?? fail("target_gone");

/**
 * Ở môn phái ẩn cư lúc nào cũng có người trượt dốc, rắn cắn, luyện sai, nên không hỏi tới số quân bị thương của họ và
 * cũng không làm quân họ đông thêm. Không cần vào bang, chung thời gian chờ với chữa giúp đồng bang.
 */
function aidHermit(game: Game, player: Player, hermit: Player): { healed: number; reward: Reward } {
  if (player.sect !== "nga_mi") fail("wrong_sect");
  if (player.aidReadyAt > game.now) fail("on_cooldown");
  if (game.state.world.sieges[hermit.id]) fail("busy");
  const { healed, silver, reward } = hermitAid(player.buildings.clinic, hermit.buildings.main_hall);
  game.spend(player.id, { silver });
  player.aidReadyAt = game.now + sectRules.nga_mi.aidCooldownMs;
  game.touch(player.id, "aidReadyAt");
  // Chỉ kể phần ác danh giảm được thật.
  const { infamy = 0, ...gift } = reward;
  const eased = Math.max(infamy, -game.infamyOf(player.id));
  const given = game.give(player.id, eased < 0 ? { ...gift, infamy: eased } : gift);
  game.effect({ kind: "aid", x: hermit.x, y: hermit.y, stronghold: hermit.id, count: healed }, hermit.x, hermit.y);
  game.emit({ type: "aid", player: player.id });
  game.track(player.id, "aid", { count: healed, npc: true });
  return { healed, reward: given };
}

export const guildCommands: Commands = {
  "guild.create"(game, player, { name, tag }) {
    if (player.guildId !== null) fail("already_in_guild");
    if (player.buildings.main_hall < unlocks.guild) fail("requires_main_hall");
    const taken = [...game.state.guilds.values()].some((guild) => fold(guild.name) === fold(name) || fold(guild.tag) === fold(tag));
    if (taken) fail("guild_name_taken");
    game.spend(player.id, { silver: config.createCost });
    const guild: Guild = {
      id: game.newId("g"),
      name,
      tag,
      createdAt: game.now,
      members: [],
      defense: null,
      defenseReadyAt: game.now,
    };
    game.state.guilds.set(guild.id, guild);
    enter(game, guild, player, "leader");
    return null;
  },

  "guild.join"(game, player, { guild: id }) {
    if (player.guildId !== null) fail("already_in_guild");
    const guild = game.state.guilds.get(id) ?? fail("target_gone");
    if (guild.members.length >= config.maxMembers) fail("guild_full");
    for (const member of guild.members) game.notify(member.id, { code: "guild_joined", params: { name: player.name } });
    enter(game, guild, player, "member");
    return null;
  },

  "guild.leave"(game, player) {
    leave(game, guildOf(game, player), player);
    return null;
  },

  "guild.kick"(game, player, { player: id }) {
    const guild = guildOf(game, player);
    const actor = memberOf(guild, player.id);
    const target = memberOf(guild, id);
    const allowed = actor.role === "leader" ? target !== actor : actor.role === "deputy" && target.role === "member";
    if (!allowed) fail("no_permission");
    leave(game, guild, game.player(id));
    game.notify(id, { code: "guild_kicked", params: { guild: guild.name } });
    return null;
  },

  "guild.role"(game, player, { player: id, role }) {
    const guild = guildOf(game, player);
    const actor = memberOf(guild, player.id);
    const target = memberOf(guild, id);
    if (actor.role !== "leader" || target === actor) fail("no_permission");
    if (target.role === role) fail("nothing_to_do");
    if (role === "leader") actor.role = "deputy";
    target.role = role;
    game.notify(id, { code: "guild_role", params: { role } });
    game.touchGuild(guild.id);
    return null;
  },

  "guild.help"(game, player) {
    const guild = guildOf(game, player);
    let helped = 0;
    for (const { id } of guild.members) {
      const mate = game.player(id);
      if (mate === player) continue;
      let count = 0;
      for (const queue of mate.builds) {
        if (queue.helpedBy.includes(player.id) || queue.helpedBy.length >= config.maxHelps) continue;
        queue.helpedBy.push(player.id);
        const seconds = Math.max(config.helpMinSec, ((queue.end - queue.start) / 1000) * config.helpShare);
        // Không hoàn tất ngay: để dưới một giây thì nhịp sau tự xong.
        queue.end = Math.max(game.now, Math.round(queue.end - seconds * 1000));
        count++;
      }
      if (count === 0) continue;
      helped += count;
      game.schedulePlayer(mate);
      game.touch(mate.id, "builds");
      game.notify(mate.id, { code: "guild_helped", params: { name: player.name, count } });
    }
    if (helped === 0) fail("nothing_to_do");
    game.touchGuild(guild.id);
    game.emit({ type: "help", player: player.id, count: helped });
    return { helped };
  },

  /** Nga Mi chữa ngay cho đồng bang hoặc môn phái ẩn cư, tốn bạc của người chữa. Người nặng nhất được chữa trước. */
  "guild.aid"(game, player, { player: id }) {
    const hermit = game.state.players.get(id);
    if (hermit?.npc) return aidHermit(game, player, hermit);
    const guild = guildOf(game, player);
    if (player.sect !== "nga_mi") fail("wrong_sect");
    const patient = game.player(memberOf(guild, id).id);
    if (patient === player) fail("bad_target");
    if (player.aidReadyAt > game.now) fail("on_cooldown");
    if (countTroops(patient.wounded) === 0) fail("nothing_to_do");
    // Đang bị đánh thì Dược Lư không mở cửa: một chạm mà thêm cả trăm quân giữa trận thì người đánh không kịp trở tay.
    if (game.state.world.sieges[patient.id]) fail("busy");
    const healed = takeUpTo(patient.wounded, sectRules.nga_mi.aidPerClinic * player.buildings.clinic);
    const count = countTroops(healed);
    game.spend(player.id, { silver: count * sectRules.nga_mi.aidSilverPerTroop });
    player.aidReadyAt = game.now + sectRules.nga_mi.aidCooldownMs;
    patient.wounded = subtractTroops(patient.wounded, healed);
    patient.troops = addTroops(patient.troops, healed);
    game.touch(player.id, "aidReadyAt");
    game.touch(patient.id, "wounded", "troops");
    game.notify(patient.id, { code: "aided", params: { by: player.name, count } });
    game.effect({ kind: "aid", x: patient.x, y: patient.y, stronghold: patient.id, count }, patient.x, patient.y);
    game.emit({ type: "help", player: player.id, count: 1 });
    game.emit({ type: "aid", player: player.id });
    game.track(player.id, "aid", { count, npc: false });
    return { healed: count };
  },

  "rally.create"(game, player, { target: wanted, heroes, troops, waitSec, stance }) {
    const guild = guildOf(game, player);
    if (player.buildings.main_hall < unlocks.rally) fail("requires_main_hall");
    const target = rallyTarget(game, player, wanted);
    checkDeparture(game, player, heroes, troops);
    const rally: Rally = {
      id: game.newId("r"),
      guildId: guild.id,
      leader: player.id,
      target,
      stance: stanceOr(stance, player.sect),
      startsAt: game.now + waitSec * 1000,
      parts: [{ player: player.id, heroes, troops: addTroops(troops, {}) }],
    };
    takeForce(game, player, heroes, troops);
    game.state.rallies.set(rally.id, rally);
    game.timers.set(`rally:${rally.id}`, rally.startsAt);
    game.touchRally(rally);
    game.touch(player.id, "heroes");
    for (const member of guild.members) {
      if (member.id !== player.id) game.notify(member.id, { code: "rally_started", params: { name: player.name, target: targetName(game, target) } });
    }
    return null;
  },

  "rally.join"(game, player, { rally: id, heroes, troops }) {
    const rally = game.state.rallies.get(id);
    if (!rally || rally.guildId !== player.guildId) fail("rally_closed");
    if (rally.parts.some((part) => part.player === player.id)) fail("busy");
    if (rally.parts.length >= config.rallyMaxArmies) fail("rally_closed");
    if (rally.target.kind === "stronghold" && rally.target.id === player.id) fail("bad_target");
    checkDeparture(game, player, heroes, troops);
    takeForce(game, player, heroes, troops);
    rally.parts.push({ player: player.id, heroes, troops: addTroops(troops, {}) });
    game.touchRally(rally);
    game.touch(player.id, "heroes");
    return null;
  },

  /** Người dẫn thì hủy cả tập kết, người góp quân thì rút phần của mình. */
  "rally.cancel"(game, player, { rally: id }) {
    const rally = game.state.rallies.get(id) ?? fail("rally_closed");
    if (!rally.parts.some((part) => part.player === player.id)) fail("no_permission");
    withdraw(game, rally, player.id);
    return null;
  },

  "chat.block"(game, player, { player: id, blocked }) {
    if (id === player.id || !game.state.players.has(id)) fail("bad_target");
    player.blocked = player.blocked.filter((other) => other !== id);
    if (blocked) player.blocked.push(id);
    game.touch(player.id, "blocked");
    return null;
  },

  "profile.get"(game, _player, { player: id }) {
    return game.profile(id);
  },
};

function enter(game: Game, guild: Guild, player: Player, role: "leader" | "member"): void {
  guild.members.push({ id: player.id, role, joinedAt: game.now });
  player.guildId = guild.id;
  game.touch(player.id, "guildId", "incoming");
  game.touchGuild(guild.id);
  touchShared(game, guild);
  game.emit({ type: "guild_join", player: player.id, guild: guild.id });
  game.track(player.id, "guild_join");
}

/** Ai là đồng minh vừa đổi, nên phần chỉ đồng minh thấy trên mỗi đạo, mỗi bẫy cũng đổi. */
function touchShared(game: Game, guild: Guild): void {
  const ids = new Set(guild.members.map((member) => member.id));
  for (const army of game.state.armies.values()) if (army.owner !== null && ids.has(army.owner)) game.touchArmy(army);
  touchSecrets(game, guild.id, ids);
  touchListeners(game, guild.id);
}

function leave(game: Game, guild: Guild, player: Player): void {
  for (const rally of [...game.state.rallies.values()]) {
    if (rally.guildId === guild.id && rally.parts.some((part) => part.player === player.id)) withdraw(game, rally, player.id);
  }
  touchShared(game, guild);
  const leaver = memberOf(guild, player.id);
  guild.members = guild.members.filter((member) => member !== leaver);
  player.guildId = null;
  // Viện binh hai chiều không còn lý do ở lại.
  const reinforces = (army: Army) =>
    army.mode === "reinforce" && army.target?.kind === "stronghold" && (army.owner === player.id || army.target.id === player.id);
  for (const army of [...game.state.armies.values()]) if (reinforces(army)) abandonTarget(game, army);
  game.touch(player.id, "guildId", "incoming");

  if (guild.members.length === 0) {
    game.removeGuild(guild.id);
    return;
  }
  if (leaver.role === "leader") {
    const heir = guild.members.find((member) => member.role === "deputy") ?? guild.members[0]!;
    heir.role = "leader";
  }
  game.touchGuild(guild.id);
}

// ───────────── Tập kết ─────────────

function rallyTarget(game: Game, player: Player, target: Target): Target {
  if (target.kind !== "stronghold" && target.kind !== "bandit" && target.kind !== "boss") fail("bad_target");
  return aim(game, player, "rally", target).target;
}

/** Trả quân về nhà ngay vì họ chưa lên đường. Người dẫn rút thì tan cả tập kết. */
function withdraw(game: Game, rally: Rally, player: string): void {
  const disband = rally.leader === player;
  const leaving = disband ? rally.parts : rally.parts.filter((part) => part.player === player);
  rally.parts = rally.parts.filter((part) => !leaving.includes(part));
  for (const part of leaving) {
    const owner = game.player(part.player);
    admitTroops(game, owner, part.troops);
    game.touch(owner.id, "troops", "heroes");
    if (part.player !== player) game.notify(part.player, { code: "rally_cancelled" });
  }
  if (disband) game.removeRally(rally);
  else game.touchRally(rally);
}

/** Hết giờ chờ: gom quân mọi người thành một đạo, xuất phát từ sơn môn người dẫn. */
export function startRally(game: Game, rally: Rally): void {
  const leader = game.player(rally.leader);
  let army: Army;
  try {
    const { to } = aim(game, leader, "rally", rally.target);
    army = prepareArmy(game, {
      owner: leader.id,
      mode: "rally",
      heroes: rally.parts[0]!.heroes,
      heroLevel: leader.heroes[rally.parts[0]!.heroes[0]!]!.level,
      troops: rally.parts.reduce((sum, part) => addTroops(sum, part.troops), {}),
      target: rally.target,
      stance: rally.stance,
      from: leader,
      to,
      extra: { parts: rally.parts },
    });
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    // Mục tiêu đã mất hoặc vừa có khiên.
    withdraw(game, rally, rally.leader);
    game.notify(rally.leader, { code: "rally_cancelled" });
    return;
  }
  game.removeRally(rally);
  for (const part of rally.parts) {
    dropShield(game, game.player(part.player), rally.target);
    game.touch(part.player, "heroes");
  }
  dispatch(game, army);
}
