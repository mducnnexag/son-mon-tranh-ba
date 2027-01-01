import { expect, test } from "vitest";
import type { Notice } from "@smtb/protocol";
import { SOUND_NAMES } from "../src/audio/effects.ts";
import { alreadyShown, enqueue, showFor } from "../src/ui/activities/notice-queue.ts";
import { NOTICE_CODES, noticeView } from "../src/ui/activities/notice-text.ts";

/** Đúng những tham số máy chủ gửi, ứng với câu người chơi đọc được. */
const samples: [Notice, RegExp][] = [
  [{ code: "raided", params: { by: "Ô Thạch Động" } }, /Ô Thạch Động/],
  [{ code: "army_attacked", params: { by: "Ô Thạch Động" } }, /Ô Thạch Động/],
  [{ code: "scouted", params: { by: "Ô Thạch Động" } }, /Ô Thạch Động vừa do thám/],
  [{ code: "raid_won", params: { victim: "Cô Trúc Am" }, reward: { res: { food: 1_000, silver: 200 } } }, /Cô Trúc Am.*1\.200/],
  [{ code: "build_done", params: { building: "main_hall", level: 4 } }, /Chính Điện.*4/],
  [{ code: "train_done", params: { troop: "swift1", count: 30 } }, /30.*Khinh Công/],
  [{ code: "heal_done", params: { count: 58 } }, /58/],
  [{ code: "hero_joined", params: { hero: "giac_hai" } }, /Giác Hải/],
  [{ code: "hero_level", params: { hero: "giac_hai", level: 7 } }, /Giác Hải.*7/],
  [{ code: "fragment_gained", params: { technique: "lien_phong_kiem", count: 2 } }, /Liên Phong Kiếm.*2/],
  [{ code: "bounty_expired", params: { id: "b_firewood" } }, /Củi cho mùa mưa/],
  [{ code: "boss_soon", params: { minutes: 10 } }, /10 phút/],
  [{ code: "boss_down", params: { level: 5, count: 12 } }, /12/],
  [{ code: "guild_kicked", params: { guild: "Hắc Kỳ Chúng" } }, /Hắc Kỳ Chúng/],
  [{ code: "guild_role", params: { role: "deputy" } }, /phong làm phó bang chủ/],
  [{ code: "guild_role", params: { role: "member" } }, /bang chúng/],
  [{ code: "army_lost", params: { boss: 1 } }, /Không ai chết/],
  [{ code: "guild_helped", params: { name: "Lạc Nhạn Môn", count: 2 } }, /Lạc Nhạn Môn/],
  [{ code: "rally_started", params: { name: "Thanh Phong Trại", target: "Cô Trúc Am" } }, /Thanh Phong Trại.*Cô Trúc Am/],
  [{ code: "defense_wave", params: { wave: 3 } }, /đợt 3/],
  [{ code: "defense_wave", params: { wave: 0, host: "Thanh Phong Trại" } }, /Thanh Phong Trại.*Thủ Sơn/],
  [{ code: "defense_end", params: { waves: 6, points: 64 } }, /6 đợt.*64 điểm/],
  [{ code: "wanted", params: { name: "Ô Thạch Động" } }, /Ô Thạch Động/],
  [{ code: "hero_recruited", params: { hero: "da_vo_nguyet" } }, /Dạ Vô Nguyệt nhận Tín Vật/],
  [{ code: "ambushed", params: { by: "Ô Thạch Động" } }, /Ô Thạch Động đánh úp/],
  [{ code: "ambush_sprung", params: { victim: "Cô Trúc Am" } }, /Đánh úp Cô Trúc Am/],
  [{ code: "trap_hit", params: { by: "Cơ Quan Thành", lost: 46 } }, /bẫy của Cơ Quan Thành: 46.*20 giây/],
  [{ code: "trap_sprung", params: { victim: "Cô Trúc Am", lost: 46 } }, /Cô Trúc Am.*bẫy của bạn: 46/],
  [{ code: "tower_attacked", params: { by: "Cô Trúc Am", x: 3, y: 4 } }, /Cô Trúc Am đang phá Tháp Canh/],
  [{ code: "tower_down", params: { by: "Cô Trúc Am" } }, /Cô Trúc Am đã phá/],
  [{ code: "aided", params: { by: "Lạc Nhạn Môn", count: 180 } }, /Lạc Nhạn Môn vừa chữa lành 180/],
  [{ code: "server_message", params: { text: "Máy chủ nghỉ 5 phút." } }, /Máy chủ nghỉ 5 phút\./],
];

