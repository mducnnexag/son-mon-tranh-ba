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

  // ───────── Người quen trên giang hồ ─────────

  e_twins: {
    title: "Hai người một khuôn mặt",
    story: "Ngã ba có hai người giống nhau như đúc, một người đứng yên, một người đi vòng quanh người kia. Hai anh em song sinh họ Đường cùng hỏi bạn một câu: “Tới trước là giỏi, hay trúng trước là giỏi?”",
    choices: {
      hit: {
        label: "Trúng trước là giỏi",
        outcomes: { bow: "Đường Cô Hồng gật đầu, sửa lại cho bạn cách cầm cung. Đường Song Phi giận dỗi bỏ đi trước, và vì thế hôm ấy vẫn tới trước." },
      },
      first: {
        label: "Tới trước là giỏi",
        outcomes: { shortcut: "Đường Song Phi chỉ cho bạn một lối tắt rồi biến mất giữa câu chào. Lối ấy ngắn thật, chỉ hơi nhiều vách đá." },
      },
      swap: {
        label: "Thử đổi việc cho nhau một hôm",
        outcomes: {
          learned: "Cô Hồng chạy, Song Phi ngắm. Chiều về hai người im lặng rất lâu, rồi mỗi người bứt nửa chiếc khuy áo, ghép lại đưa bạn làm tin.",
          stray: "Song Phi ngắm đúng ba nhịp thở thì chán, buông đại một mũi. Mũi tên bay qua nón của cả đoàn, và cả đoàn nằm rạp tới tối.",
        },
      },
    },
  },
  e_letter: {
    title: "Lá thư gói cánh hoa",
    story: "Thuyền của Tống Hành Chu buộc ở bến từ sáng mà chưa đi. Anh nhờ bạn cầm sang bờ bên kia một lá thư cho Liễu Như Sương. “Tại hôm nay nước ngược,” anh nói. Nước đang xuôi.",
    choices: {
      deliver: {
        label: "Cầm thư sang giao",
        outcomes: { smile: "Liễu Như Sương đọc xong, hỏi có đúng là nước đang ngược không. Nghe bạn đáp, cô cười, gửi về một cành hoa và chút quà cho người đưa thư." },
      },
      peek: {
        label: "Mở ra xem trước",
        outcomes: {
          petal: "Trong thư chỉ có một cánh hoa khô và hai chữ: “Còn nợ.” Bạn dán lại thật khéo, và hiểu ra thư hay không cần dài.",
          stuck: "Cánh hoa bay ra dính vào mũi bạn, gỡ thế nào cũng không rơi. Ai gặp trên đường cũng biết bạn vừa làm gì.",
        },
      },
      push: {
        label: "Tháo dây, đẩy thuyền ra sông",
        outcomes: {
          across: "Thuyền trôi thẳng sang bờ bên kia, vì nước đúng là đang xuôi. Tối ấy có người mang tới cho bạn một đôi đũa khắc hoa, nhắn rằng hôm cưới nhớ cầm theo.",
          adrift: "Anh quên mang mái chèo. Thuyền trôi qua bến Nga Mi, qua luôn cả chợ huyện, và đệ tử của bạn phải lội theo mà vớt.",
        },
      },
    },
  },
  e_bridge: {
    title: "Cây cầu một người đi",
    story: "Hai đoàn người đứng ở hai đầu cầu từ sáng. Bên này Loan Ngọc Dao nhường cho bên kia qua trước. Bên kia Dạ Vô Nguyệt cũng nhường. Xe hàng ùn dài ba dặm, và không ai dám hỏi hai người quen nhau từ bao giờ.",
    choices: {
      her: {
        label: "Mời Loan Ngọc Dao qua trước",
        outcomes: { pause: "Tới giữa cầu nàng bước chậm lại một nhịp, rồi đi tiếp. Dân chờ cầu mừng rỡ chia quà cho bạn. Bên kia sông, trời tối sớm hơn thường lệ." },
      },
      him: {
        label: "Mời Dạ Vô Nguyệt qua trước",
        outcomes: { flower: "Ngài đi ngang, để lại trên lan can một bông hoa còn sương và một túi bạc cho bạn. Thiên hạ thì chỉ kể rằng bạn bắt tay với Minh Giáo." },
      },
      plank: {
        label: "Bắc thêm một cây cầu",
        outcomes: {
          both: "Hai đoàn qua sông cùng lúc, mỗi bên một cầu, không ai nhìn sang, mà tới giữa dòng thì cùng bước chậm. Hôm sau có hai sứ giả tới, mang hai món quà giống hệt nhau.",
          polite: "Cầu mới đẹp quá, hai bên lại nhường nhau thêm nửa ngày nữa. Bạn ngồi xem và hiểu ra: có những thế giằng co không ai muốn thắng.",
        },
      },
    },
  },
  e_porridge: {
    title: "Bát cháo của vợ cũ",
    story: "Tiêu Bất Y ngồi nấp sau gốc cây, cách hàng cháo của Hoa Tam Nương đúng hai mươi bước. “Vợ cũ ta bán cho cả thiên hạ, trừ ta.” Ông dúi cho bạn ba đồng. “Mua hộ một bát. Đừng bảo là cho ai.”",
    choices: {
      honest: {
        label: "Nói thật là mua cho ông ấy",
        outcomes: {
          scold: "Hoa Tam Nương mắng vọng qua vai bạn tròn một nén nhang, rồi múc đầy bát, thêm hai quả trứng. “Bảo là cháo thừa. Không thì ông ấy lại tưởng.”",
          scarf: "Bà im lặng, bọc bát cháo bằng tấm khăn cũ. Tiêu Bất Y nhìn tấm khăn, tỉnh rượu hẳn, tháo miếng ngọc bên hông đưa cho bạn.",
        },
      },
      lie: {
        label: "Bảo là mua cho mình",
        outcomes: { spicy: "Bà múc cho bạn bát cay nhất nồi, rồi đứng xem bạn ăn hết. Sau gốc cây có người cười tới đánh đổ cả rượu." },
      },
      drag: {
        label: "Trả nợ cũ, lôi ông ra ngồi bàn",
        outcomes: {
          dishes: "Hai người cãi nhau từ nồi cháo ngược về chuyện hai mươi năm trước, cãi xong thì cùng rửa bát. Anh em Cái Bang dúi cho bạn một tấm thẻ tre: có việc cứ gọi.",
          flee: "Vừa thấy cây gậy trúc, ông say lại ngay tức khắc rồi biến mất. Bạn ở lại đền cái bàn gãy, được bà dạy cho ba thế gậy.",
        },
      },
    },
  },
  e_empty_chair: {
    title: "Chiếc ghế trống",
    story: "Thẩm Trường Phong hẹn đấu với Đường Vô Ảnh ở tửu lâu, đợi đã ba canh giờ. Ghế đối diện vẫn trống, chỉ có chén trà trước ghế là cứ vơi dần. Ông quay sang bạn: “Ngươi có thấy ai ngồi đó không?”",
    choices: {
      tea: {
        label: "Chỉ vào chén trà",
        outcomes: { refill: "Thẩm Trường Phong bật cười, rót đầy chén ấy. “Vậy là đã tới, và đã ngồi nghe ta nói xấu suốt ba canh giờ.” Ông dạy bạn cách nhìn bằng tai." },
      },
      nobody: {
        label: "Bảo là không thấy ai",
        outcomes: { thanks: "Ông thở dài ra về. Chiếc ghế trống nói khẽ: “Cảm ơn.” Lúc đứng dậy, bạn thấy trong túi có thêm một thứ không phải của mình." },
      },
      sit: {
        label: "Kéo ghế ngồi thử",
        outcomes: {
          warm: "Ghế còn ấm mà không có ai. Trên bàn có hàng chữ viết bằng nước trà: “Hẹn năm sau.” Thẩm Trường Phong đãi bạn uống nốt cả ấm.",
          taken: "Ghế không trống. Hai vị cao thủ nhìn bạn, rồi lần đầu tiên trong đời đồng ý với nhau: đánh người này trước đã.",
        },
      },
    },
  },
  e_rice_carts: {
    title: "Ba đao trước xe gạo",
    story: "Đồ Tam Đao chặn mười xe gạo giữa đường. Đứng chắn chỉ có Hà Bán Thành, tay cầm mỗi cái muôi. “Năm xưa nhà ngươi phát cho ta bát cháo nguội,” Đồ Tam Đao nói. “Nay ta tới đòi bát nóng.”",
    choices: {
      stand: {
        label: "Ra đứng cạnh Hà Bán Thành",
        outcomes: {
          ladle: "Đồ Tam Đao đếm người bên bạn, đếm lại đao của mình, rồi chỉ xin đúng một bát cháo nóng. Hà Bán Thành tặng bạn cái muôi: cả vùng này thấy nó là mở cửa.",
          spill: "Đánh nhau một trận ra trò, gạo đổ trắng đường. Dân quanh đó chạy ra, vừa nhặt gạo vừa băng bó cho người của bạn.",
        },
      },
      ransom: {
        label: "Bỏ tiền chuộc đoàn xe",
        outcomes: { ledger: "Đồ Tam Đao cắn thử từng đồng rồi cho xe đi. Hà Bán Thành ghi tên bạn vào sổ, chia cho bạn một xe, vì ghi thế thì sổ mới cân." },
      },
      share: {
        label: "Bàn với Đồ Tam Đao chia đôi",
        outcomes: { halves: "Mỗi bên năm xe. Hà Bán Thành không mắng, chỉ đưa bạn cái muôi: “Nhà đông người thì cần thứ này hơn ta.” Cái muôi nặng tay lạ thường." },
      },
    },
  },
  e_maze: {
    title: "Tám lối vào, một mâm cơm",
    story: "Giữa đường mọc lên một trận đá. Ngồi trong là Mặc Diễn, mải vẽ máy tới quên đói. Đứng ngoài là học trò ông, Cơ Thanh Ly, tay bưng mâm cơm: “Thầy chưa ăn thì thầy chưa ra.” Cả hai cùng nhìn sang bạn.",
    choices: {
      carry: {
        label: "Bưng cơm vào trận",
        outcomes: {
          found: "Bạn rẽ bừa bốn lần mà tới đúng chỗ. Mặc Diễn ăn ba bát, vẽ tặng bạn một kiểu đòn bẩy ngay trên tờ giấy gói cơm.",
          lost: "Bạn vòng lại chỗ cũ sáu lần, mâm cơm vơi dần vì bạn đói. Cơ Thanh Ly ghi chép rất kỹ: chưa ai từng lạc kiểu này.",
        },
      },
      draw: {
        label: "Vẽ thêm cái bàn ăn vào bản vẽ",
        outcomes: {
          supper: "Mặc Diễn nhìn cỗ máy phá thành tự dưng có chỗ đặt mâm, nghĩ một lúc, rồi đứng dậy đi ăn thật. Hai thầy trò gửi bạn một bánh răng đồng làm tin.",
          legs: "Ông khen ý hay, chê chân bàn yếu, rồi ngồi vẽ lại chân bàn tới nửa đêm. Cơm nguội ngắt, còn bạn thì giờ rất rành về chân bàn.",
        },
      },
      dismantle: {
        label: "Dỡ bớt một tảng đá",
        outcomes: { collapse: "Bạn dỡ đúng tảng giữ nhịp, cả trận đổ rầm rầm. Mặc Diễn mừng rỡ chia cho bạn gỗ sắt thừa. Cơ Thanh Ly không nói gì, chỉ nhìn bạn rất lâu." },
      },
    },
  },
  e_seven_dishes: {
    title: "Bữa cơm nhà họ Đường",
    story: "Ôn Nhược Lan giữ bạn lại ăn cơm. Bảy món thơm lừng, bà dặn có một món chớ đụng tới, rồi ngẩn ra vì quên mất là món nào. Từ chiếc ghế trông như bỏ trống, Đường Vô Ảnh khẽ cười.",
    choices: {
      rice: {
        label: "Chỉ ăn cơm trắng",
        outcomes: { plain: "Ôn Nhược Lan khen bạn dễ nuôi, xới tới bát thứ tư. Ra khỏi cổng bạn mới nghe bà reo lên: “Nhớ rồi, không phải món nào cả, là cái nồi cơm!”" },
      },
      follow: {
        label: "Đợi ông chủ gắp món nào trước",
        outcomes: {
          leaf: "Một đôi đũa tự bay lên gắp miếng cá. Bạn gắp theo, ngon tới mức xin thêm cơm. Lúc dọn mâm, cạnh bát bạn có một chiếc lá trúc bằng bạc.",
          teased: "Đôi đũa gắp đủ bảy món, lần nào cũng dừng ngay trước miệng. Bạn chờ tới lúc dọn mâm, và hiểu thế nào là mai phục.",
        },
      },
      taste: {
        label: "Nếm mỗi món một miếng",
        outcomes: {
          immune: "Bạn nếm đủ bảy món mà vẫn ngồi thẳng. Ôn Nhược Lan mừng quá, lấy sổ ra hỏi từng món vị gì, rồi tặng bạn ba viên đan.",
          asleep: "Món thứ năm ngon lạ, sau đó bạn ngủ một ngày. Mấy đệ tử ăn vụng phần thừa thì ngủ hai ngày.",
        },
      },
    },
  },
  e_gate: {
    title: "Cái cổng nửa sắt nửa gỗ",
    story: "Lão Thiết và Lỗ Đại Chùy nhận chung một cái cổng làng. Một người bảo cổng phải bằng sắt, một người bảo phải bằng gỗ, và cả hai toàn nói chuyện bằng búa. Làng mất ngủ ba đêm rồi.",
    choices: {
      iron: {
        label: "Góp sắt cho Lão Thiết",
        outcomes: { clang: "Cổng sắt dựng xong, đóng một cái là cả làng giật mình. Lão Thiết chia lại cho bạn mớ quặng tốt ông vẫn giấu dưới gầm giường." },
      },
      wood: {
        label: "Góp gỗ cho Lỗ Đại Chùy",
        outcomes: { sturdy: "Cổng gỗ chắc tới mức nhà bên cạnh xin dựa nhờ. Lỗ Đại Chùy vác cho bạn cả đống gỗ thừa, tiện tay sửa luôn cái xe." },
      },
      both: {
        label: "Bảo mỗi ông làm một cánh",
        outcomes: {
          nail: "Một cánh sắt, một cánh gỗ, khép lại khít như đúc. Hai ông già ngồi chê nhau tới tối, rồi cùng khắc tên lên một cái đinh tặng bạn.",
          crooked: "Hai cánh lệch nhau đúng một gang. Hai ông bảo chỗ ấy chừa cho mèo đi, và cả làng gật đầu để được ngủ.",
        },
      },
    },
  },
  e_wooden_bird: {
    title: "Con chim gỗ lạc đường",
    story: "Một con chim gỗ rơi trúng vai bạn, cánh gãy, chân buộc mẩu giấy: “Xe tiến một.” Nghe nói Huyền Vi Chân Nhân và Mặc Diễn đánh một ván cờ đã mười năm, cách nhau nghìn dặm, mỗi nước một con chim.",
    choices: {
      mend: {
        label: "Chắp cánh rồi thả cho nó bay",
        outcomes: {
          flew: "Nó bay hơi nghiêng nhưng đúng hướng. Ít lâu sau có hai con chim cùng đậu xuống sân bạn, mỗi con mang nửa lời cảm ơn và một nửa miếng ngọc.",
          stayed: "Nó bay một vòng rồi đậu lại vai bạn, không chịu đi nữa. Mặc Diễn nhắn: “Thế thì nuôi giúp ta. Nó biết đưa đồ cho thợ đấy.”",
        },
      },
      change: {
        label: "Sửa thành một nước hay hơn",
        outcomes: {
          genius: "Nửa tháng sau có thư từ Võ Đang: “Nước này không phải của lão Mặc. Mời người đi hộ tới uống trà.” Bạn uống trà, và thua mười ván liền.",
          scandal: "Bạn nhớ nhầm luật, cho xe đi chéo. Hai vị cao nhân viết thư cãi nhau suốt mùa, rồi cùng nhau tìm ra thủ phạm.",
        },
      },
      open: {
        label: "Tháo ra xem bên trong",
        outcomes: { gears: "Bên trong có bốn mươi bánh răng và một hạt lạc. Bạn lắp lại thì thừa ba bánh răng. Hạt lạc thì thiếu, nhưng chuyện đó chỉ bạn biết." },
      },
    },
  },
  e_sleeper: {
    title: "Người ngủ giữa hai đạo quân",
    story: "Hai đạo quân dàn hàng từ trưa mà chưa đánh được, vì Lạc Vân Tử đang ngủ ngay chính giữa. Không ai nỡ gọi, cũng không ai dám bước qua. Hai vị tướng cùng vẫy tay nhờ bạn.",
    choices: {
      wake: {
        label: "Lay ông dậy",
        outcomes: {
          lunch: "Ông mở một mắt, hỏi đã tới giờ cơm chưa, rồi dắt cả hai đạo quân đi ăn. Ăn xong không ai nhớ ra mình định đánh nhau vì chuyện gì.",
          ditch: "Vừa chạm vào vai ông thì bạn thấy mình nằm dưới mương. Mấy đệ tử chạy tới đỡ bạn cũng nằm dưới mương nốt.",
        },
      },
      carry: {
        label: "Khiêng ông sang bên đường",
        outcomes: { rolled: "Mười người khiêng không nổi, một đứa bé đẩy nhẹ thì ông lăn đi. Bạn nghĩ về chuyện ấy suốt đường về." },
      },
      nap: {
        label: "Nằm xuống ngủ cạnh ông",
        outcomes: {
          peace: "Một lúc sau, cả hai đạo quân cũng nằm ngủ. Chiều tỉnh dậy, hai vị tướng bẻ đôi một mũi tên tặng bạn, bảo lâu lắm rồi mới được ngủ ngon.",
          dream: "Bạn mơ thấy mình đánh quyền với gió, và thua. Tỉnh dậy thì trời đã tối, chẳng còn ai, chỉ có một tấm áo đắp trên người.",
        },
      },
    },
  },

  // ───────── Chuyện trong nhà ─────────

  e_mushroom: {
    title: "Cây nấm đang giận",
    story: "Giữa lối mòn mọc một cây nấm to bằng cái nón. Bạch Thạch giơ tay chặn cả đoàn, bảo rằng nó đang giận. Nhất Đậu đứng bên cạnh, tay đã cầm sẵn cái nồi.",
    choices: {
      sorry: {
        label: "Xin lỗi cây nấm rồi đi vòng",
        outcomes: { patch: "Đi vòng nửa dặm thì gặp cả một vạt nấm không giận ai. Nhất Đậu gánh về hai thùng đầy, không rơi cái nào." },
      },
      cook: {
        label: "Bảo Nhất Đậu nổi lửa",
        outcomes: {
          feast: "Nồi canh ngọt hơn canh gà, ăn xong ai cũng thấy người nhẹ bẫng. Riêng Bạch Thạch ngồi ăn cơm không, và lần lượt nhìn từng người.",
          visions: "Nửa đoàn ngồi nói chuyện với gốc cây tới sáng. Gốc cây chắc có trả lời, vì ai cũng ngộ ra một ít.",
        },
      },
      ask: {
        label: "Hỏi xem nó giận chuyện gì",
        outcomes: {
          keepsake: "Bạch Thạch áp tai nghe rồi chỉ xuống rễ: có cái hũ chôn đè lên chân nó. Trong hũ là chiếc vòng gỗ của một vị khách giang hồ, đủ để nhận nhau.",
          savings: "Bạch Thạch áp tai nghe rồi chỉ xuống rễ: có hũ tiền chôn đè lên chân nó. Nhìn mặt đồng tiền thì người chôn chắc không quay lại nữa.",
        },
      },
    },
  },
  e_tiger: {
    title: "Con hổ bỏ nhà đi",
    story: "Con hổ giữ kho gạo của Giác Không bỏ đi từ đêm qua. Giác Hải bảo tại nó phải ăn chay nhiều quá. Giác Không bảo tại anh mình quét sân ồn quá. Trong kho, lũ chuột đã đi lại giữa ban ngày.",
    choices: {
      porridge: {
        label: "Đặt nồi cháo ngoài cổng mà đợi",
        outcomes: {
          home: "Canh ba nó về, ăn hết cháo, liếm sạch nồi rồi vào kho nằm như chưa có chuyện gì. Hai anh em thôi cãi nhau, quay ra xin phần cháo cháy.",
          travellers: "Hổ chưa về, nhưng có ba người khách đói bụng ghé ăn. Họ để lại một thẻ gỗ khắc tên, dặn rằng đã ăn cháo nhà này thì là người quen.",
        },
      },
      track: {
        label: "Lần theo dấu chân vào rừng",
        outcomes: {
          cubs: "Dấu chân dừng trước một cái hang có tiếng meo meo, giọng hơi trầm. Từ nay kho gạo có bốn con giữ cửa.",
          stranger: "Bạn tìm thấy một con hổ. Không phải con ấy.",
        },
      },
      cat: {
        label: "Mượn tạm một con mèo",
        outcomes: { stare: "Con mèo vào kho, nhìn quanh, rồi nằm đúng chỗ con hổ hay nằm. Sáng ra chuột dọn đi sạch. Nó chưa làm gì cả." },
      },
    },
  },
  e_hot_tea: {
    title: "Chén trà còn nóng",
    story: "Sinh nhật Hàn Bích Vân, A Linh muốn mời sư phụ một chén trà còn nóng. Khổ nỗi thứ gì vào tay cô ấy cũng nguội ngay. A Linh đã thử chín cách, và đang nhìn bạn như nhìn cách thứ mười.",
    choices: {
      stone: {
        label: "Nung hòn đá thả vào chén",
        outcomes: {
          sips: "Hòn đá giữ nóng được đúng ba ngụm. Hàn Bích Vân uống đủ ba ngụm, quay mặt đi rất lâu, rồi đưa bạn chiếc trâm phủ sương không bao giờ tan.",
          ice: "Chén nứt làm đôi, trà đông lại thành một miếng băng hình cái chén. Hàn Bích Vân bảo đó là món quà khéo nhất cô từng nhận.",
        },
      },
      ginger: {
        label: "Cho thật nhiều gừng",
        outcomes: { blush: "Trà vẫn nguội, nhưng cay tới nóng cả tai. Hàn Bích Vân ho một tiếng, và lần đầu tiên người ta thấy má cô ửng hồng." },
      },
      tell: {
        label: "Nói thẳng với Hàn Bích Vân",
        outcomes: { gloves: "Cô không nói gì, đeo hai lớp găng rồi đi tìm học trò. Chiều ấy hai người ngồi uống trà tới tối, trà nguội cũng chẳng ai để ý." },
      },
    },
  },
  e_rooftop: {
    title: "Hai bóng người trên mái",
    story: "Nửa đêm, đệ tử gác kho báo có người trèo tường: một người trèo ra, một người trèo vào, đụng nhau trên nóc. Thẩm Tiểu Lâu lấy tay áo che mặt. Hồng Yên lấy cây đàn che mặt.",
    choices: {
      cats: {
        label: "Bảo đó là hai con mèo",
        outcomes: { thanks: "Sáng ra cả sơn môn gật gù bàn chuyện mèo. Trên bàn bạn có một túi bạc kèm mẩu giấy: “Mèo đội ơn.”" },
      },
      open_gate: {
        label: "Mở cổng chính, pha trà",
        outcomes: {
          fret: "Hai người lần đầu vào bằng cổng nên đi đứng vụng hẳn. Uống xong, Hồng Yên gỡ một phím đàn đưa bạn: nhà nào mở cổng thì nàng còn quay lại.",
          silence: "Ba người ngồi uống hết ấm trà mà không ai nói câu nào. Lúc về, họ vẫn trèo tường, bảo là quen chân.",
        },
      },
      broom: {
        label: "Phạt cả hai quét sân",
        outcomes: {
          spotless: "Họ quét tới sáng mà không ai kêu mệt, sân sạch bóng như gương. Đệ tử dậy thấy sân đẹp quá nên tập hăng hơn hẳn.",
          letter: "Quét được ba nhát thì họ ngồi xuống nói chuyện. Hôm sau Thẩm Trường Phong gửi thư, hỏi thăm rất kỹ về cái sân nhà bạn.",
        },
      },
    },
  },
  e_footsteps: {
    title: "Ba mươi đôi chân",
    story: "A Phúc bắt chước thầy Mạc Thiên Lý áp tai xuống đất, rồi chạy về báo: có ba mươi người đang tới, đi chậm, một người đau chân trái, và hình như ai cũng đói.",
    choices: {
      pot: {
        label: "Nhóm bếp nấu sẵn",
        outcomes: { helpers: "Đúng ba mươi người chạy lụt, đúng một người đau chân trái. Ăn xong họ xin ở lại mấy hôm, xẻ gỗ đập đá trả bữa cơm." },
      },
      hide: {
        label: "Cho quân nấp hai bên đường",
        outcomes: {
          robbers: "Ba mươi tên cướp đang khiêng của đi giấu, một tên bị hòm rơi trúng chân. Chúng bỏ lại tất cả, kể cả một chiếc giày.",
          tears: "Bạn nhảy ra hét một tiếng, ba mươi người chạy lụt òa khóc. A Phúc không nói chuyện với bạn tới tận chiều.",
        },
      },
      ask: {
        label: "Sai A Phúc chạy ra hỏi",
        outcomes: {
          troupe: "Bạn chưa dặn xong cậu đã về tới nơi: đó là một gánh hát đang tìm chỗ diễn. Tối ấy cả sơn môn được xem hát không mất tiền.",
          cousins: "Cậu về với cái bánh trong miệng và một thẻ tre trong tay. Hóa ra là anh em Cái Bang đi ăn giỗ, đau chân vì giày mới.",
        },
      },
    },
  },
  e_crow: {
    title: "Con quạ mang hoa",
    story: "Con quạ của Hắc Nha thả vào tay bạn một bó hoa tím, gói trong khăn của Ôn Nhược Lan. Hắc Nha lùi ba bước: “Hoa này bà trồng để tặng người bà ghét. Hoặc người bà quý. Quên mất rồi.”",
    choices: {
      smell: {
        label: "Ngửi thử một cái",
        outcomes: {
          morning: "Thơm như một buổi sáng hồi bạn lên bảy. Bạn đứng đó tới trưa, nhớ lại được một chiêu sư phụ dạy mà mình tưởng đã quên.",
          yawn: "Bạn ngủ. Đệ tử tới lay bạn cũng ngủ. Người tới lay đệ tử cũng ngủ. Hắc Nha phải sai quạ bay đi xin thuốc giải.",
        },
      },
      send_back: {
        label: "Gói lại, sai quạ mang trả",
        outcomes: {
          button: "Hôm sau quạ mang tới một chiếc khuy bạc và lời nhắn: “Người biết cẩn thận thì đáng kết bạn.” Hắc Nha thở phào.",
          again: "Hôm sau quạ mang tới đúng bó hoa ấy, tươi hơn, kèm một chữ: “Ngửi.” Bạn học được thêm khá nhiều cách từ chối.",
        },
      },
      plant: {
        label: "Đem trồng ngoài cổng",
        outcomes: { purse: "Từ hôm ấy, khách không mời mà tới đều ngáp một cái rồi quay về. Có người ngáp to quá, đánh rơi cả túi tiền." },
      },
    },
  },
  e_lock: {
    title: "Cái khóa nhớ nhà",
    story: "Quỷ Tiểu Thất muốn trả lại cái khóa hắn trộm năm ngoái. Đêm nào nó cũng kêu lách cách, hắn nghe ra là nhớ nhà. Phiền một nỗi, từ hôm mất khóa, nhà ấy canh kho rất kỹ.",
    choices: {
      front: {
        label: "Dắt hắn tới gõ cửa chính",
        outcomes: {
          laugh: "Chủ nhà ôm cái khóa cười chảy nước mắt: kho có mất gì đâu, chỉ nhớ mỗi nó. Quỷ Tiểu Thất lần đầu tiên bước ra bằng cửa chính, cứ đi giật lùi.",
          dogs: "Chủ nhà thả chó trước, hỏi chuyện sau. Cái khóa thì trả được rồi, bằng cách ném qua tường.",
        },
      },
      sneak: {
        label: "Để hắn lẻn vào trả",
        outcomes: {
          habit: "Khóa thì trả rồi, nhưng tay hắn không quen về không. Bạn nhìn túi bạc trên bàn, hắn nhìn lên trần nhà.",
          parcel: "Hắn trả khóa thật, còn lau bụi giúp cả kho. Sáng ra trước cổng nhà ấy treo một gói quà, đề bốn chữ: “Gửi kẻ trộm khóa.”",
        },
      },
      keep: {
        label: "Giữ lại khóa kho nhà mình",
        outcomes: { lullaby: "Có kho để giữ, cái khóa thôi kêu. Đêm nào Quỷ Tiểu Thất cũng ra chúc nó ngủ ngon rồi mới đi ngủ." },
      },
    },
  },
  e_eighth_trap: {
    title: "Cái bẫy thứ tám",
    story: "Mặc Linh mời bạn vào phòng uống trà. Bảy cái bẫy đầu thì bạn đã thuộc. Cô bé ngồi tít cuối phòng, rót sẵn hai chén, mắt nhìn trần nhà với vẻ vô cùng ngây thơ.",
    choices: {
      crawl: {
        label: "Bò sát đất mà vào",
        outcomes: {
          chili: "Bạn tới nơi, khát khô cả cổ, uống luôn một hơi. Mặc Linh vỗ tay: bẫy thứ tám chính là chén trà. Trong trà có ớt.",
          upside: "Bẫy thứ tám nằm dưới sàn. Bạn treo ngược giữa phòng và uống trà bằng ống trúc, cũng là một cách luyện công.",
        },
      },
      hat: {
        label: "Ném cái mũ vào trước",
        outcomes: { scraps: "Cái mũ bị cắt làm ba, nhuộm xanh, rồi được trả lại kèm lời khen là bạn khôn. Mặc Linh đền cho bạn ít gỗ với sắt." },
      },
      invite: {
        label: "Mời cô bé ra ngoài uống",
        outcomes: {
          latch: "Mặc Linh ngẩn ra: chưa ai nghĩ tới cách ấy. Cô bé bước ra, tự vấp phải cái bẫy thứ tám, cười ngặt nghẽo rồi tặng bạn một cái lẫy đồng.",
          ninth: "Cô bé ra thật, mang theo ấm trà, và cả cái bẫy thứ chín.",
        },
      },
    },
  },
};
