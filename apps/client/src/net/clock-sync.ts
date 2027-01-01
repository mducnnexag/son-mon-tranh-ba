import type { ClockState } from "@smtb/protocol";

/** Lệch quá mức này thì nhảy thẳng, ví dụ sau khi điện thoại ngủ. */
const SNAP_MS = 1_000;
/** Còn lại thì chỉnh dần, nhanh hoặc chậm hơn tối đa 5% để hình không giật. */
const MAX_SLEW = 0.05;
const KEPT_SAMPLES = 8;

type Sample = { rtt: number; offset: number };

/** Ước lượng giờ thế giới của máy chủ từ đồng hồ trong máy (`localMs` là `performance.now()`). */
export class ClockSync {
  #samples: Sample[] = [];
  #running = false;
  #stoppedAt: number | null = null;
  #offset = 0;
  #updatedAt = 0;

  get ready(): boolean {
    return this.#running || this.#stoppedAt !== null;
  }

  get rtt(): number | null {
    return this.#samples.at(-1)?.rtt ?? null;
  }

  /** Trạng thái mới từ máy chủ: vừa vào game, hoặc giờ thế giới vừa dừng hay chạy lại. */
  reset(clock: ClockState, localMs: number): void {
    const before = this.now(localMs);
    const wasRunning = this.#running;
    this.#samples = [];
    this.#running = clock.running;
    this.#stoppedAt = clock.running ? null : clock.worldMs;
    const offset = clock.worldMs - localMs;
    // Nối lại nhanh thì giữ nhịp cũ rồi chỉnh dần, không cho giờ giật lùi.
    const keep = wasRunning && clock.running && before !== null && Math.abs(before - clock.worldMs) < SNAP_MS;
    if (!keep) this.#offset = offset;
    this.#updatedAt = localMs;
  }

  /** Một lần đo bằng ping. Lần có độ trễ thấp nhất trong các lần gần đây được tin nhất. */
  sample(clock: ClockState, sentAt: number, receivedAt: number): void {
    if (!clock.running) return;
    const rtt = Math.max(0, receivedAt - sentAt);
    this.#samples.push({ rtt, offset: clock.worldMs + rtt / 2 - receivedAt });
    if (this.#samples.length > KEPT_SAMPLES) this.#samples.shift();
  }

  now(localMs: number): number | null {
    if (this.#stoppedAt !== null) return this.#stoppedAt;
    if (!this.#running) return null;
    const elapsed = Math.max(0, localMs - this.#updatedAt);
    this.#updatedAt = Math.max(localMs, this.#updatedAt);
    if (this.#samples.length > 0) {
      const target = this.#samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)).offset;
      const gap = target - this.#offset;
      const step = elapsed * MAX_SLEW;
      this.#offset += Math.abs(gap) > SNAP_MS ? gap : Math.max(-step, Math.min(step, gap));
    }
    return localMs + this.#offset;
  }
}
