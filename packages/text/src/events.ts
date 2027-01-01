/** Lôi Đài, Ma Đầu, Áp Tiêu, Thủ Sơn và Quần Hùng Bảng. */
import { arena, type ContestBoard, contestPoints, type SectId, troops } from "@smtb/config";
import type { Bearing } from "@smtb/protocol";

/** Mẹo đoán thế khi lên đài: môn phái máy và người chưa tự xếp đội hình ra thế quen tay hơn một nửa số lần. */
export const arenaHabits: Record<SectId, string> = {
  thieu_lam: "Người Thiếu Lâm quen thế Thủ.",
  vo_dang: "Người Võ Đang quen thế Thủ, và quen cả việc đợi.",
  nga_mi: "Người Nga Mi quen thế Công.",
  hoa_son: "Người Hoa Sơn quen thế Công.",
  cai_bang: "Người Cái Bang quen thế Phá, nhất là lúc say.",
  duong_mon: "Người Đường Môn quen thế Công, thường trước khi bạn kịp chào.",
  minh_giao: "Người Minh Giáo quen thế Phá.",
  mac_gia: "Người Mặc Gia quen thế Thủ.",
};
export const arenaAbout =
  `Ba hiệp khách đấu ba hiệp, mỗi hiệp chọn một thế. Khắc được thế đối phương thì mạnh thêm ${arena.stanceBonus * 100}%, bị khắc thì yếu đi ${arena.stanceBonus * 100}%, còn lại do cấp và võ công quyết định. Thắng người hạng trên thì đổi hạng với họ.`;

const bosses: { name: string; line: string }[] = [
  { name: "Lão Đồ Mất Trang", line: "“Trang bốn mươi hai đâu? Ngươi giấu trang bốn mươi hai ở đâu?”" },
  { name: "Cuồng Đao Nửa Chiêu", line: "Ông ta chém nửa nhát rồi dừng lại nghĩ. Đừng đứng chờ ở nửa nhát sau." },
  { name: "Bà Chằn Đọc Ngược", line: "Bà đọc sách từ dưới lên, đi giật lùi, và đánh trúng cả những người đứng sau lưng." },
  { name: "Ma Kiếm Mất Ngủ", line: "Ba tháng chưa chợp mắt. Ai đánh cho ngủ được, tỉnh dậy sẽ cảm ơn." },
  { name: "Thiết Quyền Quên Tên", line: "“Ta là ai?” Câu hỏi nào cũng kèm theo một cú đấm." },
];
/** Tên ma đầu theo cấp, để cả máy chủ cùng gọi một tên. */
export function bossText(level: number): { name: string; line: string } {
  return bosses[Math.max(0, level - 1) % bosses.length]!;
}
export const bossAbout =
  "Người luyện theo sách thiếu trang, sức mạnh tăng mà thần trí thì lạc. Cả giang hồ cùng đánh cho họ tỉnh lại. Ai đánh trúng cũng có thưởng, gây nhiều sát thương hơn thì hạng cao hơn.";

const bearings: Record<Bearing, string> = {
  north: "phía bắc",
  north_east: "phía đông bắc",
  east: "phía đông",
  south_east: "phía đông nam",
  south: "phía nam",
  south_west: "phía tây nam",
  west: "phía tây",
  north_west: "phía tây bắc",
};
/** Nhắn riêng cho người đang nấp. Hướng lạ thì câu vẫn đọc được. */
export const convoyNear = (from: string | undefined): string =>
  `Nghe có tiếng vó ngựa từ ${bearings[from as Bearing] ?? "xa"}. Nấp yên, có khách chở hàng sắp đi ngang.`;

/** Theo thứ tự của `escort.tiers`. */
export const escortCargo: { name: string; about: string }[] = [
  { name: "Xe giấy bản", about: "Nhẹ, đi nhanh, ít người dòm ngó." },
  { name: "Xe gấm lụa", about: "Phải che mưa, và che cả mắt người." },
  { name: "Hòm khóa kín", about: "Tiêu cục không nói bên trong có gì. Cả giang hồ đều muốn biết." },
];
export const escortAbout = "Cho quân hộ tống xe hàng tới một trạm trên bản đồ. Xe đi thật trên đường thật nên có thể bị chặn cướp. Hàng bị cướp thì bạn vẫn được đền một phần.";

/** Tên tám đợt quân Thủ Sơn. */
export const defenseWaves: string[] = [
  "Toán do thám áo cỏ",
  "Lũ chạy bộ vượt đèo",
  "Dàn nỏ tre",
  "Hàng khiên gỗ mít",
  "Đội đao chạy đêm",
  "Nghìn mũi phi tiêu",
  "Tường người mang côn",
  "Đại kỳ Quạ Lĩnh",
];
export const defenseAbout =
  "Tám đợt quân kéo tới sơn môn của người mở trận, đợt sau đông hơn đợt trước. Người trong bang cho quân tới đồn trú để cùng giữ. Đẩy lui càng nhiều đợt, cả bang cùng nhận thưởng càng lớn.";

export const contests: Record<ContestBoard, { name: string; about: string }> = {
  gather: { name: "Ngày Gánh Gồng", about: `Mỗi đơn vị tài nguyên chở về từ mỏ được ${contestPoints.gather} điểm.` },
  bandit: { name: "Ngày Dẹp Loạn", about: `Mỗi toán sơn tặc bị diệt được số điểm bằng ${contestPoints.bandit} lần cấp của chúng.` },
  train: { name: "Ngày Thao Trường", about: `Mỗi đệ tử Ngoại Môn luyện xong được ${troops.guard1.power * contestPoints.train} điểm, Nội Môn được ${troops.guard2.power * contestPoints.train} điểm.` },
  raid: { name: "Ngày Tranh Phong", about: `Mỗi trận cướp sơn môn thắng được ${contestPoints.raid} điểm, cộng ${contestPoints.raidLoot} điểm cho mỗi đơn vị lợi phẩm.` },
  build: { name: "Ngày Dựng Nghiệp", about: `Mỗi công trình nâng xong được số điểm bằng ${contestPoints.build} lần cấp mới.` },
  fragment: { name: "Ngày Cầu Học", about: `Mỗi mảnh tàn quyển được ${contestPoints.fragment} điểm, tham ngộ xong một võ công được ${contestPoints.learn} điểm.` },
};
