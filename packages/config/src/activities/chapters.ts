import type { SectId } from "../ids.ts";
import type { ChapterDef, QuestDef, Reward } from "./types.ts";

type Quest = Omit<QuestDef, "id">;

/**
 * Nhiệm vụ chính tuyến. Chương 1 cũng là phần hướng dẫn: việc nào cũng làm được ngay khi mới vào. Chính Điện đứng đầu
 * vì công trình khác không được vượt cấp nó, và 30 giây sau là hoàn tất miễn phí được.
 * Không dùng việc phải có người khác mới làm được (giúp đỡ, đồn trú), để người chơi một mình không bị kẹt.
 * Hồi 2 có thêm một việc riêng cho từng phái, để ai cũng chạm vào luật của phái mình ngay buổi đầu.
 * Tới lúc mở chương 4, riêng chính tuyến đã cho đủ 10 Tín Vật để mời hiệp khách đầu tiên.
 */
const source = {
  c1: {
    quests: {
      c1_1: { objective: { kind: "reach", what: "building", building: "main_hall", level: 2 }, reward: { res: { food: 300, wood: 200, iron: 200 } } },
      c1_2: { objective: { kind: "count", what: "train", count: 20 }, reward: { items: { speed_5m: 1 }, res: { food: 200 } } },
      c1_3: { objective: { kind: "reach", what: "building", building: "farm", level: 2 }, reward: { res: { food: 200, wood: 200, iron: 100 } } },
      c1_4: { objective: { kind: "count", what: "bandit", count: 1 }, reward: { xp: 120, res: { silver: 150 } } },
      c1_5: { objective: { kind: "count", what: "encounter", count: 1 }, reward: { items: { xp_small: 1 } } },
      c1_6: { objective: { kind: "reach", what: "tracking" }, reward: { items: { fragment_any: 1 } } },
      // Trận Hành Tẩu đánh xem ngay được, lấp lúc quân còn đi đường và đệ tử mới còn đang luyện.
      c1_8: { objective: { kind: "reach", what: "campaign", stage: 3 }, reward: { xp: 200, res: { silver: 200 } } },
      c1_7: { objective: { kind: "count", what: "gather", count: 300 }, reward: { res: { wood: 300, iron: 300, silver: 200 } } },
    },
    reward: { res: { food: 500, wood: 500, iron: 400, silver: 300 }, items: { xp_small: 3 } },
  },
  c2: {
    quests: {
      c2_1: { objective: { kind: "reach", what: "building", building: "training", level: 2 }, reward: { res: { food: 400, wood: 200, iron: 200 } } },
      // Việc riêng của phái.
      c2_thieu_lam: { sect: "thieu_lam", objective: { kind: "count", what: "defend", count: 1 }, reward: { xp: 200, res: { food: 300, silver: 200 } } },
      c2_vo_dang: { sect: "vo_dang", objective: { kind: "reach", what: "campaign", stage: 4 }, reward: { xp: 200, res: { food: 300, silver: 200 } } },
      c2_nga_mi: { sect: "nga_mi", objective: { kind: "count", what: "aid", count: 1 }, reward: { xp: 200, res: { food: 300, silver: 200 } } },
      c2_hoa_son: { sect: "hoa_son", objective: { kind: "count", what: "duel", count: 1 }, reward: { xp: 200, res: { food: 300, silver: 200 } } },
      c2_cai_bang: { sect: "cai_bang", objective: { kind: "count", what: "gather", count: 400, resource: "food" }, reward: { xp: 200, res: { wood: 300, silver: 200 } } },
      c2_duong_mon: { sect: "duong_mon", objective: { kind: "count", what: "ambush", count: 1 }, reward: { xp: 200, res: { food: 300, silver: 200 } } },
      // Trả lại chừng nửa giá cái bẫy.
      c2_mac_gia: { sect: "mac_gia", objective: { kind: "count", what: "trap", count: 1 }, reward: { xp: 200, res: { wood: 600, iron: 600 } } },
      c2_3: { objective: { kind: "count", what: "bandit", count: 3, minLevel: 2 }, reward: { xp: 200, items: { xp_small: 1 } } },
      // Một trận với sơn tặc cấp 2 làm bị thương chừng 17 người: chữa xong lứa đầu là đạt.
      c2_4: { objective: { kind: "count", what: "heal", count: 12 }, reward: { res: { food: 400, iron: 300 } } },
      // Việc này phải dốc gần hết quân, nên đứng sau việc dẹp sơn tặc, và thưởng thêm để bù tiền thuốc.
      c2_minh_giao: { sect: "minh_giao", objective: { kind: "count", what: "raid", count: 1 }, reward: { xp: 200, res: { food: 500, iron: 300, silver: 200 } } },
      c2_5: { objective: { kind: "count", what: "scout", count: 1 }, reward: { items: { xp_small: 1 }, res: { silver: 200 } } },
      c2_6: { objective: { kind: "reach", what: "troops", count: 240 }, reward: { res: { food: 500, wood: 400, iron: 400 } } },
      c2_7: { objective: { kind: "reach", what: "building", building: "main_hall", level: 3 }, reward: { items: { speed_5m: 1, token: 2 }, res: { silver: 300 } } },
    },
    reward: { res: { food: 900, wood: 900, iron: 800, silver: 400 }, items: { xp_small: 3, res_pack: 1, fragment_any: 1 } },
  },
  c3: {
    quests: {
      c3_1: { objective: { kind: "count", what: "raid", count: 1 }, reward: { items: { shield_8h: 1 }, res: { silver: 300 } } },
      c3_2: { objective: { kind: "count", what: "arena", count: 2 }, reward: { xp: 300, items: { xp_small: 2 } } },
      c3_3: { objective: { kind: "count", what: "escort", count: 1 }, reward: { res: { silver: 400 }, items: { speed_5m: 1 } } },
      c3_4: { objective: { kind: "reach", what: "techniques", count: 2 }, reward: { xp: 300, res: { silver: 500 } } },
      c3_5: { objective: { kind: "reach", what: "guild" }, reward: { items: { relocate: 1 }, res: { silver: 400 } } },
      c3_7: { objective: { kind: "count", what: "duel", count: 1 }, reward: { xp: 300, items: { token: 3 } } },
      c3_6: { objective: { kind: "reach", what: "building", building: "main_hall", level: 4 }, reward: { items: { speed_5m: 2 }, res: { food: 800, wood: 800, iron: 800 } } },
    },
    reward: { res: { food: 1_800, wood: 1_800, iron: 1_600, silver: 600 }, items: { xp_small: 4, speed_5m: 2, fragment_any: 1, token: 5 } },
  },
  c4: {
    quests: {
      c4_7: { objective: { kind: "count", what: "recruit", count: 1 }, reward: { items: { xp_small: 4, token: 2 } } },
      c4_1: { objective: { kind: "count", what: "dungeon_floor", count: 4 }, reward: { xp: 400, items: { speed_5m: 2 } } },
      c4_2: { objective: { kind: "count", what: "fragment", count: 2 }, reward: { res: { silver: 600 }, items: { xp_small: 2 } } },
      c4_3: { objective: { kind: "count", what: "bandit", count: 5, minLevel: 4 }, reward: { xp: 500, res: { food: 1_200, wood: 1_200, iron: 1_000 } } },
      c4_4: { objective: { kind: "reach", what: "campaign", stage: 8 }, reward: { items: { xp_big: 1 }, res: { silver: 500 } } },
      c4_5: { objective: { kind: "reach", what: "troops", count: 900 }, reward: { res: { food: 2_000, wood: 1_000, iron: 1_000 } } },
      c4_6: { objective: { kind: "reach", what: "building", building: "main_hall", level: 5 }, reward: { items: { speed_5m: 3, res_pack: 1 } } },
    },
    reward: { res: { food: 3_500, wood: 3_500, iron: 3_200, silver: 1_000 }, items: { xp_small: 5, speed_1h: 1, fragment_any: 1, token: 3 } },
  },
  c5: {
    quests: {
      c5_1: { objective: { kind: "count", what: "boss", count: 1 }, reward: { xp: 800, items: { speed_1h: 1 } } },
      c5_2: { objective: { kind: "count", what: "rally", count: 1 }, reward: { res: { silver: 800 }, items: { xp_small: 3 } } },
      c5_3: { objective: { kind: "reach", what: "foreign_techniques", count: 1 }, reward: { xp: 800, res: { silver: 1_200 } } },
      c5_4: { objective: { kind: "count", what: "raid", count: 3 }, reward: { res: { food: 2_500, wood: 2_500, iron: 2_500 } } },
      c5_5: { objective: { kind: "reach", what: "building", building: "library", level: 5 }, reward: { items: { fragment_any: 1 } } },
      c5_6: { objective: { kind: "reach", what: "building", building: "main_hall", level: 6 }, reward: { items: { speed_1h: 1, res_pack: 1 } } },
    },
    reward: { res: { food: 6_000, wood: 6_000, iron: 5_500, silver: 1_500 }, items: { xp_big: 1, speed_1h: 1, shield_8h: 1, token: 5 } },
  },
  c6: {
    quests: {
      c6_1: { objective: { kind: "reach", what: "building", building: "training", level: 6 }, reward: { res: { food: 4_000, wood: 2_500, iron: 2_500 } } },
      c6_2: { objective: { kind: "count", what: "train", count: 500 }, reward: { items: { speed_1h: 1 } } },
      c6_3: { objective: { kind: "count", what: "bandit", count: 5, minLevel: 6 }, reward: { xp: 1_200, res: { silver: 1_000 } } },
      c6_4: { objective: { kind: "count", what: "dungeon_floor", count: 12 }, reward: { items: { xp_big: 1, fragment_any: 1, token: 3 } } },
      c6_5: { objective: { kind: "count", what: "escort", count: 4 }, reward: { res: { silver: 1_500 }, items: { speed_1h: 1 } } },
      c6_6: { objective: { kind: "reach", what: "campaign", stage: 15 }, reward: { xp: 1_500, res: { silver: 1_000 } } },
      c6_7: { objective: { kind: "reach", what: "building", building: "main_hall", level: 7 }, reward: { items: { speed_1h: 1, res_pack: 2 } } },
    },
    reward: { res: { food: 11_000, wood: 11_000, iron: 10_000, silver: 2_500 }, items: { xp_big: 2, speed_1h: 2, fragment_any: 1, token: 5 } },
  },
  c7: {
    quests: {
      c7_1: { objective: { kind: "reach", what: "foreign_techniques", count: 2 }, reward: { xp: 2_000, res: { silver: 2_000 } } },
      c7_2: { objective: { kind: "count", what: "boss", count: 3 }, reward: { items: { xp_big: 1, speed_1h: 1 } } },
      c7_3: { objective: { kind: "count", what: "arena", count: 10 }, reward: { xp: 2_000, res: { silver: 1_500 } } },
      c7_4: { objective: { kind: "reach", what: "hero_level", level: 12 }, reward: { items: { fragment_any: 2 } } },
      c7_7: { objective: { kind: "reach", what: "heroes", count: 6 }, reward: { items: { xp_big: 2, token: 5 } } },
      c7_5: { objective: { kind: "reach", what: "building", building: "wall", level: 7 }, reward: { res: { food: 7_000, wood: 7_000, iron: 7_000 } } },
      c7_6: { objective: { kind: "reach", what: "building", building: "main_hall", level: 8 }, reward: { items: { speed_1h: 2, res_pack: 2 } } },
    },
    reward: { res: { food: 20_000, wood: 20_000, iron: 18_000, silver: 4_000 }, items: { xp_big: 2, speed_1h: 2, fragment_any: 1, token: 8 } },
  },
  c8: {
    quests: {
      c8_1: { objective: { kind: "reach", what: "campaign", stage: 24 }, reward: { items: { xp_big: 2 }, res: { silver: 3_000 } } },
      c8_2: { objective: { kind: "count", what: "dungeon_floor", count: 24 }, reward: { items: { fragment_any: 2, xp_big: 1 } } },
      c8_3: { objective: { kind: "count", what: "raid", count: 10 }, reward: { res: { food: 15_000, wood: 15_000, iron: 15_000 } } },
      c8_4: { objective: { kind: "reach", what: "techniques", count: 6 }, reward: { xp: 5_000, res: { silver: 4_000 } } },
      c8_5: { objective: { kind: "reach", what: "troops", count: 5_000 }, reward: { items: { speed_1h: 3, res_pack: 1 } } },
      c8_7: { objective: { kind: "reach", what: "heroes", count: 9 }, reward: { items: { xp_big: 2, token: 5 } } },
      c8_6: { objective: { kind: "reach", what: "building", building: "main_hall", level: 10 }, reward: { items: { res_pack: 4, xp_big: 2 } } },
    },
    reward: { res: { food: 60_000, wood: 60_000, iron: 60_000, silver: 10_000 }, items: { xp_big: 5, fragment_any: 3, shield_8h: 2, relocate: 1, token: 15 } },
  },
} satisfies Record<string, { quests: Record<string, Quest>; reward: Reward }>;

export type ChapterId = keyof typeof source;
type QuestIds<C> = C extends ChapterId ? keyof (typeof source)[C]["quests"] : never;
export type QuestId = QuestIds<ChapterId>;

export const CHAPTERS: (ChapterDef & { id: ChapterId })[] = Object.entries(source).map(([id, chapter]) => ({
  id: id as ChapterId,
  quests: Object.entries<Quest>(chapter.quests).map(([quest, def]) => ({ id: quest, ...def })),
  reward: chapter.reward,
}));

/** Các việc của một chương dành cho người của phái này. */
export const questsOf = (chapter: ChapterDef | undefined, sect: SectId): QuestDef[] =>
  (chapter?.quests ?? []).filter((quest) => quest.sect === undefined || quest.sect === sect);
