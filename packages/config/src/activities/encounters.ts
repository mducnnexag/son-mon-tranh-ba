import type { Resources } from "../ids.ts";
import type { EncounterDef, Reward } from "./types.ts";

type Outcome = { weight: number; reward?: Reward; loseTroopsShare?: number };
type Choice = { cost?: Partial<Resources>; outcomes: Record<string, Outcome> };
type Source = { minMainHall: number; infamy?: [number, number]; choices: Record<string, Choice> };

/**
 * Kỳ ngộ. Không lựa chọn nào đúng hẳn: việc thiện thường được ít của nhưng giảm ác danh, việc ác thì ngược lại,
 * còn liều thì có lúc được lúc mất. Thưởng viết cho cấp 1; `cost` là số thật.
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
} satisfies Record<string, Source>;

export type EncounterId = keyof typeof source;
export type EncounterChoices = { [E in EncounterId]: { [C in keyof (typeof source)[E]["choices"]]: OutcomeIds<(typeof source)[E]["choices"][C]> } };
type OutcomeIds<C> = C extends { outcomes: infer O } ? keyof O : never;

export const ENCOUNTERS: (EncounterDef & { id: EncounterId })[] = Object.entries<Source>(source).map(([id, def]) => ({
  id: id as EncounterId,
  minMainHall: def.minMainHall,
  ...(def.infamy && { infamy: def.infamy }),
  choices: Object.entries(def.choices).map(([choice, { cost, outcomes }]) => ({
    id: choice,
    ...(cost && { cost }),
    outcomes: Object.entries(outcomes).map(([outcome, rest]) => ({ id: outcome, ...rest })),
  })),
}));
