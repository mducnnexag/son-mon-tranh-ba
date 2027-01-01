/** Kỳ ngộ. Mỗi kết cục kể lại chuyện đã xảy ra, phần thưởng và quân bị thương do giao diện ghi bên dưới. */
import type { EncounterChoices, EncounterId } from "@smtb/config";

type Texts = {
  [E in EncounterId]: {
    title: string;
    story: string;
    choices: { [C in keyof EncounterChoices[E]]: { label: string; outcomes: Record<EncounterChoices[E][C] & string, string> } };
  };
};

export const encounters: Texts = {
  e_cart: {
    title: "Xe gạo sa lầy",
    story: "Mưa vừa tạnh, một ông lão đứng nhìn xe gạo lún tới trục. Ông không kêu ai giúp, chỉ hỏi con trâu xem giờ tính sao. Con trâu cũng chưa nghĩ ra.",
    choices: {
      push: {
        label: "Xắn quần đẩy giúp",
        outcomes: {
          rice: "Xe lên được đường, bạn lấm tới cổ. Ông lão dúi cho mấy bao gạo rồi dặn: “Lần sau đừng đứng sau bánh xe.”",
          secret: "Lúc đẩy, ông lão sửa cho bạn thế đứng. Chỉ một câu thôi mà chân bạn bỗng vững như cột đình. Quay lại hỏi tên thì xe đã đi xa.",
        },
      },
      ox: {
        label: "Khuyên ông dỡ bớt hàng",
        outcomes: { tip: "Dỡ nửa xe, con trâu kéo nhẹ tênh. Ông lão gật gù: “Người trẻ mà biết bỏ bớt, hiếm.” Đệ tử đi cùng cũng ngẫm ra được đôi điều." },
      },
      rob: {
        label: "Gạo này giờ của ta",
        outcomes: {
          grain: "Ông lão không cãi, chỉ dắt trâu đi. Gạo nhiều thật, nhưng suốt đường về chẳng ai nói với ai câu nào.",
          bees: "Dưới lớp gạo là ba tổ ong ông lão mang ra chợ bán. Đệ tử chạy tán loạn, gạo cũng chẳng lấy được.",
        },
      },
    },
  },
  e_chess: {
    title: "Ván cờ dưới gốc đa",
    story: "Hai ông cụ đánh một ván cờ từ tuần trước, đến nước này thì cãi nhau. Thấy bạn đi qua, cả hai cùng ngẩng lên: “Ngươi! Đi hộ một nước.”",
    choices: {
      bold: {
        label: "Đẩy xe qua sông",
        outcomes: {
          win: "Cả hai lặng người. Một cụ bật cười: “Liều mà đúng chỗ thì gọi là gan.” Cụ giảng cho bạn hết cả thế cờ.",
          lose: "Xe vừa qua sông đã bị ăn. Cụ kia đắc ý chỉ cho bạn thấy mình sai ở đâu, hơi kỹ quá mức cần thiết.",
        },
      },
      patient: {
        label: "Ngồi xem tới khi hiểu",
        outcomes: { lesson: "Trời tối lúc nào không hay. Bạn chẳng đi nước nào, nhưng giờ đã hiểu vì sao họ đánh cả tuần chưa xong." },
      },
      flip: {
        label: "Hất bàn cờ cho xong",
        outcomes: { coin: "Quân cờ văng tứ tung, lộ ra túi tiền cược giấu dưới bàn. Bạn nhặt rồi đi, phía sau hai cụ bỗng thôi cãi nhau để cùng mắng bạn." },
      },
    },
  },
  e_bun: {
    title: "Tên trộm tí hon",
    story: "Một đứa bé chạy thục mạng, tay ôm năm cái bánh bao, đâm sầm vào bạn. Người bán bánh còn cách ba gian nhà. Đứa bé nhìn bạn, rồi nhìn bánh, rồi chìa ra một cái.",
    choices: {
      pay: {
        label: "Trả tiền bánh giúp nó",
        outcomes: {
          friend: "Nó cúi đầu rất thấp rồi chạy về phía gầm cầu, nơi bốn đứa khác đang đợi. Từ đó, đầu chợ luôn có người vẫy tay với bạn.",
          map: "Nó kéo bạn lại, vẽ lên đất một lối tắt qua khu chợ mà lính canh cũng không biết. Từ nay thợ của bạn đi lại nhanh hơn hẳn.",
        },
      },
      adopt: {
        label: "Hỏi nó có muốn về núi",
        outcomes: { helper: "Nó hỏi trên núi có bánh không. Có. Nó gật, rồi gọi thêm bốn đứa nữa. Bữa tối hôm ấy ồn ào chưa từng thấy." },
      },
      turn_in: {
        label: "Giữ nó lại cho chủ bánh",
        outcomes: { bounty: "Chủ bánh cảm ơn, trả bạn ít tiền. Đứa bé không khóc. Nó chỉ nhớ mặt bạn." },
      },
    },
  },
  e_page: {
    title: "Trang giấy bay ra vực",
    story: "Gió thốc qua đèo cuốn theo một trang giấy kín chữ. Trên đó vẽ hình người múa kiếm, và nó đang bay thẳng ra vực.",
    choices: {
      leap: {
        label: "Phóng người theo",
        outcomes: {
          caught: "Bạn chụp được trang giấy khi chỉ còn một chân trên đất. Đệ tử vỗ tay. Chân bạn thì run đến tối.",
          fell: "Bạn rơi trúng một cành cây, mấy đệ tử rơi trúng bạn. Trang giấy bay mất, được cái ai cũng học được cách ngã.",
        },
      },
      net: {
        label: "Chặt tre đan lưới vớt",
        outcomes: {
          caught: "Trang giấy lượn ba vòng rồi nằm gọn trong lưới. Đan vội mà khéo, có đệ tử xin giữ cái lưới làm kỷ niệm.",
          torn: "Lưới vớt được trang giấy, tiếc là rách làm tư. Ghép lại chỉ đọc được một câu, nhưng là câu hay.",
        },
      },
      let_go: {
        label: "Đứng nhìn nó bay",
        outcomes: { wind: "Trang giấy chao xuống theo một đường rất lạ. Bạn nhìn mãi, rồi bắt chước đúng đường ấy bằng tay không." },
      },
    },
  },
  e_tea: {
    title: "Chén trà thứ tư",
    story: "Trong quán chỉ có ba người, chủ quán lại rót bốn chén. Thấy bạn bước vào, ông ta không ngạc nhiên: “Nguội mất rồi, khách tới hơi chậm.”",
    choices: {
      drink: {
        label: "Ngồi xuống, uống",
        outcomes: {
          warm: "Trà đắng rồi ngọt. Khí trong người chạy êm như nước xuôi. Uống xong quay ra, quán chỉ còn ba chén trên bàn.",
          sleepy: "Bạn ngủ một giấc tới chiều. Tỉnh dậy túi tiền không mất mà còn dày thêm, kèm mẩu giấy: “Ngáy to quá, khách khác tưởng có cọp.”",
        },
      },
      ask: {
        label: "Hỏi sao biết ta tới",
        outcomes: { story: "“Ngày nào tôi cũng rót bốn chén,” ông cười, “hôm nào trúng thì hôm ấy thành cao nhân.” Ông chia cho bạn một phần tiền cược với hai vị khách kia." },
      },
      swap: {
        label: "Lén đổi sang chén khác",
        outcomes: {
          clever: "Chủ quán uống chén của bạn, gật đầu: “Cẩn thận là tốt.” Rồi ông dạy bạn ba cách nhận ra chén trà có vấn đề.",
          caught: "Cả quán nhìn bạn. Hóa ra chén bạn đổi là của một cụ bà, và cụ không vui.",
        },
      },
    },
  },
  e_loser: {
    title: "Kiếm khách xin thua",
    story: "Một kiếm khách lừng danh chặn đường, hạ giọng: “Ta đánh thắng ba mươi năm rồi, mệt lắm. Nhờ ngươi thắng ta một trận, ngay trước chợ, cho ta được nghỉ hưu.”",
    choices: {
      act: {
        label: "Diễn cho ra trò",
        outcomes: {
          applause: "Ông ngã đẹp đến mức cả chợ vỗ tay. Người thắng cược thưởng cho bạn một túi bạc, còn ông thì huýt sáo đi mua cần câu.",
          exposed: "Ông ngã trước khi kiếm bạn kịp vung. Cả chợ cười ồ. Ông nháy mắt: “Hỏng cũng được, giờ chẳng ai thách ta nữa.”",
        },
      },
      real: {
        label: "Xin được đánh thật",
        outcomes: {
          win: "Chiêu thứ bảy mươi, ông thua thật. Ông nhìn thanh kiếm gãy, mắt sáng như trai trẻ: “Đấy, thế mới đáng nghỉ.”",
          bruised: "Ông quên mất là mình đang muốn thua. Bạn và mấy đệ tử bầm tím cả người, bù lại học được khối thứ.",
        },
      },
      retire: {
        label: "Rủ ông về trồng rau",
        outcomes: { garden: "Ông theo bạn về sơn môn, mở một vườn rau sau Linh Điền. Sâu bọ ở đó sợ ông hơn sợ thuốc." },
      },
    },
  },
  e_well: {
    title: "Giếng biết nói",
    story: "Từ cái giếng cạn bên đường vọng lên một giọng trầm: “Hỡi kẻ qua đường, ta là linh thần của giếng…” Giọng ấy chợt hắt hơi.",
    choices: {
      rope: {
        label: "Thả dây xuống",
        outcomes: {
          scholar: "Kéo lên là một thầy đồ ướt như chuột. Thầy ngượng, trả ơn bằng chút lộ phí và một bài giảng khá dài về chữ nghĩa.",
          thief: "Kéo lên là một tên trộm đang trốn nợ. Hắn không có gì để trả, nên dạy bạn cách mở mười hai loại khóa.",
        },
      },
      stone: {
        label: "Ném đá dò xem sâu cạn",
        outcomes: {
          ouch: "“Ái!” Một túi bạc bay lên kèm lời van: “Cầm lấy, đừng ném nữa!” Bạn thấy hơi áy náy, nhưng tay đã cầm túi bạc.",
          frog: "Tõm. Một con ếch nhảy ra nhìn bạn đầy trách móc. Giọng nói im bặt. Đệ tử bàn tán suốt đường về xem con ếch ấy là ai.",
        },
      },
      question: {
        label: "Hỏi thần một câu khó",
        outcomes: { riddle: "Bạn hỏi vì sao kiếm phải có vỏ. Dưới giếng nghĩ rất lâu rồi đáp: “Để người cầm còn kịp đổi ý.” Câu trả lời hay đến nỗi bạn quên cả thả dây." },
      },
    },
  },
  e_portrait: {
    title: "Bức họa truy nã",
    story: "Trên tường chợ dán hình truy nã của bạn. Tiền thưởng khá cao, nhưng mũi thì vẽ như củ gừng. Gã họa sĩ vẫn còn đứng đó, tay cầm bút, mặt tái đi.",
    choices: {
      pay_painter: {
        label: "Trả tiền vẽ lại cho tử tế",
        outcomes: { handsome: "Bức mới khôi ngô tới mức chẳng ai nhận ra bạn. Người qua đường còn bảo trông hiền thế này chắc bị oan." },
      },
      tear: {
        label: "Xé hết hình trong chợ",
        outcomes: {
          quiet: "Một đêm, bốn mươi hai bức. Sáng ra chợ trống trơn, dân chúng bắt đầu quên mặt bạn.",
          seen: "Xé tới bức thứ chín thì bị bắt gặp. Hôm sau có hình mới, vẽ bạn đang xé hình.",
        },
      },
      sign: {
        label: "Ký tên lên đó",
        outcomes: { famous: "Bạn ký rồng bay phượng múa. Trẻ con trong chợ chép lại khắp nơi, tiếng dữ của bạn đi xa hơn cả ngựa trạm." },
      },
    },
  },
  e_hunter: {
    title: "Kẻ săn tiền thưởng",
    story: "Một người đàn bà đội nón lá ngồi chờ bạn giữa đường, trên đùi đặt thanh đao và bức hình truy nã. Cô nhìn hình, nhìn bạn, rồi thở dài: “Đắt thế này mà sao lại gầy vậy?”",
    choices: {
      feast: {
        label: "Mời một bữa cơm",
        outcomes: {
          drunk: "Hết ba mâm, cô tuyên bố người đãi cơm ngon thế này không thể là kẻ ác, rồi đi đính chính giúp bạn khắp ba làng.",
          sober: "Cô ăn sạch, cảm ơn, rồi mới rút đao. Mấy đệ tử bị thương, nhưng cô bỏ đi giữa chừng vì “no quá, đánh không đẹp”.",
        },
      },
      bribe: {
        label: "Mua lại chính mình",
        outcomes: { deal: "Cô đếm tiền, xé bức hình, rồi báo lên huyện rằng người này đã chết vì nghẹn bánh. Nghe không oai lắm, nhưng yên thân." },
      },
      ambush: {
        label: "Ra hiệu cho đệ tử bao vây",
        outcomes: {
          win: "Cô nhìn quanh, đếm số người rồi buông túi tiền xuống đất mà đi. Bạn được thêm bạc, và thêm một dòng trên tờ truy nã.",
          trap: "Hóa ra cô cũng mang người theo. Hai bên đánh nhau giữa đường tới khi một xe phân đi qua và ai cũng phải tránh.",
        },
      },
    },
  },
  e_incense: {
    title: "Nén nhang còn nợ",
    story: "Ngôi miếu nhỏ không có người giữ, chỉ có một bà cụ quét lá. Bà không ngẩng lên: “Có những chuyện ban đêm nhớ lại mới thấy nặng. Vào đây ngồi một lát không mất tiền đâu.”",
    choices: {
      donate: {
        label: "Góp tiền sửa mái miếu",
        outcomes: { peace: "Bà cụ viết tên bạn lên kèo gỗ, nét chữ nhỏ thôi. Đêm ấy bạn ngủ ngon, lâu lắm rồi mới lại ngủ ngon." },
      },
      sweep: {
        label: "Cầm chổi quét cùng bà",
        outcomes: { calm: "Lá cứ rụng, chổi cứ đưa. Tới lúc sân sạch thì bạn cũng quên mất mình vào đây để làm gì." },
      },
      box: {
        label: "Nhìn sang hòm công đức",
        outcomes: {
          coins: "Hòm nặng hơn bạn tưởng. Bà cụ vẫn quét, chỉ nói: “Nặng thì nghỉ tay, đường xuống còn dài.”",
          empty: "Trong hòm chỉ có một mẩu giấy: “Người trước cũng lấy rồi.” Tiếng xấu thì bạn vẫn mang đủ.",
        },
      },
    },
  },
  e_festival: {
    title: "Khách quý hội làng",
    story: "Làng bên mở hội, cụ tiên chỉ ra tận đầu ngõ đón: “Người tử tế thì phải ngồi chiếu trên. Nhưng trước khi ngồi, mời chưởng môn vui một trò.”",
    choices: {
      swing: {
        label: "Lên đánh đu",
        outcomes: {
          sky: "Cây đu bay ngang ngọn tre. Từ trên ấy bạn nhìn thấy cả con đường mình đã đi, và bỗng hiểu một chiêu nghĩ mãi không ra.",
          splash: "Dây tuột, bạn bay thẳng xuống ao đình. Cả làng cười, cả ao cá cũng giật mình. Người ta tặng quà để tạ lỗi với bạn.",
        },
      },
      cook: {
        label: "Thi thổi cơm",
        outcomes: {
          first: "Cơm vừa chín tới, hạt nào ra hạt ấy. Giải nhất là gạo và bạc, còn giải danh dự là được ba bà cụ hỏi đã có gia đình chưa.",
          burnt: "Cháy một nửa, sống một nửa. Các cụ chấm rằng như thế là âm dương cân bằng. Bạn ngẫm lại, thấy cũng có lý.",
        },
      },
      drum: {
        label: "Xin đánh một hồi trống",
        outcomes: { recruits: "Tiếng trống rền tới tận bến sông. Trai làng kéo tới hỏi sơn môn ở đâu, còn gánh giúp gỗ với sắt lên tận nơi." },
      },
    },
  },
  e_scholar: {
    title: "Thư sinh xin nhập môn",
    story: "Một thư sinh gầy như cây bút quỳ trước cổng từ sáng: “Tiểu sinh thi trượt bảy lần, nay quyết theo nghiệp võ.” Bên cạnh anh ta là ba hòm sách và một cái gối.",
    choices: {
      accept: {
        label: "Nhận, giao sổ sách",
        outcomes: {
          ledger: "Ba ngày sau anh ta tìm ra hai khoản nợ người khác quên trả cho sơn môn. Múa côn vẫn tự đánh vào đầu, nhưng không ai dám chê.",
          poem: "Anh ta viết lại bài tập quyền thành thơ lục bát. Đệ tử vừa đọc vừa múa, tiến bộ trông thấy.",
        },
      },
      test: {
        label: "Bảo gánh hai thùng nước",
        outcomes: {
          stubborn: "Anh ta gánh từ trưa tới tối, đổ hết một nửa, rồi quay lại gánh nửa kia. Đệ tử cũ nhìn mà tự giác tập thêm.",
          faint: "Anh ta ngất ở bậc thứ tư. Trong sơn môn có tiếng xì xào rằng chưởng môn hơi nặng tay.",
        },
      },
      send_home: {
        label: "Cho tiền về thi lần nữa",
        outcomes: { letter: "Một tháng sau có thư: anh ta đỗ rồi, và vừa nói giúp để chuyến gỗ của bạn được qua cửa quan trước." },
      },
    },
  },
  e_map: {
    title: "Người bán bản đồ kho báu",
    story: "Một lái buôn kéo bạn vào góc chợ, mở hé vạt áo: “Bản đồ kho báu, còn đúng một tờ.” Bạn đếm được trong áo ông ta chừng hai mươi tờ.",
    choices: {
      buy: {
        label: "Mua một tờ",
        outcomes: {
          chest: "Đào đúng chỗ đánh dấu, trúng một chiếc rương thật. Lái buôn nghe tin thì khóc, vì ông ta vẽ bừa.",
          turnips: "Dưới dấu chéo là một luống củ cải đang tới lứa. Không có vàng, nhưng đủ ăn cả tuần.",
          page: "Dưới dấu chéo là một ống trúc, trong ống có một mảnh tàn quyển và dòng chữ: “Cho người chịu khó đào.”",
        },
      },
      haggle: {
        label: "Mua nửa tờ, nửa giá",
        outcomes: {
          half: "Nửa tờ dẫn tới nửa kho: gỗ và sắt của một xưởng bỏ hoang. Bạn thấy thế là lời.",
          wrong: "Nửa bạn mua là nửa vẽ mây. Mây vẽ rất đẹp, nhìn lâu cũng ngộ ra chút gì đó.",
        },
      },
      expose: {
        label: "Chỉ vào tờ bản đồ: “Núi nhà ta mà?”",
        outcomes: { blush: "Ông ta nhìn bản đồ, nhìn bạn, rồi lặng lẽ cuốn hết hai mươi tờ. Người quanh chợ cảm ơn bạn bằng mấy câu chuyện hay hơn kho báu." },
      },
    },
  },
  e_ferry: {
    title: "Chuyến đò đêm",
    story: "Người lái đò không lấy tiền. “Qua sông phải trả một câu chuyện thật về mình. Nói dối thì đò tự nặng.” Giữa sông nước chảy rất êm.",
    choices: {
      tell_truth: {
        label: "Kể một chuyện mình còn ân hận",
        outcomes: { free: "Bạn kể xong thì đò đã cập bến từ lâu. Người lái đò chỉ nói: “Nhẹ thật.” Lúc bước lên bờ, bạn cũng thấy thế." },
      },
      boast: {
        label: "Kể chuyện một mình đánh trăm người",
        outcomes: {
          laugh: "Người lái đò cười đến buông chèo. “Trăm người? Lần trước khách kia kể có chín mươi.” Ông thưởng cho bạn vì kể hay hơn.",
          overboard: "Chiếc đò nghiêng thật. Bạn và mấy đệ tử bơi nốt nửa sông, vừa bơi vừa bớt dần con số một trăm.",
        },
      },
      steal_boat: {
        label: "Chờ ông ngủ rồi lấy luôn đò",
        outcomes: { fish: "Dưới sạp đò có cả giỏ cá và mớ gỗ tốt. Trên bờ, người lái đò ngồi dậy vẫy tay, như thể đã quen với chuyện này." },
      },
    },
  },
  e_sword: {
    title: "Thanh kiếm không ai lấy",
    story: "Góc lò rèn treo một thanh kiếm phủ bụi. Chủ lò bảo nó kén chủ: ai cầm cũng kêu. Bạn vừa lại gần, nó rung lên một tiếng rất khẽ.",
    choices: {
      buy: {
        label: "Đổi sắt lấy kiếm",
        outcomes: {
          sings: "Trên đường về, kiếm ngân theo nhịp chân. Hiệp khách trong sơn môn nghe thấy đều bước ra, mỗi người hiểu một điều khác nhau.",
          rust: "Về tới nhà thì lưỡi kiếm rụng khỏi chuôi. Bạn nấu lại được ít sắt, và hiểu vì sao nó kêu.",
        },
      },
      temper: {
        label: "Xin rèn lại ngay tại lò",
        outcomes: {
          sparks: "Cả buổi chiều hoa lửa bay như hội. Chủ lò cho bạn phần sắt thừa và lời khen: “Búa nghe lời ngươi đấy.”",
          burn: "Than bắn tung, mấy đệ tử phồng cả tay. Chủ lò bảo ai học nghề này cũng bắt đầu như thế.",
        },
      },
      listen: {
        label: "Áp tai vào lưỡi kiếm",
        outcomes: { name: "Bạn nghe ra một cái tên. Không phải tên bạn. Bạn nói lại cho chủ lò, ông im lặng rất lâu rồi cất thanh kiếm đi chờ đúng người." },
      },
    },
  },
  e_ink: {
    title: "Vết mực trên tay áo",
    story: "Ông khách ngồi bàn bên có hai ống tay áo đen vì mực. Ông hỏi mượn quyển võ phổ của bạn, đúng một đêm. “Ta chép nhanh lắm,” ông nói, và cười như thể đã quen bạn từ lâu.",
    choices: {
      lend: {
        label: "Cho mượn",
        outcomes: {
          returned: "Sáng ra quyển sách nằm trước cửa, kẹp thêm một trang không phải của bạn. Cuối trang có một dấu chấm thừa.",
          late: "Ba hôm sau sách mới về, kèm lời xin lỗi và những dòng chú bên lề hay hơn cả chính văn.",
        },
      },
      follow: {
        label: "Lặng lẽ đi theo",
        outcomes: {
          lost: "Bạn mất dấu ở một con hẻm cụt. Trên tường có chữ mực còn ướt: “Đi sau phải nhẹ chân hơn.” Ông để lại chút quà cho buổi tập.",
          ink: "Ông đi qua một cây cầu, rắc giấy xuống sông như người ta cho cá ăn. Bạn vớt được một mảnh.",
        },
      },
      grab: {
        label: "Túm lấy tay áo ông",
        outcomes: {
          sleeve: "Trong tay bạn chỉ còn ống tay áo, bên trong may đầy túi, túi nào cũng có tiền lẻ. Cả quán nhìn bạn như nhìn một tên cướp.",
          dodge: "Ông lùi đúng nửa bước, bạn và mấy đệ tử chồng lên nhau dưới gầm bàn. Ông trả luôn tiền trà cho cả quán rồi đi.",
        },
      },
    },
  },
  e_ghost: {
    title: "Đèn lồng trắng trên đèo",
    story: "Nửa đêm, ba chiếc đèn lồng trắng lơ lửng giữa đèo, không thấy ai cầm. Có tiếng khóc hu hu, thỉnh thoảng lẫn một tiếng khịt mũi.",
    choices: {
      bow: {
        label: "Cúi chào, xin đi nhờ",
        outcomes: { giggle: "Tiếng khóc ngừng lại, rồi có đứa phì cười. Lũ trẻ trên cây tụt xuống dẫn đường: chúng giả ma để cướp không dám qua làng." },
      },
      chase: {
        label: "Đuổi theo mấy chiếc đèn",
        outcomes: {
          kids: "Đuổi một hồi thì tóm được ba đứa trẻ và một con dê. Chúng nộp đồng quà tấm bánh để bạn đừng mách mẹ. Bạn hứa.",
          ditch: "Đèn bay qua mương, bạn thì không. Mấy đệ tử trẹo chân, từ trên cây rơi xuống một tràng cười.",
        },
      },
      join: {
        label: "Khoác vải trắng, khóc cùng",
        outcomes: { scare: "Bạn khóc hay quá, một toán lái buôn bỏ cả hàng mà chạy. Lũ trẻ chia phần cho bạn, và mời đêm mai lại tới." },
      },
    },
  },
  e_medicine: {
    title: "Bát thuốc của bà lang",
    story: "Bà lang chặn bạn lại, bắt há miệng, lắc đầu, rồi đưa một bát thuốc đen như mực: “Uống đi. Không bệnh thì càng phải uống.”",
    choices: {
      gulp: {
        label: "Uống một hơi",
        outcomes: {
          strong: "Đắng tới mức bạn nhìn thấy tổ tiên. Nhưng tới chiều, người nhẹ như vừa trút được cái áo bông.",
          numb: "Lưỡi bạn tê cứng, cả ngày chỉ nói được mỗi chữ “ừ”. Đệ tử khen hôm nay chưởng môn thật sâu sắc.",
        },
      },
      herbs: {
        label: "Nấu cơm cho bà, xin học thuốc",
        outcomes: { basket: "Bà ăn ba bát, chê nhạt, rồi dúi cho bạn hai viên đan nặn sẵn: “Cho đứa nào chịu khó ấy.”" },
      },
      pour: {
        label: "Lén đổ cho con trâu bên đường",
        outcomes: { buffalo: "Con trâu cày một mạch hết ba thửa ruộng. Chủ ruộng mừng quá chia thóc cho bạn. Bà lang thì đứng nhìn, không nói gì." },
      },
    },
  },
};
