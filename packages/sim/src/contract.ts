/**
 * Hợp đồng nội bộ của lõi mô phỏng: trạng thái được lưu, sự kiện giữa các phần, và những gì máy chủ gọi được.
 * Mọi thứ trong `GameState` là dữ liệu JSON thuần để lưu thẳng xuống cơ sở dữ liệu.
 * Mọi mốc thời gian là giờ thế giới (mili giây).
 */
import type {
  BuildingId,
  ContestBoard,
  EnemyDef,
  HeroId,
  ItemId,
  Modifiers,
  ResourceId,
  Resources,
  Reward,
  SectId,
  SlotId,
  StanceId,
  StructureId,
  TechniqueId,
  TroopId,
  Troops,
} from "@smtb/config";
import type {
  ArmyMode,
  ArmyState,
  ArmyView,
  BattleLog,
  CommandArgs,
  CommandErrorCode,
  CommandName,
  CommandResults,
  Effect,
  GuildRole,
  GuildSummary,
  GuildView,
  MapObject,
  Notice,
  PlayerView,
  ReportBody,
  SideReport,
  StrongholdView,
  Target,
  UnitTick,
  WorldActivity,
} from "@smtb/protocol";
import type { ActivityState, WorldActivityState } from "./activities/state.ts";

// ───────────── Trạng thái được lưu ─────────────

export type HeroState = { level: number; xp: number; slots: Partial<Record<SlotId, TechniqueId>> };

export type Player = {
  id: string;
  name: string;
  sect: SectId;
  /** Môn phái do máy điều khiển. */
  npc: boolean;
  createdAt: number;
  x: number;
  y: number;
  res: Resources;
  /** `res` đúng tại mốc này; sản lượng từ đó tới nay chưa cộng. */
  resAt: number;
  buildings: Record<BuildingId, number>;
  builds: { id: string; building: BuildingId; level: number; start: number; end: number; helpedBy: string[] }[];
  training: { troop: TroopId; count: number; start: number; end: number } | null;
  healing: { troops: Troops; start: number; end: number } | null;
  troops: Troops;
  wounded: Troops;
  heroes: Partial<Record<HeroId, HeroState>>;
  garrisonHero: HeroId | null;
  /** Thế tỷ võ khi giữ nhà, `null` là từ chối. */
  garrisonStance: StanceId | null;
  items: Partial<Record<ItemId, number>>;
  fragments: Partial<Record<TechniqueId, number>>;
  learned: TechniqueId[];
  tracking: TechniqueId | null;
  /** Số lần cướp liên tiếp không được mảnh nào. */
  raidMisses: number;
  /** Ác danh đúng tại `infamyAt`, từ đó giảm dần. */
  infamy: number;
  infamyAt: number;
  shieldUntil: number;
  /** Nga Mi: lúc được chữa giúp lần nữa. */
  aidReadyAt: number;
  /** Đường Môn: số đoàn sơn tặc đã có trong ngày giang hồ `day`, và đã từng đánh úp được đoàn nào chưa. */
  convoys?: { day: number; count: number; met: boolean };
  relocations: number;
  guildId: string | null;
  blocked: string[];
  /** Ai đã bị mình cướp lúc nào, giữ 24 giờ. */
  raidLog: { victim: string; at: number }[];
  stats: { raids: number; raided: number; bandits: number; fieldWins: number; gathered: number };
  /** Do `activities/` quản lý. */
  act: ActivityState;
};

