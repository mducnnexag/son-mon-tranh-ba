import { panel } from "../../state/ui.ts";
import { ArmyPanel } from "./ArmyPanel.tsx";
import { BagPanel } from "./BagPanel.tsx";
import { BuildingPanel } from "./BuildingPanel.tsx";
import { FindPanel } from "./FindPanel.tsx";
import { HeroesPanel } from "./HeroesPanel.tsx";
import { LibraryPanel } from "./LibraryPanel.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";
import { SurveyPanel } from "./SurveyPanel.tsx";
import "./panels.css";

/** Các bảng của phần chính. Bảng nhiệm vụ, hoạt động và xã hội nằm ở `activities/` và `social/`. */
export function Panels() {
  const open = panel.value;
  switch (open?.kind) {
    case "army":
      return <ArmyPanel key={`${open.mode}:${"id" in open.target ? open.target.id : ""}`} target={open.target} mode={open.mode} />;
    case "building":
      return <BuildingPanel key={`${open.building}:${open.tab}`} building={open.building} first={open.tab} />;
    case "find":
      return <FindPanel />;
    case "heroes":
      return <HeroesPanel key={`${open.tab}:${open.hero}`} tab={open.tab} hero={open.hero} />;
    case "library":
      return <LibraryPanel />;
    case "bag":
      return <BagPanel />;
    case "settings":
      return <SettingsPanel />;
    case "survey":
      return <SurveyPanel round={open.round} />;
    default:
      return null;
  }
}
