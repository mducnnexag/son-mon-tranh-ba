import type { SectId } from "@smtb/config";
import type { ClientMessage, CommandArgs, CommandMessage, CommandName, ControlMessage } from "./schema.ts";
import type {
  ArenaOpponent,
  ArenaResult,
  ArmyView,
  ChatMessage,
  Effect,
  FightResult,
  GuildSummary,
  GuildView,
  MapObject,
  Notice,
  PlayerView,
  ProfileView,
  RankingRow,
  ReportView,
  StrongholdView,
  UnitTick,
  WorldActivity,
} from "./views.ts";
import type { Reward } from "@smtb/config";

export * from "./views.ts";
export type { ClientMessage, CommandArgs, CommandMessage, CommandName, ControlMessage };

/** Tăng lên mỗi khi tin nhắn hoặc cách sinh bản đồ thay đổi không tương thích. */
export const PROTOCOL_VERSION = 3;

export type WorldInfo = { seed: number; mapSize: number };

/** Trạng thái đồng hồ thế giới tại lúc máy chủ gửi. */
export type ClockState = { worldMs: number; running: boolean };

/** Kết quả riêng của một số lệnh. Lệnh không có ở đây trả về `null`. */
type SpecialResults = {
  "item.use": { reward: Reward };
  "quest.claim": { reward: Reward };
  "chapter.claim": { reward: Reward };
  "daily.claim": { reward: Reward };
  "daily.chest": { reward: Reward };
  "bounty.claim": { reward: Reward };
  "encounter.choose": { outcome: string; reward: Reward; lost: number };
  "arena.opponents": { list: ArenaOpponent[] };
  "arena.fight": ArenaResult;
  "campaign.fight": FightResult;
  "campaign.sweep": { reward: Reward };
  "dungeon.fight": FightResult;
  "dungeon.leave": { reward: Reward };
  "army.send": { army: string };
  "escort.send": { army: string };
  "ranking.get": { rows: RankingRow[]; me: RankingRow | null };
  "profile.get": ProfileView;
  "guild.help": { helped: number };
  /** `reward`: quà cảm ơn và phần ác danh được giảm, chỉ có khi chữa cho môn phái ẩn cư. */
  "guild.aid": { healed: number; reward?: Reward };
  "structure.build": { structure: string };
};
export type CommandResults = { [K in CommandName]: K extends keyof SpecialResults ? SpecialResults[K] : null };

/** Lỗi kết nối, không gắn với lệnh nào. */
export type ConnectionErrorCode =
  | "bad_message"
  | "version_mismatch"
  | "hello_required"
  | "rate_limited"
  | "unauthorized"
  | "replaced";

/** Lý do một lệnh bị từ chối. Trình duyệt dựng câu thông báo từ mã này. */
export type CommandErrorCode =
  | "not_enough_resources"
  | "not_enough_silver"
  | "not_enough_items"
  | "not_enough_troops"
  | "queue_full"
  | "busy"
  | "max_level"
  | "requires_main_hall"
  | "requires_building"
  | "hero_busy"
  | "hero_unknown"
  | "army_limit"
  | "army_too_big"
  | "army_empty"
  | "army_too_small"
  | "bad_target"
  | "target_gone"
  | "target_shielded"
  | "target_occupied"
  | "no_path"
  | "not_yours"
  | "already_known"
  | "not_enough_tokens"
  /** Chính phái không theo người đang bị truy nã. */
  | "hero_refuses"
  | "wrong_sect"
  | "too_far"
  | "structure_limit"
  | "not_enough_fragments"
  | "wrong_slot"
  | "no_tracking"
  | "already_in_guild"
  | "not_in_guild"
  | "guild_full"
  | "guild_name_taken"
  | "no_permission"
  | "rally_closed"
  | "nothing_to_do"
  | "not_done"
  | "already_claimed"
  | "expired"
  | "no_attempts"
  | "on_cooldown"
  | "bad_place"
  | "too_fast"
  | "muted"
  | "paused"
  | "rate_limited"
  | "unknown";

