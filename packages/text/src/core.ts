import { type Alignment, type BondKind, type BranchId, type BuildingId, type HeroId, type ItemId, type ResourceId, type SectId, sects as sectSpecs, type SlotId, type StanceId, type StructureId, type TechniqueId, type TroopId } from "@smtb/config";

export const resourceNames: Record<ResourceId, string> = {
  food: "Lương thực",
  wood: "Gỗ",
  iron: "Huyền thiết",
  silver: "Ngân lượng",
};

export const sects: Record<SectId, { name: string; motto: string; trait: string; style: string; elite: string }> = {
  thieu_lam: {
    name: "Thiếu Lâm",
    motto: "Thân như núi, tâm như nước.",
    trait: "Quân giữ sơn môn của mình hoặc đồng minh hồi dần quân bị thương ngay trong trận.",
    style: "Hợp với người thích giữ nhà và che chở đồng minh.",
    elite: "Côn Tăng",
  },
  vo_dang: {
    name: "Võ Đang",
    motto: "Đẩy nước ra khơi, nước lại về.",
    trait: "Địch tung tuyệt kỹ vào mình thì bị dội lại 25% sát thương của chính đòn ấy.",
    style: "Hợp với người kiên nhẫn, thích đánh lâu dài.",
    elite: "Kiếm Đạo Sĩ",
  },
  nga_mi: {
    name: "Nga Mi",
    motto: "Kiếm để cứu người, hoa để nhớ người.",
    trait: "Dược Lư chữa nhanh hơn 30%, và chữa giúp được quân bị thương của người cùng bang.",
    style: "Hợp với người thích làm chỗ dựa cho cả bang.",
    elite: "Loan Vũ Nữ Hiệp",
  },
  hoa_son: {
    name: "Hoa Sơn",
    motto: "Một kiếm đã rút, không thẹn với lòng.",
    trait: "Thắng tỷ võ đầu trận thì sĩ khí tăng gấp đôi người khác: thêm 10% sát thương cả trận.",
    style: "Hợp với người thích đấu trí, thích rút kiếm trước.",
    elite: "Kiếm Khách",
  },
  cai_bang: {
    name: "Cái Bang",
    motto: "Nhà là bốn phương, tai là trăm họ.",
    trait: "Thu thập nhanh hơn 15%, biết rõ quân địch nào đang kéo tới mình và đồng bang, nhận ra quân mai phục ở gần.",
    style: "Hợp với người mới, người thích gom góp và nghe ngóng.",
    elite: "Trúc Trượng Đội",
  },
  duong_mon: {
    name: "Đường Môn",
    motto: "Lá chưa rơi, người đã tới.",
    trait: "Cho quân nấp trong rừng và đèo. Địch đi ngang thì đánh úp, 20 giây đầu mạnh hơn 30%.",
    style: "Hợp với người thích rình đường và đánh lén.",
    elite: "Ảnh Vệ",
  },
  minh_giao: {
    name: "Minh Giáo",
    motto: "Lửa không hỏi củi từ đâu tới.",
    trait: "Cướp được nhiều hơn 20%, nhưng ác danh tăng nhanh gấp rưỡi.",
    style: "Hợp với người thích cướp phá và sống ngoài vòng luật lệ.",
    elite: "Huyết Y Sứ",
  },
  mac_gia: {
    name: "Mặc Gia",
    motto: "Đo ba lần, đục một lần.",
    trait: "Đặt được bẫy và tháp canh trên bản đồ, quanh sơn môn của mình và đồng bang.",
    style: "Hợp với người thích bày trận và công thành.",
    elite: "Mộc Nhân Xa",
  },
};

export const alignments: Record<Alignment, string> = { right: "Chính phái", neutral: "Trung lập", dark: "Tà phái" };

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
  siege: { name: "Cơ Quan", about: "Xe gỗ, thang và máy bắn. Phá tường Sơn Môn, chở được nhiều. Đi chậm, và yếu khi đánh ngoài đồng." },
};

export const tierNames = { 1: "Ngoại Môn", 2: "Nội Môn" } as const;

