import { campaign, type Objective } from "@smtb/config";
import { branches, buildings, resourceNames } from "./core.ts";

const number = (n: number) => n.toLocaleString("vi-VN");

/** Câu nói rõ phải làm gì. `goal` lấy từ tiến độ, vì số lượng có thể đã nhân theo cấp. */
export function describeObjective(objective: Objective, goal: number): string {
  const n = number(goal);
  switch (objective.what) {
    case "building":
      return `Nâng ${buildings[objective.building].name} lên cấp ${n}`;
    case "troops":
      return `Có ${n} đệ tử lành lặn`;
    case "power":
      return `Đạt ${n} lực chiến`;
    case "techniques":
      return `Tham ngộ đủ ${n} võ công`;
    case "foreign_techniques":
      return `Tham ngộ ${n} võ công của phái khác`;
    case "hero_level":
      return `Có một hiệp khách cấp ${n}`;
    case "heroes":
      return `Có ${n} hiệp khách trong sơn môn`;
    case "guild":
      return "Vào một bang hội, hoặc tự lập bang";
    case "campaign":
      return `Qua ải ${((goal - 1) % campaign.stagesPerChapter) + 1}, chương ${Math.ceil(goal / campaign.stagesPerChapter)} của Hành Tẩu Giang Hồ`;
    case "tracking":
      return "Chọn một võ công để truy tầm";
    case "build":
      return `Nâng xong ${n} công trình`;
    case "train":
      return `Luyện xong ${n} đệ tử${objective.branch ? ` ${branches[objective.branch].name}` : ""}`;
    case "heal":
      return `Chữa lành ${n} đệ tử bị thương`;
    case "gather":
      return `Thu thập ${n} ${objective.resource ? resourceNames[objective.resource].toLowerCase() : "tài nguyên"}`;
    case "bandit":
      return `Diệt ${n} toán sơn tặc${objective.minLevel ? ` từ cấp ${objective.minLevel} trở lên` : ""}`;
    case "raid":
      return `Cướp thắng ${n} sơn môn`;
    case "field_win":
      return `Thắng ${n} đạo quân ngoài bản đồ`;
    case "fragment":
      return `Nhận ${n} mảnh tàn quyển`;
    case "scout":
      return `Do thám ${n} lần`;
    case "help":
      return `Giúp người trong bang ${n} lượt`;
    case "rally":
      return `Tham gia ${n} đợt tập kết`;
    case "reinforce":
      return `Đồn trú giúp đồng minh ${n} lần`;
    case "arena":
      return `Đấu ${n} trận Lôi Đài`;
    case "dungeon_floor":
      return `Vượt ${n} tầng Bí Cảnh`;
    case "escort":
      return `Áp tiêu tới nơi ${n} chuyến`;
    case "encounter":
      return `Phân xử ${n} kỳ ngộ`;
    case "boss":
      return `Góp sức đánh ma đầu ${n} lần`;
    case "recruit":
      return `Mời ${n} hiệp khách phái khác về sơn môn`;
    case "duel":
      return `Thắng ${n} lần tỷ võ đầu trận`;
    case "ambush":
      return `Đánh úp ${n} đạo quân địch`;
    case "trap":
      return `Đặt ${n} cái bẫy trên bản đồ`;
    case "aid":
      return `Chữa giúp sơn môn khác ${n} lần`;
    case "defend":
      return `Giữ vững sơn môn trước ${n} đạo kéo tới đánh`;
  }
}
