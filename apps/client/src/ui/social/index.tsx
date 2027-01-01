/** Bang hội, trò chuyện, chiến báo, xếp hạng và hồ sơ. Mỗi thành phần tự đọc `panel` nên chỉ cần đặt một lần. */
import { panel } from "../../state/ui.ts";
import { chatOpen, ChatPanel } from "./chat.tsx";
import { GuildPanel } from "./guild.tsx";
import { ProfilePanel } from "./profile.tsx";
import { RankingPanel } from "./ranking.tsx";
import { ReportsPanel } from "./reports.tsx";
import "./social.css";

export { ChatDock, openChat } from "./chat.tsx";

export function SocialPanels() {
  const open = panel.value;
  switch (open?.kind) {
    case "guild":
      return <GuildPanel />;
    case "reports":
      return <ReportsPanel id={open.id} />;
    case "ranking":
      return <RankingPanel />;
    case "profile":
      return <ProfilePanel player={open.player} />;
    case undefined:
      return chatOpen.value ? <ChatPanel /> : null;
    default:
      return null;
  }
}
