import { phase } from "../state/game.ts";
import { ActivityPanels, NoticeListener } from "./activities/index.tsx";
import { Gate, Loading } from "./Gate.tsx";
import { Hud } from "./hud/Hud.tsx";
import { OverlayHost, ToastHost } from "./kit/index.tsx";
import { Placing } from "./Placing.tsx";
import { Panels } from "./panels/index.tsx";
import { Relocate } from "./Relocate.tsx";
import { SelectionCard } from "./SelectionCard.tsx";
import { SocialPanels } from "./social/index.tsx";
import { RecoveryCode } from "./welcome/RecoveryCode.tsx";
import { Welcome } from "./welcome/Welcome.tsx";

/** Gốc của lớp giao diện HTML. */
export function App() {
  return (
    <>
      {phase.value === "loading" && <Loading />}
      {phase.value === "guest" && <Welcome />}
      {phase.value === "playing" && (
        <>
          <Hud />
          <SelectionCard />
          <Relocate />
          <Placing />
          <Panels />
          <SocialPanels />
          <ActivityPanels />
          <NoticeListener />
        </>
      )}
      <RecoveryCode />
      <OverlayHost />
      <Gate />
      <ToastHost />
    </>
  );
}