export const troopNames: Record<TroopId, string> = {
  guard1: "Hộ Pháp Ngoại Môn",
  swift1: "Khinh Công Ngoại Môn",
  ranged1: "Ám Khí Ngoại Môn",
  siege1: "Cơ Quan Ngoại Môn",
  guard2: "Hộ Pháp Nội Môn",
  swift2: "Khinh Công Nội Môn",
  ranged2: "Ám Khí Nội Môn",
  siege2: "Cơ Quan Nội Môn",
};
/** Tên loại quân theo phái: đệ tử đặc biệt mang tên riêng. */
export function troopName(troop: TroopId, sect: SectId | null): string {
  return sect && sectSpecs[sect].elite === troop ? sects[sect].elite : troopNames[troop];
}

export const rankNames = { 1: "Hiệp Sĩ", 2: "Danh Hiệp", 3: "Tông Sư", 4: "Tuyệt Thế" } as const;

export const heroes: Record<HeroId, { name: string; role: string; skill: string; effect: string; about: string }> = {
  vien_dung: {
    name: "Viên Dung Đại Sư",
    role: "Thủ thành",
    skill: "Vạn Cân Trụ",
    effect: "Đầy nộ: nhận ít hơn 45% sát thương trong 10 giây khi giữ sơn môn hoặc đồn trú, 25% khi ở ngoài.",
    about: "Vị sư già ngồi trước cổng chùa bốn mươi năm. Chưa ai bước qua được khi ông chưa gật đầu.",
  },
  tue_minh: {
    name: "Tuệ Minh",
    role: "Hỗ trợ",
    skill: "Chuông Sớm",
    effect: "Đầy nộ: xóa hiệu ứng xấu cho mình và đồng minh trong 4 ô, nhận ít hơn 35% sát thương trong 10 giây.",
    about: "Người đánh chuông của chùa. Nói rằng chuông không gọi ai dậy, chỉ nhắc họ là đã sáng.",
  },
  giac_hai: {
    name: "Giác Hải",
    role: "Chủ lực",
    skill: "Côn Quét Ngàn Quân",
    effect: "Đầy nộ: đánh mọi đạo đang giao chiến với mình trong 3 ô, mạnh bằng 3 giây đánh thường.",
    about: "Tính nóng, côn nặng. Hay bị phạt quét sân, nên cây côn nào của ông cũng mòn một đầu.",
  },
  giac_khong: {
    name: "Giác Không",
    role: "Săn sơn tặc",
    skill: "Phục Hổ Quyền",
    effect: "Luôn có hiệu lực: thêm 30% sát thương lên sơn tặc và ma đầu.",
    about: "Em trai Giác Hải. Từng thuần được một con hổ, giờ nó giữ cửa kho gạo.",
  },
  nhat_dau: {
    name: "Nhất Đậu",
    role: "Thu thập",
    skill: "Gánh Nước Lên Non",
    effect: "Luôn có hiệu lực: sức mang tăng 20%.",
    about: "Chú tiểu gánh nước. Nói ít, ăn nhiều, và chưa từng làm đổ một giọt nào.",
  },
  huyen_vi: {
    name: "Huyền Vi Chân Nhân",
    role: "Chủ lực",
    skill: "Vô Cực Hồi Phong",
    effect: "Đầy nộ: trong 10 giây, dội lại 40% mọi sát thương nhận vào.",
    about: "Hơn trăm tuổi, đánh cờ với gió. Ai ra đòn mạnh với ông thì tự ngã mạnh.",
  },
  lac_van_tu: {
    name: "Lạc Vân Tử",
    role: "Khống chế",
    skill: "Lấy Nhu Thắng Cương",
    effect: "Địch càng đông, sát thương nhận vào càng giảm, tối đa 15%. Đầy nộ: đánh một đạo; trong 6 giây nó yếu đi 15%.",
    about: "Ngủ gật giữa trận là thật. Đám đông xông tới rồi tự vấp nhau cũng là thật.",
  },
  tong_hanh_chu: {
    name: "Tống Hành Chu",
    role: "Chủ lực",
    skill: "Thuận Thủy Kiếm",
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 2,5 giây đánh thường. Mỗi lần tung sau mạnh thêm 30%, tối đa ba lần.",
    about: "Lớn lên trên thuyền, luyện kiếm trên sóng. Nhát đầu chỉ là để lấy đà.",
  },
  diep_tinh: {
    name: "Diệp Tĩnh",
    role: "Hỗ trợ",
    skill: "Dưỡng Khí Quyết",
    effect: "Luôn có hiệu lực, kể cả khi làm phó tướng: cả đạo tích nộ nhanh hơn 15%.",
    about: "Giữ vườn thuốc và giữ nhịp thở cho cả phái. Chưa ai thấy cô ấy vội.",
  },
  bach_thach: {
    name: "Bạch Thạch",
    role: "Thu thập",
    skill: "Hái Thuốc Đêm Trăng",
    effect: "Luôn có hiệu lực: thu lương thực nhanh hơn 25%.",
    about: "Biết cây nào ăn được, cây nào chữa được, và cây nào đang giận.",
  },
  loan_ngoc_dao: {
    name: "Loan Ngọc Dao",
    role: "Hỗ trợ",
    skill: "Loan Vũ Hồi Xuân",
    effect: "Đầy nộ: 3,5% quân ban đầu từ bị thương trở lại hàng ngũ, cho mình và một đạo đồng minh trong 5 ô.",
    about: "Chưởng môn Nga Mi. Múa một khúc thì hoa nở, người ngã cũng muốn đứng lên xem.",
  },
  han_bich_van: {
    name: "Hàn Bích Vân",
    role: "Khống chế",
    skill: "Sương Giá Kiếm",
    effect: "Đầy nộ: đánh một đạo; trong 8 giây nó yếu đi 20% và tích nộ chậm bằng nửa.",
    about: "Lưỡi kiếm phủ sương cả mùa hè. Trà của cô ấy lúc nào cũng nguội, và không ai dám nói.",
  },
  lieu_nhu_suong: {
    name: "Liễu Như Sương",
    role: "Chủ lực",
    skill: "Phi Hoa Kiếm",
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 3,5 giây đánh thường. Đuổi kịp địch đang đi thì cả trận mạnh hơn 20%.",
    about: "Cánh hoa tới trước, mũi kiếm tới sau. Ai bỏ chạy đều kể chuyện này giống nhau.",
  },
  to_cam_tu: {
    name: "Tô Cẩm Tú",
    role: "Thủ thành",
    skill: "Ngàn Tơ Trận",
    effect: "Khi trấn giữ: quân địch kéo tới sơn môn đi chậm hơn 20%. Luôn nhận ít hơn 6% sát thương.",
    about: "Thợ thêu của Nga Mi. Con đường lên núi cũng được cô ấy may lại vài mũi.",
  },
  a_linh: {
    name: "A Linh",
    role: "Hậu cần",
    skill: "Thuốc Đắng Dã Tật",
    effect: "Khi rảnh ở nhà: Dược Lư chữa nhanh hơn 20%.",
    about: "Thuốc rất đắng. Ai cũng khỏi thật nhanh để khỏi phải uống thêm bát nữa.",
  },
  tham_truong_phong: {
    name: "Thẩm Trường Phong",
    role: "Tỷ võ",
    skill: "Một Kiếm Hỏi Tâm",
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 4,5 giây đánh thường. Thắng tỷ võ thì lần tung đầu mạnh hơn 50%.",
    about: "Chưởng môn Hoa Sơn. Trước khi rút kiếm luôn hỏi một câu, và đợi nghe hết câu trả lời.",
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
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 3 giây đánh thường. Đánh từ phía sau thì 20 giây đầu trận mạnh hơn 30%.",
    about: "Con trai chưởng môn, ghét nhất là bị gọi như vậy. Luôn đến trước khi người ta kịp quay lại.",
  },
  luc_doan_thuy: {
    name: "Lục Đoạn Thủy",
    role: "Tập kết",
    skill: "Đoạn Thủy Đao",
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 3 giây đánh thường. Dẫn quân tập kết thì mạnh hơn 12%.",
    about: "Từng chém đứt một con suối. Suối chảy lại ngay, nhưng ai cũng đã kịp vỗ tay.",
  },
  lao_thiet: {
    name: "Lão Thiết",
    role: "Thu thập",
    skill: "Lửa Lò Không Tắt",
    effect: "Luôn có hiệu lực: khai thác huyền thiết nhanh hơn 25%.",
    about: "Thợ rèn của Hoa Sơn. Bảo rằng quặng biết nói, chỉ là người ta không chịu nghe.",
  },
  tieu_bat_y: {
    name: "Tiêu Bất Y",
    role: "Chủ lực",
    skill: "Say Nghiêng Trời",
    effect: "Đầy nộ: đánh tối đa 2 đạo, mạnh bằng 3 giây đánh thường, mất càng nhiều quân càng mạnh, tối đa 7 giây.",
    about: "Bang chủ Cái Bang. Uống rượu để tỉnh, đánh nhau để ngủ cho ngon.",
  },
  mac_thien_ly: {
    name: "Mạc Thiên Lý",
    role: "Do thám",
    skill: "Ngàn Dặm Nghe Gió",
    effect: "Luôn có hiệu lực: nhận ra quân mai phục và bẫy trong 12 ô. Khi rảnh ở nhà: do thám nhanh hơn 50%. Đầy nộ: đánh một đạo; trong 5 giây nó yếu đi 15%.",
    about: "Áp tai xuống đất là biết ai sắp tới, đi mấy người, và ai trong đó đang đau chân.",
  },
  hoa_tam_nuong: {
    name: "Hoa Tam Nương",
    role: "Thủ thành",
    skill: "Gậy Trúc Kết Trận",
    effect: "Đầy nộ: nhận ít hơn 40% sát thương trong 8 giây khi giữ nhà, 35% khi ở ngoài. Cùng đồng minh giữ một sơn môn thì giảm thêm 10%.",
    about: "Nấu cháo cho cả bang. Gậy trúc dùng để khuấy nồi, và để nhắc ai chen hàng.",
  },
  ha_ban_thanh: {
    name: "Hà Bán Thành",
    role: "Thu thập",
    skill: "Nửa Thành Cơm Áo",
    effect: "Luôn có hiệu lực: mình và đồng bang thu thập trong 6 ô quanh đạo này nhanh hơn 15%.",
    about: "Xưa giàu nửa thành, nay cho hết nửa thành. Người quen nhiều hơn hồi còn tiền.",
  },
  a_phuc: {
    name: "A Phúc",
    role: "Thu thập",
    skill: "Nhanh Chân Lẹ Tay",
    effect: "Luôn có hiệu lực: mang tài nguyên về nhanh hơn 25%.",
    about: "Chạy nhanh tới mức cái bóng phải gọi lại. Chưa bao giờ đánh rơi cái bánh nào.",
  },
  duong_vo_anh: {
    name: "Đường Vô Ảnh",
    role: "Phục kích",
    skill: "Mưa Kim Ngàn Ảnh",
    effect: "Đầy nộ: đánh tối đa 2 đạo, mạnh bằng 5,5 giây đánh thường. Đánh úp thì vào trận đã đầy nộ và lần tung đầu mạnh hơn 50%.",
    about: "Gia chủ Đường Môn. Có người ngồi uống trà cạnh ông cả buổi mà vẫn tưởng ghế trống.",
  },
  on_nhuoc_lan: {
    name: "Ôn Nhược Lan",
    role: "Dùng độc",
    skill: "Hương Bảy Ngày",
    effect: "Đầy nộ: hạ độc một đạo. Trong 12 giây nó hao quân dần, tổng cộng bằng khoảng 5 giây đánh thường.",
    about: "Trồng hoa rất khéo. Khách tới nhà được khuyên chỉ nên ngắm, đừng nên ngửi.",
  },
  duong_co_hong: {
    name: "Đường Cô Hồng",
    role: "Chủ lực",
    skill: "Cô Tiễn Xuyên Vân",
    effect: "Đầy nộ: bắn một đạo, mạnh bằng 3,5 giây đánh thường.",
    about: "Mỗi ngày chỉ bắn một mũi tên. Ngày nào bắn hai mũi là ngày ấy có chuyện.",
  },
  duong_song_phi: {
    name: "Đường Song Phi",
    role: "Quấy rối",
    skill: "Phi Yến Rút Lui",
    effect: "Luôn có hiệu lực: về nhà nhanh hơn 30%, thêm 10% sát thương lên quân đang thu thập.",
    about: "Em song sinh của Cô Hồng. Đến để chào, và đã đi trước khi người ta kịp chào lại.",
  },
  hac_nha: {
    name: "Hắc Nha",
    role: "Do thám",
    skill: "Quạ Đêm",
    effect: "Khi rảnh ở nhà: do thám nhanh hơn 25% và không bị phát hiện.",
    about: "Ôn Nhược Lan nhặt được dưới gốc đa. Nói chuyện với quạ nhiều hơn với người.",
  },
  da_vo_nguyet: {
    name: "Dạ Vô Nguyệt",
    role: "Chủ lực",
    skill: "Trăng Máu Giữa Trời",
    effect: "Đầy nộ: trong 10 giây, hồi quân bị thương bằng 55% sát thương gây ra.",
    about: "Giáo chủ trẻ nhất của Minh Giáo. Đêm nào không trăng, ở đó có người.",
  },
  le_han_giang: {
    name: "Lệ Hàn Giang",
    role: "Công thành",
    skill: "Huyết Thủ Phá Quan",
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 4,5 giây đánh thường. Luôn thêm 6% sát thương lên quân giữ sơn môn.",
    about: "Chưa gõ cửa bao giờ. Cửa thường tự mở, theo nhiều mảnh.",
  },
  hong_yen: {
    name: "Hồng Yên",
    role: "Khống chế",
    skill: "Khúc Mê Hồn",
    effect: "Đầy nộ: đánh một đạo; trong 8 giây nó không tích được nộ.",
    about: "Tiếng đàn của cô ấy làm người ta quên mất mình định đánh ai. Có người quên cả đường về.",
  },
  do_tam_dao: {
    name: "Đồ Tam Đao",
    role: "Cướp đoạt",
    skill: "Ba Đao Đoạt Của",
    effect: "Đầy nộ: đánh một đạo, mạnh bằng 3 giây đánh thường. Luôn thêm 20% sát thương lên quân đang thu thập.",
    about: "Đao thứ nhất chào hỏi, đao thứ hai hỏi giá, đao thứ ba lấy hàng.",
  },
  quy_tieu_that: {
    name: "Quỷ Tiểu Thất",
    role: "Cướp đoạt",
    skill: "Vơ Vét Sạch Sẽ",
    effect: "Luôn có hiệu lực: sức mang tăng 20% khi cướp.",
    about: "Nhỏ con, nhanh tay. Có lần trộm luôn cả cái khóa của kho vì thấy nó đẹp.",
  },
  mac_dien: {
    name: "Mặc Diễn",
    role: "Công thành",
    skill: "Thần Cơ Phá Thành",
    effect: "Cơ Quan phá tường nhanh hơn 50%. Đầy nộ: đánh tối đa 3 đạo, mạnh bằng 5,5 giây đánh thường; mang càng nhiều Cơ Quan càng mạnh, tối đa 7,5 giây.",
    about: "Cự tử Mặc Gia. Ghét chiến tranh nên làm máy thật to, để nó chóng xong.",
  },
  co_thanh_ly: {
    name: "Cơ Thanh Ly",
    role: "Khống chế",
    skill: "Tám Cửa Khóa Trận",
    effect: "Đầy nộ: đánh một đạo; trong 6 giây nó yếu đi 25% và không rút lui được.",
    about: "Xếp đá thành trận, xếp người cũng thành trận. Bàn ăn của cô ấy có tám lối vào, một lối ra.",
  },
  mac_linh: {
    name: "Mặc Linh",
    role: "Đặt bẫy",
    skill: "Bẫy Liên Hoàn",
    effect: "Đặt thêm được 1 bẫy, kể cả khi bạn không thuộc Mặc Gia. Bẫy gây thêm 50% thương vong.",
    about: "Con gái Mặc Diễn. Cửa phòng có bảy cái bẫy, cái thứ tám dành cho người đã biết bảy cái kia.",
  },
  lo_dai_chuy: {
    name: "Lỗ Đại Chùy",
    role: "Thủ thành",
    skill: "Tường Sắt Vách Đồng",
    effect: "Khi trấn giữ: Sơn Môn vững hơn 25%. Đầy nộ: nhận ít hơn 40% sát thương trong 8 giây khi giữ nhà, 30% khi ở ngoài.",
    about: "Búa to, giọng to, lòng tốt cũng to. Tường nào ông xây thì hàng xóm cũng mượn để dựa.",
  },
  moc_dinh: {
    name: "Mộc Đinh",
    role: "Hậu cần",
    skill: "Đục Đẽo Thâu Đêm",
    effect: "Khi rảnh ở nhà: xây và nâng cấp công trình nhanh hơn 10%.",
    about: "Ngủ trong đống mùn cưa. Mơ thấy gì thì sáng hôm sau đóng luôn cái đó.",
  },
};

