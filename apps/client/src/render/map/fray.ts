import type { UnitState } from "../../state/game.ts";
import { clamp } from "../common/noise.ts";
import type { UnitPose } from "../fx/battle-fx.ts";
import { type Blows, blows, CREWS } from "./squad.ts";
import { Beat, beatPhase, swing } from "./tempo.ts";

/** Tốp sau đánh trễ hơn tốp trước chừng này mili giây. */
const CREW_LAG = 55;
/** Mất một lúc hơn chừng này phần quân ban đầu là vừa trúng đòn nặng: nhiều người ngã cùng lúc. */
const HEAVY = 0.045;

/** Nhịp đánh và dáng của một bên đang giao chiến. Dùng chung cho đạo quân, người giữ sơn môn và sơn tặc. */
export class Fray {
  readonly blows: Blows = blows();
  /** Dáng chủ tướng: dương là đang vận công, âm là vừa tung chiêu. */
  cast = 0;
  /** Nhát đánh của chủ tướng, không trễ. */
  strike = 0;
  rush = false;
  #beat = new Beat();
  #peak = 0;
  #left: number | null = null;
  /** Phần quân còn lại lúc bắt đầu nhìn thấy. */
  #base = 1;
  #tick = 0;

  /** `busy`: đang đánh, đào mỏ hay phá tháp. `unit`: tin mỗi giây của máy chủ, không có thì đánh theo nhịp riêng. */
  update(now: number, dt: number, busy: boolean, unit: UnitState | undefined, pose: UnitPose | null, seed: number): void {
    const value = busy ? (pose && unit ? pose.strike : swing(beatPhase(now, unit?.at, seed))) : 0;
    this.#beat.push(now, value);
    for (let crew = 0; crew < CREWS; crew++) {
      this.#beat.look(now - crew * CREW_LAG);
      this.blows.value[crew] = this.#beat.value;
      this.blows.turn[crew] = this.#beat.turn;
    }
    this.strike = value;
    this.blows.stance += ((busy ? 1 : 0) - this.blows.stance) * (1 - Math.exp(-dt * 6));

    // FX chỉ cho một số lên rồi xuống: đang lên là vận công, xuống là đã tung ra.
    const power = pose?.cast ?? 0;
    this.#peak = power < 0.02 ? 0 : Math.max(this.#peak, power);
    const loosed = this.#peak > 0.25 && power < this.#peak - 0.04;
    const wanted = loosed ? -clamp(power / this.#peak, 0, 1) : Math.max(power, (pose?.charge ?? 0) * 0.12);
    this.cast += (wanted - this.cast) * (1 - Math.exp(-dt * (loosed ? 26 : 12)));
  }

  /** Phần người còn đứng so với lúc mới thấy. */
  standing(unit: UnitState | undefined): number {
    const left = (unit?.left ?? 1000) / 1000;
    if (this.#left === null) this.#base = Math.max(0.02, left);
    if (unit && unit.at !== this.#tick) {
      this.rush = this.#left !== null && this.#left - left > HEAVY;
      this.#tick = unit.at;
      this.#left = left;
    } else {
      this.#left ??= left;
    }
    this.#base = Math.max(this.#base, left);
    return left / this.#base;
  }

  /** Trận này xong, trận sau đếm lại từ đầu. */
  reset(): void {
    this.#left = null;
    this.rush = false;
  }
}
