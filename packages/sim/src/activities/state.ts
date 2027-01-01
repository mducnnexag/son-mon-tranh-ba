import type { BountyRarity, ContestBoard, HeroId, StanceId, Troops } from "@smtb/config";

type Progress = { id: string; progress: number; goal: number; claimed: boolean };

/** Phần của mỗi người chơi do `activities/` quản lý và lưu cùng người chơi. */
export type ActivityState = {
  chapter: number;
  main: Progress[];
  /** Ngày giang hồ của các lượt bên dưới. Sang ngày mới thì làm lại. */
  day: number;
  daily: { quests: Progress[]; points: number; chests: boolean[] };
  bounties: {
    refreshAt: number;
    board: { slot: number; id: string; rarity: BountyRarity; progress: number; goal: number; state: "open" | "active" | "done"; endsAt: number | null }[];
  };
  encounters: { today: number; pending: { uid: string; id: string; expiresAt: number }[]; seen: string[] };
  /** `won`: hôm nay đã thắng trận nào chưa. */
  arena: { attempts: number; heroes: HeroId[]; stances: StanceId[]; won?: boolean };
  campaign: { stars: number[]; sweeps: number };
  dungeon: {
    runs: number;
    best: number;
    /** `start`, `size` và `mainHall` chốt lúc vào hang, để hồi quân đúng đội hình và đối thủ không đổi giữa chừng. */
    run: {
      floor: number;
      heroes: HeroId[];
      troops: Troops;
      initial: number;
      boons: string[];
      offers: string[] | null;
      start: Troops;
      size: number;
      mainHall: number;
    } | null;
  };
  escort: { left: number };
  contest: { day: number; score: number };
  /** Lúc toán sơn tặc kế tiếp tới gõ cổng. Chỉ có khi đang nhận việc cần giữ nhà. */
  visitAt?: number;
  /** Lần gần nhất người chơi làm gì đó, để ma đầu có sức hợp với số người đang chơi. */
  activeAt: number;
};

export type WorldActivityState = {
  boss: { id: string; x: number; y: number; level: number; endsAt: number; damage: Record<string, number> } | null;
  nextBossAt: number;
  bossNoticed: boolean;
  /** Xếp hạng ma đầu gần nhất, để xem lại. */
  lastBoss: { player: string; damage: number }[];
  /** Thứ hạng lôi đài: vị trí trong mảng là hạng, bắt đầu từ 0. */
  arena: string[];
  contest: { day: number; board: ContestBoard; endsAt: number };
  /** Trận Thủ Sơn đang diễn ra của từng bang, phần không có trong `Guild.defense`. */
  defenses: Record<string, { size: number; repelled: number; endsAt: number }>;
};
