/**
 * Bãi tập của máy chủ giả: vài trận liên tục quanh sơn môn để làm hiệu ứng và cảnh 3D. KHÔNG phải luật chơi.
 *
 * Trận nào cũng chạy trọn vòng: tỷ võ, mất quân, đầy nộ, tuyệt kỹ kèm trạng thái, phân thắng bại, rồi bày lại.
 * Cả 8 kiểu tuyệt kỹ luôn có người dùng. Thêm đánh úp, sập bẫy và phá tháp theo nhịp.
 *
 * `?mock&cast=on_nhuoc_lan,huyen_vi`: chỉ bày trận cho những người này, tung tuyệt kỹ 5 giây một lần, sát cạnh sơn môn.
 */
import { heroes as heroSpecs, openingDuel, STANCES, structures, type HeroId, type StanceId } from "@smtb/config";
import { STATUS, type ArmyView, type Effect, type MapObject, type StatusId, type StrongholdView, type UnitTick } from "@smtb/protocol";
import { apply, armies, objects, strongholds, units, worldNow } from "../state/game.ts";

type Spot = { x: number; y: number };
/** Người giao chiến: đạo quân có hiệp khách, hoặc sơn môn, trại, ma đầu có sẵn trên bản đồ. */
type Side = { hero: HeroId } | { unit: string; hero?: HeroId };
type Plan = { a: Side[]; b: Side[]; ambush?: boolean };
type Unit = { id: string; side: 0 | 1; hero: HeroId | undefined; initial: number; left: number; rage: number; lost: number; healed: number; status: Map<StatusId, number>; x: number; y: number; army: boolean };
type Battle = { plan: Plan; at: Spot; units: Unit[]; restAt: number };

const rnd = Math.random;
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
const BEATS: Record<StanceId, StanceId> = { attack: "break", break: "defend", defend: "attack" };
/** Số quân một đạo thường mất trong một giây đánh thường. */
const PER_SECOND = 9;

/** Đủ tám kiểu: quét, đánh thẳng, giảm đòn, hút, dội, hồi, độc, kìm (làm yếu, khóa nộ, giữ chân). */
const PLANS: Plan[] = [
  { a: [{ hero: "giac_hai" }], b: [{ hero: "co_kiem_no" }, { hero: "duong_co_hong" }] },
  { a: [{ hero: "vien_dung" }], b: [{ hero: "da_vo_nguyet" }] },
  { a: [{ hero: "huyen_vi" }], b: [{ hero: "on_nhuoc_lan" }] },
  { a: [{ hero: "loan_ngoc_dao" }, { hero: "tong_hanh_chu" }], b: [{ hero: "hong_yen" }] },
  { a: [{ hero: "co_thanh_ly" }], b: [{ hero: "tieu_bat_y" }] },
  { a: [{ hero: "duong_vo_anh" }], b: [{ hero: "han_bich_van" }], ambush: true },
];

export type Arena = {
  home: Spot;
  /** Ô trống gần một chỗ. */
  cell(near: Spot, radius: number): Spot;
  free(x: number, y: number): boolean;
  serial(): string;
  /** Môn phái máy để cho quân công thành. */
  victim?: StrongholdView | undefined;
  camp?: string | undefined;
  boss?: string | undefined;
};

