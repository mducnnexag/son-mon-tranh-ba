/** Tiếng giao chiến trên bản đồ. Tiếng tuyệt kỹ bắt đầu từ lúc lấy đà, chỗ vang nhất rơi vào khoảng 0,5–0,6 giây, đúng lúc đòn chạm. */
import { BELL, blend, drum, flute, GONG, MONOCHORD, pitch, pluck, STEEL, strike, whoosh, WOOD, type Signal } from "./synth.ts";

const [D4, E4, G4, A4, B4, D5, E5, G5, A5, D6] = [62, 64, 67, 69, 71, 74, 76, 79, 81, 86] as const;
type Part = readonly [sound: Signal, at: number, gain: number];

const wood = (r: number, freq: number, snap = 0.3) => strike(r, freq, 0.2, WOOD, snap);
const steel = (r: number, freq: number, seconds = 0.5, snap = 0.5) => strike(r, freq, seconds, STEEL, snap);
const string = (r: number, midi: number, seconds = 1.2, bright = 0.7) => pluck(r, pitch(midi), seconds, { bright, ring: seconds * 1.3 });
/** Gió rít lên lúc vận công, chung cho mọi tuyệt kỹ. */
const rise = (r: number, to = 3400): Part => [whoosh(r, 0.36, 300, to, 0.9), 0, 0.35];
/** Mảnh vụn rơi lách cách sau cú nện. */
const rubble = (r: number, from: number, count: number, gain: number): Part[] =>
  Array.from({ length: count }, (_, i) => [wood(r, 260 + ((i * 137) % 420), 0.6), from + i * 0.055 + ((i * 7) % 5) * 0.012, gain * (1 - i / (count + 2))] as const);

