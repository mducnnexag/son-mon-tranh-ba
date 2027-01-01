/** Cầu nối tới phần âm thanh. Chưa có hoặc tải lỗi thì im lặng, không làm hỏng giao diện. */
type Audio = { play?: (name: string) => unknown };
const files = import.meta.glob<Audio>("../../audio/index.ts");

export function play(name: string): void {
  void files["../../audio/index.ts"]?.()
    .then((audio) => audio.play?.(name))
    .catch(() => undefined);
}
