/** Cốt truyện chính tuyến: vì sao tàn quyển võ công lại bay khắp giang hồ. */
import type { ChapterId, QuestId, SectId } from "@smtb/config";

export const chapters: Record<ChapterId, { title: string; intro: string; bySect: Record<SectId, string>; outro: string }> = {
  c1: {
    title: "Chiếc ghế để trống",
    intro:
      "Sư phụ xuống núi đã ba tháng, trên bàn chỉ để lại một mẩu giấy: “Ta đi mua giấy. Cơm đừng để phần.” Ghế chưởng môn phủ bụi, mái Chính Điện dột ba chỗ, và mọi người đang nhìn bạn. Ông Mõ gác cổng gõ một tiếng rồi tuyên bố: từ hôm nay, bạn là chưởng môn.",
    bySect: {
      thieu_lam: "Chuông sớm vẫn ngân dù chẳng thấy ai đánh. Ông Mõ bảo chuông cũng biết nhớ người.",
      hoa_son: "Thanh kiếm của sư phụ vẫn nằm trên giá. Người đi mua giấy mà không mang kiếm thì hoặc rất yên tâm, hoặc rất vội.",
      minh_giao: "Đài lửa trước sân cháy nhỏ hẳn đi từ hôm sư phụ rời núi. Bé Hạt Tiêu nói nó đang dỗi.",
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
      hoa_son: "Lão Thiết soi một trang dưới ánh lò rồi lắc đầu: giấy tốt, mực tốt, chỉ có người xé là không biết tiếc.",
      minh_giao: "Quỷ Tiểu Thất thề rằng lần này không phải do hắn. Hắn thề nhanh quá nên chẳng ai tin.",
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
      hoa_son: "Thẩm Tiểu Lâu xung phong dẫn đường. Lúc mọi người còn đang gật đầu thì cậu ta đã tới nơi.",
      minh_giao: "Đồ Tam Đao mài xong cả ba thanh đao, rồi hỏi lần này có cần chào hỏi trước không.",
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
      hoa_son: "Một cái bóng cầm kiếm bằng tay trái, giống hệt thói quen của sư phụ mỗi khi mỏi tay phải.",
      minh_giao: "Mấy cái bóng cũng biết sợ lửa. Ít ra là ở chỗ này, người Minh Giáo cũng được nể.",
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
      hoa_son: "Cố Kiếm Nô nghe tin, chỉ hỏi kẻ ấy có còn nhớ tên thanh kiếm của mình không. Nếu còn thì vẫn cứu được.",
      minh_giao: "Người đời hay gọi nhầm đệ tử Minh Giáo là ma đầu. Lần này các đệ tử quyết đi chỉ cho họ thấy ma đầu thật trông ra sao.",
    },
    outro:
      "Ma đầu ngã xuống rồi tỉnh lại, việc đầu tiên là xin một bát cháo. Trong tay áo ông ta còn trang sách rách, thiếu đúng dòng cuối. Bạn đã thấy dòng ấy rồi, trong chồng giấy nháp dưới gầm giường sư phụ.",
  },
  c6: {
    title: "Vết mực dưới chân đèn",
    intro:
      "Giờ bạn đã biết mình đang tìm ai, chỉ chưa biết vì sao người ấy làm vậy. Dấu mực dẫn qua chợ nổi Vân Sa, nơi thứ gì cũng bán và không ai hỏi hàng từ đâu tới. Đường xa, đệ tử Ngoại Môn không còn đủ sức: đã đến lúc mở cửa Nội Môn.",
    bySect: {
      thieu_lam: "Viên Dung Đại Sư gật đầu một cái. Cả sơn môn hiểu rằng lần này được phép đi xa.",
      hoa_son: "Trên vách Chính Điện, trăm thanh kiếm khẽ ngân. Cố Kiếm Nô bảo chúng đang nhớ người từng lau chúng.",
      minh_giao: "Dạ Vô Nguyệt chọn lên đường vào đêm ba mươi. Người quen nói đó là đêm đẹp trời nhất của ngài.",
    },
    outro:
      "Chủ chợ Vân Sa nhận ra nét chữ ngay: “Ông ấy in ở đây, trả tiền bằng thơ. Thơ dở, nhưng có một câu tôi nhớ mãi: võ công khóa trong tủ thì chỉ nuôi được mối.”",
  },
  c7: {
    title: "Người không chịu ký tên",
    intro:
      "Sách rải ra thì người nghèo cũng được học, mà kẻ học dở cũng đông thêm. Trưởng lão ba phái họp lại, lần đầu tiên đồng ý với nhau một điều: phải bắt cho được Người Chép Sách. Họ cử bạn đi. Bạn gật đầu, và không nói rằng mình biết người ấy thích trà đặc và ngáy rất to.",
    bySect: {
      thieu_lam: "Trước lúc đi, có người đặt vào tay nải của bạn một chiếc chuông nhỏ, loại dùng để gọi người về ăn cơm.",
      hoa_son: "Bạn mang theo thanh kiếm sư phụ bỏ lại trên giá. Trả kiếm cũng là một lý do tử tế để lên núi.",
      minh_giao: "Bạn mồi một ngọn đuốc từ đài lửa trước sân mang theo. Đường lên núi tối, mà người già thì hay sợ lạnh.",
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
      hoa_son: "“Kiếm mang trả ta đấy à?” Sư phụ cười. “Giữ lấy. Ta cầm bút quen tay rồi.”",
      minh_giao: "Sư phụ hơ tay bên ngọn đuốc bạn mang tới: “Lửa không hỏi củi từ đâu tới. Chữ cũng vậy thôi con.”",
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
  c1_7: {
    title: "Vác về cho đầy kho",
    about: "Mỏ ngoài bản đồ chẳng của riêng ai, tới trước thì xúc trước. Cho chừng bảy chục đệ tử tới một mỏ gần nhà là đủ, đi ít người thì gánh nhanh đầy, về cũng sớm.",
  },

  c2_1: {
    title: "Sân tập phải rộng",
    about: "Sân chật, hai người múa côn thì ba người ôm đầu. Mở rộng Diễn Võ Trường để luyện nhanh hơn.",
  },
  c2_2: {
    title: "Ba bước qua Quạ Lĩnh",
    about: "Mở Hành Tẩu Giang Hồ và đi ba ải đầu. Đường này không mất đệ tử thật, nên cứ thử cho biết nhánh nào khắc nhánh nào.",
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
    about: "Lên cấp 3, vị hiệp khách thứ hai sẽ tìm về. Lôi Đài, Áp Tiêu và bang hội cũng mở cửa đón bạn.",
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
  c3_6: {
    title: "Nhà lớn gió lớn",
    about: "Lên cấp 4, bạn có đạo quân thứ hai và tìm ra lối xuống hang sau núi. Đổi lại, khiên người mới sẽ hết. Gia cố Sơn Môn trước thì yên tâm hơn.",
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
    about: "Lên cấp 5, bạn gọi được anh em trong bang cùng tập kết đánh một mục tiêu.",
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
    title: "Người cuối cùng trở về",
    about: "Lên cấp 6, vị hiệp khách lừng danh nhất của phái sẽ về đứng cạnh bạn.",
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
    about: "Lên cấp 7. Hôm trời quang, đứng trước Chính Điện nhìn về phía bắc sẽ thấy một đỉnh núi trắng như giấy.",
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
  c8_6: {
    title: "Nóc nhà giang hồ",
    about: "Đưa Chính Điện lên cấp 10. Ông Mõ vẫn cất kỹ ba cái chậu năm xưa, phòng khi trời mưa.",
  },
};