test.each(samples)("$code với tham số thật", (notice, expected) => {
  expect(noticeView(notice)!.text).toMatch(expected);
});

const clean = (text: string) => {
  expect(text.length).toBeGreaterThan(8);
  expect(text).not.toMatch(/undefined|null|NaN|\[object|\b[a-z]+_[a-z]+\b|\s{2,}/);
  expect(text[0]).toBe(text[0]!.toUpperCase());
};

test("mã nào cũng thành câu trọn vẹn, kể cả khi thiếu hoặc lạ tham số", () => {
  expect(NOTICE_CODES).toHaveLength(40);
  const strange = { id: "khong_co", hero: "ai_do", technique: "la_lam", building: "nha_kho", troop: "ngua", kind: "gi_do", count: "nhieu", level: "cao" };
  for (const code of NOTICE_CODES) {
    for (const params of [undefined, {}, strange]) {
      const view = noticeView({ code, ...(params && { params }) })!;
      clean(view.text);
      expect(SOUND_NAMES).toContain(view.sound);
    }
  }
});

test("nhiều việc xong cùng lúc thì gộp vào một câu", () => {
  const text = (count: number) => noticeView({ code: "quest_done", params: { kind: "main", id: "khong_co", count } })!.text;
  expect(text(1)).not.toMatch(/việc nữa/);
  expect(text(3)).toMatch(/và 2 việc nữa/);
});

test("mã chưa biết của máy chủ mới hơn thì im lặng", () => {
  expect(noticeView({ code: "chua_co" as never })).toBeNull();
  expect(noticeView({ code: "toString" as never })).toBeNull();
});

const queueOf = (...notices: Notice[]) => notices.reduce<ReturnType<typeof enqueue>>((queue, n) => enqueue(queue, n), []);

test("hàng đợi: việc gấp đi trước, tin cùng chuyện chỉ giữ câu mới nhất", () => {
  const queue = queueOf({ code: "heal_done", params: { count: 5 } }, { code: "fragment_gained", params: { technique: "lien_phong_kiem", count: 1 } }, { code: "raided", params: { by: "Ô Thạch Động" } }, { code: "fragment_gained", params: { technique: "lien_phong_kiem", count: 2 } });
  expect(queue.map((w) => w.key.split(":")[0])).toEqual(["raided", "fragment_gained", "heal_done"]);
  expect(queue[1]!.view.text).toMatch(/2/);
});

test("hàng đợi dài thì bỏ tin nhẹ chứ không bỏ tin gấp", () => {
  const light = ["a", "b", "c", "d", "e"].map((name): Notice => ({ code: "guild_helped", params: { name } }));
  const queue = queueOf(...light, { code: "army_lost" });
  expect(queue).toHaveLength(4);
  expect(queue[0]!.key).toMatch(/^army_lost/);
  expect(showFor(queue[1]!, true)).toBeLessThan(showFor(queue[1]!, false));
});

test("màn hình đã tự nói thì không hiện thêm tin", () => {
  expect(alreadyShown({ code: "quest_done", params: { kind: "main", id: "x" } }, null)).toBe(true);
  expect(alreadyShown({ code: "quest_done", params: { kind: "daily", id: "x" } }, null)).toBe(false);
  expect(alreadyShown({ code: "build_done", params: { building: "farm", level: 2 } }, { kind: "building", building: "farm" })).toBe(true);
  expect(alreadyShown({ code: "build_done", params: { building: "farm", level: 2 } }, null)).toBe(false);
});

test("được chữa giúp thì biết cảm ơn ai, và câu đủ lâu để kịp chạm", () => {
  const [told] = queueOf({ code: "aided", params: { by: "Lạc Nhạn Môn", count: 180 } });
  expect(told!.thank).toBe("Lạc Nhạn Môn");
  expect(showFor(told!, true)).toBeGreaterThanOrEqual(5_000);
  expect(queueOf({ code: "guild_helped", params: { name: "Lạc Nhạn Môn" } })[0]!.thank).toBeUndefined();
});

test("chuyện xảy ra ở đâu đó trên bản đồ thì nhớ chỗ để bay tới xem", () => {
  const [near] = enqueue([], { code: "ambush_sprung", params: { victim: "Sơn tặc", x: 12, y: 30 } });
  expect(near!.at).toEqual({ x: 12, y: 30 });
  expect(showFor(near!, false)).toBe(6_000);
  expect(enqueue([], { code: "train_done", params: { troop: "swift1", count: 30 } })[0]!.at).toBeUndefined();
});
