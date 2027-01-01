import type { BountyId, BountyRarity, DailyId } from "@smtb/config";

/** Nhiệm vụ ngày. Câu nêu rõ mục tiêu lấy từ `describeObjective`. */
export const dailies: Record<DailyId, { title: string; about: string }> = {
  d_build: { title: "Tiếng búa buổi sớm", about: "Công trình nào cũng tính, kể cả cái bạn vẫn lần lữa." },
  d_train: { title: "Lớp sáng", about: "Luyện thêm đệ tử, nhánh nào cũng được." },
  d_gather: { title: "Gánh đầu ngày", about: "Cho quân ra mỏ gần nhà. Cứ xúc trong lúc bạn làm việc khác." },
  d_scout: { title: "Hỏi thăm láng giềng", about: "Thả một con chim câu đi xem nhà bên hôm nay thế nào." },
  d_encounter: { title: "Chuyện dọc đường", about: "Đánh sơn tặc, thu thập hay do thám đều có thể gặp kỳ ngộ." },
  d_heal: { title: "Phiên trực Dược Lư", about: "Chữa cho người bị thương trước khi họ bắt đầu chê thuốc đắng." },
  d_help: { title: "Hàng xóm tốt", about: "Giúp người trong bang xây nhanh hơn. Một lần bấm là giúp được tất cả." },
  d_bandit: { title: "Quét lá, quét cướp", about: "Diệt bốn toán sơn tặc, cấp nào cũng tính." },
  d_iron: { title: "Lò rèn đang đói", about: "Mang huyền thiết về. Mỏ sắt thường vắng người hơn mỏ bạc." },
  d_swift: { title: "Chân nhẹ như lá", about: "Luyện đệ tử Khinh Công. Họ đi nhanh và khắc Ám Khí." },
  d_arena: { title: "Giãn gân cốt", about: "Đấu ba trận Lôi Đài, thắng thua đều tính." },
  d_escort: { title: "Xe lăn đường dài", about: "Áp tiêu hai chuyến tới nơi an toàn." },
  d_boss: { title: "Nghe tiếng chuông báo", about: "Góp sức đánh ma đầu một lần. Giờ xuất hiện xem ở mục Hoạt động." },
  d_build_more: { title: "Thợ không nghỉ trưa", about: "Giữ cả hai hàng xây luôn có việc." },
  d_bandit_more: { title: "Dẹp yên một vùng", about: "Tám toán sơn tặc. Chọn toán vừa sức để đỡ tốn thuốc." },
  d_raid: { title: "Gõ cửa một nhà", about: "Cướp thắng một sơn môn. Nhớ do thám trước khi gõ." },
  d_dungeon: { title: "Xuống hang điểm danh", about: "Vượt sáu tầng Bí Cảnh, gộp cả hai chuyến cũng được." },
  d_rally: { title: "Hô một tiếng có người", about: "Cùng người trong bang đi một đợt tập kết." },
};

export const bountyRarities: Record<BountyRarity, string> = { 1: "Thường", 2: "Hiếm", 3: "Kỳ" };

