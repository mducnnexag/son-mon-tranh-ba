/** Các mức chất lượng. Mức 0 đẹp nhất. */
export type Quality = {
  level: number;
  pixelRatio: number;
  /** Bóng đổ thật. Không có thì dùng bóng tròn giả. */
  shadows: boolean;
  /** Phần cây được vẽ, 0 tới 1. */
  trees: number;
  /** Số đệ tử tối đa trong mỗi đạo và trên cả màn hình. */
  troopsPerArmy: number;
  troops: number;
  labels: number;
  /** Nhiều nhất bao nhiêu hiệp khách và sơn môn gần camera được vẽ bản nhiều chi tiết. */
  fineHeroes: number;
  finePlaces: number;
};

export const QUALITY: readonly Quality[] = [
  { level: 0, pixelRatio: 2, shadows: true, trees: 1, troopsPerArmy: 24, troops: 340, labels: 60, fineHeroes: 8, finePlaces: 3 },
  { level: 1, pixelRatio: 1.5, shadows: false, trees: 0.9, troopsPerArmy: 20, troops: 340, labels: 34, fineHeroes: 5, finePlaces: 2 },
  { level: 2, pixelRatio: 1.25, shadows: false, trees: 0.6, troopsPerArmy: 14, troops: 230, labels: 26, fineHeroes: 2, finePlaces: 1 },
  { level: 3, pixelRatio: 1, shadows: false, trees: 0.35, troopsPerArmy: 8, troops: 140, labels: 20, fineHeroes: 0, finePlaces: 0 },
];

const SLOW_FRAME_MS = 40;
const SLOW_FOR_MS = 5_000;

/**
 * Tự hạ chất lượng khi máy vẽ dưới 25 khung hình mỗi giây liên tục 5 giây.
 * Chỉ hạ, không tự nâng lại: nâng rồi lại hạ sẽ làm hình nhấp nháy.
 */
export class QualityGovernor {
  level: number;
  #setting: "auto" | "low" | "high" = "auto";
  #start: number;
  #slowMs = 0;
  #seenMs = 0;
  #frames = 0;

  constructor(mobile: boolean) {
    this.#start = mobile ? 1 : 0;
    this.level = this.#start;
  }

  get quality(): Quality {
    return QUALITY[this.level]!;
  }

  choose(setting: "auto" | "low" | "high"): void {
    this.#setting = setting;
    this.level = setting === "high" ? 0 : setting === "low" ? 2 : this.#start;
    this.rest();
  }

  /** Cảnh vừa ngừng vẽ liên tục, nên số đo trước đó không còn nghĩa. */
  rest(): void {
    this.#slowMs = this.#seenMs = this.#frames = 0;
  }

  /** Báo khoảng cách giữa hai khung hình lúc đang vẽ hết tốc độ. Trả về `true` khi vừa hạ một mức. */
  sample(frameMs: number): boolean {
    if (this.#setting !== "auto" || this.level >= QUALITY.length - 1) return false;
    // Một lần khựng dài (nạp trang, đổi tab) không nói lên sức máy.
    if (frameMs > 500) return false;
    this.#seenMs += frameMs;
    this.#frames++;
    if (this.#seenMs < 1_000) return false;
    this.#slowMs = this.#seenMs / this.#frames > SLOW_FRAME_MS ? this.#slowMs + this.#seenMs : 0;
    this.#seenMs = this.#frames = 0;
    if (this.#slowMs < SLOW_FOR_MS) return false;
    this.level++;
    this.rest();
    return true;
  }
}
