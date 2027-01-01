import type { BranchId, BuildingId, HeroId, ItemId, ResourceId, SectId, SlotId, StanceId, TechniqueId, TroopId } from "@smtb/config";

export const resourceNames: Record<ResourceId, string> = {
  food: "Lương thực",
  wood: "Gỗ",
  iron: "Huyền thiết",
  silver: "Ngân lượng",
};

export const sects: Record<SectId, { name: string; motto: string; trait: string; style: string }> = {
  thieu_lam: {
    name: "Thiếu Lâm",
    motto: "Thân như núi, tâm như nước.",
    trait: "Quân giữ sơn môn của mình hoặc đồng minh hồi dần quân bị thương ngay trong trận.",
    style: "Hợp với người thích giữ nhà và che chở đồng minh.",
  },
  hoa_son: {
    name: "Hoa Sơn",
    motto: "Một kiếm đã rút, không thẹn với lòng.",
    trait: "Thắng một trận thì trận kế tiếp mạnh hơn 10%, trong 10 phút.",
    style: "Hợp với người thích đánh liên tiếp, thừa thắng xông lên.",
  },
  minh_giao: {
    name: "Minh Giáo",
    motto: "Lửa không hỏi củi từ đâu tới.",
    trait: "Cướp được nhiều hơn 20%, nhưng ác danh tăng nhanh gấp rưỡi.",
    style: "Hợp với người thích cướp phá và sống ngoài vòng luật lệ.",
  },
};

export const buildings: Record<BuildingId, { name: string; about: string }> = {
  main_hall: { name: "Chính Điện", about: "Trái tim của sơn môn. Quyết định cấp tối đa của công trình khác, cỡ đạo quân và số đạo quân." },
  farm: { name: "Linh Điền", about: "Ruộng bậc thang dưới chân núi, làm ra lương thực." },
  lumber: { name: "Trúc Lâm", about: "Rừng trúc và xưởng gỗ." },
  mine: { name: "Khoáng Động", about: "Hang mỏ sâu trong lòng núi, khai thác huyền thiết." },
  training: { name: "Diễn Võ Trường", about: "Nơi luyện đệ tử. Cấp cao luyện nhanh hơn; cấp 6 mở bậc Nội Môn." },
  clinic: { name: "Dược Lư", about: "Chữa đệ tử bị thương. Đầy chỗ thì người bị thương nơi xa sẽ mất." },
  library: { name: "Tàng Kinh Các", about: "Ghép tàn quyển, tham ngộ võ công. Cấp cao tham ngộ rẻ hơn." },
  wall: { name: "Sơn Môn", about: "Cổng và tường núi. Mỗi cấp giúp quân giữ nhà cứng cáp hơn." },
};

export const branches: Record<BranchId, { name: string; about: string }> = {
  guard: { name: "Hộ Pháp", about: "Côn và khiên. Chặn đứng Khinh Công, sợ Ám Khí." },
  swift: { name: "Khinh Công", about: "Kiếm và đao. Áp sát Ám Khí, sợ Hộ Pháp. Đi nhanh hơn." },
  ranged: { name: "Ám Khí", about: "Phi tiêu và nỏ. Bắn hạ Hộ Pháp từ xa, sợ Khinh Công." },
};

export const tierNames = { 1: "Ngoại Môn", 2: "Nội Môn" } as const;

export const troopNames: Record<TroopId, string> = {
  guard1: "Hộ Pháp Ngoại Môn",
  swift1: "Khinh Công Ngoại Môn",
  ranged1: "Ám Khí Ngoại Môn",
  guard2: "Hộ Pháp Nội Môn",
  swift2: "Khinh Công Nội Môn",
  ranged2: "Ám Khí Nội Môn",
};

export const rankNames = { 1: "Hiệp Sĩ", 2: "Danh Hiệp", 3: "Tông Sư", 4: "Tuyệt Thế" } as const;

