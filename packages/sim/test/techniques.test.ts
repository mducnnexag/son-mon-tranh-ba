import { beforeEach, expect, test } from "vitest";
import type { Player } from "../src/contract.ts";
import type { Game } from "../src/game.ts";
import { join, refuse, run, setup, type World } from "./helpers.ts";

let world: World;
let game: Game;
let player: Player;
beforeEach(() => {
  world = setup();
  game = world.game;
  player = join(game, "a", "thieu_lam", 20, 20, { level: 3, res: { silver: 10_000 } });
});

test("đủ ba mảnh và ngân lượng thì tham ngộ, giá tăng dần và giảm theo Tàng Kinh Các", () => {
  refuse(game, "a", "technique.learn", { technique: "lien_phong_kiem" }, "not_enough_fragments");
  player.fragments = { lien_phong_kiem: 4, van_dai_bo: 3 };
  run(game, "a", "technique.track", { technique: "lien_phong_kiem" });
  expect(game.playerView("a").learnCost).toBe(Math.round(1_500 * 0.91));
  run(game, "a", "technique.learn", { technique: "lien_phong_kiem" });
  expect(player.fragments.lien_phong_kiem).toBe(1);
  expect(player.res.silver).toBe(10_000 - 1_365);
  expect(player.tracking).toBeNull();
  expect(world.events).toContainEqual({ type: "learn", player: "a", technique: "lien_phong_kiem" });
  expect(game.playerView("a").learnCost).toBe(Math.round(1_500 * 1.5 * 0.91));
  refuse(game, "a", "technique.learn", { technique: "lien_phong_kiem" }, "already_known");
  refuse(game, "a", "technique.track", { technique: "lien_phong_kiem" }, "already_known");
  player.res.silver = 100;
  refuse(game, "a", "technique.learn", { technique: "van_dai_bo" }, "not_enough_silver");
});

test("gắn đúng ô, một chiêu dùng được cho nhiều hiệp khách", () => {
  player.learned.push("tinh_tam_cong");
  refuse(game, "a", "technique.equip", { hero: "nhat_dau", slot: "external", technique: "tinh_tam_cong" }, "wrong_slot");
  refuse(game, "a", "technique.equip", { hero: "nhat_dau", slot: "lightness", technique: "van_dai_bo" }, "not_yours");
  refuse(game, "a", "technique.equip", { hero: "vien_dung", slot: "internal", technique: "tinh_tam_cong" }, "hero_unknown");
  run(game, "a", "technique.equip", { hero: "nhat_dau", slot: "internal", technique: "tinh_tam_cong" });
  run(game, "a", "technique.equip", { hero: "giac_hai", slot: "internal", technique: "tinh_tam_cong" });
  expect(player.heroes.nhat_dau!.slots.internal).toBe("tinh_tam_cong");
  expect(player.heroes.giac_hai!.slots.internal).toBe("tinh_tam_cong");
  run(game, "a", "technique.equip", { hero: "giac_hai", slot: "internal", technique: null });
  expect(player.heroes.giac_hai!.slots).toEqual({});
});

test("phần thưởng mảnh ưu tiên chiêu đang truy tầm, chưa chọn thì là phái khác", () => {
  game.give("a", { fragments: 5 });
  expect(Object.keys(player.fragments)).not.toContain("moc_con_phap");
  expect(Object.values(player.fragments).reduce((a, b) => a + b, 0)).toBe(5);
  player.fragments = {};
  run(game, "a", "technique.track", { technique: "da_hanh_bo" });
  game.give("a", { fragments: 2 });
  expect(player.fragments).toEqual({ da_hanh_bo: 2 });
});
