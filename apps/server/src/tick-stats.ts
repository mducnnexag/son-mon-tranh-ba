const KEPT = 600;

/** Thời gian chạy của các nhịp gần đây, để theo dõi ở `/healthz`. */
export class TickStats {
  #samples: number[] = [];
  #next = 0;

  add(ms: number): void {
    this.#samples[this.#next] = ms;
    this.#next = (this.#next + 1) % KEPT;
  }

  get summary(): { p50: number; p99: number; max: number } {
    const sorted = this.#samples.toSorted((a, b) => a - b);
    const at = (share: number) => Math.round((sorted[Math.floor((sorted.length - 1) * share)] ?? 0) * 10) / 10;
    return { p50: at(0.5), p99: at(0.99), max: at(1) };
  }
}
