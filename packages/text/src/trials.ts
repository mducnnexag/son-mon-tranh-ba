/** Hành Tẩu Giang Hồ và Bí Cảnh. Trong kết quả trận, tên đối thủ là mã ải hoặc mã tầng: đổi ra chữ bằng `foeName`. */
import type { BoonId, FloorId, StageId } from "@smtb/config";

export const campaignChapters: { title: string; intro: string }[] = [
  { title: "Đường qua Quạ Lĩnh", intro: "Con đường duy nhất xuống đồng bằng chạy qua tám trạm gác của đám cướp áo lông quạ. Trạm nào cũng có một thứ thuế riêng." },
  { title: "Chợ nổi Vân Sa", intro: "Trên nghìn chiếc thuyền buộc vào nhau, thứ gì cũng có người bán. Muốn hỏi chuyện tờ giấy thì phải mua một trận đánh trước." },
  { title: "Đỉnh Tuyệt Bút", intro: "Ngọn núi trắng như giấy, đường lên vòng vèo như nét bút. Người canh đường đều là học trò, và đều rất lễ phép trước khi ra đòn." },
];

export const stages: Record<StageId, { name: string; foe: string; line: string }> = {
  s1_1: { name: "Trạm thu thuế gió", foe: "Tư Còi", line: "Gió thổi qua đây còn phải đóng tiền, huống chi là người." },
  s1_2: { name: "Quán không ghế", foe: "Bà chủ Mây", line: "Khách ngồi đất, tiền để trên bàn. Bàn cũng không có, đưa tận tay đây." },
  s1_3: { name: "Cầu treo ba ván", foe: "Anh em họ Lò", line: "Ván này của tao, ván kia của nó. Ván giữa của cầu, mời bước." },
  s1_4: { name: "Rừng mõ đêm", foe: "Sư Giả Gõ Mõ", line: "Bần tăng chỉ gõ, không tụng. Tụng thì lộ giọng mất." },
  s1_5: { name: "Bãi đá ong", foe: "Đá Tảng", line: "Đẩy được ta lùi một bước, ta gọi ngươi bằng thầy." },
  s1_6: { name: "Miếu hoang đêm mưa", foe: "Ba Bóng Áo Tơi", line: "Mưa to lắm, vào đây trú. Bọn ta chỉ lấy mỗi cái ô thôi." },
  s1_7: { name: "Cổng trại Quạ", foe: "Mỏ Sắt", line: "Đại ca đang ngủ trưa. Ai đánh thức thì người đó phải hát ru." },
  s1_8: { name: "Sảnh Lông Vũ", foe: "Quạ Già", line: "Ta nhặt được mấy trang sách. Chữ thì chịu, nhưng hình vẽ ta hiểu cả." },

  s2_1: { name: "Bến đò vắng khách", foe: "Lái đò Sáu Ngón", line: "Qua sông một đồng, quay về mười đồng. Ai rồi cũng quay về." },
  s2_2: { name: "Xóm thợ nhuộm", foe: "Dì Chàm", line: "Áo trắng vào xóm này, lúc ra chưa ai còn trắng." },
  s2_3: { name: "Chiếu bạc dưới sạp", foe: "Tay Vàng", line: "Xúc xắc của ta thật thà lắm, nó nghe lời ta từ nhỏ." },
  s2_4: { name: "Ngõ đèn dầu", foe: "Lão Mù Thổi Sáo", line: "Chân trái ngươi bước nặng hơn. Đau gối bên phải, đúng không?" },
  s2_5: { name: "Kho muối trong lòng thuyền", foe: "Thủ kho Mặn", line: "Đếm cho kỹ. Thiếu một hạt thôi, cả chợ sẽ nhạt." },
  s2_6: { name: "Thuyền hát giữa sông", foe: "Đào Lệ Chi", line: "Nghe hết khúc này rồi hãy đánh. Bỏ dở câu hát là xui lắm." },
  s2_7: { name: "Xưởng in lậu", foe: "Thợ khắc Cụt Bút", line: "Sách này không bán. Sách này chỉ để rải." },
  s2_8: { name: "Gác Chín Bậc", foe: "Chủ chợ Vân Sa", line: "Ai cũng hỏi người áo mực là ai. Thắng ta đi, ta đọc thơ ông ấy cho nghe." },

  s3_1: { name: "Dốc Nghiên Mực", foe: "Chú bé mài mực", line: "Thầy dặn khách tới thì mời trà, khách mạnh thì mời đánh. Mời chưởng môn uống trà trước ạ." },
  s3_2: { name: "Rừng bút lông", foe: "Trúc Lão", line: "Mỗi cây trúc ở đây từng là một câu chưa viết xong. Bước nhẹ thôi." },
  s3_3: { name: "Thác Chữ", foe: "Vô Ngôn", line: "(Nàng không nói gì, chỉ viết lên mặt nước một chữ: “Mời”.)" },
  s3_4: { name: "Vách Soi Gương", foe: "Bóng trong vách", line: "Đừng giật mình. Ta chỉ bắt chước ngươi, có điều chăm tập hơn một chút." },
  s3_5: { name: "Phòng Chép Đêm", foe: "Giấy, Bút và Nghiên", line: "Thầy bảo giữ cửa, không dặn phải giữ sức." },
  s3_6: { name: "Hành lang trang rách", foe: "Kẻ Luyện Ngược", line: "Sách của ta thiếu một trang. Mãi sau ta mới biết trang ấy ghi: chớ luyện lúc đói." },
  s3_7: { name: "Sân Mưa Mực", foe: "Đại đệ tử Hắc Nghiên", line: "Sư phụ rải sách cho cả thiên hạ. Còn ta giữ cửa cho sư phụ được ngủ." },
  s3_8: { name: "Am Trang Trắng", foe: "Người Chép Sách", line: "Con tới rồi à. Ngồi uống trà đã, rồi đánh cho ta xem con học được những gì." },
};