export function startBattles(arena: Arena): { besiege(id: string, hero: HeroId): void } {
  const { home, serial } = arena;
  const cast = (new URLSearchParams(location.search).get("cast") ?? "").split(",").filter((id): id is HeroId => id in heroSpecs);
  const taken: Spot[] = [home, ...[...strongholds.values()], ...[...objects.values()].filter((o) => o.kind !== "boss")];
  /** Chỗ rộng cho hai bên, cách trận khác đủ xa để cảnh 3D không ghép nhầm đối thủ. */
  const field = (reach: number): Spot => {
    let best = arena.cell(home, reach);
    for (let i = 0; i < 400; i++) {
      const at = arena.cell(home, reach);
      const open = [-1, 0, 1, 2].every((dx) => [-1, 0, 1].every((dy) => arena.free(at.x + dx, at.y + dy)));
      if (!open || Math.hypot(at.x - home.x, at.y - home.y) < 4) continue;
      best = at;
      if (taken.every((t) => Math.hypot(t.x - at.x, t.y - at.y) > (battles.some((b) => b.at === t) ? 6 : 2.4))) break;
    }
    taken.push(best);
    return best;
  };
  const battles: Battle[] = [];
  const add = (plan: Plan, reach: number, at?: Spot) => battles.push({ plan, at: at ?? field(reach), units: [], restAt: 0 });

  if (cast.length) for (const hero of cast) add({ a: [{ hero }], b: [{ hero: "giac_khong" }, { hero: "nhat_dau" }] }, 7);
  else {
    PLANS.forEach((plan, i) => add(plan, 9 + i * 1.6));
    const { victim, camp, boss } = arena;
    if (victim) add({ a: [{ hero: "mac_dien" }], b: [{ unit: victim.id, hero: "lo_dai_chuy" }] }, 0, victim);
    for (const [unit, hero] of [[camp, "giac_khong"], [boss, "tham_truong_phong"]] as const) {
      const at = unit && objects.get(unit);
      if (at) add({ a: [{ hero }], b: [{ unit }] }, 0, at);
    }
  }

  const ownerOf = (side: 0 | 1): StrongholdView => {
    const list = [...strongholds.values()].slice(1);
    return pick(list.filter((s) => (s.guild === "TLM") === (side === 0)));
  };
  function muster(battle: Battle): void {
    const { plan, at } = battle;
    const many = plan.b.length > 1;
    battle.units = [...plan.a.map((s) => [s, 0] as const), ...plan.b.map((s) => [s, 1] as const)].map(([side, which], i): Unit => {
      const index = which === 0 ? i : i - plan.a.length;
      // Bên công đứng trái, bên thủ đứng phải; có hai người thì tách nhau ra.
      const x = which === 0 ? at.x - ("unit" in plan.b[0]! ? 1.5 : 0) : at.x + 1.4;
      const y = at.y + (which === 0 ? (plan.a.length > 1 ? index * 1.6 - 0.8 : 0) : many ? index * 1.8 - 0.9 : 0);
      const hero = side.hero;
      const initial = int(700, 1_400);
      const base = { side: which, hero, initial, left: initial, rage: cast.length ? 80 : int(10, 70), lost: 0, healed: 0, status: new Map<StatusId, number>() };
      if ("unit" in side) return { ...base, id: side.unit, x: at.x, y: at.y, army: false };
      const id = serial();
      const owner = ownerOf(which);
      const view: ArmyView = {
        id,
        owner: owner.id,
        ownerName: owner.name,
        sect: heroSpecs[side.hero].sect,
        guild: owner.guild,
        hero: side.hero,
        mode: "attack",
        state: "fight",
        path: [[x, y]],
        start: worldNow(),
        speed: 0.25,
        size: int(2, 5),
        branch: side.hero === "mac_dien" ? "siege" : pick(["guard", "swift", "ranged", "mixed"] as const),
      };
      apply({ t: "see", d: { armies: [view] } });
      return { ...base, id, x, y, army: true };
    });
    for (const u of battle.units) {
      if (u.army) continue;
      const home = strongholds.get(u.id);
      const camp = objects.get(u.id);
      if (home) apply({ t: "strongholds", d: { set: [{ ...home, underAttack: true }] } });
      if (camp?.kind === "bandit") apply({ t: "see", d: { objects: [{ ...camp, fighting: true }] } });
    }
    const [a] = battle.units.filter((u) => u.side === 0);
    const [b] = battle.units.filter((u) => u.side === 1);
    const list: Effect[] = [{ kind: "battle_start", x: at.x, y: at.y }];
    if (plan.ambush) list.push({ kind: "ambush", x: at.x, y: at.y, unit: a!.id, target: b!.id });
    if (a!.hero && b!.hero) {
      const [mine, theirs] = [pick(STANCES), pick(STANCES)];
      const winner = mine === theirs ? null : BEATS[mine] === theirs ? a! : b!;
      winner?.status.set("morale", Infinity);
      list.push({ kind: "duel", x: at.x, y: at.y, a: { unit: a!.id, hero: a!.hero, stance: mine }, b: { unit: b!.id, hero: b!.hero, stance: theirs }, winner: winner?.id ?? null });
    }
    apply({ t: "effects", d: { list } });
  }

  const hurt = (u: Unit, n: number): number => {
    const lost = Math.min(Math.round(n), Math.max(0, u.left));
    u.left -= lost;
    u.lost += lost;
    return lost;
  };
  function signature(battle: Battle, u: Unit): void {
    const skill = heroSpecs[u.hero!].active;
    if (!skill) return;
    const now = worldNow();
    const foes = battle.units.filter((f) => f.side !== u.side && f.left > 0);
    const mark = (who: Unit, status: StatusId, seconds: number) => who.status.set(status, now + seconds * 1000);
    const strike = (targets: Unit[], seconds: number) => targets.map((t) => ({ unit: t.id, lost: hurt(t, seconds * PER_SECOND * (0.85 + rnd() * 0.3)) }));
    let hits: { unit: string; lost: number }[] = [];
    let healed: { unit: string; count: number }[] | undefined;
    switch (skill.kind) {
      case "guard":
        mark(u, "guard", skill.durationSec);
        break;
      case "sweep":
        hits = strike(foes, skill.seconds);
        break;
      case "frontal":
        hits = strike(foes.slice(0, skill.maxTargets), skill.seconds + (skill.perLost ?? 0) * (1 - u.left / u.initial) + (skill.perSiege ?? 0) * 0.6);
        break;
      case "lifesteal":
        mark(u, "lifesteal", skill.durationSec);
        break;
      case "reflect":
        mark(u, "reflect", skill.durationSec);
        break;
      case "renew":
        healed = battle.units
          .filter((f) => f.side === u.side && f.left > 0)
          .slice(0, 2)
          .map((f) => {
            const count = Math.min(f.initial - f.left, Math.round(f.initial * skill.share));
            f.left += count;
            f.healed += count;
            return { unit: f.id, count };
          });
        break;
      case "poison":
        if (foes[0]) {
          mark(foes[0], "poison", skill.durationSec);
          hits = [{ unit: foes[0].id, lost: 0 }];
        }
        break;
      case "hinder":
        hits = strike(foes.slice(0, 1), skill.seconds);
        if (foes[0]) {
          if (skill.weaken > 0) mark(foes[0], "weaken", skill.durationSec);
          if (skill.rage >= 1) mark(foes[0], "mute", skill.durationSec);
          if (skill.hold) mark(foes[0], "hold", skill.durationSec);
        }
    }
    apply({ t: "effects", d: { list: [{ kind: "signature", unit: u.id, hero: u.hero!, x: u.x, y: u.y, hits, ...(healed && { healed }) }] } });
  }

  function disband(battle: Battle): void {
    const winner = battle.units.find((u) => u.left > u.initial * 0.06)?.id ?? null;
    apply({ t: "effects", d: { list: [{ kind: "battle_end", x: battle.at.x, y: battle.at.y, winner }] } });
    apply({ t: "see", d: { gone: battle.units.filter((u) => u.army).map((u) => u.id) } });
    for (const u of battle.units) {
      if (u.army) continue;
      units.delete(u.id);
      const home = strongholds.get(u.id);
      const camp = objects.get(u.id);
      if (home) apply({ t: "strongholds", d: { set: [{ ...home, underAttack: false }] } });
      if (camp?.kind === "bandit") apply({ t: "see", d: { objects: [{ ...camp, fighting: false }] } });
    }
    battle.units = [];
    battle.restAt = worldNow() + 4_000;
  }

  function tick(): void {
    const now = worldNow();
    const ticks: UnitTick[] = [];
    for (const battle of [...battles]) {
      if (!battle.units.length) {
        if (now < battle.restAt) continue;
        muster(battle);
      }
      for (const u of battle.units) {
        for (const [status, until] of u.status) if (until <= now) u.status.delete(status);
        u.lost = u.healed = 0;
      }
      for (const u of battle.units) {
        if (u.left <= 0) continue;
        const foes = battle.units.filter((f) => f.side !== u.side && f.left > 0);
        const target = foes[0];
        if (!target) continue;
        let blow = PER_SECOND * (0.7 + rnd() * 0.6) * (u.status.has("weaken") ? 0.8 : 1) * (u.status.has("morale") ? 1 + openingDuel.morale : 1) * (target.status.has("guard") ? 0.6 : 1);
        if (target.status.has("poison")) blow += PER_SECOND * 0.35;
        const dealt = hurt(target, blow);
        if (target.status.has("reflect")) hurt(u, dealt * 0.35);
        if (u.status.has("lifesteal")) {
          const back = Math.min(u.initial - u.left, Math.round(dealt * 0.6));
          u.left += back;
          u.healed += back;
        }
        if (!u.hero || !heroSpecs[u.hero].active || u.status.has("mute")) continue;
        u.rage += cast.length ? 20 : 5.5 * (u.status.has("weaken") ? 0.5 : 1);
        if (u.rage >= 100) {
          u.rage = 0;
          signature(battle, u);
        }
      }
      for (const u of battle.units) {
        const bits = [...u.status.keys()].reduce((sum, s) => sum | STATUS[s], 0);
        ticks.push([u.id, Math.round((u.left / u.initial) * 1000), Math.min(100, Math.round(u.rage)), u.lost, u.healed, bits]);
      }
      const beaten = ([0, 1] as const).some((side) => battle.units.filter((u) => u.side === side).every((u) => u.left <= u.initial * 0.06));
      // Ma đầu và sơn môn máy thì không bao giờ hết quân: đánh một lúc rồi bên công rút.
      if (beaten) disband(battle);
    }
    if (ticks.length) apply({ t: "fight", d: { units: ticks } });
  }
  tick();
  setInterval(tick, 1_000);
  if (!cast.length) startStructures(arena, field);

  return {
    /** Quân địch tới nơi: đánh vào một sơn môn cho tới khi tan. */
    besiege(id, hero) {
      const at = strongholds.get(id);
      if (!at) return;
      battles.push({ plan: { a: [{ hero }], b: [{ unit: id }] }, at, units: [], restAt: 0 });
      setTimeout(() => {
        const index = battles.findIndex((b) => "unit" in b.plan.b[0]! && b.plan.b[0]!.unit === id);
        if (index < 0) return;
        if (battles[index]!.units.length) disband(battles[index]!);
        battles.splice(index, 1);
      }, 45_000);
    },
  };
}

