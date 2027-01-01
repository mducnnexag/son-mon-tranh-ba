import { reenter } from "../client.ts";
import { text } from "../i18n.ts";
import { status } from "../state/game.ts";
import { Button, Dialog } from "./kit/index.tsx";

/** Màn hình chờ lúc mới mở trang. */
export function Loading() {
  return (
    <main class="loading" role="status">
      <h1>{text.title}</h1>
      <i />
      <p>{status.value === "reconnecting" ? text.loadingRetry : text.loading}</p>
    </main>
  );
}

/** Những trạng thái kết nối không tự gỡ được, người chơi phải chọn. Các trạng thái tự gỡ nằm ở `hud/Alerts`. */
export function Gate() {
  if (status.value === "outdated") {
    const { title, body, action } = text.outdated;
    return (
      <Dialog label={title} testid="gate-outdated">
        <h2>{title}</h2>
        <p>{body}</p>
        <Button kind="primary" big onClick={() => location.reload()} testid="reload">
          {action}
        </Button>
      </Dialog>
    );
  }
  if (status.value === "replaced") {
    const { title, body, action } = text.replaced;
    return (
      <Dialog label={title} testid="gate-replaced">
        <h2>{title}</h2>
        <p>{body}</p>
        <Button kind="primary" big onClick={reenter} testid="reenter">
          {action}
        </Button>
      </Dialog>
    );
  }
  return null;
}
