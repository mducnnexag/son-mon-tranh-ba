import type { StrongholdView } from "@smtb/protocol";
import { expect, test } from "vitest";
import { rankFoes } from "../src/ui/activities/objective.ts";

const me = { id: "me", x: 50, y: 50, power: 1_000 };
const foe = (id: string, over: Partial<StrongholdView> = {}): StrongholdView => ({
  id, name: id, sect: "hoa_son", x: 60, y: 50, level: 4, guild: null, shieldUntil: 0, wanted: false, power: 1_000, underAttack: false, npc: true, ...over,
});
const names = (all: StrongholdView[], sect: StrongholdView["sect"] | null = null) => rankFoes(me, all, { guildTag: "TLM", now: 100, sect }).map(({ foe: f }) => f.id);

test("bỏ chính mình, người cùng bang và người đang có khiên", () => {
  expect(names([foe("me"), foe("ban", { guild: "TLM" }), foe("khien", { shieldUntil: 101 }), foe("het_khien", { shieldUntil: 100 }), foe("bang_khac", { guild: "HKC" })])).toEqual(["bang_khac", "het_khien"]);
});

test("gần đứng trước xa, vừa sức đứng trước quá yếu và quá mạnh", () => {
  expect(names([foe("xa", { x: 90 }), foe("gan", { x: 55 })])).toEqual(["gan", "xa"]);
  expect(names([foe("yeu", { power: 200 }), foe("manh", { power: 3_000 }), foe("vua")])).toEqual(["vua", "yeu", "manh"]);
});

test("đang theo dõi một võ công thì phái có võ công đó lên trước", () => {
  expect(names([foe("gan", { x: 55 }), foe("dung_phai", { x: 75, sect: "minh_giao" })], "minh_giao")).toEqual(["dung_phai", "gan"]);
});
