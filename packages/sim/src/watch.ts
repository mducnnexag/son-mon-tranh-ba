/**
 * Canh chừng: bẫy sập, quân nấp đánh úp, và ai nhận ra được bẫy với quân nấp. Chạy mỗi nhịp nên chỉ làm khi trên bản đồ
 * thật sự có bẫy hoặc quân nấp, và mỗi đạo chỉ tính vị trí một lần.
 *
 * Quân nấp đánh úp mọi đạo đang đi của người khác bang, kể cả môn phái máy và quân đang chở hàng về. Chim câu, và
 * quân đang về tay không, thì để đi: không có gì để lấy, và người vừa thua một trận không bị đánh thêm lần nữa.
 * Ai nhận ra chỗ nấp mà kéo thẳng tới thì đánh nhau bình thường.
 */
import { HEROES, type HeroId, heroes as heroSpecs, sectRules, structures as structureConfig } from "@smtb/config";
import { dropShield, locate, participants } from "./armies.ts";
import { engage } from "./battles.ts";
import type { Army, Structure } from "./contract.ts";
import { meetConvoy } from "./convoys.ts";
import type { Game } from "./game.ts";
import { sumResources } from "./rules.ts";
import { readyTowers, springTrap, triggers } from "./structures.ts";
import { countTroops } from "./troops.ts";
import { BANDIT_NAME } from "./views.ts";

/** Người này có thấy thứ đó không. Luôn đúng, trừ quân đang nấp và bẫy của người khác bang. Máy chủ gọi rất nhiều lần. */
export function canSee(game: Game, viewer: string, id: string): boolean {
  const army = game.state.armies.get(id);
  if (army && army.state !== "ambush") return true;
  const secret = army ?? game.structures.get(id);
  if (!secret || (!army && (secret as Structure).kind !== "trap") || secret.owner === viewer) return true;
  const guild = game.state.players.get(viewer)?.guildId ?? null;
  if (guild !== null && secret.owner !== null && game.state.players.get(secret.owner)?.guildId === guild) return true;
  return secret.seenBy?.some((key) => key === viewer || key === guild) ?? false;
}

/** Cạnh của ô lớn, tính bằng ô bản đồ. */
const BLOCK = 16;
const blockOf = (x: number, y: number): number => Math.floor(y / BLOCK) * 4_096 + Math.floor(x / BLOCK);

/** Xếp vào các ô lớn mà tầm của từng thứ chạm tới, để sau đó mỗi điểm chỉ phải hỏi một ô. */
function spreadOut<T extends { x: number; y: number; radius: number }>(items: readonly T[]): Map<number, T[]> {
  const blocks = new Map<number, T[]>();
  for (const item of items) {
    const { x, y, radius } = item;
    for (let by = Math.floor((y - radius) / BLOCK); by <= Math.floor((y + radius) / BLOCK); by++) {
      for (let bx = Math.floor((x - radius) / BLOCK); bx <= Math.floor((x + radius) / BLOCK); bx++) {
        const key = by * 4_096 + bx;
        const list = blocks.get(key);
        if (list) list.push(item);
        else blocks.set(key, [item]);
      }
    }
  }
  return blocks;
}

type Snare = { x: number; y: number; radius: number; trap: Structure | null; army: Army | null; prey: Army | null; away: number };

export function watchTick(game: Game): void {
  const snares: Snare[] = [];
  for (const structure of game.structures.values()) {
    if (structure.kind !== "trap") continue;
    snares.push({ x: structure.x, y: structure.y, radius: structureConfig.trap.radius, trap: structure, army: null, prey: null, away: 0 });
  }
  const radius = sectRules.duong_mon.ambushRadius;
  for (const army of game.state.armies.values()) {
    if (army.state !== "ambush") continue;
    const [x, y] = army.path[0]!;
    snares.push({ x, y, radius, trap: null, army, prey: null, away: radius });
  }
  if (snares.length === 0) return;

  const blocks = spreadOut(snares);
  for (const army of game.state.armies.values()) {
    if ((army.state !== "march" && army.state !== "return") || army.mode === "scout" || countTroops(army.troops) === 0) continue;
    const at = locate(army, game.now);
    for (const snare of blocks.get(blockOf(at.x, at.y)) ?? []) {
      if (snare.trap) {
        if (!triggers(game, snare.trap, army, at)) continue;
        springTrap(game, snare.trap, army);
        snare.trap = null;
      } else if (snare.army) {
        const away = Math.hypot(at.x - snare.x, at.y - snare.y);
        if (away > snare.away || !isPrey(game, snare.army, army)) continue;
        snare.prey = army;
        snare.away = away;
      }
    }
  }
  for (const { army, prey } of snares) if (army && prey) ambush(game, army, prey);
  updateSight(game, snares.flatMap(({ trap, army }) => trap ?? (army?.state === "ambush" ? army : [])));
}

// ───────────── Đánh úp ─────────────

