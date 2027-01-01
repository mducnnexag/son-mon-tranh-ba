import { heroes as heroSpecs, type BranchId, TROOPS, troops as troopSpecs } from "@smtb/config";
import type { ArmyView, StrongholdView } from "@smtb/protocol";
import { positionAt } from "@smtb/sim/shared";
import { armies, objects, strongholds, units } from "../../state/game.ts";
import { modelSize } from "../common/model-size.ts";
import { clamp, lerp } from "../common/noise.ts";
import { QUALITY } from "../common/quality.ts";
import { bossScale } from "../map/boss-pose.ts";
import { SIEGE_RADIUS } from "../map/armies.ts";
import { arcSpot, lineTo, rankSpot } from "../map/battle-line.ts";
import type { Fighter } from "../map/fights.ts";
import { branchesOf, fightSlots, mixOf, type Slot, troopCount } from "../map/formation.ts";
import { armyRelation, sizeOf, strongholdModel, strongholdRelation } from "../map/relations.ts";
import type { Detail } from "../map/view-frame.ts";
import { AURAS } from "./auras.ts";
import type { Unit } from "./context.ts";
import { troopsOfSize } from "./intensity.ts";

const LONG_AGO = -1e6;
/** Thanh quân: lệch về phía quân mình và cao hơn đầu chủ tướng chừng này, giống cảnh. */
const BAR = { back: 0.42, up: 1.15 };

type Spot = { x: number; y: number; z: number; yaw?: number };

function create(id: string): Unit | null {
  const army = armies.get(id);
  const home = army ? undefined : strongholds.get(id);
  const object = army || home ? undefined : objects.get(id);
  if (!army && !home && object?.kind !== "bandit" && object?.kind !== "boss") return null;
  const kind = army ? "army" : home ? "stronghold" : (object!.kind as "bandit" | "boss");
  return {
    id,
    kind,
    relation: army ? armyRelation(army) : home ? strongholdRelation(home) : "foe",
    side: "other",
    sect: army?.sect ?? home?.sect ?? null,
    hero: army?.hero ?? null,
    branch: army?.branch ?? "mixed",
    size: army?.size ?? (home ? 5 : object!.kind === "boss" ? 5 : 2),
    total: totalOf(army, home, object && "level" in object ? object.level : 1),
    x: 0,
    y: 0,
    z: 0,
    leadX: 0,
    leadY: 0,
    leadZ: 0,
    aimX: 0,
    aimZ: 0,
    barX: 0,
    barY: 0,
    barZ: 0,
    yaw: 0,
    radius: kind === "army" ? 0.95 : kind === "stronghold" ? 1.95 : kind === "boss" ? 1.1 : 1.15,
    tall: home ? modelSize(strongholdModel(home.sect, home.level)).y : object?.kind === "boss" ? modelSize("boss").y : object?.kind === "bandit" ? modelSize(`camp:${sizeOf(object.level)}`).y : 0,
    left: units.get(id)?.left ?? 1000,
    rage: units.get(id)?.rage ?? 0,
    status: units.get(id)?.status ?? 0,
    turn: 0,
    tickAt: LONG_AGO,
    strikeAt: LONG_AGO,
    castAt: LONG_AGO,
    recoilAt: LONG_AGO,
    recoil: 0,
    pushX: 0,
    pushZ: 0,
    bleed: 0,
    owedLost: 0,
    owedShare: 0,
    owedHeal: 0,
    aura: new Float32Array(AURAS.length),
  };
}

function totalOf(army: ArmyView | undefined, home: StrongholdView | undefined, level: number): number {
  if (army) return army.own?.initial || troopsOfSize(army.size);
  // Sơn môn và trại không báo quân số: đoán theo cấp, chỉ để chọn cỡ chữ và độ mạnh của hình.
  return home ? 300 + home.level * 220 : 150 + level * 140;
}

/** Các nhánh thật sự có quân của đạo mình, để đạo trộn không ra đòn của nhánh không có ai. */
export function branchesIn(id: string): BranchId[] | undefined {
  const troops = armies.get(id)?.own?.troops;
  if (!troops) return undefined;
  const found = new Set<BranchId>();
  for (const key of TROOPS) if ((troops[key] ?? 0) > 0) found.add(troopSpecs[key].branch);
  return found.size ? [...found] : undefined;
}

type Block = { x: number; z: number; radius: number };

/** Khối đệ tử của một đạo đang đánh, tính theo đúng thế trận mà cảnh bày. */
function blockOf(army: ArmyView, foe: Fighter, now: number): Block {
  const slots = fightSlots(mixOf(branchesOf(troopCount(army.size, QUALITY[0]!.troopsPerArmy), army.own?.troops, 0.5, army.branch)));
  const mean: Slot = { ahead: 0, side: 0 };
  for (const slot of slots) {
    mean.ahead += slot.ahead / slots.length;
    mean.side += slot.side / slots.length;
  }
  const spread = Math.sqrt(slots.reduce((sum, s) => sum + (s.ahead - mean.ahead) ** 2 + (s.side - mean.side) ** 2, 0) / slots.length);
  const at = positionAt(army, now);
  const from = { x: at.x + 0.5, z: at.y + 0.5 };
  const to = { x: foe.x + 0.5, z: foe.y + 0.5 };
  const line = lineTo(from, to);
  const out = { x: 0, z: 0, radius: clamp(spread * 1.45, 0.7, 1.5) };
  if (foe.kind === "army") rankSpot(from, to, line, mean, 0, out);
  else arcSpot(to, line, SIEGE_RADIUS[foe.kind], mean.side, -mean.ahead, out);
  return out;
}

