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

const MAX_KEYS = 10_000;

/** Giới hạn riêng cho từng địa chỉ IP. */
export class RateLimitByIp {
  #limits = new Map<string, RateLimit>();
  #perSecond: number;
  #burst: number;

  constructor(perSecond: number, burst: number) {
    this.#perSecond = perSecond;
    this.#burst = burst;
  }

  take(ip: string, nowMs: number): boolean {
    // Nhà mạng cấp cho mỗi nhà cả một dải /64, nên IPv6 tính theo dải chứ không theo từng địa chỉ.
    const key = ip.includes(":") && !ip.includes(".") ? ip.split(":").slice(0, 4).join(":") : ip;
    let limit = this.#limits.get(key);
    if (!limit) {
      // Đầy thì quên địa chỉ cũ nhất.
      if (this.#limits.size >= MAX_KEYS) this.#limits.delete(this.#limits.keys().next().value!);
      limit = new RateLimit(this.#perSecond, this.#burst, nowMs);
      this.#limits.set(key, limit);
    }
    return limit.take(nowMs);
  }
}