export type Army = {
  id: string;
  /** `null` là quân của máy (sơn tặc đi cướp). */
  owner: string | null;
  mode: ArmyMode;
  state: ArmyState;
  heroes: HeroId[];
  heroLevel: number;
  troops: Troops;
  /** Quân số lúc xuất phát, và số bị thương, tử vong dồn lại từ đó. */
  initial: Troops;
  wounded: Troops;
  dead: Troops;
  cargo: Resources;
  target: Target | null;
  path: [number, number][];
  start: number;
  speed: number;
  /** Lúc bắt đầu thu thập. */
  gatherAt: number | null;
  /** Nơi quân trở về: ô tâm sơn môn lúc xuất phát. */
  home: { x: number; y: number };
  /** Quân tập kết mang theo phần của từng người. */
  parts?: { player: string; heroes: HeroId[]; troops: Troops }[];
  escort?: { tier: number; silver: number; post: string };
  /** Đánh dấu cho `activities/` nhận ra quân của mình, ví dụ đợt Thủ Sơn. */
  tag?: string;
  /** Giao chiến: nộ, lúc bắt đầu, đã tung tuyệt kỹ mấy lần, hiệu ứng đang có. */
  fight?: FightState;
  /** Trước mốc này người bị nhắm tới chưa được báo (Dạ Hành Bộ). */
  warnAt?: number;
  /** Thế tỷ võ, `null` là từ chối. */
  stance: StanceId | null;
  /** Lúc phá xong tháp. */
  demolishAt?: number;
  /** Lúc bắt đầu nấp. */
  ambushAt?: number;
  /** Đang nấp: lúc đoàn sơn tặc kế tiếp lên đường. Không có nghĩa là sẽ không có đoàn nào nữa. */
  convoyAt?: number;
  /** Đoàn sơn tặc chở của đi ngang chỗ nấp của `player`. `share` là phần quân và phần thưởng so với một trại cấp `level`. */
  convoy?: { player: string; level: number; share: number };
  /** Đang nấp mà bị nhận ra: mã người chơi, hoặc mã bang nếu cả bang cùng thấy nhờ tháp. Lõi tính lại mỗi nhịp. */
  seenBy?: string[];
  /** Phần thu thập nhanh hơn nhờ đang ở gần Hà Bán Thành. Lõi tính lại mỗi nhịp. */
  aura?: number;
  /** Phần đã khai thác ở mỏ này mà chưa báo cáo. */
  dug?: number;
};

export type FightState = {
  startedAt: number;
  /** Quân số lúc vào trận này. */
  initial: number;
  rage: number;
  signatures: number;
  backstab: boolean;
  /** `poison`: `value` là số quân mất mỗi giây, tính sẵn lúc tung. `by` là mã bên tung. */
  buffs: { kind: "guard" | "lifesteal" | "reflect" | "poison" | "weaken" | "mute" | "hold"; value: number; until: number; by?: string }[];
  log: BattleLog;
  /** Ba phần dưới do lõi ghi lúc vào trận. Đạo đang đánh mục tiêu của chính nó, không chỉ chống đỡ. */
  attacking?: boolean;
  /** Sát thương cộng thêm nhờ thắng tỷ võ đầu trận. */
  morale?: number;
  duel?: { mine: StanceId; theirs: StanceId; result: "win" | "loss" | "tie" };
  /** Đuổi kịp địch đang đi; đánh úp từ chỗ nấp. */
  pursuit?: boolean;
  ambush?: boolean;
  /** Lực chiến người thủ ÷ người công, khi đánh sơn môn. */
  ratio?: number;
  /** Số người bị bên `gentle` đánh ngã trong trận này. */
  stunned?: number;
  /** Quân số, số bị thương và tử vong đã có từ trước, để báo cáo chỉ tính riêng trận này. */
  entered?: { troops: Troops; wounded: number; dead: number };
};

/** Vật trên bản đồ do lõi quản lý. Ma đầu do `activities/` tạo qua `spawnBoss`. */
export type WorldObject =
  | { id: string; kind: "node"; resource: ResourceId; level: number; x: number; y: number; left: number; by: string | null }
  | { id: string; kind: "bandit"; level: number; x: number; y: number; fight?: FightState; left?: Troops }
  | { id: string; kind: "boss"; level: number; x: number; y: number; hp: number; maxHp: number; endsAt: number; fight?: FightState }
  | { id: string; kind: "post"; x: number; y: number }
  | Structure;

/** Bẫy và tháp do người chơi đặt. `seenBy` như của đạo quân, chỉ dùng cho bẫy. */
export type Structure = { id: string; kind: StructureId; owner: string; x: number; y: number; readyAt: number; expiresAt: number; seenBy?: string[] };

export type Guild = {
  id: string;
  name: string;
  tag: string;
  createdAt: number;
  members: { id: string; role: GuildRole; joinedAt: number }[];
  /** Do `activities/` quản lý. */
  defense: { wave: number; nextWaveAt: number; points: number; hostPlayer: string } | null;
  defenseReadyAt: number;
};

