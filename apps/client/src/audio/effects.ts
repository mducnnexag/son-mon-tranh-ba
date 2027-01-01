/** Hiệu ứng âm thanh. Nốt nhạc nằm trên cung Rê ngũ cung (Rê Mi Sol La Si) để hòa với nhạc nền. */
import { battle } from "./battle.ts";
import { BELL, blend, drum, flute, GONG, level, MONOCHORD, pitch, pluck, STEEL, strike, whoosh, WOOD, type Signal } from "./synth.ts";

const [D4, E4, G4, A4, B4, D5, E5, G5, A5, D6] = [62, 64, 67, 69, 71, 74, 76, 79, 81, 86] as const;

const string = (rate: number, midi: number, seconds = 1.4, bright = 0.7) => pluck(rate, pitch(midi), seconds, { bright, ring: seconds * 1.3 });
const wood = (rate: number, freq: number) => strike(rate, freq, 0.16, WOOD, 0.25);
/** Chuỗi nốt gảy nối nhau. */
const run = (rate: number, notes: readonly number[], gap: number, gain: number, start = 0, seconds = 1.4) =>
  notes.map((midi, i) => [string(rate, midi, seconds), start + i * gap, gain] as const);

/** Đỉnh âm lượng và cách dựng từng hiệu ứng. */
const recipes = {
  ...battle,
  /** Chạm nút: gõ mõ rất khẽ. */
  tap: [0.16, (r) => wood(r, 1180)],
  /** Mở bảng: lật giấy và hai tiếng gảy. */
  open: [0.26, (r) => blend(r, [[whoosh(r, 0.22, 900, 3600, 0.35), 0, 0.3], [string(r, A4, 0.9), 0.05, 0.7], [string(r, D5, 1), 0.13, 0.8]])],
  /** Khởi công: ba nhát búa gỗ. */
  build: [0.4, (r) => blend(r, [0, 0.19, 0.38].flatMap((t, i) => [[wood(r, 420 + i * 30), t, 1], [drum(r, 130, 0.18, 0.5), t, 0.7]] as const))],
  /** Xây xong: gảy vút lên, chuông ngân. */
  build_done: [0.44, (r) => blend(r, [...run(r, [D4, G4, A4, D5], 0.1, 0.8), [strike(r, pitch(D6), 1.6, BELL), 0.4, 0.4], [drum(r, 84, 0.5), 0, 0.6]])],
  /** Luyện đệ tử: hai tiếng trống, một tiếng mõ. */
  train: [0.42, (r) => blend(r, [[drum(r, 110, 0.35), 0, 1], [drum(r, 110, 0.35), 0.17, 0.75], [wood(r, 760), 0.34, 0.8]])],
  /** Xuất quân: nhịp trống đi đường. */
  march: [0.46, (r) => blend(r, [0, 0.24, 0.36, 0.6].map((t, i) => [drum(r, i % 3 ? 96 : 74, 0.42, 0.35), t, i % 3 ? 0.6 : 1] as const))],
  /** Binh khí chạm nhau. */
  clash: [0.34, (r) => blend(r, [[strike(r, 1240, 0.8, STEEL, 0.9), 0, 1], [strike(r, 1710, 0.5, STEEL, 0.4), 0.05, 0.5], [whoosh(r, 0.14, 5200, 1600, 0.1), 0, 0.4]])],
  /** Tuyệt kỹ: gió rít lên, chiêng vang, kiếm ngân. */
  signature: [0.56, (r) =>
    blend(r, [
      [whoosh(r, 0.42, 380, 4200, 0.88), 0, 0.55],
      ...run(r, [D5, E5, G5, A5, D6], 0.045, 0.4, 0.18, 1),
      [strike(r, 104, 2.2, GONG, 0.2), 0.4, 0.9],
      [drum(r, 62, 0.7), 0.4, 1],
      [strike(r, 1480, 1, STEEL), 0.42, 0.22],
    ])],
  /** Thắng trận. */
  win: [0.55, (r) =>
    blend(r, [
      [drum(r, 76, 0.6), 0, 0.9],
      [drum(r, 76, 0.6), 0.3, 0.7],
      ...run(r, [D4, A4, B4, D5, E5, G5], 0.12, 0.6, 0.05),
      ...[D5, A5, D6].map((midi) => [string(r, midi, 2), 0.86, 0.5] as const),
      [strike(r, 147, 2.4, GONG), 0.86, 0.5],
    ])],
  /** Thua trận: đàn bầu trầm đi xuống. */
  loss: [0.42, (r) =>
    blend(r, [
      ...([[A4, 0], [G4, 0.42], [E4, 0.84], [D4, 1.3]] as const).map(([midi, t]) => [strike(r, pitch(midi - 12), 1.8, MONOCHORD, 0.05), t, 0.7] as const),
      [drum(r, 56, 0.9, 0.1), 1.3, 0.8],
    ])],
  /** Nhận quà nhỏ: bạc rơi leng keng. */
  reward: [0.32, (r) =>
    blend(r, [...[A5, D6, D6 + 5].map((midi, i) => [strike(r, pitch(midi + 5), 0.9, BELL, 0.1), i * 0.075, 0.6 - i * 0.08] as const), [string(r, D5, 1.1), 0.02, 0.7]])],
  /** Quà lớn, hiệp khách gia nhập: trống dồn rồi hợp âm mở. */
  fanfare: [0.55, (r) =>
    blend(r, [
      ...[0, 0.09, 0.17, 0.24, 0.3, 0.35].map((t, i) => [drum(r, 98, 0.3, 0.4), t, 0.25 + i * 0.09] as const),
      [drum(r, 66, 0.8), 0.45, 1],
      [strike(r, 131, 2.4, GONG, 0.1), 0.45, 0.6],
      ...run(r, [D4, A4, D5, G5, A5], 0.035, 0.6, 0.45, 2),
      ...run(r, [B4, D5, E5, A5, D6], 0.09, 0.5, 0.85, 1.8),
    ])],
  /** Có địch: hai hồi kẻng gấp. */
  alert: [0.5, (r) => blend(r, [0, 0.16, 0.5, 0.66].flatMap((t) => [[strike(r, 620, 0.7, STEEL, 0.2), t, 0.6], [drum(r, 90, 0.3, 0.3), t, 0.7]] as const))],
  /** Tin nhắn tới: hai tiếng gảy cao, nhẹ. */
  chat: [0.26, (r) => blend(r, run(r, [D5, A5], 0.09, 0.8, 0, 0.8))],
  /** Kỳ ngộ: sáo trúc và tiếng gảy rời rạc trong sương. */
  encounter: [0.27, (r) =>
    blend(r, [
      [flute(r, pitch(A4), 0.7, 2), 0, 0.55],
      [flute(r, pitch(D5), 1.3, 1), 0.62, 0.6],
      ...run(r, [D4, G4, B4, E5], 0.22, 0.45, 0.15, 1.8),
      [strike(r, pitch(D6), 1.8, BELL), 1.05, 0.2],
    ])],
} satisfies Record<string, readonly [peak: number, draw: (rate: number) => Signal]>;

export type SoundName = keyof typeof recipes;
export const SOUND_NAMES = Object.keys(recipes) as readonly SoundName[];
/** Tiếng giao chiến nhường chỗ cho tiếng của giao diện khi quá nhiều tiếng cùng lúc. */
export const isBattle = (name: SoundName): boolean => name in battle;

export function renderEffect(name: SoundName, rate: number): Signal {
  const [peak, draw] = recipes[name];
  return level(draw(rate), peak);
}