export const battle = {
  /** Côn nện đất. */
  strike_guard: [0.26, (r) => blend(r, [[whoosh(r, 0.16, 500, 220, 0.6), 0, 0.3], [drum(r, 82, 0.3, 0.55), 0.1, 1], [wood(r, 300), 0.1, 0.6]])],
  /** Kiếm lướt qua. */
  strike_swift: [0.2, (r) => blend(r, [[whoosh(r, 0.2, 1600, 6200, 0.55), 0, 1], [steel(r, 2300, 0.35, 0.2), 0.11, 0.3]])],
  /** Tiêu bay rào rào rồi cắm phập. */
  strike_ranged: [0.19, (r) =>
    blend(r, [...[0, 0.03, 0.07].map((t, i) => [whoosh(r, 0.15, 2600 + i * 500, 1500, 0.3, 5 + i), t, 0.6] as const), ...[0.17, 0.2, 0.25].map((t, i) => [wood(r, 900 + i * 210, 0.7), t, 0.7 - i * 0.15] as const)])],
  /** Máy bật, đá rơi. */
  strike_siege: [0.32, (r) => blend(r, [[wood(r, 180), 0, 0.8], [whoosh(r, 0.3, 260, 700, 0.7), 0.02, 0.35], [drum(r, 58, 0.55, 0.6), 0.34, 1], ...rubble(r, 0.37, 5, 0.3)])],

  hit_light: [0.17, (r) => blend(r, [[wood(r, 520, 0.9), 0, 0.8], [drum(r, 140, 0.12, 0.7), 0, 0.6]])],
  hit_heavy: [0.44, (r) => blend(r, [[drum(r, 54, 0.6, 0.7), 0, 1], [drum(r, 96, 0.25, 0.9), 0, 0.5], [steel(r, 980, 0.5, 0.9), 0, 0.28], ...rubble(r, 0.07, 4, 0.25)])],

  /** Chuông úp xuống. */
  skill_guard: [0.46, (r) => blend(r, [rise(r, 1800), [strike(r, 147, 2.3, BELL, 0.15), 0.42, 1], [strike(r, 220, 1.6, BELL), 0.42, 0.35], [drum(r, 66, 0.6), 0.42, 0.7]])],
  /** Côn quét vòng, đất dậy. */
  skill_sweep: [0.5, (r) => blend(r, [rise(r), [whoosh(r, 0.5, 240, 1500, 0.5), 0.2, 0.9], [drum(r, 50, 0.8, 0.5), 0.48, 1], [drum(r, 74, 0.4, 0.6), 0.56, 0.6], ...rubble(r, 0.56, 7, 0.3)])],
  /** Kiếm rút khỏi vỏ hàng loạt. */
  skill_frontal: [0.48, (r) =>
    blend(r, [rise(r, 5200), ...[0.28, 0.35, 0.41, 0.46, 0.52].map((t, i) => [steel(r, 1500 + i * 230, 0.7, 0.3), t, 0.35 + i * 0.06] as const), [whoosh(r, 0.3, 1400, 6800, 0.7), 0.34, 0.8], [drum(r, 70, 0.5), 0.6, 0.8]])],
  /** Dây đàn bầu rên, tim đập. */
  skill_lifesteal: [0.46, (r) =>
    blend(r, [rise(r, 1400), [strike(r, pitch(D4 - 12), 1.7, MONOCHORD, 0.05), 0.3, 0.9], [strike(r, pitch(E4 - 11), 1.5, MONOCHORD), 0.5, 0.5], [drum(r, 48, 0.4), 0.58, 1], [drum(r, 48, 0.4), 0.8, 0.7], [whoosh(r, 0.7, 1800, 300, 0.3), 0.55, 0.35]])],
  /** Gió xoáy quanh, chiêng trầm. */
  skill_reflect: [0.44, (r) => blend(r, [rise(r), [whoosh(r, 0.6, 400, 1900, 0.5), 0.2, 0.7], [whoosh(r, 0.6, 1900, 400, 0.4, 9), 0.55, 0.5], [strike(r, 131, 2, GONG, 0.1), 0.48, 0.8], [string(r, A4), 0.48, 0.4]])],
  /** Đàn vút lên như hoa nở. */
  skill_renew: [0.42, (r) =>
    blend(r, [[flute(r, pitch(D5), 0.8, 2), 0.1, 0.35], ...[D4, G4, A4, D5, E5, A5, D6].map((midi, i) => [string(r, midi, 1.3), 0.3 + i * 0.055, 0.6] as const), [strike(r, pitch(D6), 1.5, BELL), 0.62, 0.35]])],
  /** Rít như rắn, bong bóng vỡ. */
  skill_poison: [0.4, (r) =>
    blend(r, [rise(r, 2400), [whoosh(r, 0.75, 3800, 5200, 0.3, 13), 0.25, 0.5], ...[0.5, 0.6, 0.67, 0.78, 0.9].map((t, i) => [drum(r, 210 + i * 46, 0.13, 0.1), t, 0.6 - i * 0.07] as const), [strike(r, pitch(B4 - 24), 1.3, MONOCHORD), 0.55, 0.6]])],
  /** Xích chạy loảng xoảng, khóa sập. */
  skill_hinder: [0.44, (r) =>
    blend(r, [rise(r, 2600), ...Array.from({ length: 7 }, (_, i) => [steel(r, 2100 + ((i * 311) % 700), 0.16, 0.8), 0.3 + i * 0.036, 0.3] as const), [steel(r, 620, 0.7, 0.9), 0.57, 0.8], [drum(r, 78, 0.35, 0.5), 0.57, 0.9]])],

  /** Hai bước chạy, chạm kiếm, ngân dài. */
  duel: [0.46, (r) => blend(r, [[drum(r, 120, 0.14, 0.6), 0.02, 0.35], [drum(r, 120, 0.14, 0.6), 0.16, 0.45], [whoosh(r, 0.24, 700, 5200, 0.9), 0.18, 0.6], [steel(r, 1180, 1.4, 0.9), 0.42, 1], [steel(r, 1770, 1.1, 0.5), 0.45, 0.5], [drum(r, 64, 0.6), 0.42, 0.8]])],
  ambush: [0.46, (r) => blend(r, [[whoosh(r, 0.34, 1200, 5400, 0.6, 17), 0, 0.7], [drum(r, 88, 0.3, 0.5), 0.34, 1], [drum(r, 110, 0.3, 0.5), 0.47, 0.8], [steel(r, 1400, 0.6, 0.7), 0.36, 0.5]])],
  /** Lẫy bật, răng sắt khép. */
  trap: [0.46, (r) => blend(r, [[wood(r, 1300, 0.9), 0, 0.5], [steel(r, 540, 0.6, 1), 0.13, 1], [wood(r, 210, 0.8), 0.14, 0.9], [drum(r, 62, 0.5, 0.7), 0.14, 0.8]])],
  collapse: [0.5, (r) => blend(r, [[wood(r, 150, 0.9), 0, 0.7], [drum(r, 44, 0.9, 0.8), 0.06, 1], [drum(r, 58, 0.6, 0.9), 0.24, 0.8], [whoosh(r, 1, 320, 120, 0.15, 19), 0.05, 0.6], ...rubble(r, 0.12, 12, 0.5)])],
  /** Tù và mở trận. */
  horn: [0.34, (r) => blend(r, [[flute(r, pitch(D4 - 12), 0.85, 3), 0, 1], [flute(r, pitch(A4 - 12), 0.85, 3), 0.02, 0.5], [drum(r, 70, 0.5), 0, 0.7]])],
  /** Ma đầu ra đòn: gầm trầm rồi nện. */
  boss_strike: [0.44, (r) => blend(r, [[whoosh(r, 0.4, 130, 340, 0.8), 0, 1], [strike(r, 92, 0.6, MONOCHORD, 0.3), 0, 0.5], [drum(r, 42, 0.8, 0.7), 0.3, 1], ...rubble(r, 0.34, 5, 0.3)])],
  boss_down: [0.58, (r) =>
    blend(r, [[drum(r, 40, 1, 0.8), 0, 1], [drum(r, 46, 0.8, 0.7), 0.22, 0.8], [whoosh(r, 1.1, 700, 110, 0.1, 23), 0.02, 0.6], ...rubble(r, 0.2, 9, 0.35), [strike(r, 98, 2.4, GONG, 0.1), 0.5, 0.8], ...[D4, A4, D5, G5, D6].map((midi, i) => [string(r, midi, 1.6), 0.85 + i * 0.07, 0.45] as const)])],
  /** Một đạo tan hàng. */
  rout: [0.34, (r) => blend(r, [[whoosh(r, 0.8, 1500, 300, 0.2, 29), 0, 0.5], [drum(r, 70, 0.4, 0.5), 0.02, 0.6], [strike(r, pitch(E4 - 12), 1.4, MONOCHORD), 0.12, 0.6], [strike(r, pitch(D4 - 12), 1.5, MONOCHORD), 0.45, 0.6]])],
} satisfies Record<string, readonly [peak: number, draw: (rate: number) => Signal]>;
