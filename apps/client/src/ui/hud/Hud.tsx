/** Khung HUD: xếp các mảnh vào lưới. Vị trí từng mảnh ở điện thoại và máy tính nằm trong `hud.css`. */
import { ChatDock } from "../social/index.tsx";
import { QuestTracker } from "../activities/index.tsx";
import { economy } from "@smtb/config";
import { countTroops } from "@smtb/sim/shared";
import { me } from "../../state/game.ts";
import { debugLine, pickingCell, scene, selection } from "../../state/ui.ts";
import { myArmies } from "../land.ts";
import { Alerts } from "./Alerts.tsx";
import { Armies } from "./Armies.tsx";
import { Minimap } from "./Minimap.tsx";
import { Nav } from "./Nav.tsx";
import { Queues } from "./Queues.tsx";
import { States } from "./States.tsx";
import { TopBar } from "./TopBar.tsx";
import "./hud.css";

/** Việc đang làm. Trên điện thoại là một dải ngay trên khung chat; có báo động hoặc quá bốn mục thì chỉ còn biểu tượng. */
function Work({ onMap }: { onMap: boolean }) {
  const player = me.value;
  const jobs = player ? player.builds.length + Number(player.builds.length < economy.buildQueues) + Number(!!player.training) + Number(!!player.healing || countTroops(player.wounded) > 0) : 0;
  const tight = !!player && (player.incoming.length > 0 || jobs + (onMap ? 0 : myArmies().length) > 4);
  return (
    <div class="hud-work" data-tight={tight || undefined}>
      <Queues />
      {!onMap && <Armies />}
    </div>
  );
}

export function Hud() {
  const onMap = scene.value === "map";
  return (
    <div class="hud" data-scene={scene.value} data-selected={(onMap && selection.value !== null) || pickingCell.value || undefined}>
      <TopBar />
      <Alerts />
      <div class="hud-left">
        <States />
        <QuestTracker />
      </div>
      <Work onMap={onMap} />
      {onMap && <Minimap />}
      {onMap && <Armies />}
      <div class="hud-chat">
        <ChatDock />
      </div>
      <Nav />
      {debugLine.value && <output class="debug">{debugLine.value}</output>}
    </div>
  );
}