export const heroes: Record<HeroId, { name: string; role: string; skill: string; effect: string; about: string }> = {
  vien_dung: {
    name: "Viên Dung Đại Sư",
    role: "Thủ thành",
    skill: "Vạn Cân Trụ",
    effect: "Đầy nộ: nhận ít hơn 40% sát thương trong 10 giây khi giữ sơn môn hoặc đồn trú, 15% khi ở ngoài.",
    about: "Vị sư già ngồi trước cổng chùa bốn mươi năm. Chưa ai bước qua được khi ông chưa gật đầu.",
  },
  giac_hai: {
    name: "Giác Hải",
    role: "Chủ lực",
    skill: "Côn Quét Ngàn Quân",
    effect: "Đầy nộ: đánh mọi đạo đang giao chiến với mình trong 3 ô, mạnh bằng 3 giây đánh thường.",
    about: "Tính nóng, côn nặng. Hay bị phạt quét sân, nên cây côn nào của ông cũng mòn một đầu.",
  },
  nhat_dau: {
    name: "Nhất Đậu",
    role: "Thu thập",
    skill: "Gánh Nước Lên Non",
    effect: "Luôn có hiệu lực: sức mang tăng 20%.",
    about: "Chú tiểu gánh nước. Nói ít, ăn nhiều, và chưa từng làm đổ một giọt nào.",
  },
  co_kiem_no: {
    name: "Cố Kiếm Nô",
    role: "Chủ lực",
    skill: "Bách Kiếm Tề Minh",
    effect: "Đầy nộ: đánh tối đa 3 đạo địch trước mặt, mạnh bằng 4 giây đánh thường.",
    about: "Giữ kiếm cho sư huynh ba mươi năm. Đến khi rút ra, cả trăm thanh kiếm cùng ngân.",
  },
  tham_tieu_lau: {
    name: "Thẩm Tiểu Lâu",
    role: "Tập kích",
    skill: "Truy Phong Kiếm",
    effect: "Luôn có hiệu lực: 20 giây đầu trận mạnh hơn 50% nếu đánh từ phía sau.",
    about: "Con trai chưởng môn, ghét nhất là bị gọi như vậy. Luôn đến trước khi người ta kịp quay lại.",
  },
  lao_thiet: {
    name: "Lão Thiết",
    role: "Thu thập",
    skill: "Lửa Lò Không Tắt",
    effect: "Luôn có hiệu lực: khai thác huyền thiết nhanh hơn 25%.",
    about: "Thợ rèn của Hoa Sơn. Bảo rằng quặng biết nói, chỉ là người ta không chịu nghe.",
  },
  da_vo_nguyet: {
    name: "Dạ Vô Nguyệt",
    role: "Chủ lực",
    skill: "Trăng Máu Giữa Trời",
    effect: "Đầy nộ: trong 10 giây, hồi quân bị thương bằng 60% sát thương gây ra.",
    about: "Giáo chủ trẻ nhất của Minh Giáo. Đêm nào không trăng, ở đó có người.",
  },
  do_tam_dao: {
    name: "Đồ Tam Đao",
    role: "Cướp đoạt",
    skill: "Ba Đao Đoạt Của",
    effect: "Luôn có hiệu lực: tăng 25% sát thương lên quân đang thu thập.",
    about: "Đao thứ nhất chào hỏi, đao thứ hai hỏi giá, đao thứ ba lấy hàng.",
  },
  quy_tieu_that: {
    name: "Quỷ Tiểu Thất",
    role: "Cướp đoạt",
    skill: "Vơ Vét Sạch Sẽ",
    effect: "Luôn có hiệu lực: sức mang tăng 20% khi cướp.",
    about: "Nhỏ con, nhanh tay. Có lần trộm luôn cả cái khóa của kho vì thấy nó đẹp.",
  },
};

export const slotNames: Record<SlotId, string> = { internal: "Nội công", external: "Ngoại công", lightness: "Khinh công" };

/** Tên tạm, cần tra trùng trước khi dùng chính thức. */
export const techniques: Record<TechniqueId, { name: string; effect: string }> = {
  tinh_tam_cong: { name: "Tĩnh Tâm Công", effect: "Nhận ít hơn 6% sát thương." },
  moc_con_phap: { name: "Mộc Côn Pháp", effect: "Thêm 8% sát thương lên nhánh Khinh Công." },
  thach_giai_bo: { name: "Thạch Giai Bộ", effect: "Về nhà nhanh hơn 15%." },
  han_tung_quyet: { name: "Hàn Tùng Quyết", effect: "Tích nộ nhanh hơn 20%." },
  lien_phong_kiem: { name: "Liên Phong Kiếm", effect: "Tuyệt kỹ đầu tiên trong trận mạnh hơn 50%." },
  van_dai_bo: { name: "Vân Đài Bộ", effect: "Hành quân nhanh hơn 10%." },
  huyet_diem_cong: { name: "Huyết Diễm Công", effect: "Thắng trận thì 15% quân bị thương trở lại đội ngũ." },
  doat_menh_trao: { name: "Đoạt Mệnh Trảo", effect: "Thêm 8% sát thương lên quân đang thu thập." },
  da_hanh_bo: { name: "Dạ Hành Bộ", effect: "Đối thủ nhận cảnh báo bị đánh trễ hơn 20 giây." },
};

export const stances: Record<StanceId, { name: string; about: string }> = {
  attack: { name: "Công", about: "Thắng Phá, thua Thủ." },
  defend: { name: "Thủ", about: "Thắng Công, thua Phá." },
  break: { name: "Phá", about: "Thắng Thủ, thua Công." },
};

export const items: Record<ItemId, { name: string; about: string }> = {
  speed_5m: { name: "Hương Tốc Hành", about: "Giảm 5 phút cho một hàng chờ." },
  speed_1h: { name: "Trầm Tốc Hành", about: "Giảm 1 giờ cho một hàng chờ." },
  xp_small: { name: "Tiểu Ngộ Đan", about: "Cho một hiệp khách 100 kinh nghiệm." },
  xp_big: { name: "Đại Ngộ Đan", about: "Cho một hiệp khách 1.000 kinh nghiệm." },
  res_pack: { name: "Rương Sản Vật", about: "Mở ra 2 giờ sản lượng của các mỏ nhà." },
  shield_8h: { name: "Miễn Chiến Bài", about: "Sơn môn không bị đánh trong 8 giờ. Mất ngay nếu bạn đi đánh người khác." },
  relocate: { name: "Dời Sơn Lệnh", about: "Dời sơn môn tới nơi khác trên bản đồ." },
  fragment_any: { name: "Tàn Quyển Vô Danh", about: "Đổi thành 1 mảnh của võ công đang truy tầm." },
};
