/** Nhạc nền tự sinh: giai điệu đi bước trên thang ngũ cung, câu có nhắc lại, giữa các câu có khoảng lặng. */

export type MusicMode = "map" | "home" | "battle";
export type Voice = "zither" | "monochord" | "wood" | "drum";
/** `at` tính bằng giây từ đầu bản nhạc. `slide` là số nửa cung trượt vào nốt (đàn bầu). */
export type Note = { at: number; voice: Voice; midi: number; gain: number; pan: number; slide?: number };

type Mood = {
  root: number;
  scale: readonly number[];
  /** Độ dài một phách, tính bằng giây. */
  beat: number;
  /** Các kiểu nhịp của một ô tám bước móc đơn. */
  rhythms: readonly (readonly number[])[];
  /** Bước có trống, bước có mõ, và xác suất mỗi lần gõ. */
  drums: readonly number[];
  woods: readonly number[];
  beatChance: number;
  drumGain: number;
  /** Số ô nghỉ giữa hai câu. */
  rest: number;
};

/** Điệu Bắc: trong sáng. */
const NORTH = [0, 2, 5, 7, 9] as const;
/** Điệu Nam: trầm, căng. */
const SOUTH = [0, 3, 5, 7, 10] as const;

export const moods: Record<MusicMode, Mood> = {
  map: { root: 62, scale: NORTH, beat: 0.64, rhythms: [[0, 3, 4, 6], [0, 2, 3, 6], [0, 4, 5, 6], [0, 2, 4]], drums: [0], woods: [4, 6], beatChance: 0.35, drumGain: 0.26, rest: 2 },
  home: { root: 55, scale: NORTH, beat: 0.76, rhythms: [[0, 4, 6], [0, 3, 4], [0, 2, 4], [0, 4]], drums: [], woods: [4], beatChance: 0.22, drumGain: 0, rest: 2 },
  battle: { root: 57, scale: SOUTH, beat: 0.4, rhythms: [[0, 1, 2, 4, 6], [0, 2, 3, 4, 6], [0, 3, 4, 6, 7], [0, 2, 4, 5, 6]], drums: [0, 3, 6], woods: [2, 4, 7], beatChance: 0.85, drumGain: 0.36, rest: 1 },
};

/** Sinh nhạc vô tận, mỗi lần một ô nhịp. Ô sau luôn bắt đầu đúng lúc ô trước kết thúc. */
export function* compose(mode: MusicMode, random: () => number = Math.random): Generator<{ end: number; notes: Note[] }, never> {
  const mood = moods[mode];
  const step = mood.beat / 2;
  const size = mood.scale.length;
  const midi = (degree: number) => mood.root + 12 * Math.floor(degree / size) + mood.scale[((degree % size) + size) % size]!;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const between = (a: number, b: number) => a + random() * (b - a);
  /** Người gảy không bao giờ đều như máy. */
  const human = () => between(-0.008, 0.012);

  let clock = 0.1;
  let degree = 5;
  const pulse = (strong: boolean): Note[] => {
    const notes: Note[] = [];
    for (const s of mood.drums) {
      if (random() < (s === 0 && strong ? 1 : mood.beatChance)) notes.push({ at: clock + s * step, voice: "drum", midi: s ? 41 : 36, gain: mood.drumGain * (s ? 0.65 : 1), pan: 0.12 });
    }
    for (const s of mood.woods) {
      if (random() < mood.beatChance) notes.push({ at: clock + s * step, voice: "wood", midi: 76, gain: between(0.1, 0.18), pan: -0.45 });
    }
    return notes;
  };
  const close = (notes: Note[]) => {
    clock += step * 8;
    return { end: clock, notes: notes.sort((a, b) => a.at - b.at) };
  };

  /** Một ô giai điệu: nhịp và các bước đi, để câu sau nhắc lại. */
  type Motif = { rhythm: readonly number[]; moves: number[] };
  const invent = (): Motif => {
    const rhythm = pick(mood.rhythms);
    return { rhythm, moves: rhythm.map(() => pick([-2, -1, -1, 0, 1, 1, 2])) };
  };
  const sing = ({ rhythm, moves }: Motif, last: boolean): Note[] => {
    const notes: Note[] = [];
    rhythm.forEach((s, i) => {
      degree = Math.min(9, Math.max(1, degree + moves[i]!));
      // Nốt cuối câu về chủ âm hoặc bậc năm cho yên.
      if (last && i === rhythm.length - 1) degree = degree < 4 ? 0 : degree < 7 ? 5 : 8;
      const at = clock + s * step + human();
      const gain = (s === 0 ? 0.52 : 0.4) * between(0.85, 1.1);
      const pan = between(-0.2, 0.2);
      notes.push({ at, voice: "zither", midi: midi(degree), gain, pan });
      const roll = random();
      if (roll < 0.16) notes.push({ at: at - 0.075, voice: "zither", midi: midi(degree - 1), gain: gain * 0.45, pan });
      else if (roll < 0.34) notes.push({ at: at + 0.02, voice: "zither", midi: midi(degree - size), gain: gain * 0.6, pan: -pan });
    });
    return notes;
  };

  while (true) {
    const [first, second] = [invent(), invent()];
    const phrase = [first, second, first, invent()];
    for (const [i, motif] of phrase.entries()) {
      const notes = [...pulse(i === 0), ...sing(motif, i === phrase.length - 1)];
      notes.push({ at: clock + human(), voice: "zither", midi: midi(i % 2 ? -2 : -5), gain: 0.34, pan: -0.25 });
      if (i === 0 && random() < 0.5) {
        // Vuốt dây từ cao xuống trước khi vào câu.
        for (let k = 0; k < 7; k++) notes.push({ at: clock + 7.2 * step + k * 0.05, voice: "zither", midi: midi(11 - k), gain: 0.1 + k * 0.02, pan: 0.4 - k * 0.1 });
      }
      if (mode === "battle" && i === 3) for (let k = 0; k < 4; k++) notes.push({ at: clock + (6 + k * 0.5) * step, voice: "drum", midi: 43, gain: 0.2 + k * 0.07, pan: 0.2 });
      yield close(notes);
    }
    // Đàn bầu đáp lại trong khoảng nghỉ.
    for (let r = 0; r < mood.rest; r++) {
      const notes = pulse(false);
      if (r === 0 || random() < 0.75) {
        const answer = pick([0, 2, 3, 5]);
        notes.push({ at: clock + human(), voice: "monochord", midi: midi(answer), gain: 0.4, pan: 0.3, slide: pick([-2, -2, 2, 3]) });
        if (random() < 0.6) notes.push({ at: clock + 4 * step + human(), voice: "monochord", midi: midi(answer + pick([-2, -1, 1])), gain: 0.32, pan: 0.3, slide: pick([-2, 1]) });
      }
      yield close(notes);
    }
  }
}