export const dungeonIntro = "Hang sâu mười hai tầng sau núi, vách đá khắc đầy bóng người luyện võ. Đèn sáng tới đâu, bóng bước ra tới đó. Ai đánh trong hang cũng chỉ như nằm mơ, không mất người thật.";

export const floors: Record<FloorId, { name: string; foe: string }> = {
  f1: { name: "Hành lang tắt đèn", foe: "Bóng gác cửa" },
  f2: { name: "Giếng khô", foe: "Bóng gánh nước" },
  f3: { name: "Cầu thang lệch bậc", foe: "Bóng chạy nhanh" },
  f4: { name: "Phòng treo chuông", foe: "Bóng ném phi tiêu" },
  f5: { name: "Bếp còn ấm", foe: "Bóng ăn vụng" },
  f6: { name: "Sân quét mãi không sạch", foe: "Bóng cầm côn" },
  f7: { name: "Hồ không đáy", foe: "Bóng đi trên nước" },
  f8: { name: "Kho kiếm gãy", foe: "Bóng trăm kiếm" },
  f9: { name: "Đêm không trăng", foe: "Bóng áo đỏ" },
  f10: { name: "Vách nghìn mũi tên", foe: "Bóng giương nỏ" },
  f11: { name: "Cổng đá bốn mươi năm", foe: "Bóng ngồi thiền" },
  f12: { name: "Bàn viết dưới lòng núi", foe: "Bóng người chấm mực" },
};

/** Tên đối thủ từ mã ải hoặc mã tầng trong kết quả trận. */
export function foeName(id: string): string {
  return (stages as Record<string, { foe: string }>)[id]?.foe ?? (floors as Record<string, { foe: string }>)[id]?.foe ?? id;
}

export const boons: Record<BoonId, { name: string; about: string }> = {
  sharp_brush: { name: "Bút Sắc Hơn Gươm", about: "Sát thương tăng 12%." },
  buffalo_hide: { name: "Da Trâu Ba Lớp", about: "Nhận ít hơn 10% sát thương." },
  hawk_eye: { name: "Mắt Diều Hâu", about: "Thêm 30% sát thương lên Hộ Pháp." },
  bamboo_net: { name: "Lưới Trúc", about: "Thêm 30% sát thương lên Khinh Công." },
  paper_umbrella: { name: "Ô Giấy Dầu", about: "Thêm 30% sát thương lên Ám Khí." },
  boiling_blood: { name: "Máu Nóng", about: "Tích nộ nhanh hơn 35%." },
  opening_bell: { name: "Hồi Chuông Mở Màn", about: "Tuyệt kỹ đầu tiên mỗi trận mạnh hơn 80%." },
  twin_scrolls: { name: "Song Quyển", about: "Sát thương tăng 7%, nhận ít hơn 6% sát thương." },
  reckless_wine: { name: "Rượu Liều", about: "Sát thương tăng 28%, nhưng nhận thêm 14% sát thương." },
  turtle_breath: { name: "Hơi Thở Rùa", about: "Nhận ít hơn 20% sát thương, nhưng gây ít hơn 7%." },
  ginger_tea: { name: "Trà Gừng Nóng", about: "Hồi ngay 40% số quân đã mất." },
  sesame_rice: { name: "Cơm Nắm Muối Vừng", about: "Hồi ngay 25% số quân đã mất. Sát thương tăng 5%." },
  deep_sleep: { name: "Ngủ Một Giấc Dài", about: "Hồi ngay 65% số quân đã mất, nhưng sát thương giảm 4%." },
  healer_ghost: { name: "Bóng Thầy Thuốc", about: "Thắng mỗi trận, 15% quân bị thương trở lại đội ngũ." },
  mirror_water: { name: "Mặt Nước Soi Gương", about: "Dội lại 12% mọi sát thương nhận vào." },
  last_stand: { name: "Còn Một Người Cũng Đánh", about: "Mất càng nhiều quân đánh càng mạnh, tối đa 35%." },
  soft_reed: { name: "Cây Sậy Trong Gió", about: "Nhận ít hơn 5% sát thương. Địch càng đông càng giảm thêm, tối đa 25%." },
  cotton_plugs: { name: "Bông Nhét Tai", about: "Nhận ít hơn 40% sát thương từ tuyệt kỹ." },
  final_stroke: { name: "Nét Bút Cuối", about: "Thêm 30% sát thương lên đạo đã mất quá nửa quân." },
};
