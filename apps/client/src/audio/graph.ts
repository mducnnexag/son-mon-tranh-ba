/** Đồ thị âm thanh: nối mẫu tổng hợp vào loa. Chạy được với cả `OfflineAudioContext` để đo. */
import { isBattle, renderEffect, type SoundName } from "./effects.ts";
import { compose, type MusicMode, type Note } from "./music.ts";
import { drum, MONOCHORD, pitch, pluck, strike, valley, WOOD, type Signal } from "./synth.ts";

/** Số hiệu ứng vang cùng lúc, trong đó tiếng giao chiến chỉ được chiếm một phần để tiếng của giao diện luôn còn chỗ. */
const MAX_EFFECTS = 10;
const MAX_BATTLE = 7;
/** Khoảng cách tối thiểu giữa hai lần cùng một hiệu ứng (giây). */
const MIN_GAP = 0.05;
const MUSIC_LEVEL = 0.55;
/** Trần của loa: tiếng vượt `KNEE` bị nén mềm, không bao giờ quá `CEILING`. */
const KNEE = 0.6;
const CEILING = 0.88;
/** Bộ nén nhận tín hiệu tới gấp ngần này lần mức tối đa thường. */
const HEADROOM = 4;

const samplers: Record<Note["voice"], { base: (midi: number) => number; draw: (rate: number, midi: number) => Signal }> = {
  // Mỗi ba nửa cung dựng một mẫu, nốt ở giữa thì chỉnh tốc độ phát.
  zither: { base: (m) => Math.round(m / 3) * 3, draw: (rate, m) => pluck(rate, pitch(m), 2.6, { bright: 0.62, ring: 3.1, pick: 0.13 }) },
  monochord: { base: (m) => Math.round(m / 6) * 6, draw: (rate, m) => strike(rate, pitch(m), 3, MONOCHORD, 0.04) },
  wood: { base: (m) => m, draw: (rate) => strike(rate, 640, 0.2, WOOD, 0.15) },
  drum: { base: (m) => m, draw: (rate, m) => drum(rate, pitch(m), 1.1, 0.12) },
};

export type Graph = ReturnType<typeof createGraph>;

export function createGraph(context: BaseAudioContext) {
  const rate = context.sampleRate;
  const cache = new Map<string, AudioBuffer>();
  function sample(key: string, draw: () => Signal | [Signal, Signal]): AudioBuffer {
    let buffer = cache.get(key);
    if (!buffer) {
      const drawn = draw();
      const channels = Array.isArray(drawn) ? drawn : [drawn];
      buffer = context.createBuffer(channels.length, channels[0]!.length, rate);
      for (const [i, data] of channels.entries()) buffer.copyToChannel(data, i);
      cache.set(key, buffer);
    }
    return buffer;
  }
  const gain = (value: number, ...to: AudioNode[]) => {
    const node = context.createGain();
    node.gain.value = value;
    for (const target of to) node.connect(target);
    return node;
  };

  const limiter = context.createWaveShaper();
  limiter.curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = (i / 2048 - 1) * HEADROOM;
    const over = Math.abs(x) - KNEE;
    return over <= 0 ? x : Math.sign(x) * (KNEE + (CEILING - KNEE) * Math.tanh(over / (CEILING - KNEE)));
  });
  limiter.connect(context.destination);
  const master = gain(1 / HEADROOM, limiter);
  const echo = context.createConvolver();
  echo.normalize = false;
  echo.buffer = sample("valley", () => valley(rate, 1.5));
  gain(0.5, master).connect(echo);
  echo.connect(gain(0.5, master));
  const effects = gain(1, master, gain(0.16, echo));
  const music = gain(MUSIC_LEVEL, master, gain(0.45, echo));

  const effectSample = (name: SoundName) => sample(`effect:${name}`, () => renderEffect(name, rate));
  const active = new Set<AudioBufferSourceNode>();
  const lastPlayed = new Map<SoundName, number>();

  return {
    /** Bật hoặc tắt tiếng, vuốt nhanh để không có tiếng "bụp". */
    setVolume(value: number): void {
      master.gain.setTargetAtTime(value / HEADROOM, context.currentTime, 0.03);
    },

    /** Dựng sẵn mẫu của một hiệu ứng để lần phát đầu không bị khựng. */
    prepare: (name: SoundName): void => void effectSample(name),

    /** Phát một hiệu ứng. Trả về `false` nếu đang quá nhiều tiếng hoặc vừa phát tiếng này xong. */
    effect(name: SoundName, at = context.currentTime, volume = 1): boolean {
      if (active.size >= (isBattle(name) ? MAX_BATTLE : MAX_EFFECTS) || at - (lastPlayed.get(name) ?? -1) < MIN_GAP) return false;
      lastPlayed.set(name, at);
      const source = context.createBufferSource();
      source.buffer = effectSample(name);
      // Xê dịch cao độ một chút để nhịp đánh lặp lại không nghe như máy.
      if (isBattle(name)) source.playbackRate.value = 0.95 + Math.random() * 0.1;
      const level = volume === 1 ? null : gain(volume, effects);
      source.connect(level ?? effects);
      active.add(source);
      source.onended = () => {
        active.delete(source);
        level?.disconnect();
      };
      source.start(at);
      return true;
    },

    /** Bắt đầu một bản nhạc nền. Gọi `advance` đều đặn để xếp tiếp nốt tới thời điểm `until`. */
    playMusic(mode: MusicMode, random?: () => number) {
      const bus = gain(0, music);
      const start = context.currentTime;
      bus.gain.setValueAtTime(0, start);
      bus.gain.linearRampToValueAtTime(1, start + 1.5);
      const score = compose(mode, random);
      let end = 0;
      const schedule = (note: Note) => {
        const sampler = samplers[note.voice];
        const base = sampler.base(note.midi);
        const source = context.createBufferSource();
        source.buffer = sample(`${note.voice}:${base}`, () => sampler.draw(rate, base));
        const at = Math.max(context.currentTime, start + note.at);
        const speed = 2 ** ((note.midi - base) / 12);
        source.playbackRate.setValueAtTime(speed * 2 ** ((note.slide ?? 0) / 12), at);
        if (note.slide) {
          // Cần đàn bầu: trượt vào nốt rồi rung.
          source.playbackRate.exponentialRampToValueAtTime(speed, at + 0.22);
          for (let k = 1; k <= 10; k++) source.playbackRate.linearRampToValueAtTime(speed * (1 + (k % 2 ? 0.007 : -0.007)), at + 0.45 + k * 0.09);
        }
        const pan = context.createStereoPanner();
        pan.pan.value = note.pan;
        source.connect(gain(note.gain, pan));
        pan.connect(bus);
        source.start(at);
      };
      return {
        advance(until: number): void {
          while (start + end < until) {
            const bar = score.next().value;
            end = bar.end;
            bar.notes.forEach(schedule);
          }
        },
        /** Nhỏ dần rồi ngắt. */
        stop(): void {
          const now = context.currentTime;
          bus.gain.cancelScheduledValues(now);
          bus.gain.setTargetAtTime(0, now, 0.35);
          setTimeout(() => bus.disconnect(), 2500);
        },
      };
    },
  };
}