export type Rally = {
  id: string;
  guildId: string;
  leader: string;
  target: Target;
  /** Thế tỷ võ của người lập. */
  stance: StanceId | null;
  startsAt: number;
  parts: { player: string; heroes: HeroId[]; troops: Troops }[];
};

export type WorldState = {
  seed: number;
  mapSize: number;
  /** Giờ thế giới của lần `advance` gần nhất. */
  now: number;
  /** Trạng thái bộ sinh số ngẫu nhiên, lưu lại để chạy lại được. */
  rng: number;
  nextId: number;
  respawns: { at: number; kind: "node" | "bandit" }[];
  /** Trận phòng thủ đang diễn ra ở từng sơn môn. */
  sieges: Record<string, { fight: FightState; initial: Troops; wounded: Troops; dead: Troops }>;
  act: WorldActivityState;
};

/** Toàn bộ thế giới. `world` là một dòng, các nhóm còn lại mỗi phần tử một dòng trong cơ sở dữ liệu. */
export type GameState = {
  world: WorldState;
  players: Player[];
  armies: Army[];
  objects: WorldObject[];
  guilds: Guild[];
  rallies: Rally[];
};

// ───────────── Sự kiện trong lõi ─────────────

/** Lõi phát ra, `activities/` nghe để cộng tiến độ nhiệm vụ, bảng đua, kỳ ngộ. */
export type GameEvent =
  | { type: "build"; player: string; building: BuildingId; level: number }
  | { type: "train"; player: string; troop: TroopId; count: number }
  | { type: "heal"; player: string; count: number }
  | { type: "gather"; player: string; resource: ResourceId; amount: number }
  | { type: "bandit"; player: string; level: number }
  | { type: "raid"; player: string; victim: string; loot: Resources }
  | { type: "raided"; player: string; by: string }
  | { type: "field_win"; player: string; victim: string | null }
  | { type: "fragment"; player: string; technique: TechniqueId }
  | { type: "learn"; player: string; technique: TechniqueId }
  | { type: "scout"; player: string }
  | { type: "recruit"; player: string; hero: HeroId }
  /** Phát cho chủ tướng cả hai bên. Hòa thì `won` là `false`. */
  | { type: "duel"; player: string; won: boolean }
  /** Quân của người này vừa đánh úp. */
  | { type: "ambush"; player: string }
  /** Người này vừa đặt một cái bẫy. */
  | { type: "trap"; player: string }
  /** Nga Mi vừa chữa giúp ai đó, đồng bang hay môn phái ẩn cư. */
  | { type: "aid"; player: string }
  /** Người này vừa giữ được sơn môn của mình. */
  | { type: "defend"; player: string }
  | { type: "help"; player: string; count: number }
  | { type: "rally"; player: string; won: boolean }
  | { type: "reinforce"; player: string; host: string }
  | { type: "guild_join"; player: string; guild: string }
  | { type: "hero_level"; player: string; hero: HeroId; level: number }
  | { type: "boss_damage"; player: string; boss: string; damage: number }
  | { type: "boss_end"; boss: string; defeated: boolean }
  | { type: "escort_done"; player: string; army: string; tier: number; silver: number }
  | { type: "escort_robbed"; player: string; by: string | null; silver: number }
  /** Một đạo có `tag` vừa thắng, thua hoặc tan. */
  | { type: "tagged_army_end"; army: string; tag: string; won: boolean };

// ───────────── Kết quả đầu ra ─────────────

/** Những gì đã đổi kể từ lần `takeOutput` trước. Máy chủ dùng để lưu và để báo cho trình duyệt. */
export type GameOutput = {
  /** Phần của `PlayerView` cần gửi lại. */
  players: Map<string, Set<keyof PlayerView>>;
  strongholds: Set<string>;
  armies: Set<string>;
  objects: Set<string>;
  guilds: Set<string>;
  rallies: Set<string>;
  /** Mã của thứ đã biến mất, theo nhóm. */
  removed: { armies: string[]; objects: string[]; guilds: string[]; rallies: string[] };
  world: boolean;
  activity: boolean;
  /** Các bên đang giao chiến trong nhịp vừa rồi, kèm vị trí để lọc theo vùng nhìn. */
  fights: { unit: UnitTick; x: number; y: number }[];
  effects: { effect: Effect; x: number; y: number }[];
  reports: { player: string; body: ReportBody }[];
  notices: { player: string | "all"; notice: Notice }[];
  /** Sự kiện để đo lường, không chứa thông tin cá nhân. */
  analytics: { player: string | null; name: string; data?: Record<string, string | number | boolean> }[];
};

