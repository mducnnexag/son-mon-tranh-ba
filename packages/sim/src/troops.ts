/** Cộng, trừ, đếm quân. Mọi hàm trả về đối tượng mới, trừ hàm có ghi "sửa tại chỗ". */
import {
  type BranchId,
  BRANCHES,
  hero as heroConfig,
  type Modifiers,
  technique as techniqueConfig,
  type TechniqueId,
  TROOPS,
  type TroopId,
  type Troops,
  troops as specs,
} from "@smtb/config";
import type { Army } from "./contract.ts";

/** Tổng số quân. */
export function countTroops(troops: Troops): number {
  let total = 0;
  for (const id of TROOPS) total += troops[id] ?? 0;
  return total;
}

/** Lực chiến của riêng phần quân. */
export function scoreTroops(troops: Troops): number {
  let total = 0;
  for (const id of TROOPS) total += (troops[id] ?? 0) * specs[id].power;
  return total;
}

/** Lực chiến của một đạo: quân, cấp hiệp khách và võ công đang gắn. */
export function armyPower(troops: Troops, heroes: readonly { level: number; techniques: readonly TechniqueId[] }[] = []): number {
  let total = scoreTroops(troops);
  for (const { level, techniques } of heroes) {
    total += level * heroConfig.powerPerLevel + techniques.length * techniqueConfig.power;
  }
  return total;
}

function combine(a: Troops, b: Troops, pick: (x: number, y: number) => number): Troops {
  const out: Troops = {};
  for (const id of TROOPS) {
    const n = pick(a[id] ?? 0, b[id] ?? 0);
    if (n > 0) out[id] = n;
  }
  return out;
}

export function addTroops(a: Troops, b: Troops): Troops {
  return combine(a, b, (x, y) => x + y);
}

/** `a − b`, loại nào không đủ thì còn 0. Cần biết có đủ hay không thì hỏi `hasTroops` trước. */
export function subtractTroops(a: Troops, b: Troops): Troops {
  return combine(a, b, (x, y) => x - y);
}

export function hasTroops(a: Troops, needed: Troops): boolean {
  return TROOPS.every((id) => (a[id] ?? 0) >= (needed[id] ?? 0));
}

/** Nhân rồi làm tròn xuống từng loại. */
export function scaleTroops(troops: Troops, factor: number): Troops {
  return combine(troops, {}, (x) => Math.floor(x * factor));
}

/** Lấy đúng `count` quân, giữ tỷ lệ các loại. Ít hơn `count` thì lấy hết. */
export function takeTroops(troops: Troops, count: number): Troops {
  const total = countTroops(troops);
  if (count >= total) return addTroops(troops, {});
  const taken = scaleTroops(troops, Math.max(0, count) / total);
  let missing = Math.floor(Math.max(0, count)) - countTroops(taken);
  for (const id of TROOPS) {
    if (missing <= 0) break;
    const extra = Math.min(missing, (troops[id] ?? 0) - (taken[id] ?? 0));
    if (extra > 0) taken[id] = (taken[id] ?? 0) + extra;
    missing -= extra;
  }
  return taken;
}

/**
 * Chia `total` quân còn lại về cho từng phần theo tỷ lệ quân đã góp, không mất và không thừa ai.
 * Dùng khi quân tập kết trở về.
 */
export function splitTroops(total: Troops, parts: readonly Troops[]): Troops[] {
  const out: Troops[] = parts.map(() => ({}));
  for (const id of TROOPS) {
    const available = total[id] ?? 0;
    const contributed = parts.reduce((sum, part) => sum + (part[id] ?? 0), 0);
    if (available <= 0 || contributed <= 0) continue;
    let given = 0;
    let seen = 0;
    parts.forEach((part, i) => {
      seen += part[id] ?? 0;
      const upTo = Math.floor((available * seen) / contributed);
      if (upTo > given) out[i]![id] = upTo - given;
      given = upTo;
    });
  }
  return out;
}

/** Phần quân của mỗi nhánh, tổng bằng 1. Không có quân thì mọi nhánh bằng 0. */
export function branchShares(troops: Troops): Record<BranchId, number> {
  const shares: Record<BranchId, number> = { guard: 0, swift: 0, ranged: 0, siege: 0 };
  const total = countTroops(troops);
  if (total <= 0) return shares;
  for (const id of TROOPS) shares[specs[id].branch] += (troops[id] ?? 0) / total;
  return shares;
}

/** Nhánh chiếm từ nửa đạo trở lên, không có thì là quân trộn. */
export function mainBranch(troops: Troops): BranchId | "mixed" {
  const shares = branchShares(troops);
  return BRANCHES.find((branch) => shares[branch] >= 0.5) ?? "mixed";
}

/** Quân của một nhánh và bậc, ví dụ `troopId("guard", 2)` là `guard2`. */
export function troopId(branch: BranchId, tier: 1 | 2): TroopId {
  return `${branch}${tier}`;
}

/** Sức mang của cả đạo. `raiding` thì tính thêm phần chỉ có khi cướp. */
export function carryCapacity(troops: Troops, modifiers: Modifiers = {}, raiding = false): number {
  const bonus = (modifiers.load ?? 0) + (raiding ? (modifiers.raidLoad ?? 0) : 0);
  let load = 0;
  for (const id of TROOPS) load += (troops[id] ?? 0) * specs[id].load;
  return Math.floor(load * (1 + bonus));
}

/** Phần quân của một người trong đạo, kể cả khi đạo gồm quân của nhiều người. */
export function shareOf(army: Army, player: string): Troops {
  if (!army.parts) return army.troops;
  const shares = splitTroops(army.troops, army.parts.map((part) => part.troops));
  return army.parts.reduce<Troops>((sum, part, i) => (part.player === player ? addTroops(sum, shares[i]!) : sum), {});
}