/** Những bên đang giao chiến và việc ai đánh ai, giữ qua các khung hình. */
export class Roster {
  readonly units = new Map<string, Unit>();
  /** Đối thủ của từng bên. */
  readonly foes = new Map<string, Unit>();
  /** Số trận đang diễn ra trên màn hình. */
  fights = 0;
  #pairs: ReadonlyMap<string, Fighter> | null = null;
  /** Giữa khối đệ tử của từng đạo. Đạo đang đánh thì đứng yên nên chỉ tính lại khi bảng ghép cặp đổi. */
  #blocks = new Map<string, Block>();

  /** Cập nhật khi bảng ghép cặp đổi. Trả về những bên vừa rời trận. */
  pair(pairs: ReadonlyMap<string, Fighter>, now: number): Unit[] | null {
    if (pairs === this.#pairs) return null;
    this.#pairs = pairs;
    this.foes.clear();
    this.#blocks.clear();
    for (const [id, foe] of pairs) {
      const army = armies.get(id);
      if (army) this.#blocks.set(id, blockOf(army, foe, now));
      const unit = this.find(id);
      const other = this.find(foe.id);
      if (!unit || !other) continue;
      this.foes.set(id, other);
      if (!this.foes.has(other.id) && !pairs.has(other.id)) this.foes.set(other.id, unit);
    }
    let gone: Unit[] | null = null;
    for (const [id, unit] of this.units) {
      const foe = this.foes.get(id);
      if (!foe) {
        (gone ??= []).push(unit);
        this.units.delete(id);
        continue;
      }
      const involved = unit.relation === "mine" || foe.relation === "mine";
      const friendly = unit.relation !== "foe" || foe.relation !== "foe";
      unit.side = unit.relation === "mine" ? "mine" : unit.relation === "ally" ? "ally" : involved || friendly ? "foe" : "other";
    }
    this.fights = Math.ceil(this.units.size / 2);
    return gone;
  }

  /** Bên mang mã này, dựng mới nếu chưa biết. `null` khi nó không có trên bản đồ. */
  find(id: string): Unit | null {
    const known = this.units.get(id);
    if (known) return known;
    const made = create(id);
    if (made) this.units.set(id, made);
    return made;
  }

  /** Đặt lại chỗ đứng theo cảnh. Trả về `false` khi không biết nó ở đâu. */
  place(unit: Unit, spot: Spot | null, view: { detail: Detail; distance: number }, ground: (x: number, z: number) => number): boolean {
    if (!spot) return false;
    const yaw = (unit.yaw = spot.yaw ?? unit.yaw);
    unit.leadX = unit.x = unit.aimX = unit.barX = spot.x;
    unit.leadY = unit.y = unit.barY = spot.y;
    unit.leadZ = unit.z = unit.aimZ = unit.barZ = spot.z;
    if (unit.kind !== "army") {
      unit.barY += unit.tall * (unit.kind === "boss" ? bossScale(view.distance) : 1);
      return true;
    }
    const grow = view.detail === "near" ? 1 : clamp(view.distance / 26, 1.15, 1.9);
    unit.barX -= Math.sin(yaw) * BAR.back * grow;
    unit.barY += BAR.up * grow;
    unit.barZ -= Math.cos(yaw) * BAR.back * grow;
    // Nhìn xa hơn thì cảnh chỉ vẽ chủ tướng, nên đòn đánh thường cũng dồn về chủ tướng.
    const block = view.detail === "near" ? this.#blocks.get(unit.id) : undefined;
    unit.x = block?.x ?? spot.x - Math.sin(yaw) * 0.2 * grow;
    unit.z = block?.z ?? spot.z - Math.cos(yaw) * 0.2 * grow;
    unit.y = ground(unit.x, unit.z);
    unit.radius = block?.radius ?? 0.8 * grow;
    unit.aimX = lerp(unit.leadX, unit.x, 0.45);
    unit.aimZ = lerp(unit.leadZ, unit.z, 0.45);
    return true;
  }

  clear(): void {
    this.units.clear();
    this.foes.clear();
    this.#blocks.clear();
    this.#pairs = null;
    this.fights = 0;
  }
}

/** Hiệp khách có tuyệt kỹ chủ động hay không: không có thì nộ đầy cũng chẳng tung gì. */
export const canCast = (unit: Unit): boolean => unit.hero !== null && heroSpecs[unit.hero].active !== undefined;
