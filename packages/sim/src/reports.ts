/** Báo cáo trận gửi cho từng người có quân tham gia. */
import { type BranchId, BRANCHES, RESOURCES, type Troops } from "@smtb/config";
import type { ReportPlace, SideReport } from "@smtb/protocol";
import { participants } from "./armies.ts";
import { type Front, sharesOf, type Unit } from "./battles.ts";
import { sideReport } from "./combat.ts";
import type { Game } from "./game.ts";
import { noResources } from "./rules.ts";
import type { Gains } from "./raids.ts";
import { addTroops, armyPower, branchShares, countTroops } from "./troops.ts";

export function placeOf(game: Game, { target, defenders }: Front): ReportPlace {
  const defender = defenders[0];
  if (target.kind === "stronghold") {
    const host = game.player(target.id);
    return { kind: "stronghold", x: host.x, y: host.y, level: host.buildings.main_hall, name: host.name };
  }
  const at = defender ? { x: Math.round(defender.side.x), y: Math.round(defender.side.y) } : { x: 0, y: 0 };
  if (defender?.object) return { kind: defender.object.kind, ...at, level: defender.object.level };
  return { kind: defender?.army?.gatherAt != null ? "node" : "army", ...at, ...(defender && { name: defender.name }) };
}

/** Phần của một bên, chỉ tính quân mất trong trận này. */
function describe({ name, side, object }: Unit): SideReport {
  const before = side.fight.entered;
  const report = sideReport(name, side, before?.troops ?? side.troops);
  if (object?.kind === "boss") {
    return { ...report, troops: {}, initial: Math.ceil(object.maxHp), left: Math.ceil(object.hp), wounded: 0, dead: Math.floor(object.maxHp - object.hp) };
  }
  if (object) return { ...report, wounded: 0, dead: report.initial - report.left };
  return {
    ...report,
    wounded: Math.max(0, report.wounded - (before?.wounded ?? 0)),
    dead: Math.max(0, report.dead - (before?.dead ?? 0)),
  };
}

/** Nhiều đạo cùng phe thì cộng lại, đứng tên đạo đầu tiên. */
function merge(units: readonly Unit[]): SideReport {
  const [first, ...rest] = units.map(describe);
  return rest.reduce(
    (sum, side) => ({
      ...sum,
      troops: addTroops(sum.troops, side.troops),
      initial: sum.initial + side.initial,
      wounded: sum.wounded + side.wounded,
      dead: sum.dead + side.dead,
      left: sum.left + side.left,
    }),
    first!,
  );
}

export function reportBattle(
  game: Game,
  unit: Unit,
  foes: readonly Unit[],
  outcome: "win" | "loss" | "draw",
  role: "attack" | "defend",
  place: ReportPlace,
  gains: Gains,
  xp: number,
): void {
  if (foes.length === 0) return;
  const readers = unit.army ? participants(unit.army) : unit.host ? [unit.host.id] : [];
  if (readers.every((id) => game.player(id).npc)) return;
  const me = describe(unit);
  const foe = merge(foes);
  const log = structuredClone(unit.side.fight.log);
  const shares = unit.army ? sharesOf(unit.army) : [];
  for (const id of readers) {
    const share = shares.length > 1 ? shares.reduce((sum, part) => (part.player === id ? sum + part.share : sum), 0) : 1;
    const loot = noResources();
    for (const key of RESOURCES) loot[key] = Math.floor(gains.loot[key] * share);
    const fragment = gains.fragments.get(id) ?? null;
    game.report(id, {
      kind: "battle",
      outcome,
      role,
      place,
      me,
      foe,
      loot,
      fragment,
      infamy: gains.infamy.get(id) ?? 0,
      xp: Math.round(xp * share),
      log,
    });
  }
  if (role === "attack" && outcome !== "draw") {
    // Đủ để tính tỷ lệ thắng của từng phái, từng nhánh khi hai bên ngang sức.
    const power = armyPower(me.troops, unit.side.heroes);
    const foePower = armyPower(foe.troops, foes.flatMap((other) => other.side.heroes));
    game.track(readers[0] ?? null, "battle", {
      place: place.kind,
      won: outcome === "win",
      troops: me.initial,
      left: countTroops(unit.side.troops),
      ratio: Math.round((foePower / Math.max(1, power)) * 100) / 100,
      sect: me.sect ?? "none",
      foeSect: foe.sect ?? "none",
      branch: mainBranch(me.troops),
      foeBranch: mainBranch(foe.troops),
    });
  }
}

/** Nhánh chiếm từ nửa đạo trở lên, không có thì là quân trộn. */
function mainBranch(troops: Troops): BranchId | "mixed" {
  const shares = branchShares(troops);
  return BRANCHES.find((branch) => shares[branch] >= 0.5) ?? "mixed";
}
