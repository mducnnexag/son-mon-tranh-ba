/** Nhạc cụ tổng hợp: hàm thuần trả về mẫu âm đơn kênh, cùng tham số thì ra cùng kết quả. */

export type Signal = Float32Array<ArrayBuffer>;

/** Số thứ tự nốt MIDI sang tần số. */
export const pitch = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Tiếng ồn trắng tất định. */
function noise(length: number, seed = 1): Signal {
  const out = new Float32Array(length);
  let state = seed * 2654435761;
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    out[i] = state / 2147483648;
  }
  return out;
}

/** Vuốt tắt đoạn cuối để không có tiếng "bụp" khi hết mẫu. */
function release(signal: Signal, rate: number, seconds = 0.06): Signal {
  const n = Math.min(signal.length, Math.round(rate * seconds));
  for (let i = 0; i < n; i++) signal[signal.length - 1 - i]! *= i / n;
  return signal;
}

/** Đưa đỉnh về đúng `peak`. */
export function level(signal: Signal, peak: number): Signal {
  let top = 0;
  for (const v of signal) top = Math.max(top, Math.abs(v));
  if (top > 0) for (let i = 0; i < signal.length; i++) signal[i]! *= peak / top;
  return signal;
}

/**
 * Dây gảy Karplus–Strong: một nhịp tiếng ồn chạy vòng trong dây, mỗi vòng mất bớt âm cao.
 * `bright` 0–1 là độ sắc của móng gảy, `ring` là số giây để tiếng tắt hẳn.
 */
export function pluck(rate: number, freq: number, seconds: number, { bright = 0.7, ring = 2.4, pick = 0.17 } = {}): Signal {
  const period = rate / freq;
  // Bộ lọc trong vòng trễ thêm `loss` mẫu, trừ trước đi để đúng cao độ.
  const loss = 0.5 - bright * 0.35;
  const delay = period - loss;
  const whole = Math.floor(delay);
  const part = delay - whole;
  const gain = 0.001 ** (1 / (freq * ring));

  // Móng gảy càng sắc thì càng nhiều bồi âm. Không lọc thì tiếng xẹt lấn hết tiếng dây.
  const burst = noise(Math.ceil(period), Math.round(freq));
  const soften = 1 - Math.exp((-2 * Math.PI * Math.min(freq * (3 + bright * 12), rate * 0.35)) / rate);
  let [low, lower, mean] = [0, 0, 0];
  for (let pass = 0; pass < 2; pass++) {
    // Lượt đầu chỉ để bộ lọc khớp hai đầu vòng dây.
    for (let i = 0; i < burst.length; i++) {
      low += (burst[i]! - low) * soften;
      lower += (low - lower) * soften;
      if (pass) {
        burst[i] = lower;
        mean += lower / burst.length;
      }
    }
  }
  const comb = Math.max(1, Math.round(burst.length * pick));

  const out = new Float32Array(Math.round(rate * seconds));
  // Gộp nội suy phần lẻ và bộ lọc thành ba hệ số, nhân sẵn để vòng lặp chỉ còn phép cộng nhân.
  const [k0, k1, k2] = [gain * (1 - part) * (1 - loss), gain * (part * (1 - loss) + (1 - part) * loss), gain * part * loss];
  for (let i = 0; i < out.length; i++) {
    let v = 0;
    if (i < burst.length) v = burst[i]! - mean - (i >= comb ? (burst[i - comb]! - mean) * 0.9 : 0);
    const j = i - whole;
    if (j >= 0) v += k0 * out[j]!;
    if (j >= 1) v += k1 * out[j - 1]!;
    if (j >= 2) v += k2 * out[j - 2]!;
    out[i] = v;
  }
  return release(level(out, 1), rate);
}

/** Một âm riêng: tỷ số tần số, độ lớn, số giây để tắt hẳn. */
type Mode = readonly [ratio: number, gain: number, ring: number];

/** Vật rắn bị gõ: tổng các âm riêng tắt dần (chuông, chiêng, gỗ, kiếm). `snap` là tiếng chạm lúc đầu. */
export function strike(rate: number, freq: number, seconds: number, modes: readonly Mode[], snap = 0): Signal {
  const out = new Float32Array(Math.round(rate * seconds));
  for (const [ratio, gain, ring] of modes) {
    const step = (2 * Math.PI * freq * ratio) / rate;
    if (step > Math.PI * 0.9) continue;
    // Bộ cộng hưởng hai bậc: cho đúng sóng sin tắt dần mà không phải gọi Math.sin từng mẫu.
    const fall = 0.001 ** (1 / (ring * rate));
    const [turn, loss] = [2 * fall * Math.cos(step), fall * fall];
    let before = 0;
    let now = gain * fall * Math.sin(step);
    for (let i = 1; i < out.length; i++) {
      out[i]! += now;
      const next = turn * now - loss * before;
      before = now;
      now = next;
    }
  }
  if (snap) {
    const click = noise(Math.round(rate * 0.012), 7);
    for (let i = 0; i < click.length && i < out.length; i++) out[i]! += click[i]! * snap * (1 - i / click.length);
  }
  return release(level(out, 1), rate);
}