/** Nhiệm vụ giang hồ: `about` là lời người nhờ. */
export const bounties: Record<BountyId, { title: string; from: string; about: string }> = {
  b_firewood: { title: "Củi cho mùa mưa", from: "Chủ quán trọ", about: "Khách nằm co như tôm mà tôi thì hết củi. Mang giúp ít gỗ, tôi trả bằng gạo." },
  b_rice: { title: "Gạo cho xóm chài", from: "Bà lái đò", about: "Nước dâng, cả xóm ăn cá đã mười hôm. Ai cho gạo, xóm này nhớ ơn." },
  b_crows: { title: "Đuổi quạ giữ đồng", from: "Lý trưởng", about: "Mấy toán cướp cứ ngồi đầu bờ ruộng mà huýt sáo. Xin đuổi giúp, chúng huýt sai nhịp quá." },
  b_whispers: { title: "Nghe ngóng hộ", from: "Người bán tin", about: "Tôi sống bằng chuyện nhà người khác mà dạo này chân đau. Thả giúp hai con chim câu." },
  b_rascals: { title: "Đám trẻ ngổ ngáo", from: "Bác thợ cày", about: "Bọn trẻ làng này khỏe mà rảnh. Nhận chúng vào luyện đi, cho cái giếng làng được yên." },
  b_bandages: { title: "Bó lại cho lành", from: "Bà lang chợ huyện", about: "Chữa cho người của ngươi trước đã, rồi hãy xin ta thuốc. Ta trả công để được yên tai." },
  b_carpenters: { title: "Mượn thợ dạy nghề", from: "Phường thợ mộc", about: "Học trò tôi cần chỗ tập tay nghề. Nhà chưởng môn cứ xây, chúng tôi đứng xem." },
  b_stories: { title: "Gom chuyện kể", from: "Ông đồ viết truyện", about: "Ta bí rồi. Ngươi đi đường gặp chuyện gì lạ thì xử cho xong, rồi về kể ta nghe." },
  b_ore: { title: "Quặng cho lò nguội", from: "Thợ rèn một tay", about: "Lò nguội ba hôm, búa cũng gỉ. Mang quặng tới, ta chia lại cho một phần." },
  b_troupe: { title: "Món nợ gánh hát", from: "Ông bầu gánh hát", about: "Nợ tiền trống, tiền phấn, tiền cả con rồng giấy. Mỏ bạc nào gần nhà, xin xúc giúp vài gánh." },
  b_den: { title: "Hang ổ bên suối", from: "Đội tuần đinh", about: "Năm toán cướp đông và dữ. Bọn này từng đuổi chúng tôi chạy rách cả dép." },
  b_plaque: { title: "Đòi lại bức hoành phi", from: "Ông từ giữ đình", about: "Người ta lấy bức hoành phi của đình về treo nhà bếp. Xin vào tận nơi hỏi cho ra lẽ." },
  b_boaster: { title: "Kẻ khoác lác", from: "Chủ sới vật", about: "Có gã khoe chưa thua ai bao giờ. Lên đài vài trận cho hắn bớt nói, khán giả đau đầu lắm rồi." },
  b_fragile: { title: "Hàng dễ vỡ", from: "Tiêu cục Chân Cứng", about: "Hai chuyến gốm, một chuyến vỡ là đủ sập tiệm. Người nhà chúng tôi vừa xin nghỉ hết." },
  b_lantern: { title: "Ngọn đèn dưới hang", from: "Bà cụ bán đèn", about: "Ông nhà tôi đi thắp đèn trong hang từ hồi trẻ. Không cần tìm người, chỉ xem giúp đèn còn sáng không." },
  b_famine: { title: "Kho lương mùa giáp hạt", from: "Ba làng ven sông", about: "Còn một tháng nữa mới gặt. Ai gom đủ lương giúp ba làng, tên người ấy sẽ được khắc ở đầu đình." },
  b_three_doors: { title: "Ba nhà một đêm", from: "Người giấu tên", about: "Ba sơn môn cùng giữ một thứ không phải của họ. Gõ cửa từng nhà, lấy lại được gì thì cứ giữ." },
  b_pages: { title: "Trang sách cuối chợ", from: "Ông hàng giấy vụn", about: "Có người trả giá rất cao cho tàn quyển thật. Kiếm thêm hai mảnh, ta đổi cho mảnh ngươi cần." },
  b_whispering: { title: "Kẻ nghe sách thì thầm", from: "Vợ một ma đầu", about: "Chồng tôi hiền lắm, chỉ tội ham đọc. Xin đánh cho ông ấy tỉnh, nhà còn nồi cháo đang chờ." },
  b_chiefs: { title: "Ba tay trại chủ", from: "Quan huyện", about: "Ba tay trại chủ, tên nào cũng tự xưng vô địch. Không thể có ba người cùng vô địch được, nhờ giải quyết giúp." },
};
