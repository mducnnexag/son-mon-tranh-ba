import type { ArmyView, CommandArgs, CommandName, PlayerView } from "@smtb/protocol";
import type { Reward, SectId } from "@smtb/config";
import { GameError, type Army, type GameApi, type GameOutput, type GameState, type Guild, type Player, type WorldObject } from "@smtb/sim";

const empty = (): GameOutput => ({
  players: new Map(),
  strongholds: new Set(),
  armies: new Set(),
  objects: new Set(),
  guilds: new Set(),
  rallies: new Set(),
  removed: { armies: [], objects: [], guilds: [], rallies: [] },
  world: false,
  activity: false,
  fights: [],
  effects: [],
  reports: [],
  notices: [],
  analytics: [],
});

export function emptyState(now = 0): GameState {
  return {
    world: { seed: 42, mapSize: 256, now, rng: 1, nextId: 1, respawns: [], sieges: {}, act: {} as never },
    players: [],
    armies: [],
    objects: [],
    guilds: [],
    rallies: [],
  };
}

/** Lõi giả, chỉ đủ để thử máy chủ: không có luật chơi, bài kiểm thử tự đổi trạng thái. */
export class FakeGame implements GameApi {
  readonly state;
  out = empty();
  /** Các lệnh đã chạy thật, để biết lệnh gửi lại có bị chạy hai lần không. */
  executed: { player: string; name: string; args: unknown }[] = [];
  onExecute: (player: string, name: CommandName, args: never) => unknown = () => null;
  onAdvance: () => void = () => {};

  constructor(state: GameState = emptyState()) {
    const index = <T extends { id: string }>(list: T[]) => new Map(list.map((item) => [item.id, item]));
    this.state = {
      world: state.world,
      players: index(state.players),
      armies: index(state.armies),
      objects: index(state.objects),
      guilds: index(state.guilds),
      rallies: index(state.rallies),
    };
  }

  give(player: string, reward: Reward): Reward {
    this.executed.push({ player, name: "give", args: reward });
    return reward;
  }

  get now(): number {
    return this.state.world.now;
  }
  advance(now: number): void {
    this.state.world.now = now;
    this.onAdvance();
  }
  execute<K extends CommandName>(player: string, name: K, args: CommandArgs[K]) {
    this.executed.push({ player, name, args });
    return this.onExecute(player, name, args as never) as never;
  }
  addPlayer(input: { id: string; name: string; sect: SectId; npc?: boolean }): Player {
    if (input.name === "Hết Chỗ") throw new GameError("bad_place");
    const player = { ...input, npc: input.npc ?? false, x: 10, y: 10, guildId: null, blocked: [], stats: { raids: 0, bandits: 0 } } as unknown as Player;
    this.state.players.set(player.id, player);
    this.touch(player.id, "power");
    return player;
  }
  takeOutput(): GameOutput {
    const { out } = this;
    this.out = empty();
    return out;
  }
  snapshot(): GameState {
    throw new Error("không dùng");
  }

  touch(player: string, ...keys: (keyof PlayerView)[]): void {
    this.out.players.set(player, new Set([...(this.out.players.get(player) ?? []), ...keys]));
    this.out.strongholds.add(player);
  }
  putArmy(army: Partial<Army> & { id: string }): void {
    const before = this.state.armies.get(army.id) ?? { owner: null, mode: "attack", state: "march", speed: 1, start: 0, path: [[0, 0]], target: null, troops: {} };
    this.state.armies.set(army.id, { ...before, ...army } as Army);
    this.out.armies.add(army.id);
  }
  removeArmy(id: string): void {
    this.state.armies.delete(id);
    this.out.removed.armies.push(id);
  }
  putObject(object: WorldObject): void {
    this.state.objects.set(object.id, object);
    this.out.objects.add(object.id);
  }

  playerView(id: string): PlayerView {
    const player = this.state.players.get(id) as Player & { incoming?: string[]; power?: number };
    const incoming = (player.incoming ?? []).map((army) => ({ army }));
    return { id, name: player.name, power: player.power ?? 0, res: player.res, resAt: player.resAt, guildId: player.guildId, incoming } as unknown as PlayerView;
  }
  strongholdView(id: string) {
    const { name, sect, x, y, npc } = this.state.players.get(id)!;
    const { power = 0 } = this.state.players.get(id) as { power?: number };
    return { id, name, sect, x, y, level: 1, guild: null, shieldUntil: 0, wanted: false, power, underAttack: false, npc };
  }
  /** Cố ý luôn kèm `own`: máy chủ phải tự gỡ ra dù lõi có sót. */
  armyView(id: string): ArmyView {
    const { owner, mode, state, path, start, speed, troops, target } = this.state.armies.get(id)!;
    const own = { heroes: [], troops, initial: 0, target, cargo: { food: 0, wood: 0, iron: 0, silver: 0 }, gatherEndsAt: null, arriveAt: 1, stance: null };
    return { id, owner, ownerName: "", sect: null, guild: null, hero: null, mode, state, path, start, speed, size: 1, branch: "mixed", ...(state === "ambush" && { hidden: true }), own };
  }
  /** Đúng luật trong hợp đồng: quân đang nấp và bẫy chỉ chủ, đồng bang và ai nhận ra mới thấy. */
  canSee(viewer: string, id: string): boolean {
    const army = this.state.armies.get(id);
    const object = this.state.objects.get(id);
    const secret = army?.state === "ambush" ? army : object?.kind === "trap" ? object : null;
    if (!secret || secret.owner === viewer) return true;
    const guild = this.state.players.get(viewer)?.guildId ?? null;
    if (guild !== null && this.state.players.get(secret.owner!)?.guildId === guild) return true;
    return secret.seenBy?.some((key) => key === viewer || key === guild) ?? false;
  }
  objectView(id: string) {
    const { seenBy: _, ...view } = this.state.objects.get(id) as WorldObject & { seenBy?: string[] };
    return view as never;
  }
  guildSummary(id: string) {
    const { name, tag, members } = this.state.guilds.get(id) as Guild;
    return { id, name, tag, members: members.length, power: 0, leader: "" };
  }
  guildView(id: string, _viewer: string, online: ReadonlySet<string>) {
    return { ...this.guildSummary(id), roster: this.state.guilds.get(id)!.members.map((m) => ({ id: m.id, online: online.has(m.id) })), helps: [] } as never;
  }
  activityView() {
    return { boss: null, nextBossAt: 0, contest: { board: "gather" as const, endsAt: 0 } };
  }
}