// ───────────── Một bên giao chiến trong trận tính nhanh ─────────────

export type VirtualSide = {
  name: string;
  sect: SectId | null;
  heroes: { id: HeroId; level: number; techniques: TechniqueId[] }[];
  troops: Troops;
  /** Dùng khi quân số hiện tại đã hao, ví dụ giữa các tầng bí cảnh. */
  initial?: number;
  extra?: Modifiers;
};

export type VirtualResult = { won: boolean; seconds: number; me: SideReport; foe: SideReport; left: Troops; log: BattleLog };

// ───────────── Một bên trong giao tranh ─────────────

/** `combat.ts` sửa thẳng `troops`, `wounded`, `dead` và `fight`. */
export type Combatant = {
  id: string;
  sect: SectId | null;
  /** Chủ tướng, rồi phó tướng nếu có. */
  heroes: { id: HeroId; level: number; techniques: TechniqueId[] }[];
  troops: Troops;
  wounded: Troops;
  dead: Troops;
  fight: FightState;
  x: number;
  y: number;
  /** Đang giữ sơn môn của mình hoặc đồn trú cho đồng minh. */
  home: boolean;
  /** Cấp Sơn Môn, 0 nếu đánh ngoài đồng. */
  wall: number;
  gathering: boolean;
  /** Sát thương cộng thêm nhờ thắng tỷ võ đầu trận. */
  morale: number;
  /** Đang cùng đồng minh giữ một sơn môn. */
  together?: boolean;
  /** Quân tập kết. */
  rally?: boolean;
  /** Sơn tặc hoặc ma đầu. */
  bandit?: boolean;
  /** Có tháp của bang mình che chở: giảm phần này sát thương nhận vào. */
  tower?: number;
  /** Ma đầu: chỉ đánh ngã, không giết. */
  gentle?: boolean;
  extra?: Modifiers;
};

// ───────────── Giao diện của lõi ─────────────

export class GameError extends Error {
  readonly code: CommandErrorCode;
  constructor(code: CommandErrorCode) {
    super(code);
    this.code = code;
  }
}

/** Phần máy chủ dùng. */
export interface GameApi {
  readonly now: number;
  readonly state: {
    readonly world: WorldState;
    readonly players: ReadonlyMap<string, Player>;
    readonly armies: ReadonlyMap<string, Army>;
    readonly objects: ReadonlyMap<string, WorldObject>;
    readonly guilds: ReadonlyMap<string, Guild>;
    readonly rallies: ReadonlyMap<string, Rally>;
  };
  /** Chạy thế giới tới `now`. Gọi mỗi nhịp và ngay trước mỗi lệnh. */
  advance(now: number): void;
  /** Ném `GameError` nếu bị từ chối; khi đó trạng thái không đổi. */
  execute<K extends CommandName>(player: string, name: K, args: CommandArgs[K]): CommandResults[K];
  addPlayer(input: { id: string; name: string; sect: SectId; npc?: boolean }): Player;
  takeOutput(): GameOutput;
  /** Trao thưởng. Trả về đúng những gì đã nhận (mảnh ngẫu nhiên, số tài nguyên thật). */
  give(player: string, reward: Reward, heroes?: HeroId[]): Reward;
  /** Ảnh chụp đầy đủ để lưu. Chỉ gọi khi cần; bình thường lưu từng phần theo `takeOutput`. */
  snapshot(): GameState;