export const bondNames: Record<BondKind, string> = {
  siblings: "Đồng môn",
  master: "Sư đồ",
  family: "Người nhà",
  lovers: "Tình nhân",
  friends: "Bằng hữu",
  ex: "Tình cũ",
  foes: "Kẻ thù",
};

export const slotNames: Record<SlotId, string> = { internal: "Nội công", external: "Ngoại công", lightness: "Khinh công" };

/** Tên tạm, cần tra trùng trước khi dùng chính thức. */
export const techniques: Record<TechniqueId, { name: string; effect: string }> = {
  tinh_tam_cong: { name: "Tĩnh Tâm Công", effect: "Nhận ít hơn 4% sát thương." },
  moc_con_phap: { name: "Mộc Côn Pháp", effect: "Thêm 8% sát thương lên nhánh Khinh Công." },
  thach_giai_bo: { name: "Thạch Giai Bộ", effect: "Về nhà nhanh hơn 15%." },
  luu_van_cong: { name: "Lưu Vân Công", effect: "Nhận ít hơn 20% sát thương từ tuyệt kỹ." },
  hoi_luu_kiem: { name: "Hồi Lưu Kiếm", effect: "Dội lại 3% mọi sát thương nhận vào." },
  hac_anh_bo: { name: "Hạc Ảnh Bộ", effect: "Mang tài nguyên về nhanh hơn 20%." },
  bach_lo_cong: { name: "Bạch Lộ Công", effect: "Nhận ít hơn 3% sát thương, và thêm 6% quân mất chỉ bị thương thay vì tử vong." },
  lac_vu_kiem: { name: "Lạc Vũ Kiếm", effect: "Thêm 8% sát thương lên nhánh Ám Khí." },
  dap_tuyet_bo: { name: "Đạp Tuyết Bộ", effect: "Đi tiếp viện nhanh hơn 30%." },
  han_tung_quyet: { name: "Hàn Tùng Quyết", effect: "Tích nộ nhanh hơn 20%." },
  lien_phong_kiem: { name: "Liên Phong Kiếm", effect: "Tuyệt kỹ đầu tiên trong trận mạnh hơn 60%." },
  van_dai_bo: { name: "Vân Đài Bộ", effect: "Hành quân nhanh hơn 10%." },
  tuy_am_cong: { name: "Túy Ẩm Công", effect: "Mất càng nhiều quân đánh càng mạnh, tối đa 18%." },
  truc_anh_bong: { name: "Trúc Ảnh Bổng", effect: "Thêm 3% sát thương, lên sơn tặc và ma đầu thì thêm 12% nữa." },
  bach_gia_bo: { name: "Bách Gia Bộ", effect: "Thu thập nhanh hơn 10%." },
  am_huong_cong: { name: "Hương Khuất Công", effect: "Thêm 15% sát thương lên đạo đã mất quá nửa quân." },
  xuyen_diep_tieu: { name: "Xuyên Diệp Tiêu", effect: "Thêm 8% sát thương lên nhánh Hộ Pháp." },
  an_anh_bo: { name: "Ẩn Ảnh Bộ", effect: "20 giây đầu mạnh hơn 20% khi đánh từ phía sau hoặc đánh úp." },
  huyet_diem_cong: { name: "Huyết Diễm Công", effect: "Thêm 6% sát thương. Thắng trận thì 15% quân bị thương trở lại đội ngũ." },
  doat_menh_trao: { name: "Đoạt Mệnh Trảo", effect: "Thêm 3% sát thương, lên quân đang thu thập thì thêm 5% nữa." },
  da_hanh_bo: { name: "Dạ Hành Bộ", effect: "Đối thủ nhận cảnh báo bị đánh trễ hơn 20 giây." },
  co_tam_quyet: { name: "Cơ Tâm Quyết", effect: "Thêm 8% sát thương, khi giữ sơn môn thì thêm 2% nữa." },
  thien_cong_chuy: { name: "Thiên Công Chùy", effect: "Thêm 2% sát thương, lên quân giữ sơn môn thì thêm 3% nữa." },
  moc_dien_bo: { name: "Mộc Diên Bộ", effect: "Cơ Quan không còn làm chậm đạo quân." },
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
  token: { name: "Tín Vật", about: "Mang tới Khách Điếm để mời hiệp khách phái khác về với mình." },
};

export const structureNames: Record<StructureId, { name: string; about: string }> = {
  trap: { name: "Bẫy", about: "Địch không nhìn thấy. Ai đi vào thì 8% quân bị thương và cả đạo kẹt lại 20 giây." },
  tower: { name: "Tháp Canh", about: "Trong 5 ô quanh tháp, quân mình và đồng bang nhận ít hơn 10% sát thương và thấy được quân mai phục." },
};
