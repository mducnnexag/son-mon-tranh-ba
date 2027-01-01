import { clamp, smoothstep } from "../common/noise.ts";

/** Máy chủ báo quân mất mỗi giây một lần. Mọi nhát đánh chạm đích đúng lúc tin đó tới. */
export const BEAT_MS = 1_000;
/** Không có tin lâu hơn chừng này thì coi như đang đánh với thứ không báo nhịp (phá tháp, đào mỏ), tự đánh đều. */
const LOST_MS = 1_700;

/** Đã qua bao nhiêu phần của nhịp, 0 là lúc vừa chạm đích. `at`: `units.get(id)?.at`. */
export function beatPhase(now: number, at: number | undefined, offset = 0): number {
  if (at === undefined || now - at > LOST_MS) return (((now + offset * BEAT_MS) % BEAT_MS) + BEAT_MS) % BEAT_MS / BEAT_MS;
  // Tin tới trễ thì giữ nguyên tư thế vừa bổ xuống, không quay lại từ đầu.
  return clamp((now - at) / BEAT_MS, 0, 1);
}

/** Nhát đánh của đệ tử: 1 là bổ hết tầm, 0 là thu về. Giữ một chớp, thu chậm, lấy đà rồi bổ rất nhanh. */
export function swing(phase: number): number {
  if (phase < 0.42) return 1 - smoothstep(0.08, 0.42, phase);
  return phase < 0.8 ? 0 : ((phase - 0.8) / 0.2) ** 3;
}

/**
 * Lưỡi đao ma đầu chạm đất đúng `BOSS_IMPACT` của nhịp, tức là ngay khi tin của máy chủ tới (`units.get(id).at`).
 * FX đặt vết nứt và bụi theo mốc này.
 */
export const BOSS_IMPACT = 0;

/** Đao ma đầu theo nhịp: 1 là cắm dưới đất, 0 là giơ cao. Giữ một chớp, nhấc lên chậm, khựng lại trên cao rồi bổ xuống. */
export function bossSwing(phase: number): number {
  if (phase < 0.16) return 1;
  if (phase < 0.78) return 1 - smoothstep(0.16, 0.66, phase);
  return ((phase - 0.78) / 0.22) ** 3;
}

const KEPT = 32;
/** Nhớ nhát đánh trong vài phần mười giây vừa qua, để người sau đánh trễ hơn người trước một chút. */
export class Beat {
  #time = new Float64Array(KEPT).fill(-Infinity);
  #value = new Float32Array(KEPT);
  #turn = new Int32Array(KEPT);
  #head = 0;
  #high = false;
  #turns = 0;
  /** Kết quả của lần `look` gần nhất: nhát đánh, và đây là nhát thứ mấy. */
  value = 0;
  turn = 0;

  push(now: number, value: number): void {
    if (value > 0.7) this.#high = true;
    else if (this.#high && value < 0.06) {
      this.#high = false;
      this.#turns++;
    }
    this.#head = (this.#head + 1) % KEPT;
    this.#time[this.#head] = now;
    this.#value[this.#head] = value;
    this.#turn[this.#head] = this.#turns;
  }

  look(time: number): void {
    let i = this.#head;
    for (let n = 1; n < KEPT; n++) {
      if (this.#time[i]! <= time) break;
      const before = (i + KEPT - 1) % KEPT;
      if (this.#time[before]! === -Infinity) break;
      i = before;
    }
    this.value = this.#value[i]!;
    this.turn = this.#turn[i]!;
  }
}
