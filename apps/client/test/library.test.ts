import { expect, test } from "vitest";
import { SECTS, SLOTS, TECHNIQUES, technique, techniques } from "@smtb/config";
import { artsOf, gathering } from "../src/ui/logic/library.ts";

test("tám kệ sách gom đủ 24 võ công, mỗi kệ theo đúng thứ tự loại", () => {
  expect(SECTS.flatMap(artsOf).toSorted()).toEqual([...TECHNIQUES].toSorted());
  for (const sect of SECTS) expect(artsOf(sect).map((t) => techniques[t].slot)).toEqual([...SLOTS]);
});

test("sắp đủ mảnh: thiếu ít đứng trước, bỏ thứ đã học và thứ chưa có mảnh", () => {
  const need = technique.fragmentsNeeded;
  const groups = gathering({ learned: ["moc_con_phap"], fragments: { moc_con_phap: 2, lien_phong_kiem: need - 1, tinh_tam_cong: need + 2, doat_menh_trao: 1, van_dai_bo: 0 } });
  expect(groups[0]).toEqual({ missing: 0, arts: ["tinh_tam_cong"] });
  expect(groups.flatMap((g) => g.arts)).not.toContain("moc_con_phap");
  expect(groups.flatMap((g) => g.arts)).not.toContain("van_dai_bo");
  expect(groups.map((g) => g.missing)).toEqual(groups.map((g) => g.missing).toSorted((a, b) => a - b));
});

test("chưa có mảnh nào thì không có nhóm nào", () => expect(gathering({ learned: [], fragments: {} })).toEqual([]));
