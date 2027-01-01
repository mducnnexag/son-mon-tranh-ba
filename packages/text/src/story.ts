/** Cốt truyện chính tuyến: vì sao tàn quyển võ công lại bay khắp giang hồ. */
import { type ChapterId, type QuestId, recruit, type SectId, sectRules, structures } from "@smtb/config";

const percent = (share: number): string => `${Math.round(share * 100)}%`;

export const chapters: Record<ChapterId, { title: string; intro: string; bySect: Record<SectId, string>; outro: string }> = {
  c1: {
    title: "Chiếc ghế để trống",
    intro:
      "Sư phụ xuống núi đã ba tháng, trên bàn chỉ để lại một mẩu giấy: “Ta đi mua giấy. Cơm đừng để phần.” Ghế chưởng môn phủ bụi, mái Chính Điện dột ba chỗ, và mọi người đang nhìn bạn. Ông Mõ gác cổng gõ một tiếng rồi tuyên bố: từ hôm nay, bạn là chưởng môn.",
    bySect: {
      thieu_lam: "Chuông sớm vẫn ngân dù chẳng thấy ai đánh. Ông Mõ bảo chuông cũng biết nhớ người.",
      vo_dang: "Bàn cờ sư phụ bày dở vẫn còn nguyên, đang tới lượt quân trắng. Bạch Thạch chặn mỗi quân một hòn sỏi, phòng khi gió đi hộ.",
      nga_mi: "Nồi thuốc sư phụ sắc dở, A Linh vẫn giữ lửa suốt ba tháng. Giờ nó đặc và đen tới mức không ai dám mở vung.",
      hoa_son: "Thanh kiếm của sư phụ vẫn nằm trên giá. Người đi mua giấy mà không mang kiếm thì hoặc rất yên tâm, hoặc rất vội.",
      cai_bang: "Cái bát mẻ của sư phụ vẫn úp trên giàn tre. Bữa nào A Phúc cũng dọn thừa một đôi đũa, rồi bảo là mình đếm nhầm.",
      duong_mon: "Ở Đường Môn, không thấy ai là chuyện thường, nên phải ba hôm cả nhà mới biết sư phụ đã đi. Con quạ của Hắc Nha biết trước tiên, nhưng chẳng ai hỏi nó.",
      minh_giao: "Đài lửa trước sân cháy nhỏ hẳn đi từ hôm sư phụ rời núi. Bé Hạt Tiêu nói nó đang dỗi.",
      mac_gia: "Con gà gỗ sư phụ đóng vẫn gáy đúng giờ mỗi sáng. Mộc Đinh muốn tháo ra xem bên trong, nhưng sợ lắp lại rồi nó gáy giọng khác.",
    },
    outro:
      "Mái đã lợp, bếp đã có khói. Lúc quét phòng sư phụ, bé Hạt Tiêu lôi từ gầm giường ra một chồng giấy nháp, tờ nào cũng chép dở một chiêu thức, cuối dòng nào cũng có một dấu chấm thừa. Lạ ở chỗ không tờ nào là chiêu của phái mình.",
  },
  c2: {
    title: "Giấy vụn bay đầy núi",
    intro:
      "Dạo này những trang võ công rách bay khắp giang hồ như lá mùa thu. Sơn tặc nhặt về luyện, luyện sai, rồi đi đánh người khác cho đỡ đau. Toán đông nhất đóng ở Quạ Lĩnh, cầm đầu là một kẻ không biết chữ nhưng rất chăm xem hình. Muốn biết ai đang xé sách thì phải bắt đầu từ chúng.",
    bySect: {
      thieu_lam: "Trong số giấy nhặt được có một trang dạy gánh nước. Nhất Đậu đọc xong, lẳng lặng gánh thêm hai thùng.",
      vo_dang: "Bạch Thạch nhặt được trang dạy đứng tấn trên lưng rùa. Con rùa dưới ao từ hôm ấy không chịu lên bờ.",
      nga_mi: "Một trang giấy rơi đúng vào nồi thuốc của A Linh. Người uống bát ấy khỏi bệnh, lại tự dưng thuộc nửa bài quyền.",
      hoa_son: "Lão Thiết soi một trang dưới ánh lò rồi lắc đầu: giấy tốt, mực tốt, chỉ có người xé là không biết tiếc.",
      cai_bang: "A Phúc đuổi theo một trang giấy qua ba cánh đồng mới chụp được. Mặt sau dính nửa cái bánh nướng, nên cậu bảo thế là không uổng.",
      duong_mon: "Quạ của Hắc Nha tha giấy về lót tổ. Đó là cái tổ nhiều võ công nhất vùng này, và cũng khó trèo nhất.",
      minh_giao: "Quỷ Tiểu Thất thề rằng lần này không phải do hắn. Hắn thề nhanh quá nên chẳng ai tin.",
      mac_gia: "Mộc Đinh gấp thử một trang thành con chim. Nó bay được thật, rồi bay đi mất, mang theo nửa chiêu chưa ai kịp chép.",
    },
    outro:
      "Đám cướp khai rằng sách không phải chúng lấy trộm. Đêm nào cũng có một người đi ngang đèo, vừa đi vừa rải. “Áo dài, hai ống tay đen sì những mực,” Tư Còi kể. “Tụi tôi tưởng đám ma, còn cúi đầu chào.”",
  },
  c3: {
    title: "Khách tới không báo trước",
    intro:
      "Tin sơn môn có chủ mới lan nhanh hơn người đưa tin. Láng giềng gửi thiệp mừng, kèm theo một toán người đi đếm thử xem kho nhà bạn có mấy gian. Ông Mõ khuyên nên sang thăm lại cho phải phép, và nhớ mang theo quân. Ngoài chợ người ta đang dựng lôi đài; ở bến xe, tiêu cục đang thiếu người hộ tống.",
    bySect: {
      thieu_lam: "Giác Hải vừa quét xong sân đã xin đi. Cây chổi trong tay ông nặng hơn chổi thường chừng bốn mươi cân.",
      vo_dang: "Tống Hành Chu vừa về đã hỏi nhà láng giềng có gần sông không. Hỏi kỹ thì ra anh chỉ muốn biết đường thủy xuống Nga Mi.",
      nga_mi: "Liễu Như Sương nhận việc tiễn khách. Đám khách về tới nhà mới thấy trên mỗi cái mũ cài một cánh hoa, và không ai nhớ nó ở đó từ lúc nào.",
      hoa_son: "Thẩm Tiểu Lâu xung phong dẫn đường. Lúc mọi người còn đang gật đầu thì cậu ta đã tới nơi.",
      cai_bang: "Hoa Tam Nương mời đám khách ăn cháo trước, hỏi chuyện sau. Tới bát thứ hai họ khai hết, tới bát thứ ba thì xin ở lại.",
      duong_mon: "Đường Cô Hồng chỉ bắn một mũi tên tiễn khách. Về tới nhà, cả toán mới biết năm cái mũ cùng thủng một lỗ, thẳng hàng.",
      minh_giao: "Đồ Tam Đao mài xong cả ba thanh đao, rồi hỏi lần này có cần chào hỏi trước không.",
      mac_gia: "Lỗ Đại Chùy vỗ vai chào từng người khách, ai được vỗ cũng lún xuống nửa tấc. Ông hẹn hôm nào sẽ sang vỗ thử tường nhà họ.",
    },
    outro:
      "Trong số đồ mang về có một trang chép tay, nét chữ rất đẹp, cuối dòng có một dấu chấm thừa. Hạt Tiêu nghiêng đầu nhìn hồi lâu: “Chưởng môn ơi, nhà mình cũng có người hay chấm thừa như thế.”",
  },
  c4: {
    title: "Học lỏm cũng là học",
    intro:
      "Ghép đủ ba mảnh thì thành một chiêu, mà chiêu nhà người bao giờ trông cũng oai hơn chiêu nhà mình. Trưởng lão các phái còn đang cãi nhau xem ai ăn trộm của ai. Trong lúc họ cãi, Hạt Tiêu lần theo mùi mực xuống một cái hang sau núi, nơi vách đá khắc đầy bóng người luyện võ. Có cái bóng vừa quay đầu lại.",
    bySect: {
      thieu_lam: "Trên vách có một bóng ngồi thiền, dưới chân là bát cơm còn nóng. Nhất Đậu nhìn bát cơm lâu hơn nhìn cái bóng.",
      vo_dang: "Một cái bóng đang đi bài quyền theo nhịp nước nhỏ từ trần hang. Tống Hành Chu xem một lúc, rồi cúi chào nó trước.",
      nga_mi: "Trong đám bóng có một cái đi tập tễnh. A Linh hỏi mượn đèn, định xuống xem bóng thì băng bó kiểu gì.",
      hoa_son: "Một cái bóng cầm kiếm bằng tay trái, giống hệt thói quen của sư phụ mỗi khi mỏi tay phải.",
      cai_bang: "Có cái bóng ngồi khom lưng gõ bát. A Phúc ném cho nó nửa cái bánh, và tới giờ vẫn không chịu kể là nó có bắt hay không.",
      duong_mon: "Người Đường Môn vào hang mà không cần đèn. Mấy cái bóng trên vách nép sang một bên, như nhận ra người cùng nghề.",
      minh_giao: "Mấy cái bóng cũng biết sợ lửa. Ít ra là ở chỗ này, người Minh Giáo cũng được nể.",
      mac_gia: "Mộc Đinh gõ vách ba cái để đoán xem đá dày bao nhiêu. Phía bên kia gõ trả bốn cái.",
    },
    outro:
      "Cuối hang có một chỗ ngồi còn ấm và nửa ấm trà gừng. Người Chép Sách đã ở ngay sau núi nhà bạn suốt mấy tháng mà không ai hay. Ông Mõ thì có hay, nhưng ông tưởng bạn biết rồi.",
  },
  c5: {
    title: "Kẻ nghe tiếng sách gọi",
    intro:
      "Luyện theo sách thiếu trang thì mạnh lên rất nhanh, cho tới một đêm nghe thấy sách gọi tên mình. Giang hồ gọi những người ấy là ma đầu. Mỗi ngày vài bận, họ hiện ra giữa đồng, khỏe hơn cả một đạo quân và không còn nhận ra ai. Chẳng môn phái nào tự lo nổi chuyện này, nên đã tới lúc gọi bạn bè.",
    bySect: {
      thieu_lam: "Viên Dung Đại Sư gửi thư về, vỏn vẹn một dòng: “Đánh cho tỉnh, đừng đánh cho ngã.”",
      vo_dang: "Diệp Tĩnh bảo luyện sai phần nhiều là do thở sai. Nếu kẻ ấy chịu đứng yên một lát, cô xin dạy lại từ hơi thở đầu tiên.",
      nga_mi: "Tô Cẩm Tú giăng chỉ ở cả ba ngả đường. Không phải để bắt người, chỉ để biết người ta đang lạc về hướng nào.",
      hoa_son: "Cố Kiếm Nô ở xa nghe tin, chỉ nhắn về một câu hỏi: kẻ ấy có còn nhớ tên thanh kiếm của mình không? Nếu còn thì vẫn cứu được.",
      cai_bang: "Hà Bán Thành nhận ra một ma đầu là người từng cho ông vay gạo lúc khó. Ông xin đi trước, mang theo cả gạo để trả.",
      duong_mon: "Đường Song Phi đã ghé xem ma đầu rồi về, trước khi ai kịp cản. Tin mang về: kẻ ấy vừa đọc sách vừa khóc, và đọc sai gần hết.",
      minh_giao: "Người đời hay gọi nhầm đệ tử Minh Giáo là ma đầu. Lần này các đệ tử quyết đi chỉ cho họ thấy ma đầu thật trông ra sao.",
      mac_gia: "Mặc Linh xin đào một cái hố cho ma đầu ngã xuống. Trong hố, cô bé đã lót sẵn hai lớp chăn.",
    },
    outro:
      "Ma đầu ngã xuống rồi tỉnh lại, việc đầu tiên là xin một bát cháo. Trong tay áo ông ta còn trang sách rách, thiếu đúng dòng cuối. Bạn đã thấy dòng ấy rồi, trong chồng giấy nháp dưới gầm giường sư phụ.",
  },
  c6: {
    title: "Vết mực dưới chân đèn",
    intro:
      "Giờ bạn đã biết mình đang tìm ai, chỉ chưa biết vì sao người ấy làm vậy. Dấu mực dẫn qua chợ nổi Vân Sa, nơi thứ gì cũng bán và không ai hỏi hàng từ đâu tới. Đường xa, đệ tử Ngoại Môn không còn đủ sức: đã đến lúc mở cửa Nội Môn.",
    bySect: {
      thieu_lam: "Thư Viên Dung Đại Sư gửi về không có chữ nào, chỉ vẽ một cái gật đầu. Cả sơn môn hiểu rằng lần này được phép đi xa.",
      vo_dang: "Diệp Tĩnh gói cho mỗi người một nhúm trà, dặn chỉ được uống khi thấy mình bắt đầu vội.",
      nga_mi: "Liễu Như Sương hỏi chợ nổi có thuyền từ Võ Đang xuống không. Hỏi xong thì cô đi thay áo, dù áo đang mặc vẫn mới.",
      hoa_son: "Đêm nào trăm thanh kiếm trên vách cũng khẽ ngân. Lão Thiết bảo chúng nhớ người hay lau chúng, và người ấy đã ở trên đường về.",
      cai_bang: "Anh em ăn mày ở Vân Sa đã giữ sẵn cho bạn một chỗ dưới gầm cầu, trông được cả ba cổng chợ. Theo lời họ, đó là phòng hạng nhất.",
      duong_mon: "Hắc Nha xin đi cùng vì nghe nói quạ ở Vân Sa nói giọng khác. Tập giọng ấy suốt đêm, sáng ra thì quạ nhà không hiểu nữa.",
      minh_giao: "Dạ Vô Nguyệt nhắn về: muốn đi thì đi đêm ba mươi. Người quen nói đó là đêm đẹp trời nhất của ngài.",
      mac_gia: "Mộc Đinh đóng xong chiếc thuyền trong một đêm. Thuyền chạy êm, rẽ khéo, chỉ tội mái chèo cứ thích tự chèo.",
    },
    outro:
      "Chủ chợ Vân Sa nhận ra nét chữ ngay: “Ông ấy in ở đây, trả tiền bằng thơ. Thơ dở, nhưng có một câu tôi nhớ mãi: võ công khóa trong tủ thì chỉ nuôi được mối.”",
  },
  c7: {
    title: "Người không chịu ký tên",
    intro:
      "Sách rải ra thì người nghèo cũng được học, mà kẻ học dở cũng đông thêm. Trưởng lão tám phái họp lại, lần đầu tiên đồng ý với nhau một điều: phải bắt cho được Người Chép Sách. Họ cử bạn đi. Bạn gật đầu, và không nói rằng mình biết người ấy thích trà đặc và ngáy rất to.",
    bySect: {
      thieu_lam: "Trước lúc đi, có người đặt vào tay nải của bạn một chiếc chuông nhỏ, loại dùng để gọi người về ăn cơm.",
      vo_dang: "Bạn bỏ vào tay áo một quân trắng lấy từ ván cờ dở. Ván ấy đợi đã lâu, mà nước kế tiếp thì chỉ sư phụ mới đi được.",
      nga_mi: "A Linh rót nồi thuốc năm xưa vào ống tre đưa bạn. Thuốc đã đặc như mật, nhưng người già xa nhà thì thế nào cũng có chỗ đau.",
      hoa_son: "Bạn mang theo thanh kiếm sư phụ bỏ lại trên giá. Trả kiếm cũng là một lý do tử tế để lên núi.",
      cai_bang: "A Phúc gói cái bát mẻ vào tay nải cho bạn. Cậu dặn nhớ mang cả người lẫn bát về, vì đũa thì nhà vẫn để sẵn một đôi.",
      duong_mon: "Bạn lên đường lúc không ai hay, đúng nếp nhà. Vậy mà trong tay nải đã có sẵn một nắm cơm, và hỏi ai cũng bảo không biết.",
      minh_giao: "Bạn mồi một ngọn đuốc từ đài lửa trước sân mang theo. Đường lên núi tối, mà người già thì hay sợ lạnh.",
      mac_gia: "Bạn ôm theo con gà gỗ. Đường xa, không nghe nó gáy thì chẳng biết giờ nào ở nhà đang dọn cơm.",
    },
    outro:
      "Dưới chân đỉnh Tuyệt Bút, một chú bé mài mực đã đứng đợi sẵn. “Thầy bảo hôm nay người nhà tới,” chú nói, “nên dặn con nấu thêm cơm.”",
  },
  c8: {
    title: "Trang cuối để trắng",
    intro:
      "Sư phụ ở trên đỉnh, giữa chín tủ sách trống và một trang giấy chưa viết. Người muốn chép trọn võ học thiên hạ rồi trả lại cho thiên hạ, nhưng quyển nào cũng thiếu một dòng, vì dòng ấy phải do người học tự viết. Trước khi chịu về nhà, người muốn xem bạn đã viết được những gì.",
    bySect: {
      thieu_lam: "“Ta dạy con ngồi yên,” sư phụ nói, “để có ngày con biết lúc nào phải đứng dậy.”",
      vo_dang: "Sư phụ xoay quân cờ trong tay: “Nước này ta nghĩ mãi không ra, mới phải bỏ nhà đi tìm. Hóa ra là phải đợi con.”",
      nga_mi: "Sư phụ nhấp một ngụm trong ống tre, nhăn mặt rất lâu: “Đúng thuốc nhà mình rồi. Mà ta khỏi từ lúc thấy con bước vào.”",
      hoa_son: "“Kiếm mang trả ta đấy à?” Sư phụ cười. “Giữ lấy. Ta cầm bút quen tay rồi.”",
      cai_bang: "Sư phụ cầm cái bát, sờ đúng chỗ mẻ: “Ăn cơm trăm họ thì phải trả lại cho trăm họ thứ gì chứ. Ta trả bằng chữ.”",
      duong_mon: "“Con đứng sau cửa từ lúc nào?” sư phụ hỏi mà không ngoảnh lại. “Ta rót hai chén rồi. Nấp giỏi là để biết lúc nào nên bước ra.”",
      minh_giao: "Sư phụ hơ tay bên ngọn đuốc bạn mang tới: “Lửa không hỏi củi từ đâu tới. Chữ cũng vậy thôi con.”",
      mac_gia: "Con gà gỗ bỗng gáy vang giữa trưa. “Không hỏng đâu,” sư phụ cười. “Ta lắp thêm cho nó một cái chốt: gặp đủ người nhà thì được gáy sai giờ.”",
    },
    outro:
      "Bạn đặt tờ giấy trắng xuống bàn. Sư phụ ngắm rất lâu rồi cười: “Chừa chỗ thế này là phải, còn nhiều người chưa viết.” Hôm ấy ông Mõ gõ đủ ba hồi, cơm dọn đủ bát. Giang hồ ngoài kia vẫn ồn ào như cũ, chỉ khác là từ nay người ta hỏi nhau đường tới sơn môn của bạn.",
  },
};

