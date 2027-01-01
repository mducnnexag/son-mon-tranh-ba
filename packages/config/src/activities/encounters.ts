import type { HeroId, Resources } from "../ids.ts";
import type { EncounterDef, Reward } from "./types.ts";

type Outcome = { weight: number; reward?: Reward; loseTroopsShare?: number };
type Choice = { cost?: Partial<Resources>; outcomes: Record<string, Outcome> };
type Source = { minMainHall: number; infamy?: [number, number]; heroes?: HeroId[]; choices: Record<string, Choice> };

/**
 * Kỳ ngộ. Không lựa chọn nào đúng hẳn: việc thiện thường được ít của nhưng giảm ác danh, việc ác thì ngược lại,
 * còn liều thì có lúc được lúc mất. Tín Vật là quà của người giang hồ, chỉ tới khi bạn giúp đúng chuyện của họ.
 * Thưởng viết cho cấp 1; `cost` là số thật.
 */
const source = {
  /** Xe gạo sa lầy. */
  e_cart: {
    minMainHall: 1,
    choices: {
      push: {
        outcomes: {
          rice: { weight: 3, reward: { res: { food: 350 }, infamy: -2 } },
          secret: { weight: 1, reward: { xp: 150, items: { speed_5m: 1 }, infamy: -2 } },
        },
      },
      ox: { outcomes: { tip: { weight: 1, reward: { xp: 120 } } } },
      rob: { outcomes: { grain: { weight: 3, reward: { res: { food: 800 }, infamy: 5 } }, bees: { weight: 1, reward: { infamy: 5 }, loseTroopsShare: 0.03 } } },
    },
  },
  /** Ván cờ dưới gốc đa. */
  e_chess: {
    minMainHall: 1,
    choices: {
      bold: { outcomes: { win: { weight: 1, reward: { xp: 250 } }, lose: { weight: 1, reward: { xp: 80 } } } },
      patient: { outcomes: { lesson: { weight: 1, reward: { xp: 150 } } } },
      flip: { outcomes: { coin: { weight: 1, reward: { res: { silver: 150 }, infamy: 3 } } } },
    },
  },
  /** Tên trộm tí hon. */
  e_bun: {
    minMainHall: 1,
    choices: {
      pay: { cost: { silver: 60 }, outcomes: { friend: { weight: 2, reward: { xp: 140, infamy: -3 } }, map: { weight: 1, reward: { items: { speed_5m: 2 }, infamy: -3 } } } },
      adopt: { cost: { food: 200 }, outcomes: { helper: { weight: 1, reward: { xp: 180, res: { wood: 150 }, infamy: -2 } } } },
      turn_in: { outcomes: { bounty: { weight: 1, reward: { res: { silver: 90 } } } } },
    },
  },
  /** Trang giấy bay ra vực. */
  e_page: {
    minMainHall: 2,
    choices: {
      leap: { outcomes: { caught: { weight: 2, reward: { fragments: 1 } }, fell: { weight: 1, reward: { xp: 120 }, loseTroopsShare: 0.04 } } },
      net: { cost: { wood: 250 }, outcomes: { caught: { weight: 4, reward: { fragments: 1 } }, torn: { weight: 1, reward: { xp: 150 } } } },
      let_go: { outcomes: { wind: { weight: 1, reward: { xp: 200 } } } },
    },
  },
  /** Chén trà thứ tư. */
  e_tea: {
    minMainHall: 2,
    choices: {
      drink: { outcomes: { warm: { weight: 3, reward: { xp: 260 } }, sleepy: { weight: 1, reward: { xp: 80, res: { silver: 120 } } } } },
      ask: { outcomes: { story: { weight: 1, reward: { xp: 160, res: { silver: 80 } } } } },
      swap: { outcomes: { clever: { weight: 1, reward: { xp: 220 } }, caught: { weight: 1, reward: { xp: 60, infamy: 1 } } } },
    },
  },
  /** Kiếm khách xin thua. */
  e_loser: {
    minMainHall: 1,
    choices: {
      act: { outcomes: { applause: { weight: 2, reward: { res: { silver: 180 } } }, exposed: { weight: 1, reward: { xp: 100, infamy: 1 } } } },
      real: { outcomes: { win: { weight: 1, reward: { xp: 280 } }, bruised: { weight: 1, reward: { xp: 180 }, loseTroopsShare: 0.02 } } },
      retire: { outcomes: { garden: { weight: 1, reward: { res: { food: 400 }, infamy: -2 } } } },
    },
  },
  /** Giếng biết nói. */
  e_well: {
    minMainHall: 1,
    choices: {
      rope: { cost: { wood: 120 }, outcomes: { scholar: { weight: 2, reward: { xp: 150, res: { silver: 100 }, infamy: -2 } }, thief: { weight: 1, reward: { xp: 200, infamy: -1 } } } },
      stone: { outcomes: { ouch: { weight: 2, reward: { res: { silver: 130 }, infamy: 3 } }, frog: { weight: 1, reward: { xp: 120 } } } },
      question: { outcomes: { riddle: { weight: 1, reward: { xp: 190 } } } },
    },
  },
  /** Bức họa truy nã: chỉ gặp khi đã có tiếng xấu. */
  e_portrait: {
    minMainHall: 2,
    infamy: [35, 100],
    choices: {
      pay_painter: { cost: { silver: 150 }, outcomes: { handsome: { weight: 1, reward: { xp: 200, infamy: -6 } } } },
      tear: { outcomes: { quiet: { weight: 2, reward: { xp: 120, infamy: -3 } }, seen: { weight: 1, reward: { infamy: 4 } } } },
      sign: { outcomes: { famous: { weight: 1, reward: { xp: 350, infamy: 6 } } } },
    },
  },
  /** Kẻ săn tiền thưởng: chỉ tìm người đang bị truy nã. */
  e_hunter: {
    minMainHall: 2,
    infamy: [50, 100],
    choices: {
      feast: { cost: { food: 400 }, outcomes: { drunk: { weight: 2, reward: { xp: 200, infamy: -5 } }, sober: { weight: 1, reward: { infamy: -2 }, loseTroopsShare: 0.03 } } },
      bribe: { cost: { silver: 300 }, outcomes: { deal: { weight: 1, reward: { infamy: -10 } } } },
      ambush: { outcomes: { win: { weight: 1, reward: { res: { silver: 350 }, infamy: 6 } }, trap: { weight: 1, reward: { xp: 150, infamy: 3 }, loseTroopsShare: 0.06 } } },
    },
  },
  /** Nén nhang còn nợ: lối chuộc lỗi. */
  e_incense: {
    minMainHall: 1,
    infamy: [20, 100],
    choices: {
      donate: { cost: { silver: 250 }, outcomes: { peace: { weight: 1, reward: { xp: 150, infamy: -12 } } } },
      sweep: { outcomes: { calm: { weight: 1, reward: { xp: 120, infamy: -7 } } } },
      box: { outcomes: { coins: { weight: 2, reward: { res: { silver: 320 }, infamy: 9 } }, empty: { weight: 1, reward: { infamy: 9 } } } },
    },
  },
  /** Khách quý hội làng: dành cho người có tiếng lành. */
  e_festival: {
    minMainHall: 1,
    infamy: [0, 12],
    choices: {
      swing: { outcomes: { sky: { weight: 2, reward: { xp: 260 } }, splash: { weight: 1, reward: { xp: 150, items: { speed_5m: 1 } } } } },
      cook: { cost: { food: 150 }, outcomes: { first: { weight: 1, reward: { res: { food: 500, silver: 120 } } }, burnt: { weight: 1, reward: { xp: 160 } } } },
      drum: { outcomes: { recruits: { weight: 1, reward: { xp: 180, res: { wood: 200, iron: 200 } } } } },
    },
  },
  /** Thư sinh xin nhập môn. */
  e_scholar: {
    minMainHall: 1,
    infamy: [0, 30],
    choices: {
      accept: { outcomes: { ledger: { weight: 2, reward: { res: { silver: 260 } } }, poem: { weight: 1, reward: { xp: 220 } } } },
      test: { outcomes: { stubborn: { weight: 1, reward: { xp: 240 } }, faint: { weight: 1, reward: { xp: 90, infamy: 1 } } } },
      send_home: { cost: { silver: 50 }, outcomes: { letter: { weight: 1, reward: { xp: 120, infamy: -3, items: { speed_5m: 1 } } } } },
    },
  },
  /** Người bán bản đồ kho báu. */
  e_map: {
    minMainHall: 2,
    choices: {
      buy: {
        cost: { silver: 150 },
        outcomes: {
          chest: { weight: 2, reward: { items: { res_pack: 1 } } },
          turnips: { weight: 2, reward: { res: { food: 450 } } },
          page: { weight: 1, reward: { items: { fragment_any: 1 } } },
        },
      },
      haggle: { cost: { silver: 40 }, outcomes: { half: { weight: 1, reward: { res: { wood: 250, iron: 250 } } }, wrong: { weight: 1, reward: { xp: 120 } } } },
      expose: { outcomes: { blush: { weight: 1, reward: { xp: 180, infamy: -1 } } } },
    },
  },
  /** Chuyến đò đêm. */
  e_ferry: {
    minMainHall: 1,
    choices: {
      tell_truth: { outcomes: { free: { weight: 1, reward: { xp: 180, infamy: -3 } } } },
      boast: { outcomes: { laugh: { weight: 2, reward: { xp: 130, res: { silver: 90 } } }, overboard: { weight: 1, reward: { xp: 90 }, loseTroopsShare: 0.02 } } },
      steal_boat: { outcomes: { fish: { weight: 1, reward: { res: { food: 500, wood: 200 }, infamy: 5 } } } },
    },
  },
  /** Thanh kiếm không ai lấy. */
  e_sword: {
    minMainHall: 2,
    choices: {
      buy: { cost: { iron: 300 }, outcomes: { sings: { weight: 2, reward: { xp: 380 } }, rust: { weight: 1, reward: { xp: 120, res: { iron: 200 } } } } },
      temper: { outcomes: { sparks: { weight: 2, reward: { xp: 200, res: { iron: 250 } } }, burn: { weight: 1, reward: { xp: 150 }, loseTroopsShare: 0.02 } } },
      listen: { outcomes: { name: { weight: 1, reward: { xp: 220 } } } },
    },
  },
  /** Vết mực trên tay áo: thoáng gặp Người Chép Sách. */
  e_ink: {
    minMainHall: 4,
    choices: {
      lend: { outcomes: { returned: { weight: 3, reward: { fragments: 1, infamy: -1 } }, late: { weight: 1, reward: { xp: 300 } } } },
      follow: { outcomes: { lost: { weight: 1, reward: { xp: 250, items: { speed_5m: 2 } } }, ink: { weight: 1, reward: { items: { fragment_any: 1 } } } } },
      grab: { outcomes: { sleeve: { weight: 1, reward: { res: { silver: 250 }, infamy: 4 } }, dodge: { weight: 1, reward: { infamy: 4 }, loseTroopsShare: 0.03 } } },
    },
  },
  /** Đèn lồng trắng trên đèo. */
  e_ghost: {
    minMainHall: 1,
    choices: {
      bow: { outcomes: { giggle: { weight: 1, reward: { xp: 200, infamy: -2 } } } },
      chase: { outcomes: { kids: { weight: 2, reward: { xp: 160, res: { silver: 80 } } }, ditch: { weight: 1, reward: { xp: 120 }, loseTroopsShare: 0.02 } } },
      join: { outcomes: { scare: { weight: 1, reward: { res: { food: 250, silver: 140 }, infamy: 2 } } } },
    },
  },
  /** Bát thuốc của bà lang. */
  e_medicine: {
    minMainHall: 1,
    choices: {
      gulp: { outcomes: { strong: { weight: 3, reward: { xp: 280 } }, numb: { weight: 1, reward: { xp: 120 } } } },
      herbs: { cost: { food: 150 }, outcomes: { basket: { weight: 1, reward: { items: { xp_small: 2 }, infamy: -2 } } } },
      pour: { outcomes: { buffalo: { weight: 1, reward: { res: { food: 300 }, infamy: 1 } } } },
    },
  },

  // ───────── Người quen trên giang hồ: ai cũng gặp được ─────────

  /** Hai người một khuôn mặt: cặp song sinh Đường Cô Hồng và Đường Song Phi. */
  e_twins: {
    minMainHall: 2,
    choices: {
      hit: { outcomes: { bow: { weight: 1, reward: { xp: 260 } } } },
      first: { outcomes: { shortcut: { weight: 1, reward: { xp: 100, items: { speed_5m: 2 } } } } },
      swap: {
        outcomes: {
          learned: { weight: 2, reward: { xp: 120, items: { token: 1 } } },
          stray: { weight: 1, reward: { xp: 100 }, loseTroopsShare: 0.02 },
        },
      },
    },
  },
  /** Lá thư gói cánh hoa: Tống Hành Chu và Liễu Như Sương. */
  e_letter: {
    minMainHall: 1,
    choices: {
      deliver: { outcomes: { smile: { weight: 1, reward: { xp: 180, res: { silver: 80 }, infamy: -1 } } } },
      peek: { outcomes: { petal: { weight: 2, reward: { xp: 210, infamy: 1 } }, stuck: { weight: 1, reward: { xp: 80, infamy: 3 } } } },
      push: {
        outcomes: {
          across: { weight: 1, reward: { items: { token: 1 } } },
          adrift: { weight: 1, reward: { xp: 150 }, loseTroopsShare: 0.02 },
        },
      },
    },
  },
  /** Cây cầu một người đi: Loan Ngọc Dao và Dạ Vô Nguyệt, tình cũ. */
  e_bridge: {
    minMainHall: 3,
    choices: {
      her: { outcomes: { pause: { weight: 1, reward: { res: { food: 300, silver: 120 }, infamy: -3 } } } },
      him: { outcomes: { flower: { weight: 1, reward: { res: { silver: 350 }, infamy: 4 } } } },
      plank: {
        cost: { wood: 400 },
        outcomes: {
          both: { weight: 1, reward: { items: { token: 2 } } },
          polite: { weight: 1, reward: { xp: 180 } },
        },
      },
    },
  },
  /** Bát cháo của vợ cũ: Tiêu Bất Y và Hoa Tam Nương. */
  e_porridge: {
    minMainHall: 1,
    choices: {
      honest: {
        outcomes: {
          scold: { weight: 2, reward: { xp: 150, res: { food: 250 }, infamy: -1 } },
          scarf: { weight: 1, reward: { xp: 120, items: { token: 1 } } },
        },
      },
      lie: { outcomes: { spicy: { weight: 1, reward: { xp: 210 } } } },
      drag: {
        cost: { silver: 80 },
        outcomes: {
          dishes: { weight: 1, reward: { items: { token: 1, xp_small: 1 } } },
          flee: { weight: 1, reward: { xp: 160 } },
        },
      },
    },
  },
  /** Chiếc ghế trống: Thẩm Trường Phong hẹn đấu Đường Vô Ảnh. */
  e_empty_chair: {
    minMainHall: 4,
    choices: {
      tea: { outcomes: { refill: { weight: 1, reward: { xp: 320 } } } },
      nobody: { outcomes: { thanks: { weight: 1, reward: { items: { token: 1 }, infamy: 3 } } } },
      sit: {
        outcomes: {
          warm: { weight: 1, reward: { xp: 240, res: { silver: 150 } } },
          taken: { weight: 1, reward: { xp: 280 }, loseTroopsShare: 0.04 },
        },
      },
    },
  },
  /** Ba đao trước xe gạo: Đồ Tam Đao và Hà Bán Thành, kẻ thù. */
  e_rice_carts: {
    minMainHall: 2,
    choices: {
      stand: {
        outcomes: {
          ladle: { weight: 2, reward: { items: { token: 1 }, infamy: -4 } },
          spill: { weight: 1, reward: { xp: 220, infamy: -4 }, loseTroopsShare: 0.05 },
        },
      },
      ransom: { cost: { silver: 200 }, outcomes: { ledger: { weight: 1, reward: { xp: 150, res: { food: 700 }, infamy: -3 } } } },
      share: { outcomes: { halves: { weight: 1, reward: { res: { food: 1_200 }, infamy: 8 } } } },
    },
  },
  /** Tám lối vào, một mâm cơm: Mặc Diễn và học trò Cơ Thanh Ly. */
  e_maze: {
    minMainHall: 3,
    choices: {
      carry: {
        outcomes: {
          found: { weight: 1, reward: { xp: 150, items: { speed_5m: 3 } } },
          lost: { weight: 1, reward: { xp: 260 } },
        },
      },
      draw: {
        outcomes: {
          supper: { weight: 1, reward: { items: { token: 1 } } },
          legs: { weight: 1, reward: { xp: 200 } },
        },
      },
      dismantle: { outcomes: { collapse: { weight: 1, reward: { res: { wood: 350, iron: 350 }, infamy: 2 } } } },
    },
  },
  /** Bữa cơm nhà họ Đường: Ôn Nhược Lan và Đường Vô Ảnh. */
  e_seven_dishes: {
    minMainHall: 3,
    choices: {
      rice: { outcomes: { plain: { weight: 1, reward: { xp: 200 } } } },
      follow: {
        outcomes: {
          leaf: { weight: 1, reward: { items: { token: 1 } } },
          teased: { weight: 1, reward: { xp: 240 } },
        },
      },
      taste: {
        outcomes: {
          immune: { weight: 1, reward: { items: { xp_small: 3 } } },
          asleep: { weight: 1, reward: { xp: 150 }, loseTroopsShare: 0.03 },
        },
      },
    },
  },
  /** Cái cổng nửa sắt nửa gỗ: Lão Thiết và Lỗ Đại Chùy, đôi bạn già. */
  e_gate: {
    minMainHall: 2,
    choices: {
      iron: { cost: { iron: 200 }, outcomes: { clang: { weight: 1, reward: { xp: 100, res: { iron: 450 } } } } },
      wood: { cost: { wood: 200 }, outcomes: { sturdy: { weight: 1, reward: { res: { wood: 450 }, items: { speed_5m: 1 } } } } },
      both: {
        outcomes: {
          nail: { weight: 1, reward: { items: { token: 1 }, infamy: -1 } },
          crooked: { weight: 1, reward: { xp: 200 } },
        },
      },
    },
  },
  /** Con chim gỗ lạc đường: ván cờ nghìn dặm của Huyền Vi Chân Nhân và Mặc Diễn. */
  e_wooden_bird: {
    minMainHall: 4,
    choices: {
      mend: {
        cost: { wood: 300 },
        outcomes: {
          flew: { weight: 1, reward: { xp: 100, items: { token: 1 } } },
          stayed: { weight: 1, reward: { items: { speed_5m: 3 } } },
        },
      },
      change: {
        outcomes: {
          genius: { weight: 1, reward: { xp: 420 } },
          scandal: { weight: 1, reward: { xp: 120, infamy: 3 } },
        },
      },
      open: { outcomes: { gears: { weight: 1, reward: { xp: 150, res: { iron: 300 } } } } },
    },
  },
  /** Người ngủ giữa hai đạo quân: Lạc Vân Tử. */
  e_sleeper: {
    minMainHall: 3,
    choices: {
      wake: {
        outcomes: {
          lunch: { weight: 1, reward: { xp: 200, res: { silver: 150 }, infamy: -2 } },
          ditch: { weight: 1, reward: { xp: 260 }, loseTroopsShare: 0.03 },
        },
      },
      carry: { outcomes: { rolled: { weight: 1, reward: { xp: 270 } } } },
      nap: {
        outcomes: {
          peace: { weight: 1, reward: { items: { token: 1 }, infamy: -1 } },
          dream: { weight: 1, reward: { xp: 220 } },
        },
      },
    },
  },

  // ───────── Chuyện trong nhà: chỉ gặp khi có người ấy ở sơn môn ─────────

  /** Cây nấm đang giận: Bạch Thạch và Nhất Đậu, đôi bạn. */
  e_mushroom: {
    minMainHall: 1,
    heroes: ["nhat_dau", "bach_thach"],
    choices: {
      sorry: { outcomes: { patch: { weight: 1, reward: { res: { food: 450 }, infamy: -1 } } } },
      cook: {
        outcomes: {
          feast: { weight: 2, reward: { xp: 280 } },
          visions: { weight: 1, reward: { xp: 180 }, loseTroopsShare: 0.03 },
        },
      },
      ask: {
        outcomes: {
          keepsake: { weight: 1, reward: { items: { token: 1 } } },
          savings: { weight: 1, reward: { res: { silver: 220 } } },
        },
      },
    },
  },
  /** Con hổ bỏ nhà đi: hai anh em Giác Hải và Giác Không. */
  e_tiger: {
    minMainHall: 2,
    heroes: ["giac_hai", "giac_khong"],
    choices: {
      porridge: {
        cost: { food: 250 },
        outcomes: {
          home: { weight: 1, reward: { xp: 270 } },
          travellers: { weight: 1, reward: { items: { token: 1 }, infamy: -2 } },
        },
      },
      track: {
        outcomes: {
          cubs: { weight: 1, reward: { xp: 150, res: { food: 500 } } },
          stranger: { weight: 1, reward: { xp: 220 }, loseTroopsShare: 0.04 },
        },
      },
      cat: { outcomes: { stare: { weight: 1, reward: { xp: 180, res: { silver: 60 } } } } },
    },
  },
  /** Chén trà nóng: A Linh và sư phụ Hàn Bích Vân. */
  e_hot_tea: {
    minMainHall: 1,
    heroes: ["a_linh", "han_bich_van"],
    choices: {
      stone: {
        cost: { wood: 200 },
        outcomes: {
          sips: { weight: 1, reward: { items: { token: 1 } } },
          ice: { weight: 1, reward: { xp: 260 } },
        },
      },
      ginger: { outcomes: { blush: { weight: 1, reward: { xp: 210 } } } },
      tell: { outcomes: { gloves: { weight: 1, reward: { xp: 150, infamy: -3 } } } },
    },
  },
  /** Hai bóng người trên mái: Thẩm Tiểu Lâu và Hồng Yên. */
  e_rooftop: {
    minMainHall: 3,
    heroes: ["tham_tieu_lau", "hong_yen"],
    choices: {
      cats: { outcomes: { thanks: { weight: 1, reward: { xp: 120, res: { silver: 180 } } } } },
      open_gate: {
        outcomes: {
          fret: { weight: 1, reward: { items: { token: 1 }, infamy: 2 } },
          silence: { weight: 1, reward: { xp: 180, infamy: 1 } },
        },
      },
      broom: {
        outcomes: {
          spotless: { weight: 1, reward: { xp: 300 } },
          letter: { weight: 1, reward: { xp: 150 } },
        },
      },
    },
  },
  /** Ba mươi đôi chân: A Phúc học nghề nghe đất của Mạc Thiên Lý. */
  e_footsteps: {
    minMainHall: 1,
    heroes: ["a_phuc"],
    choices: {
      pot: { cost: { food: 250 }, outcomes: { helpers: { weight: 1, reward: { res: { wood: 350, iron: 250 }, infamy: -3 } } } },
      hide: {
        outcomes: {
          robbers: { weight: 1, reward: { res: { silver: 350 } } },
          tears: { weight: 1, reward: { xp: 80, infamy: 4 } },
        },
      },
      ask: {
        outcomes: {
          troupe: { weight: 2, reward: { xp: 220 } },
          cousins: { weight: 1, reward: { items: { token: 1 } } },
        },
      },
    },
  },
  /** Con quạ mang hoa: Hắc Nha và người nuôi lớn mình, Ôn Nhược Lan. */
  e_crow: {
    minMainHall: 1,
    heroes: ["hac_nha"],
    choices: {
      smell: {
        outcomes: {
          morning: { weight: 1, reward: { xp: 360 } },
          yawn: { weight: 1, reward: { xp: 120 }, loseTroopsShare: 0.04 },
        },
      },
      send_back: {
        outcomes: {
          button: { weight: 1, reward: { items: { token: 1 } } },
          again: { weight: 1, reward: { xp: 150 } },
        },
      },
      plant: { outcomes: { purse: { weight: 1, reward: { res: { silver: 180 }, infamy: 2 } } } },
    },
  },
  /** Cái khóa nhớ nhà: Quỷ Tiểu Thất. */
  e_lock: {
    minMainHall: 1,
    heroes: ["quy_tieu_that"],
    choices: {
      front: {
        outcomes: {
          laugh: { weight: 2, reward: { xp: 180, infamy: -4 } },
          dogs: { weight: 1, reward: { xp: 140, infamy: -2 }, loseTroopsShare: 0.02 },
        },
      },
      sneak: {
        outcomes: {
          habit: { weight: 1, reward: { res: { silver: 320 }, infamy: 5 } },
          parcel: { weight: 1, reward: { items: { token: 1 } } },
        },
      },
      keep: { outcomes: { lullaby: { weight: 1, reward: { xp: 170, res: { iron: 150 }, infamy: 1 } } } },
    },
  },
  /** Cái bẫy thứ tám: Mặc Linh. */
  e_eighth_trap: {
    minMainHall: 3,
    heroes: ["mac_linh"],
    choices: {
      crawl: {
        outcomes: {
          chili: { weight: 1, reward: { xp: 320 } },
          upside: { weight: 1, reward: { xp: 200 } },
        },
      },
      hat: { outcomes: { scraps: { weight: 1, reward: { res: { wood: 250, iron: 350 } } } } },
      invite: {
        outcomes: {
          latch: { weight: 1, reward: { items: { token: 1 } } },
          ninth: { weight: 1, reward: { xp: 180 }, loseTroopsShare: 0.02 },
        },
      },
    },
  },
} satisfies Record<string, Source>;

export type EncounterId = keyof typeof source;
export type EncounterChoices = { [E in EncounterId]: { [C in keyof (typeof source)[E]["choices"]]: OutcomeIds<(typeof source)[E]["choices"][C]> } };
type OutcomeIds<C> = C extends { outcomes: infer O } ? keyof O : never;

export const ENCOUNTERS: (EncounterDef & { id: EncounterId })[] = Object.entries<Source>(source).map(([id, def]) => ({
  id: id as EncounterId,
  minMainHall: def.minMainHall,
  ...(def.infamy && { infamy: def.infamy }),
  ...(def.heroes && { heroes: def.heroes }),
  choices: Object.entries(def.choices).map(([choice, { cost, outcomes }]) => ({
    id: choice,
    ...(cost && { cost }),
    outcomes: Object.entries(outcomes).map(([outcome, rest]) => ({ id: outcome, ...rest })),
  })),
}));
