/** Khung HUD: xếp các mảnh vào lưới. Vị trí từng mảnh ở điện thoại và máy tính nằm trong `hud.css`. */
import { ChatDock } from "../social/index.tsx";
import { QuestTracker } from "../activities/index.tsx";
import { signal } from "@preact/signals";
import { economy } from "@smtb/config";
import { countTroops } from "@smtb/sim/shared";
import { me } from "../../state/game.ts";
import { debugLine, pickingCell, placing, scene, selection } from "../../state/ui.ts";
import { myArmies } from "../land.ts";
import { Craft } from "../Placing.tsx";
import { Alerts } from "./Alerts.tsx";
import { Armies } from "./Armies.tsx";
import { Minimap } from "./Minimap.tsx";
import { Nav } from "./Nav.tsx";
import { Queues } from "./Queues.tsx";
import { States } from "./States.tsx";
import { SurveyInvite } from "./SurveyInvite.tsx";
import { TopBar } from "./TopBar.tsx";
import "./hud.css";

/** Việc đang làm. Trên điện thoại là một dải ngay trên khung chat; có báo động hoặc quá bốn mục thì chỉ còn biểu tượng. */
function Work({ withArmies }: { withArmies: boolean }) {
  const player = me.value;
  const jobs = player ? player.builds.length + Number(player.builds.length < economy.buildQueues) + Number(!!player.training) + Number(!!player.healing || countTroops(player.wounded) > 0) : 0;
  const tight = !!player && (player.incoming.length > 0 || jobs + (withArmies ? myArmies().length : 0) > 4);
  return (
    <div class="hud-work" data-tight={tight || undefined}>
      <Queues />
      {withArmies && <Armies />}
    </div>
  );
}

/** Màn hình lùn không đủ chỗ cho cột đạo quân dưới bản đồ nhỏ. */
const shortScreen = matchMedia("(max-width: 899px) and (max-height: 700px)");
const short = signal(shortScreen.matches);
shortScreen.addEventListener("change", (e) => (short.value = e.matches));

export function Hud() {
  const onMap = scene.value === "map";
  const withArmies = !onMap || short.value;
  return (
    <div class="hud" data-scene={scene.value} data-selected={(onMap && selection.value !== null) || pickingCell.value || placing.value !== null || undefined} data-placing={placing.value !== null || undefined}>
      <TopBar />
      <Alerts />
      <div class="hud-left">
        <States />
        <QuestTracker />
        <SurveyInvite />
        {onMap && <Craft />}
      </div>
      <Work withArmies={withArmies} />
      {onMap && <Minimap />}
      {!withArmies && <Armies />}
      <div class="hud-chat">
        <ChatDock />
      </div>
      <Nav />
      {debugLine.value && <output class="debug">{debugLine.value}</output>}
    </div>
  );
}
