/** Khung HUD: xếp các mảnh vào lưới. Vị trí từng mảnh ở điện thoại và máy tính nằm trong `hud.css`. */
import { ChatDock } from "../social/index.tsx";
import { QuestTracker } from "../activities/index.tsx";
import { debugLine, pickingCell, scene, selection } from "../../state/ui.ts";
import { Alerts } from "./Alerts.tsx";
import { Armies } from "./Armies.tsx";
import { Minimap } from "./Minimap.tsx";
import { Nav } from "./Nav.tsx";
import { Queues } from "./Queues.tsx";
import { States } from "./States.tsx";
import { TopBar } from "./TopBar.tsx";
import "./hud.css";

export function Hud() {
  const onMap = scene.value === "map";
  return (
    <div class="hud" data-scene={scene.value} data-selected={(onMap && selection.value !== null) || pickingCell.value || undefined}>
      <TopBar />
      <Alerts />
      <div class="hud-left">
        <States />
        <QuestTracker />
        <Queues />
      </div>
      {onMap && <Minimap />}
      <Armies />
      <div class="hud-chat">
        <ChatDock />
      </div>
      <Nav />
      {debugLine.value && <output class="debug">{debugLine.value}</output>}
    </div>
  );
}