  playerView(id: string): PlayerView;
  strongholdView(id: string): StrongholdView;
  armyView(id: string, viewer: string): ArmyView;
  /** Người này có được thấy đạo quân hoặc vật này không. Luôn đúng, trừ quân đang nấp và bẫy của người khác bang. */
  canSee(viewer: string, id: string): boolean;
  objectView(id: string): MapObject;
  guildSummary(id: string): GuildSummary;
  /** `online` do máy chủ đưa vào vì lõi không biết ai đang kết nối. */
  guildView(id: string, viewer: string, online: ReadonlySet<string>): GuildView;
  activityView(): WorldActivity;
}

/** Phần mở rộng mà `activities/` và quân của máy được dùng. */
export interface GameCore extends GameApi {
  readonly state: GameApi["state"];
  /** Số ngẫu nhiên trong [0, 1) từ bộ sinh của thế giới. */
  random(): number;
  newId(prefix: string): string;
  player(id: string): Player;
  /** Đánh dấu phần của người chơi đã đổi, để lưu và gửi lại. */
  touch(player: string, ...keys: (keyof PlayerView)[]): void;
  touchGuild(guild: string): void;
  touchActivity(): void;
  emit(event: GameEvent): void;
  notify(player: string | "all", notice: Notice): void;
  report(player: string, body: ReportBody): void;
  track(player: string | null, name: string, data?: Record<string, string | number | boolean>): void;
  effect(effect: Effect, x: number, y: number): void;

  /** Trừ tài nguyên, ném `GameError` nếu thiếu. */
  spend(player: string, cost: Partial<Resources>): void;
  addInfamy(player: string, amount: number): void;
  infamyOf(player: string): number;
  power(player: string): number;
  armySize(player: string): number;
  /** Kiểm tra hiệp khách rảnh và quân đủ. `virtual` thì không cần có quân thật, chỉ không vượt cỡ đạo. */
  checkForce(player: string, heroes: HeroId[], troops: Troops, options?: { virtual?: boolean }): void;
  sideOf(player: string, heroes: HeroId[], troops: Troops, extra?: Modifiers): VirtualSide;
  enemySide(name: string, enemy: EnemyDef): VirtualSide;
  /** Tính trọn một trận ngay lập tức bằng đúng công thức giao tranh thật. */
  simulate(me: VirtualSide, foe: VirtualSide): VirtualResult;

  spawnBoss(input: { level: number; hp: number; endsAt: number; near?: { x: number; y: number } }): string;
  removeObject(id: string): void;
  /** Cho một đạo quân của máy xuất phát từ một ô tới mục tiêu. */
  launchNpcArmy(input: { from: { x: number; y: number }; target: Target; troops: Troops; heroLevel: number; tag?: string }): string;
  /** Cho quân của người chơi đi áp tiêu. Lõi lo hành quân và bị cướp, rồi phát `escort_done` hoặc `escort_robbed`. */
  launchEscort(input: { player: string; tier: number; silver: number; post: string; heroes: HeroId[]; troops: Troops; speed: number }): string;
  /** Ô đi được, trống, gần vị trí cho trước. */
  freeCellNear(x: number, y: number, radius: number): { x: number; y: number } | null;
  /** Thêm mỏ và trại sơn tặc dễ quanh nhà cho đủ phần của người mới. Đang đủ thì thôi. */
  ensureStarterObjects(player: string): void;
}

/** `activities/` cung cấp cái này, lõi gọi vào. */
export interface ActivityModule {
  createPlayerState(game: GameCore, player: Player): ActivityState;
  createWorldState(now: number): WorldActivityState;
  onEvent(game: GameCore, event: GameEvent): void;
  /** Gọi mỗi giây của giờ thế giới. */
  onTick(game: GameCore): void;
  /** Xử lý lệnh thuộc về hoạt động. Trả về `undefined` nếu lệnh không thuộc phần này. */
  execute<K extends CommandName>(game: GameCore, player: string, name: K, args: CommandArgs[K]): CommandResults[K] | undefined;
  playerView(game: GameCore, player: Player): Pick<PlayerView, ActivityViewKey>;
  worldView(game: GameCore): WorldActivity;
  contestBoard(game: GameCore): ContestBoard;
}
export type ActivityViewKey =
  | "quests"
  | "daily"
  | "bounties"
  | "encounters"
  | "arena"
  | "campaign"
  | "dungeon"
  | "escort"
  | "contest";
