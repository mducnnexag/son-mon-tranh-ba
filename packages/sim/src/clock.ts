/**
 * Đồng hồ thế giới. Chỉ chạy khi được bật, nên mọi mốc hẹn giờ đứng yên lúc máy chủ tắt
 * hoặc đang bảo trì.
 *
 * `realMs` luôn do bên gọi đưa vào và phải là đồng hồ không chạy lùi (ví dụ `performance.now()`).
 */
export class WorldClock {
  #worldMs: number;
  #startedAt: number | null = null;

  constructor(worldMs: number) {
    this.#worldMs = worldMs;
  }

  get running(): boolean {
    return this.#startedAt !== null;
  }

  now(realMs: number): number {
    if (this.#startedAt === null) return this.#worldMs;
    return this.#worldMs + Math.max(0, realMs - this.#startedAt);
  }

  start(realMs: number): void {
    this.#startedAt ??= realMs;
  }

  /** Cho giờ thế giới vọt thêm chừng này. Chỉ bản chơi một mình dùng. */
  skip(ms: number): void {
    this.#worldMs += ms;
  }

  stop(realMs: number): void {
    this.#worldMs = this.now(realMs);
    this.#startedAt = null;
  }
}