/** `title` là tên nhiệm vụ, `about` là lời dặn kèm cách làm. Câu nêu rõ mục tiêu lấy từ `describeObjective`. */
export const quests: Record<QuestId, { title: string; about: string }> = {
  c1_1: {
    title: "Lợp lại mái dột",
    about: "Ông Mõ kê ba cái chậu hứng nước, tới chỗ dột thứ tư thì hết chậu. Nâng Chính Điện trước đã, vì không công trình nào được cao hơn nó. Khi còn dưới một phút, bạn bấm hoàn tất được ngay.",
  },
  c1_2: {
    title: "Gọi người về núi",
    about: "Đệ tử cũ bỏ đi gần hết vì cơm nhạt. Mở Diễn Võ Trường nhận thêm người mới. Nhánh nào cũng được, trước sau gì bạn cũng cần cả ba.",
  },
  c1_3: {
    title: "Bếp phải có khói",
    about: "Người đông thì nồi phải to. Nâng Linh Điền để lương thực về đều, kể cả lúc bạn ngủ.",
  },
  c1_4: {
    title: "Mấy con quạ đầu đường",
    about: "Một toán sơn tặc dựng lều sát chân núi, còn sang mượn muối. Tìm toán cấp 1 trên bản đồ, cử hiệp khách dẫn quân tới nói chuyện.",
  },
  c1_5: {
    title: "Chuyện lạ dọc đường",
    about: "Giang hồ rộng, đi vài bước là gặp chuyện. Người về báo có việc cần bạn phân xử. Chọn cách nào cũng được, miễn là chịu được hậu quả.",
  },
  c1_6: {
    title: "Chiêu trong giấc mơ",
    about: "Mỗi phái có ba chiêu ruột giấu rất kỹ. Vào Tàng Kinh Các chọn chiêu bạn muốn học nhất, từ nay tàn quyển tìm được sẽ ưu tiên chiêu ấy. Ông Mõ tặng bạn mảnh đầu tiên và không chịu nói lấy ở đâu.",
  },
  c1_8: {
    title: "Ba bước qua Quạ Lĩnh",
    about: "Mở Hành Tẩu Giang Hồ và đi ba ải đầu. Đường này không mất đệ tử thật, nên cứ thử cho biết nhánh nào khắc nhánh nào.",
  },
  c1_7: {
    title: "Vác về cho đầy kho",
    about: "Mỏ ngoài bản đồ chẳng của riêng ai, tới trước thì xúc trước. Cho chừng ba chục đệ tử tới một mỏ gần nhà là đủ, đi ít người thì gánh nhanh đầy, về cũng sớm.",
  },

  c2_1: {
    title: "Sân tập phải rộng",
    about: "Sân chật, hai người múa côn thì ba người ôm đầu. Mở rộng Diễn Võ Trường để luyện nhanh hơn.",
  },
  c2_thieu_lam: {
    title: "Cổng không cài then",
    about: "Một toán cướp nghe đồn nhà bạn mới nấu thêm cơm, vài phút nữa sẽ tới gõ cổng. Cứ để quân và một hiệp khách ở nhà mà tiếp. Người Thiếu Lâm giữ nhà thì vừa đánh vừa hồi: ai ngã nhẹ, lát sau lại thấy đứng trong hàng.",
  },
  c2_vo_dang: {
    title: "Trả lại tiếng mõ",
    about: `Ải bốn Hành Tẩu Giang Hồ có Sư Giả Gõ Mõ, đầy nộ là quét côn một vòng. Cứ để ông ấy quét. Tuyệt kỹ đánh vào người Võ Đang thì ${percent(sectRules.vo_dang.reflect)} sát thương dội ngược về người vừa tung.`,
  },
  c2_nga_mi: {
    title: "Thuốc sang nhà lạ",
    about: "Môn phái ẩn cư nào cũng có người trượt dốc, rắn cắn. Chọn một nhà trên bản đồ rồi chữa giúp; người Nga Mi cứu người không đợi quen biết. Tiền thuốc bạn chịu, bù lại nhà người ta biếu ít quà, và tiếng xấu của bạn cũng nhạt bớt.",
  },
  c2_hoa_son: {
    title: "Xin một chiêu mở màn",
    about: "Đánh sơn môn có hiệp khách trấn giữ thì hai chủ tướng tỷ võ trước. Do thám xem chủ nhà đứng thế nào, rồi chọn thế khắc lại lúc xuất quân. Người Hoa Sơn thắng tỷ võ thì hăng gấp đôi người khác, và hăng tới hết trận. Chỉ xin một chiêu thôi thì mang hai chục người là đủ.",
  },
  c2_cai_bang: {
    title: "Ruộng hoang cũng là ruộng",
    about: `Lúa mọc ngoài bản đồ, ai gặt thì người ấy ăn. Cho một đạo tới mỏ lương thực gần nhà. Người Cái Bang quen tay nhặt nhạnh nên gom nhanh hơn nhà khác ${percent(sectRules.cai_bang.gatherSpeed)}, và đi tới đâu cũng đánh hơi ra kẻ nào đang nấp gần đó.`,
  },
  c2_duong_mon: {
    title: "Đứng yên cho lá rơi",
    about: `Cho một đạo tới ô rừng hoặc đèo rồi nấp. Chừng hai ba phút sau sẽ có đoàn sơn tặc chở của đi ngang, tới gần là quân bạn tự xông ra, 20 giây đầu đánh mạnh hơn ${percent(sectRules.duong_mon.ambushBonus)}. Đừng gọi quân về sớm: khách tới mà chủ đi vắng thì ngượng.`,
  },
  c2_minh_giao: {
    title: "Mượn củi nhà bên",
    about: `Chọn một môn phái ẩn cư vừa sức, do thám rồi hãy đánh. Người Minh Giáo khuân về nhiều hơn nhà khác ${percent(sectRules.minh_giao.loot)}, đổi lại tiếng xấu cũng lan nhanh gấp rưỡi. Quỷ Tiểu Thất bảo thế là công bằng.`,
  },
  c2_mac_gia: {
    title: "Đo ba lần, đào một lần",
    about: `Đặt một cái bẫy trong vòng ${structures.reach} ô quanh sơn môn, chỗ nào bạn đoán là khách lạ hay đi. Ai giẫm phải thì bị thương một mớ người và kẹt lại ${structures.trap.holdSec} giây. Chỉ người cùng bang mới thấy bẫy, nên nhớ dặn ông Mõ.`,
  },
  c2_3: {
    title: "Đòi lại hũ muối",
    about: "Toán cấp 2 đông hơn và đã biết xếp hàng. Mang dư quân, đừng mang vừa đủ.",
  },
  c2_4: {
    title: "Băng trắng, thuốc đắng",
    about: "Người bị thương không tự khỏi. Vào Dược Lư chữa cho họ: rẻ bằng nửa nhận người mới, mà người cũ lại biết việc.",
  },
  c2_5: {
    title: "Chim câu biết đường",
    about: "Thả chim câu tới một sơn môn trước khi nghĩ tới chuyện ghé thăm. Biết trước nhà người ta có bao nhiêu quân thì đỡ được khối lời xin lỗi.",
  },
  c2_6: {
    title: "Đứng cho kín sân",
    about: "Sơn môn trông vắng là sơn môn mời khách. Giữ cho đủ đệ tử lành lặn, ở nhà hay ngoài đường đều tính.",
  },
  c2_7: {
    title: "Thêm một tầng mái",
    about: "Lên cấp 3, vị hiệp khách thứ hai sẽ tìm về để dẫn đạo quân thứ hai. Lôi Đài, Áp Tiêu, Bí Cảnh, Khách Điếm và bang hội cũng mở cửa đón bạn.",
  },

  c3_1: {
    title: "Sang thăm đáp lễ",
    about: "Chọn một sơn môn ngang sức, do thám trước rồi hãy đánh; bắt nạt kẻ quá yếu thì chỉ được tiếng xấu. Đánh môn phái ẩn cư thì khiên của bạn vẫn còn, đánh người chơi khác thì mất ngay.",
  },
  c3_2: {
    title: "Ba hiệp trên sàn gỗ",
    about: "Công thắng Phá, Phá thắng Thủ, Thủ thắng Công. Nhớ câu ấy là qua nửa trận. Nửa còn lại là đoán xem người ta có nhớ không.",
  },
  c3_3: {
    title: "Hàng nhẹ, đường dài",
    about: "Chọn một trạm trên bản đồ rồi cho quân hộ tống xe hàng tới đó. Hàng càng quý, xe càng chậm, mắt nhìn theo càng nhiều.",
  },
  c3_4: {
    title: "Ba mảnh một chiêu",
    about: "Đủ ba mảnh và đủ ngân lượng thì vào Tàng Kinh Các tham ngộ, rồi gắn cho hiệp khách. Thiếu mảnh thì mở túi, dùng Tàn Quyển Vô Danh.",
  },
  c3_5: {
    title: "Một cây làm chẳng nên non",
    about: "Xin vào một bang, hoặc tự lập bang rồi rủ người khác. Có bang thì xây nhà nhanh hơn, và nửa đêm bị đánh cũng có người để gọi.",
  },
  c3_7: {
    title: "Chào nhau bằng một chiêu",
    about: "Hai đạo đều có hiệp khách dẫn thì chủ tướng so thế trước khi quân xông vào. Do thám để biết chủ nhà quen thế nào, rồi chọn thế khắc lại lúc xuất quân. Thắng thì cả đạo đánh hăng tới hết trận.",
  },
  c3_6: {
    title: "Nhà lớn gió lớn",
    about: "Lên cấp 4, mỗi đạo dẫn thêm được hai trăm người, Diễn Võ Trường cũng đủ chỗ để chế Cơ Quan. Nhà càng cao càng nhiều người dòm ngó, nhớ gia cố cả Sơn Môn.",
  },

  c4_7: {
    title: "Ghế này còn trống",
    about: `Khách Điếm có những người đang đợi một lời mời tử tế. Mang Tín Vật tới, mời một người của phái khác về; bậc Hiệp Sĩ chỉ cần ${recruit.cost[1]} cái. Nhà ai có người quen của họ thì hai người đi cùng đánh càng hăng.`,
  },
  c4_1: {
    title: "Xuống hang xem bóng",
    about: "Vào Bí Cảnh, thắng mỗi tầng được chọn một phúc duyên. Rời hang lúc còn khỏe thì giữ trọn phần thưởng; tham thêm một tầng mà thua thì mất một nửa.",
  },
  c4_2: {
    title: "Nhặt giấy rơi",
    about: "Tàn quyển có khi nằm trong kho nhà người ta, có khi trong túi sơn tặc. Cướp đúng phái bạn đang truy tầm thì dễ có mảnh cần nhất.",
  },
  c4_3: {
    title: "Dọn đường lên núi",
    about: "Sơn tặc cấp 4 trở lên đã biết luyện theo sách, tiếc là cầm sách ngược. Dẹp thêm năm toán thì đường lên núi mới yên.",
  },
  c4_4: {
    title: "Hỏi chuyện Quạ Già",
    about: "Đầu lĩnh Quạ Lĩnh giữ nhiều trang sách nhất. Đi hết chương một của Hành Tẩu rồi hỏi xem ai đưa cho hắn.",
  },
  c4_5: {
    title: "Hai cánh quân",
    about: "Hai đạo ra ngoài thì ở nhà vẫn phải có người. Tuyển cho đủ, kẻo lúc về lại phải gõ cửa nhà mình.",
  },
  c4_6: {
    title: "Tụ nghĩa dưới hiên",
    about: "Lên cấp 5, vị hiệp khách thứ ba tìm về, và bạn gọi được anh em trong bang cùng tập kết đánh một mục tiêu. Đổi lại, khiên người mới sẽ hết.",
  },

  c5_1: {
    title: "Gọi một người tỉnh lại",
    about: "Ma đầu hiện ra ba lần mỗi ngày, mỗi lần bốn mươi lăm phút; giờ giấc xem ở mục Hoạt động. Đánh trúng là có phần, mạnh yếu không ngại.",
  },
  c5_2: {
    title: "Đi chung một đường",
    about: "Mở một đợt tập kết, hoặc góp quân vào đợt của người khác. Ba đạo cùng đánh một đích thì kẻ khỏe mấy cũng phải quay đầu nhiều lần.",
  },
  c5_3: {
    title: "Chiêu nhà người",
    about: "Học trọn một võ công của phái khác. Người học ké chỉ dùng được sáu phần, nhưng sáu phần ấy đồng môn của bạn không có.",
  },
  c5_4: {
    title: "Ba lần gõ cửa",
    about: "Đang truy tầm chiêu của phái nào thì ghé phái ấy. Trượt hai lần liền, lần thứ ba chắc chắn có mảnh.",
  },
  c5_5: {
    title: "Kê thêm giá sách",
    about: "Tàng Kinh Các càng cao, tham ngộ càng đỡ tốn ngân lượng. Sư phụ mà thấy giá sách đầy thế này chắc sẽ mừng, hoặc sẽ mượn.",
  },
  c5_6: {
    title: "Cánh cửa khóa trái",
    about: "Cửa Nội Môn khóa từ hôm sư phụ rời núi. Lên cấp 6 thì Diễn Võ Trường mới lên theo được, và chìa khóa nằm ở đó.",
  },

  c6_1: {
    title: "Mở cửa Nội Môn",
    about: "Đệ tử Nội Môn khỏe hơn Ngoại Môn một bậc. Nâng Diễn Võ Trường lên cấp 6 để bắt đầu luyện họ.",
  },
  c6_2: {
    title: "Năm trăm tấm áo mới",
    about: "Luyện thêm đệ tử, bậc nào cũng tính. Ông Mõ đã đặt may áo rồi, thiếu người mặc thì ông bắt bạn mặc hết.",
  },
  c6_3: {
    title: "Những kẻ luyện ngược",
    about: "Sơn tặc cấp 6 trở lên giữ những trang khó nhất, và cũng luyện sai nhất. Nên mang theo đệ tử Nội Môn.",
  },
  c6_4: {
    title: "Mười hai ngọn đèn",
    about: "Vượt thêm mười hai tầng Bí Cảnh, gộp nhiều chuyến cũng được. Mỗi tầng thắp lại một ngọn đèn, và dưới chân đèn nào cũng có vết mực.",
  },
  c6_5: {
    title: "Bốn chuyến xe giấy",
    about: "Tiêu cục đang chở rất nhiều giấy trắng lên một ngọn núi không có tên trên bản đồ. Hộ tống bốn chuyến, tiện thể nhớ đường.",
  },
  c6_6: {
    title: "Chợ nổi Vân Sa",
    about: "Đi dọc chợ nổi cho tới xưởng in lậu. Ở đó có người chuyên in loại sách không ai đặt.",
  },
  c6_7: {
    title: "Nhìn thấy núi xa",
    about: "Lên cấp 7, vị hiệp khách thứ tư về tới cổng. Hôm trời quang, đứng trước Chính Điện nhìn về phía bắc sẽ thấy một đỉnh núi trắng như giấy.",
  },

  c7_1: {
    title: "Hai nhà một túi",
    about: "Học thêm một chiêu của phái khác. Trưởng lão có hỏi thì cứ nói là mượn.",
  },
  c7_2: {
    title: "Ba bát cháo nóng",
    about: "Góp sức đánh ma đầu thêm ba lần. Cứ một người tỉnh lại, bạn lại biết thêm một dòng còn thiếu.",
  },
  c7_3: {
    title: "Nói chuyện bằng nắm đấm",
    about: "Lên Lôi Đài mười trận, thắng thua đều tính. Muốn các phái tin rằng bạn bắt nổi Người Chép Sách thì phải đánh cho họ xem.",
  },
  c7_4: {
    title: "Người đi trước mở đường",
    about: "Đưa một hiệp khách lên cấp 12. Ngộ Đan để dành lâu không ngon hơn đâu.",
  },
  c7_7: {
    title: "Kê thêm hai cái ghế",
    about: "Có đủ sáu hiệp khách, người trong phái hay người mời về đều tính. Đường lên núi cần người biết đánh, mà bữa cơm cũng cần người biết kể chuyện.",
  },
  c7_5: {
    title: "Khóa cổng cẩn thận",
    about: "Bạn sắp đi xa. Nâng Sơn Môn để lúc bạn vắng nhà, khách không mời phải đứng chờ ngoài cổng.",
  },
  c7_6: {
    title: "Ba đạo cùng lên đường",
    about: "Lên cấp 8, bạn dẫn được ba đạo quân: một đạo giữ đường, một đạo giữ nhà, một đạo leo núi.",
  },

  c8_1: {
    title: "Đỉnh Tuyệt Bút",
    about: "Qua hết chương ba của Hành Tẩu. Trên cùng có một am nhỏ, một ấm trà, và một người bạn biết rất rõ.",
  },
  c8_2: {
    title: "Thắp sáng cả hang",
    about: "Vượt thêm hai mươi bốn tầng Bí Cảnh. Những cái bóng trên vách là bản nháp của sư phụ, đánh thắng chúng là cách chấm bài lễ phép nhất.",
  },
  c8_3: {
    title: "Mười cánh cổng",
    about: "Cướp thắng thêm mười sơn môn. Sư phụ muốn biết bạn học từ người khác, hay chỉ lấy của người khác.",
  },
  c8_4: {
    title: "Sáu chiêu một nhà",
    about: "Tham ngộ đủ sáu võ công, tính cả chiêu bạn có từ đầu. Đủ sáu thì bạn đã hiểu vì sao sư phụ rời núi.",
  },
  c8_5: {
    title: "Năm nghìn đôi đũa",
    about: "Nuôi đủ năm nghìn đệ tử lành lặn. Nhà bếp đã xin nghỉ phép.",
  },
  c8_7: {
    title: "Mâm này đủ chín người",
    about: "Có đủ chín hiệp khách. Sư phụ sắp về, ông Mõ muốn hôm ấy ngồi kín một mâm, không ai phải ăn sau.",
  },
  c8_6: {
    title: "Nóc nhà giang hồ",
    about: "Lên cấp 9, người lừng danh nhất của phái sẽ về đứng cạnh bạn; lên cấp 10 là tới nóc. Ông Mõ vẫn cất kỹ ba cái chậu năm xưa, phòng khi trời mưa.",
  },
};
