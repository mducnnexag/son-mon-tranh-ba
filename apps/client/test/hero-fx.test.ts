import { HEROES, type HeroId, heroes } from "@smtb/config";
import type { ArmyView } from "@smtb/protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Hoa văn cắt giấy dựng bằng Path2D của trình duyệt ngay lúc nạp.
vi.hoisted(() => {
  const path: object = new Proxy({}, { get: () => () => undefined });
  (globalThis as { Path2D?: unknown }).Path2D ??= function Path2D() {
    return path;
  };
});

import { heroSignatures } from "../src/render/fx/signatures/heroes.ts";
import { trades, Trades } from "../src/render/fx/trades.ts";
import { HOME_TRADES, standAt } from "../src/render/home/people.ts";
import { me, objects } from "../src/state/game.ts";

const empty = { food: 0, wood: 0, iron: 0, silver: 0 };
const army = (hero: HeroId | null, over: Partial<ArmyView> = {}, cargo = 0, team: HeroId[] = hero ? [hero] : []): ArmyView => ({
  id: "a", owner: "me", ownerName: "", sect: null, guild: null, hero, mode: "gather", state: "march", path: [[5, 5]], start: 0, speed: 1, size: 3, branch: "mixed",
  own: { heroes: team, troops: {}, initial: 100, target: null, cargo: { ...empty, food: cargo }, gatherEndsAt: null, arriveAt: null, stance: null },
  ...over,
});
const works = (view: ArmyView, foe: string | null = null) => {
  const id = Trades.helper(view);
  return id !== null && trades[id]!.works(view, foe ? ({ kind: foe } as never) : null);
};

beforeEach(() => {
  me.value = { id: "me" } as never;
  objects.clear();
});

describe("hiệp khách nào cũng có hình", () => {
  it("người ra chiêu có hình chiêu riêng, không ai phải dùng bản mặc định", () => {
    expect(HEROES.filter((id) => heroes[id].active && !heroSignatures[id])).toEqual([]);
  });

  it("người có tuyệt kỹ luôn hiệu lực có hình nghề riêng, trên bản đồ hoặc trong sơn môn", () => {
    expect(HEROES.filter((id) => !heroes[id].active && !trades[id] && !HOME_TRADES[id])).toEqual([]);
  });

  it("không ai có hai loại hình, để không giành chỗ nhau", () => {
    expect(HEROES.filter((id) => [heroes[id].active, trades[id], HOME_TRADES[id]].filter(Boolean).length !== 1)).toEqual([]);
  });
});

describe("nghề riêng chỉ hiện khi đang giúp thật", () => {
  it("Giác Không: chỉ khi đánh sơn tặc hoặc ma đầu", () => {
    const fighting = army("giac_khong", { state: "fight" });
    expect([works(fighting, "bandit"), works(fighting, "boss"), works(fighting, "army"), works(fighting, "stronghold")]).toEqual([true, true, false, false]);
  });

  it("Bạch Thạch chỉ lúc gặt lúa, Lão Thiết chỉ lúc đào quặng", () => {
    for (const [i, resource] of (["food", "iron", "wood"] as const).entries()) objects.set(`n${i}`, { id: `n${i}`, kind: "node", resource, level: 1, x: i * 3, y: 2, left: 9, by: null });
    const at = (hero: HeroId) => [0, 3, 6].map((x) => works(army(hero, { state: "gather", path: [[x, 2]] })));
    expect(at("bach_thach")).toEqual([true, false, false]);
    expect(at("lao_thiet")).toEqual([false, true, false]);
  });

  it("A Phúc và Quỷ Tiểu Thất phải đang chở của về, Quỷ Tiểu Thất còn phải là của cướp được", () => {
    expect(works(army("a_phuc", { state: "return" }, 50))).toBe(true);
    expect(works(army("a_phuc", { state: "return" }, 0))).toBe(false);
    expect(works(army("a_phuc", { state: "march" }, 50))).toBe(false);
    expect(works(army("quy_tieu_that", { state: "return", mode: "attack" }, 50))).toBe(true);
    expect(works(army("quy_tieu_that", { state: "return", mode: "gather" }, 50))).toBe(false);
  });

  it("của người khác chở bao nhiêu thì không biết: chỉ đoán với đạo đi thu thập, không để lộ đạo đi cướp", () => {
    const { own: _, ...stranger } = army("a_phuc", { owner: "x", state: "return" });
    expect(works(stranger)).toBe(true);
    expect(works({ ...stranger, hero: "quy_tieu_that", mode: "attack" })).toBe(false);
  });

  it("Diệp Tĩnh giúp cả khi làm phó tướng, người khác thì phải dẫn quân", () => {
    const fight = { state: "fight" } as const;
    expect(works(army("huyen_vi", fight, 0, ["huyen_vi", "diep_tinh"]), "army")).toBe(true);
    // Dẫn quân một mình thì nộ đầy cũng không có chiêu để tung.
    expect(works(army("diep_tinh", fight), "army")).toBe(false);
    expect(works(army("huyen_vi", { state: "return" }, 50, ["huyen_vi", "a_phuc"]))).toBe(false);
  });
});

it("người giúp việc nhà đứng ngoài công trình và không đứng chồng lên ba người thợ", () => {
  const site = { x: 3, y: 1, z: -2, yaw: 0.6, reach: 1.35 };
  const at = standAt(site);
  expect(Math.hypot(at.x - site.x, at.z - site.z)).toBeGreaterThan(site.reach);
  for (const i of [-1, 0, 1]) {
    const [side, ahead] = [i * site.reach * 0.55, site.reach * (i === 0 ? 1.02 : 0.9)];
    const x = site.x + Math.cos(site.yaw) * side + Math.sin(site.yaw) * ahead;
    const z = site.z - Math.sin(site.yaw) * side + Math.cos(site.yaw) * ahead;
    expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThan(0.45);
  }
});