/** Trống da: cao độ tụt nhanh, kèm tiếng da rung. Âm hơi bẹt để loa điện thoại nhỏ vẫn nghe ra. */
export function drum(rate: number, freq: number, seconds: number, skin = 0.25): Signal {
  const out = new Float32Array(Math.round(rate * seconds));
  const hiss = noise(out.length, 3);
  let phase = 0;
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    phase += (2 * Math.PI * freq * (1 + 1.4 * Math.exp(-t * 32))) / rate;
    low += (hiss[i]! - low) * 0.16;
    const attack = Math.min(1, t / 0.003);
    out[i] = attack * (Math.tanh(1.7 * Math.sin(phase)) * Math.exp((-t * 5.2) / seconds) + low * skin * 3 * Math.exp(-t * 26));
  }
  return release(level(out, 1), rate);
}

/** Tiếng gió: tiếng ồn qua bộ lọc dải quét từ `from` tới `to` (Hz), to nhất ở `top` (0–1). */
export function whoosh(rate: number, seconds: number, from: number, to: number, top = 0.5, seed = 5): Signal {
  const out = noise(Math.round(rate * seconds), seed);
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const f = 2 * Math.sin((Math.PI * from * (to / from) ** t) / rate);
    low += f * band;
    band += f * (out[i]! - low - band * 0.7);
    out[i] = band * (t < top ? t / top : (1 - t) / (1 - top)) ** 2;
  }
  return level(out, 1);
}

/** Sáo trúc: âm gần sin, hơi rung, có tiếng thở. `glide` là số nửa cung trượt vào nốt. */
export function flute(rate: number, freq: number, seconds: number, glide = 0): Signal {
  const out = new Float32Array(Math.round(rate * seconds));
  const breath = noise(out.length, 11);
  let phase = 0;
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const vibrato = Math.sin(t * 2 * Math.PI * 5.1) * 0.22 * Math.min(1, t / 0.5);
    phase += (2 * Math.PI * freq * 2 ** ((vibrato - glide * Math.exp(-t * 14)) / 12)) / rate;
    low += (breath[i]! - low) * 0.3;
    const env = Math.min(1, t / 0.07) * Math.min(1, (seconds - t) / 0.25);
    out[i] = env * (Math.sin(phase) + 0.22 * Math.sin(phase * 2) + 0.07 * Math.sin(phase * 3) + low * 0.1);
  }
  return level(out, 1);
}

export const BELL: readonly Mode[] = [[1, 1, 1.6], [2.76, 0.5, 0.9], [5.4, 0.28, 0.45], [8.93, 0.12, 0.22]];
export const GONG: readonly Mode[] = [[1, 1, 2.6], [1.5, 0.55, 2.1], [2.03, 0.5, 1.7], [2.74, 0.34, 1.2], [3.6, 0.2, 0.8], [5.2, 0.12, 0.5]];
export const WOOD: readonly Mode[] = [[1, 1, 0.13], [2.42, 0.45, 0.06], [4.1, 0.2, 0.03]];
export const STEEL: readonly Mode[] = [[1, 0.8, 0.75], [1.47, 1, 0.6], [2.09, 0.8, 0.5], [2.91, 0.6, 0.36], [4.17, 0.5, 0.24], [5.6, 0.3, 0.16]];
/** Đàn bầu: gần như chỉ có âm cơ bản và vài bồi âm nhẹ, ngân lâu. */
export const MONOCHORD: readonly Mode[] = [[1, 1, 3], [2, 0.34, 2], [3, 0.16, 1.2], [4, 0.06, 0.7]];

/** Trộn nhiều tiếng vào một mẫu: mỗi phần gồm tiếng, thời điểm (giây) và độ lớn. */
export function blend(rate: number, parts: readonly (readonly [sound: Signal, at: number, gain: number])[]): Signal {
  const end = Math.max(...parts.map(([sound, at]) => Math.round(at * rate) + sound.length));
  const out = new Float32Array(end);
  for (const [sound, at, gain] of parts) {
    const start = Math.round(at * rate);
    for (let i = 0; i < sound.length; i++) out[start + i]! += sound[i]! * gain;
  }
  return out;
}

/** Tiếng vang của thung lũng: tiếng ồn hai kênh tắt dần, càng về cuối càng đục. */
export function valley(rate: number, seconds: number): [Signal, Signal] {
  return [21, 22].map((seed) => {
    const out = noise(Math.round(rate * seconds), seed);
    let low = 0;
    let energy = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / out.length;
      low += (out[i]! - low) * (0.5 - 0.42 * t);
      out[i] = low * (1 - t) ** 3.2;
      energy += out[i]! ** 2;
    }
    for (let i = 0; i < out.length; i++) out[i]! /= Math.sqrt(energy);
    return out;
  }) as [Signal, Signal];
}