/** Tháp của đồng bang, tháp địch đang bị phá, bẫy thấy được; bẫy sập và tháp đổ theo nhịp rồi dựng lại. */
function startStructures({ serial }: Arena, field: (reach: number) => Spot): void {
  const list = [...strongholds.values()];
  const friend = list.find((s, i) => i > 0 && s.guild === "TLM") ?? list[0]!;
  const foe = list.find((s) => s.guild !== "TLM") ?? list.at(-1)!;
  const make = (id: string, kind: "trap" | "tower", owner: StrongholdView, at: Spot, readyIn = -60_000): MapObject => ({
    id,
    kind,
    owner: owner.id,
    ownerName: owner.name,
    guild: owner.guild,
    ...at,
    readyAt: worldNow() + readyIn,
    expiresAt: worldNow() + readyIn + structures[kind].lifeMs,
  });
  const foeTower = make("s_foe", "tower", foe, field(12));
  const friendTower = make("s_friend", "tower", friend, field(10));
  const building = make("s_new", "tower", friend, field(14), structures.tower.buildSec * 1000);
  const trap = make("s_trap", "trap", friend, field(9));
  apply({ t: "see", d: { objects: [foeTower, friendTower, building, trap] } });

  const wreck = (): ArmyView => ({
    id: serial(),
    owner: friend.id,
    ownerName: friend.name,
    sect: friend.sect,
    guild: friend.guild,
    hero: "mac_dien",
    mode: "attack",
    state: "demolish",
    path: [[foeTower.x - 1, foeTower.y]],
    start: worldNow(),
    speed: 0.2,
    size: 4,
    branch: "siege",
  });
  let crew = wreck();
  apply({ t: "see", d: { armies: [crew] } });
  setInterval(() => {
    if (objects.has(foeTower.id)) {
      apply({ t: "effects", d: { list: [{ kind: "structure_down", x: foeTower.x, y: foeTower.y, structure: "tower" }] } });
      apply({ t: "see", d: { gone: [foeTower.id, crew.id] } });
    } else {
      crew = wreck();
      apply({ t: "see", d: { objects: [foeTower], armies: [crew] } });
    }
  }, 14_000);

  /** Một đạo địch đi ngang, giẫm bẫy, kẹt lại rồi đi tiếp. */
  let victim: string | null = null;
  setInterval(() => {
    if (victim) {
      apply({ t: "see", d: { gone: [victim], objects: [trap] } });
      victim = null;
      return;
    }
    victim = serial();
    const walker: ArmyView = {
      id: victim,
      owner: foe.id,
      ownerName: foe.name,
      sect: foe.sect,
      guild: foe.guild,
      hero: "quy_tieu_that",
      mode: "gather",
      state: "march",
      path: [[trap.x - 2, trap.y], [trap.x, trap.y], [trap.x + 5, trap.y]],
      start: worldNow(),
      speed: 0.4,
      size: 3,
      branch: "swift",
    };
    const id = victim;
    apply({ t: "see", d: { armies: [walker] } });
    setTimeout(() => {
      if (!armies.has(id)) return;
      apply({ t: "effects", d: { list: [{ kind: "trap", x: trap.x, y: trap.y, unit: id, lost: int(40, 90) }] } });
      apply({ t: "see", d: { gone: [trap.id], armies: [{ ...walker, path: [[trap.x, trap.y]], start: worldNow() }] } });
    }, 5_000);
  }, 16_000);

  /** Một đạo đồng bang nấp gần đó: người cùng bang mới thấy. */
  const hide: ArmyView = { ...wreck(), id: serial(), sect: "duong_mon", hero: "duong_vo_anh", mode: "ambush", state: "ambush", path: [[0, 0]], size: 2, branch: "ranged", hidden: true };
  const nest = field(8);
  apply({ t: "see", d: { armies: [{ ...hide, path: [[nest.x, nest.y]] }] } });
}
