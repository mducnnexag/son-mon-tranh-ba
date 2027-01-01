/** Cầu nối tới phần âm thanh. Chưa có hoặc tải lỗi thì im lặng, không làm hỏng giao diện. */
import type { SoundName } from "../../audio/index.ts";

type Audio = { play?: (name: SoundName) => unknown };
const files = import.meta.glob<Audio>("../../audio/index.ts");

export function play(name: SoundName): void {
  void files["../../audio/index.ts"]?.()
    .then((audio) => audio.play?.(name))
    .catch(() => undefined);
}
