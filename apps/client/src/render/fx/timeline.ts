/** Lịch phát theo giây. Việc nào tới giờ thì chạy, đúng thứ tự thời gian. */
export class Timeline {
  #jobs: { at: number; run: () => void }[] = [];

  get idle(): boolean {
    return this.#jobs.length === 0;
  }

  at(time: number, run: () => void): void {
    let i = this.#jobs.length;
    while (i > 0 && this.#jobs[i - 1]!.at > time) i--;
    this.#jobs.splice(i, 0, { at: time, run });
  }

  /** Chạy mọi việc đã tới giờ. Việc mới do chính chúng đặt ra, nếu cũng tới giờ, chạy luôn trong lần này. */
  advance(now: number): void {
    while (this.#jobs.length > 0 && this.#jobs[0]!.at <= now) this.#jobs.shift()!.run();
  }

  clear(): void {
    this.#jobs.length = 0;
  }
}

/** Đường cong thời gian, vào và ra đều từ 0 tới 1. */
export const ease = {
  /** Bật nhanh rồi chậm lại: lúc đòn bùng ra. */
  out: (t: number): number => 1 - (1 - t) ** 3,
  /** Chậm rồi nhanh: lúc lấy đà, lúc bổ xuống. */
  in: (t: number): number => t ** 3,
  inOut: (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  /** Quá đà một chút rồi về. */
  back: (t: number): number => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2,
} as const;

/** Xung tăng trong `rise` giây rồi tắt trong `fall` giây, kể từ lúc 0. */
export function pulse(age: number, rise: number, fall: number): number {
  if (age < 0 || age >= rise + fall) return 0;
  return age < rise ? age / rise : 1 - (age - rise) / fall;
}