export type ServerMessage =
  | {
      t: "welcome";
      d: {
        world: WorldInfo;
        /** Trạm tiêu cục đứng yên suốt mùa, ai cũng biết chỗ. */
        posts: Extract<MapObject, { kind: "post" }>[];
        clock: ClockState;
        me: PlayerView;
        strongholds: StrongholdView[];
        guilds: GuildSummary[];
        guild: GuildView | null;
        activity: WorldActivity;
        reports: ReportView[];
        chat: ChatMessage[];
      };
    }
  | { t: "pong"; d: { sentAt: number; clock: ClockState } }
  | { t: "clock"; d: ClockState }
  /** Lỗi chung của kết nối. Lỗi của lệnh nằm ở `fail`. */
  | { t: "error"; d: { code: ConnectionErrorCode } }
  | { t: "ok"; id: string; d: unknown }
  | { t: "fail"; id: string; d: { code: CommandErrorCode } }
  /** Các phần của `PlayerView` vừa đổi, mỗi phần gửi trọn vẹn. */
  | { t: "me"; d: Partial<PlayerView> }
  | { t: "strongholds"; d: { set?: StrongholdView[]; gone?: string[] } }
  /** Thứ vừa xuất hiện, đổi, hoặc rời khỏi vùng nhìn. Máy chủ nhớ trình duyệt đang biết gì. */
  | { t: "see"; d: { objects?: MapObject[]; armies?: ArmyView[]; gone?: string[] } }
  | { t: "fight"; d: { units: UnitTick[] } }
  | { t: "effects"; d: { list: Effect[] } }
  | { t: "guilds"; d: { set?: GuildSummary[]; gone?: string[] } }
  | { t: "guild"; d: GuildView | null }
  | { t: "activity"; d: WorldActivity }
  | { t: "report"; d: ReportView }
  | { t: "chat"; d: ChatMessage }
  | { t: "notice"; d: Notice };

/** Mã đóng kết nối, nằm trong khoảng 4000–4999 dành cho ứng dụng. */
export const CloseCode = {
  versionMismatch: 4001,
  helloRequired: 4002,
  rateLimited: 4003,
  /** Tin sai định dạng. */
  badMessage: 4004,
  /** Chưa đăng nhập hoặc phiên đã hết hạn. */
  unauthorized: 4005,
  /** Tài khoản này vừa mở game ở nơi khác. */
  replaced: 4006,
} as const;

// ───────────── HTTP ─────────────

/** GET /api/session, POST /api/register, POST /api/recover trả về kiểu này. */
export type SessionInfo = {
  player: { id: string; name: string; sect: SectId } | null;
  /** Chỉ có ngay sau khi đăng ký. Người chơi phải tự cất mã này. */
  recoveryCode?: string;
  /** Máy chủ có đòi mã mời không. */
  inviteRequired: boolean;
  /** Tài khoản của phiên này đang bị khóa tới lúc đó, giờ thật. Khi ấy `player` là `null`. */
  bannedUntil?: number;
};
export type HttpError = { error: "bad_input" | "bad_invite" | "name_taken" | "bad_code" | "banned" | "world_full" | "too_many" };

/** Hỏi sau nửa giờ chơi, sau ba ngày, hoặc người chơi tự mở trong phần Cài đặt. */
export const SURVEY_ROUNDS = ["early", "late", "free"] as const;
/** Chỗ làm người chơi khó chịu. Lời văn nằm ở trình duyệt. */
export const SURVEY_ISSUES = ["waiting", "lost", "words", "controls", "lag", "battle", "alone", "raided"] as const;
/** Câu trả lời khảo sát, gửi tới POST /api/survey. */
export type Survey = {
  round: (typeof SURVEY_ROUNDS)[number];
  /** 1 là chán lắm, 5 là rất vui. */
  fun: number;
  again: "yes" | "maybe" | "no";
  issues: (typeof SURVEY_ISSUES)[number][];
  note: string;
};
