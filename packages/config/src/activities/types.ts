import type { BranchId, BuildingId, HeroId, ResourceId, Resources, SectId, TechniqueId } from "../ids.ts";
import type { ItemId } from "../items.ts";
import type { Modifiers } from "../heroes.ts";

export type Reward = {
  res?: Partial<Resources>;
  items?: Partial<Record<ItemId, number>>;
  /** Chia đều cho các hiệp khách tham gia, hoặc mọi hiệp khách đang có nếu không có ai tham gia. */
  xp?: number;
  /** Mảnh của võ công đang truy tầm, hoặc ngẫu nhiên của phái khác nếu chưa chọn. */
  fragments?: number;
  /** Âm là giảm ác danh. */
  infamy?: number;
};

/**
 * Điều kiện của nhiệm vụ. Loại "đạt tới" (`reach`) đọc thẳng trạng thái nên làm trước khi nhận vẫn tính.
 * Loại "đếm" (`count`) chỉ tính từ lúc nhiệm vụ mở.
 */
export type Objective =
  | { kind: "reach"; what: "building"; building: BuildingId; level: number }
  | { kind: "reach"; what: "troops"; count: number }
  | { kind: "reach"; what: "power"; count: number }
  | { kind: "reach"; what: "techniques"; count: number }
  | { kind: "reach"; what: "foreign_techniques"; count: number }
  | { kind: "reach"; what: "hero_level"; level: number }
  /** Số hiệp khách đang có, cả người trong phái lẫn người mời về. */
  | { kind: "reach"; what: "heroes"; count: number }
  | { kind: "reach"; what: "guild" }
  | { kind: "reach"; what: "campaign"; stage: number }
  | { kind: "reach"; what: "tracking" }
  | { kind: "count"; what: "build"; count: number }
  | { kind: "count"; what: "train"; count: number; branch?: BranchId }
  | { kind: "count"; what: "heal"; count: number }
  | { kind: "count"; what: "gather"; count: number; resource?: ResourceId }
  | { kind: "count"; what: "bandit"; count: number; minLevel?: number }
  | { kind: "count"; what: "raid"; count: number }
  | { kind: "count"; what: "field_win"; count: number }
  | { kind: "count"; what: "fragment"; count: number }
  | { kind: "count"; what: "scout"; count: number }
  | { kind: "count"; what: "help"; count: number }
  | { kind: "count"; what: "rally"; count: number }
  | { kind: "count"; what: "reinforce"; count: number }
  | { kind: "count"; what: "arena"; count: number }
  | { kind: "count"; what: "dungeon_floor"; count: number }
  | { kind: "count"; what: "escort"; count: number }
  | { kind: "count"; what: "encounter"; count: number }
  | { kind: "count"; what: "boss"; count: number }
  /** Mời hiệp khách phái khác ở Khách Điếm. */
  | { kind: "count"; what: "recruit"; count: number }
  /** Thắng tỷ võ đầu trận. */
  | { kind: "count"; what: "duel"; count: number }
  /** Đánh úp được địch: chỉ Đường Môn làm được. */
  | { kind: "count"; what: "ambush"; count: number }
  /** Đặt bẫy: chỉ Mặc Gia, hoặc người có hiệp khách cho đặt thêm bẫy. */
  | { kind: "count"; what: "trap"; count: number }
  /** Chữa giúp người ngoài, đồng bang hay môn phái ẩn cư: chỉ Nga Mi làm được. */
  | { kind: "count"; what: "aid"; count: number }
  /** Giữ được sơn môn nhà mình trước một đạo kéo tới đánh. */
  | { kind: "count"; what: "defend"; count: number };

export type QuestDef = {
  id: string;
  objective: Objective;
  /** Chỉ giao cho người của phái này. */
  sect?: SectId;
  reward: Reward;
};

/** Một chương của nhiệm vụ chính tuyến. Xong hết nhiệm vụ trong chương thì nhận `reward` và mở chương sau. */
export type ChapterDef = { id: string; quests: QuestDef[]; reward: Reward };

export type DailyDef = {
  id: string;
  objective: Objective & { kind: "count" };
  /** Số lượng tăng theo cấp Chính Điện, cùng công thức với nhiệm vụ giang hồ. */
  scale?: number;
  points: number;
  minMainHall: number;
  /** Chỉ xuất hiện khi bang có từ hai người trở lên. */
  guild?: boolean;
  /** Chỉ giao cho người của phái này. */
  sect?: SectId;
  reward: Reward;
};

export type BountyRarity = 1 | 2 | 3;
export type BountyDef = {
  id: string;
  rarity: BountyRarity;
  objective: Objective & { kind: "count" };
  /** Số lượng nhân theo cấp Chính Điện: goal = count × (1 + scale × (cấp − 1)). */
  scale: number;
  hours: number;
  minMainHall: number;
  /** Chỉ dán cho người của phái này. */
  sect?: SectId;
  reward: Reward;
};

/** Kỳ ngộ: mỗi lựa chọn có một hoặc nhiều kết cục, chọn theo trọng số. */
export type EncounterDef = {
  id: string;
  minMainHall: number;
  /** Chỉ gặp khi ác danh nằm trong khoảng này. */
  infamy?: [number, number];
  /** Chỉ gặp khi trong nhà có ít nhất một người trong số này. */
  heroes?: HeroId[];
  choices: {
    id: string;
    /** Tốn trước khi chọn. Không đủ thì không chọn được. */
    cost?: Partial<Resources>;
    outcomes: { id: string; weight: number; reward?: Reward; loseTroopsShare?: number }[];
  }[];
};

/** Đối thủ dựng sẵn cho hành tẩu, bí cảnh và ma đầu. */
export type EnemyDef = {
  troops: Partial<Record<BranchId, number>>;
  tier: 1 | 2;
  hero?: HeroId;
  heroLevel: number;
  techniques?: TechniqueId[];
  extra?: Modifiers;
};

export type StageDef = { id: string; minMainHall: number; enemy: EnemyDef; firstReward: Reward; repeatReward: Reward };

export type BoonDef = { id: string; effect: Modifiers; /** Hồi ngay phần quân đã mất. */ heal?: number };
