/** Giới hạn tần suất kiểu thùng token: cho phép dồn tới `burst` lệnh, sau đó `perSecond` lệnh mỗi giây. */
export class RateLimit {
  #tokens: number;
  #updatedAt: number;
  #perSecond: number;
  #burst: number;

  constructor(perSecond: number, burst: number, nowMs: number) {
    this.#perSecond = perSecond;
    this.#burst = burst;
    this.#tokens = burst;
    this.#updatedAt = nowMs;
  }

  /** Trả về `false` nếu lệnh này vượt giới hạn. */
  take(nowMs: number): boolean {
    this.#tokens = Math.min(this.#burst, this.#tokens + ((nowMs - this.#updatedAt) / 1000) * this.#perSecond);
    this.#updatedAt = nowMs;
    if (this.#tokens < 1) return false;
    this.#tokens -= 1;
    return true;
  }
}