function isPrey(game: Game, lurking: Army, { owner, state, target, parts, cargo, convoy }: Army): boolean {
  const lurker = lurking.owner!;
  // Kẻ đang nhắm thẳng vào đạo nấp thì đã biết nó ở đâu, không còn gì bất ngờ: để họ tới rồi đánh như thường.
  if (target?.kind === "army" && target.id === lurking.id) return false;
  // Đoàn chở của chỉ sập bẫy của người nó đi ngang qua, để không ai hớt tay trên khi cùng nấp dọc đường.
  if (convoy) return convoy.player === lurker;
  // Quân sơn tặc chỉ là địch khi nó kéo tới nhà mình hoặc nhà đồng bang.
  if (owner === null) return target?.kind === "stronghold" && (target.id === lurker || game.allies(target.id, lurker));
  if (owner === lurker || game.allies(owner, lurker) || parts?.some((part) => part.player === lurker)) return false;
  return state !== "return" || sumResources(cargo) >= 1;
}

/** Xông ra đánh đạo gần nhất vừa đi ngang. Nhiều đạo cùng nấp một chỗ thì cùng xông ra trong một nhịp. */
function ambush(game: Game, army: Army, victim: Army): void {
  const owner = game.player(army.owner!);
  const [x, y] = army.path[0]!;
  // Từ đây là một đạo đi đánh như mọi đạo khác: mất khiên, đuổi theo nếu địch chạy, thắng thì mang của về.
  army.mode = "attack";
  army.target = { kind: "army", id: victim.id };
  dropShield(game, owner, army.target);
  game.effect({ kind: "ambush", x, y, unit: army.id, target: victim.id }, x, y);
  for (const id of participants(victim)) game.notify(id, { code: "ambushed", params: { by: owner.name } });
  const name = victim.owner === null ? BANDIT_NAME : game.player(victim.owner).name;
  game.notify(owner.id, { code: "ambush_sprung", params: { victim: name, x, y } });
  if (victim.convoy) meetConvoy(game, owner);
  engage(game, army, true);
  game.emit({ type: "ambush", player: owner.id });
  game.track(owner.id, "ambush", { npc: victim.owner === null || game.player(victim.owner).npc });
}

// ───────────── Nhận ra ─────────────

type Lookout = { key: string; x: number; y: number; radius: number };
type Secret = Army | Structure;

const KEEN: readonly HeroId[] = HEROES.filter((id) => heroSpecs[id].passive?.detect);
const keenness = (hero: HeroId | undefined): number => (hero ? (heroSpecs[hero].passive?.detect ?? 0) : 0);

/**
 * Ai đang canh ở đâu. Tháp báo cho cả bang. Cái Bang, và Mạc Thiên Lý dù là của phái nào, nhận ra quanh sơn môn và
 * quanh đạo đang dẫn, chỉ riêng chủ nhân thấy. Môn phái máy không cần biết.
 */
function lookouts(game: Game): Lookout[] {
  const list: Lookout[] = readyTowers(game).map(({ owner, x, y }) => ({
    key: game.player(owner).guildId ?? owner,
    x,
    y,
    radius: structureConfig.tower.radius,
  }));
  for (const player of game.people) {
    const base = player.sect === "cai_bang" ? sectRules.cai_bang.detect : 0;
    const keen = KEEN.filter((id) => player.heroes[id]);
    if (base === 0 && keen.length === 0) continue;
    for (const army of game.armiesOf(player.id)) {
      const radius = Math.max(base, army.owner === player.id ? keenness(army.heroes[0]) : 0);
      if (radius > 0 && army.mode !== "scout" && countTroops(army.troops) > 0) list.push({ key: player.id, ...locate(army, game.now), radius });
    }
    const home = Math.max(base, ...keen.filter((id) => game.whereIsHero(player.id, id) === null).map(keenness));
    if (home > 0) list.push({ key: player.id, x: player.x, y: player.y, radius: home });
  }
  return list;
}

/** Ghi lại ai đang thấy từng thứ. Có đổi thì báo ra, để máy chủ gửi hoặc rút lại. */
export function updateSight(game: Game, secrets: readonly Secret[]): void {
  if (secrets.length === 0) return;
  const blocks = spreadOut(lookouts(game));
  for (const secret of secrets) {
    const { x, y } = "path" in secret ? { x: secret.path[0]![0], y: secret.path[0]![1] } : secret;
    const owner = game.player(secret.owner!);
    const keys: string[] = [];
    for (const watcher of blocks.get(blockOf(x, y)) ?? []) {
      if (Math.hypot(watcher.x - x, watcher.y - y) > watcher.radius || keys.includes(watcher.key)) continue;
      const friendly = watcher.key === owner.id || watcher.key === owner.guildId || game.allies(watcher.key, owner.id);
      if (!friendly) keys.push(watcher.key);
    }
    keys.sort();
    const before = secret.seenBy ?? [];
    if (keys.length === before.length && keys.every((key, i) => key === before[i])) continue;
    if (keys.length > 0) secret.seenBy = keys;
    else delete secret.seenBy;
    if ("path" in secret) game.touchArmy(secret);
    else game.touchObject(secret);
  }
}

/** Người trong bang đổi thì thứ cả bang cùng thấy, hoặc cùng giấu, cũng đổi. */
export function touchSecrets(game: Game, guild: string, members: ReadonlySet<string>): void {
  const concerns = (secret: Secret) => (secret.owner !== null && members.has(secret.owner)) || secret.seenBy?.includes(guild) === true;
  for (const structure of game.structures.values()) if (concerns(structure)) game.touchObject(structure);
  for (const army of game.state.armies.values()) if (army.state === "ambush" && concerns(army)) game.touchArmy(army);
}
