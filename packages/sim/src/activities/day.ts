import { boss, contest, world, type ContestBoard } from "@smtb/config";

/** Ngày giang hồ thứ mấy, tính từ lúc mở thế giới. */
export function dayOf(now: number): number {
  return Math.floor(now / world.dayMs);
}

export function dayEnd(now: number): number {
  return (dayOf(now) + 1) * world.dayMs;
}

/** Lần ma đầu xuất hiện kế tiếp, sau hẳn mốc `after`. */
export function nextBossTime(after: number): number {
  for (let day = dayOf(after); ; day++) {
    for (const hour of boss.hours) {
      const at = day * world.dayMs + (hour / 24) * world.dayMs;
      if (at > after) return at;
    }
  }
}

export function contestBoardOf(day: number): ContestBoard {
  return contest.boards[day % contest.boards.length]!;
}
