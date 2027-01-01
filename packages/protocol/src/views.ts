import type {
  BountyRarity,
  BranchId,
  BuildingId,
  ContestBoard,
  HeroId,
  ItemId,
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

/** Mọi mốc thời gian trong các kiểu dưới đây là giờ thế giới, tính bằng mili giây. */

// ───────────── Bản đồ ─────────────

/** Sơn môn của một người, ai cũng thấy. Gửi cho mọi người, không theo vùng nhìn. */
export type StrongholdView = {
  id: string;
  name: string;
  sect: SectId;
  /** Ô ở tâm. */
  x: number;
  y: number;
  /** Cấp Chính Điện. */
  level: number;
  guild: string | null;
  shieldUntil: number;
  wanted: boolean;
  power: number;
  /** Đang bị đánh. */
  underAttack: boolean;
  npc: boolean;
};

export type MapObject =
  | { id: string; kind: "node"; resource: ResourceId; level: number; x: number; y: number; left: number; by: string | null }
  | { id: string; kind: "bandit"; level: number; x: number; y: number; fighting: boolean }
  | { id: string; kind: "boss"; level: number; x: number; y: number; hp: number; maxHp: number; endsAt: number }
  | { id: string; kind: "post"; x: number; y: number }
  /**
   * Bẫy và tháp do người chơi đặt. Bẫy chỉ gửi cho chủ, đồng bang và ai nhận ra được nó.
   * `readyAt` là lúc dựng xong, trước đó chưa có tác dụng.
   */
  | { id: string; kind: StructureId; owner: string; ownerName: string; guild: string | null; x: number; y: number; readyAt: number; expiresAt: number };

/** `ambush`: đang nấp. `demolish`: đang phá tháp. */
export type ArmyState = "march" | "gather" | "fight" | "station" | "return" | "ambush" | "demolish";
/** Mục đích chuyến đi. `escort` là áp tiêu, `scout` là chim câu do thám. */
export type ArmyMode = "attack" | "gather" | "reinforce" | "ambush" | "escort" | "rally" | "scout";

export type Target =
  | { kind: "stronghold"; id: string }
  | { kind: "army"; id: string }
  | { kind: "node"; id: string }
  | { kind: "bandit"; id: string }
  | { kind: "boss"; id: string }
  | { kind: "post"; id: string }
  | { kind: "structure"; id: string }
  | { kind: "cell"; x: number; y: number };

/** Đạo quân đang ở trong vùng nhìn. Phần `own` chỉ có với quân của mình hoặc đồng minh cùng bang. */
export type ArmyView = {
  id: string;
  /** Mã người chơi, hoặc `null` nếu là quân của máy (sơn tặc đi cướp). */
  owner: string | null;
  ownerName: string;
  sect: SectId | null;
  guild: string | null;
  hero: HeroId | null;
  mode: ArmyMode;
  state: ArmyState;
  /** Các điểm gấp của đường đi, tính bằng ô. Đứng yên thì chỉ có một điểm. */
  path: [number, number][];
  /** Lúc bắt đầu đi. Vị trí hiện tại tính bằng `positionAt` trong `@smtb/sim`. */
  start: number;
  /** Ô mỗi giây. */
  speed: number;
  /** Độ lớn ước lượng, 1 tới 5, để vẽ số đệ tử. */
  size: number;
  /** Nhánh chiếm nhiều nhất, để vẽ đúng đội hình. */
  branch: BranchId | "mixed";
  /** Đang nấp. Người lạ chỉ thấy khi nhận ra được. */
  hidden?: true;
  own?: OwnArmy;
};

export type OwnArmy = {
  heroes: HeroId[];
  troops: Troops;
  initial: number;
  target: Target | null;
  cargo: Resources;
  /** Thu thập xong lúc nào, khi đang thu thập. */
  gatherEndsAt: number | null;
  arriveAt: number | null;
  stance: StanceId | null;
};

/** Trạng thái đang có trên một đạo, cộng lại thành một số. */
export const STATUS = { guard: 1, lifesteal: 2, reflect: 4, poison: 8, weaken: 16, mute: 32, hold: 64, morale: 128 } as const;
export type StatusId = keyof typeof STATUS;
/** Một bên đang giao chiến, gửi mỗi giây: [mã, phần quân còn lại 0–1000, nộ 0–100, quân vừa mất, quân vừa hồi, trạng thái]. */
export type UnitTick = [id: string, left: number, rage: number, lost: number, healed: number, status: number];

export type Effect =
  /** Tuyệt kỹ. `hits`: quân mất do riêng đòn này ở từng đích; `healed`: quân vừa trở lại hàng ngũ ở mình và đồng minh. */
  | { kind: "signature"; unit: string; hero: HeroId; x: number; y: number; hits: { unit: string; lost: number }[]; healed?: { unit: string; count: number }[] }
  /** Tỷ võ đầu trận giữa hai chủ tướng. `winner` là `null` khi cùng thế. */
  | { kind: "duel"; x: number; y: number; a: { unit: string; hero: HeroId; stance: StanceId }; b: { unit: string; hero: HeroId; stance: StanceId }; winner: string | null }
  | { kind: "ambush"; x: number; y: number; unit: string; target: string }
  | { kind: "trap"; x: number; y: number; unit: string; lost: number }
  /** Nga Mi vừa chữa giúp một sơn môn. */
  | { kind: "aid"; x: number; y: number; stronghold: string; count: number }
  | { kind: "structure_down"; x: number; y: number; structure: StructureId }
  | { kind: "battle_start"; x: number; y: number }
  | { kind: "battle_end"; x: number; y: number; winner: string | null }
  | { kind: "build_done"; stronghold: string; building: BuildingId }
  | { kind: "boss_down"; x: number; y: number };

// ───────────── Người chơi ─────────────

export type QueueView = { id: string; building: BuildingId; level: number; start: number; end: number; helps: number };
export type HeroView = { id: HeroId; level: number; xp: number; slots: Partial<Record<SlotId, TechniqueId>>; armyId: string | null };

export type QuestView = { id: string; progress: number; goal: number; claimed: boolean };

export type BountyView = {
  slot: number;
  id: string;
  rarity: BountyRarity;
  progress: number;
  goal: number;
  state: "open" | "active" | "done";
  /** Hạn hoàn thành khi đang làm. */
  endsAt: number | null;
};

export type IncomingView = {
  army: string;
  fromName: string;
  fromSect: SectId | null;
  arriveAt: number;
  /** `ally`: đang kéo tới sơn môn của người cùng bang (Cái Bang thấy được). */
  target: { kind: "stronghold" } | { kind: "army"; id: string } | { kind: "ally"; id: string; name: string };
  rally: boolean;
  /** Cái Bang thấy rõ thành phần quân. */
  detail?: { heroes: { id: HeroId; level: number }[]; troops: Troops };
};

export type DungeonRun = {
  floor: number;
  heroes: HeroId[];
  troops: Troops;
  initial: number;
  boons: string[];
  /** Ba phúc duyên đang chờ chọn. Có thì phải chọn trước khi đánh tầng kế. */
  offers: string[] | null;
};

export type PlayerView = {
  id: string;
  name: string;
  sect: SectId;
  x: number;
  y: number;
  power: number;
  res: Resources;
  /** Lúc `res` được tính. Trình duyệt tự cộng thêm theo `perHour`. */
  resAt: number;
  perHour: Resources;
  /** Mức chứa tối đa của từng loại do mỏ nhà làm ra. */
  storage: Resources;
  protected: Resources;
  buildings: Record<BuildingId, number>;
  builds: QueueView[];
  training: { troop: TroopId; count: number; start: number; end: number } | null;
  healing: { troops: Troops; start: number; end: number } | null;
  troops: Troops;
  wounded: Troops;
  heroes: HeroView[];
  garrisonHero: HeroId | null;
  garrisonStance: StanceId | null;
  armySize: number;
  maxArmies: number;
  items: Partial<Record<ItemId, number>>;
  fragments: Partial<Record<TechniqueId, number>>;
  learned: TechniqueId[];
  tracking: TechniqueId | null;
  learnCost: number;
  infamy: number;
  shieldUntil: number;
  /** Nga Mi: lúc được chữa giúp lần nữa. */
  aidReadyAt: number;
  /** Bẫy và tháp đang đặt, và số tối đa. */
  structures: { id: string; kind: StructureId; x: number; y: number; readyAt: number; expiresAt: number }[];
  structureLimit: Record<StructureId, number>;
  relocations: number;
  guildId: string | null;
  incoming: IncomingView[];
  quests: { chapter: number; main: QuestView[]; chapterClaimable: boolean };
  daily: { quests: (QuestView & { points: number })[]; points: number; chests: boolean[]; resetsAt: number };
  bounties: { board: BountyView[]; refreshAt: number };
  encounters: { uid: string; id: string; expiresAt: number }[];
  /** `won`: hôm nay đã thắng trận nào chưa, tức là đã nhận thưởng trận thắng đầu ngày. */
  arena: { rank: number | null; attempts: number; heroes: HeroId[]; stances: StanceId[]; won: boolean };
  campaign: { stars: number[]; sweeps: number };
  dungeon: { runs: number; best: number; run: DungeonRun | null };
  escort: { left: number };
  contest: { score: number };
  blocked: string[];
};

// ───────────── Bang hội và hoạt động chung ─────────────

export type GuildRole = "leader" | "deputy" | "member";

export type GuildSummary = { id: string; name: string; tag: string; members: number; power: number; leader: string };

export type RallyView = {
  id: string;
  leader: string;
  target: Target;
  targetName: string;
  startsAt: number;
  armies: { player: string; hero: HeroId; count: number }[];
};

/** Chỉ người trong bang nhận được. */
export type GuildView = GuildSummary & {
  roster: { id: string; name: string; sect: SectId; role: GuildRole; power: number; online: boolean; wounded: number }[];
  helps: { player: string; name: string; queue: string; building: BuildingId; level: number; helps: number; mine: boolean; helped: boolean }[];
  rallies: RallyView[];
  reinforcements: { host: string; player: string; hero: HeroId; count: number }[];
  /** `host`: người có sơn môn đang bị kéo tới. */
  defense: { wave: number; nextWaveAt: number; points: number; host: string } | null;
  defenseReadyAt: number;
};

/** Hoạt động chung của cả máy chủ. */
export type WorldActivity = {
  boss: { id: string; x: number; y: number; level: number; endsAt: number } | null;
  nextBossAt: number;
  contest: { board: ContestBoard; endsAt: number };
};

// ───────────── Báo cáo ─────────────

export type SideReport = {
  name: string;
  sect: SectId | null;
  heroes: { id: HeroId; level: number }[];
  troops: Troops;
  initial: number;
  wounded: number;
  dead: number;
  left: number;
};

/** Diễn biến để vẽ lại trận: mỗi mốc là [giây, phần quân còn của mình 0–1000, của địch 0–1000]. */
export type BattleLog = {
  points: [number, number, number][];
  signatures: { at: number; mine: boolean; hero: HeroId }[];
};

export type ReportPlace = { kind: "stronghold" | "army" | "node" | "bandit" | "boss"; x: number; y: number; level?: number; name?: string };

export type ReportBody =
  | {
      kind: "battle";
      outcome: "win" | "loss" | "draw";
      role: "attack" | "defend";
      place: ReportPlace;
      me: SideReport;
      foe: SideReport;
      loot: Resources;
      fragment: TechniqueId | null;
      infamy: number;
      xp: number;
      /** Kết quả tỷ võ đầu trận, nếu có. */
      duel?: { mine: StanceId; theirs: StanceId; result: "win" | "loss" | "tie" };
      /** Đạo tấn công đánh úp từ chỗ nấp. */
      ambush?: boolean;
      log: BattleLog;
    }
  | { kind: "gather"; resource: ResourceId; amount: number; x: number; y: number }
  | {
      kind: "scout";
      target: ReportPlace;
      sect: SectId;
      troops: Troops;
      heroes: { id: HeroId; level: number }[];
      res: Resources | null;
      wall: number | null;
      /** Thế tỷ võ của người trấn giữ. */
      stance: StanceId | null;
      reinforcements: number;
      /** Quân của chính họ đang ở ngoài, có thể về kịp lúc mình tới. Chiến báo cũ không có số này. */
      away?: number;
      learned: TechniqueId[];
    }
  | { kind: "scouted"; byName: string }
  | { kind: "escort"; outcome: "done" | "robbed"; silver: number; byName?: string }
  | { kind: "boss"; rank: number; damage: number; reward: Reward; defeated: boolean }
  | { kind: "contest"; board: ContestBoard; rank: number; reward: Reward }
  | { kind: "guild_defense"; waves: number; points: number; reward: Reward };

export type ReportView = { id: string; at: number; read: boolean } & ReportBody;

// ───────────── Kết quả của lệnh ─────────────

export type FightResult = { won: boolean; stars: number; me: SideReport; foe: SideReport; log: BattleLog; reward: Reward };

export type DuelRound = {
  mine: HeroId | null;
  theirs: HeroId | null;
  myStance: StanceId;
  theirStance: StanceId;
  /** Sức đánh sau khi cộng trừ thế. */
  myScore: number;
  theirScore: number;
  won: boolean;
};
export type ArenaOpponent = { id: string; name: string; sect: SectId; rank: number; power: number; heroes: { id: HeroId; level: number }[] };
export type ArenaResult = { won: boolean; rounds: DuelRound[]; rankBefore: number | null; rankAfter: number | null; reward: Reward };

export type RankingBoard = "power" | "raids" | "bandits" | "arena" | "contest" | "boss" | "guilds";
export type RankingRow = { rank: number; id: string; name: string; sect: SectId | null; guild: string | null; score: number };

export type ProfileView = StrongholdView & {
  guildName: string | null;
  raids: number;
  bandits: number;
  heroes: { id: HeroId; level: number }[];
  learned: number;
};

export type ChatMessage = { id: string; at: number; channel: "world" | "guild"; from: string; name: string; sect: SectId; guild: string | null; text: string };

/** Thông báo ngắn. Chữ do trình duyệt dựng từ `code` và `params`. */
export type Notice = { code: NoticeCode; params?: Record<string, string | number>; reward?: Reward };
/** Tám hướng, kể theo chiều kim đồng hồ. Trên bản đồ, bắc là phía `y` nhỏ. */
export const BEARINGS = ["north", "north_east", "east", "south_east", "south", "south_west", "west", "north_west"] as const;
export type Bearing = (typeof BEARINGS)[number];
export type NoticeCode =
  | "raided"
  | "army_attacked"
  | "scouted"
  | "raid_won"
  | "build_done"
  | "train_done"
  | "heal_done"
  | "hero_joined"
  | "hero_recruited"
  | "hero_level"
  | "fragment_gained"
  | "quest_done"
  | "bounty_expired"
  | "encounter_found"
  | "boss_soon"
  | "boss_here"
  | "boss_down"
  | "guild_joined"
  | "guild_kicked"
  | "guild_role"
  | "guild_helped"
  | "rally_started"
  | "rally_cancelled"
  | "defense_wave"
  | "defense_end"
  | "shield_lost"
  /** Quân mình bị đánh úp; quân mình vừa đánh úp; quân mình sập bẫy; bẫy của mình vừa sập, vừa hỏng vì có
   *  nhà hoặc tháp của `by` dựng đè lên; tháp của mình đang bị phá, đã bị phá. */
  | "ambushed"
  | "ambush_sprung"
  | "trap_hit"
  | "trap_sprung"
  | "trap_lost"
  | "tower_attacked"
  | "tower_down"
  /** Chỉ gửi cho người đang nấp: một đoàn sơn tặc chở của sắp đi ngang. `from` là một `Bearing`, hướng nghe thấy tiếng. */
  | "convoy_near"
  | "aided"
  | "army_returned"
  | "army_lost"
  | "target_gone"
  | "wanted"
  | "server_message";
