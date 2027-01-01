import { text } from "../i18n.ts";
import { clockRunning, status, worldSeconds } from "../state/game.ts";
import { debugLine, webglFailed } from "../state/ui.ts";
import { splitWorldTime } from "./kit/format.ts";

function WorldTime() {
  if (worldSeconds.value === null) return null;
  const { day, time } = splitWorldTime(worldSeconds.value);
  return (
    <div class="world-time">
      <span class="label">{text.worldTime}</span>
      <span>
        {text.worldDay(day)} · <time data-testid="world-time">{time}</time>
      </span>
    </div>
  );
}

function Notice() {
  if (webglFailed.value) return <p class="notice">{text.noWebgl}</p>;
  if (status.value === "outdated") {
    return (
      <p class="notice">
        {text.outdated} <button onClick={() => location.reload()}>{text.reload}</button>
      </p>
    );
  }
  if (status.value === "reconnecting") return <p class="notice">{text.reconnecting}</p>;
  if (!clockRunning.value) return <p class="notice">{text.paused}</p>;
  return null;
}

export function Hud() {
  return (
    <>
      <header>
        <h1>{text.title}</h1>
        <WorldTime />
        <span class="status" data-status={status.value} data-testid="status">
          {text.status[status.value]}
        </span>
      </header>
      <div role="status">
        <Notice />
      </div>
      {debugLine.value && <output class="debug">{debugLine.value}</output>}
    </>
  );
}
