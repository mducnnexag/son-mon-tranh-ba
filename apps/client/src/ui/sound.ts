/** Nối giao diện với bộ âm thanh. Chưa có âm thanh, hoặc đang tắt tiếng, thì im lặng. */
export type SoundName = "tap" | "open" | "close";
export function playSound(_name: SoundName): void {}
