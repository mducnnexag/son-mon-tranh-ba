/** Chọn quân cho một đạo. Chỉ tính toán, không đọc trạng thái. */
import { BRANCHES, COUNTERS, type BranchId, type TroopId, type Troops } from "@smtb/config";
import { branchShares, countTroops, takeTroops } from "@smtb/sim/shared";

/** Lấy từ trên xuống theo thứ tự cho tới khi đủ `cap`. */
function fill(available: Troops, cap: number, order: readonly TroopId[]): Troops {
  const picked: Troops = {};
  let room = Math.max(0, cap);
  for (const id of order) {
    const n = Math.min(room, available[id] ?? 0);
    if (n > 0) picked[id] = n;
    room -= n;
  }
  return picked;
}

const only = (available: Troops, ids: readonly TroopId[]): Troops => Object.fromEntries(ids.flatMap((id) => (available[id] ? [[id, available[id]]] : [])));

/** Đông nhất có thể: bậc Nội Môn trước, trong một bậc thì giữ tỷ lệ các nhánh. */
export function mostTroops(available: Troops, cap: number): Troops {
  const elite = takeTroops(only(available, ["guard2", "swift2", "ranged2"]), cap);
  return { ...elite, ...takeTroops(only(available, ["guard1", "swift1", "ranged1"]), cap - countTroops(elite)) };
}

/** Ba nhánh bằng nhau. Nhánh nào thiếu thì hai nhánh kia bù. */
export function balancedTroops(available: Troops, cap: number): Troops {
  const have = (b: BranchId) => (available[`${b}1`] ?? 0) + (available[`${b}2`] ?? 0);
  const picked: Troops = {};
  let room = Math.max(0, cap);
  [...BRANCHES]
    .sort((a, b) => have(a) - have(b))
    .forEach((branch, i) => {
      const share = fill(available, Math.floor(room / (BRANCHES.length - i)), [`${branch}2`, `${branch}1`]);
      Object.assign(picked, share);
      room -= countTroops(share);
    });
  return picked;
}

/** Nhánh đông nhất của địch, hoặc `null` nếu địch trộn đều, không nhánh nào vượt 40%. */
export function mainBranch(foe: Troops): BranchId | null {
  const shares = branchShares(foe);
  const top = BRANCHES.reduce((best, b) => (shares[b] > shares[best] ? b : best));
  return shares[top] > 0.4 ? top : null;
}

/** Nhánh khắc được `foe`. */
export const counterOf = (foe: BranchId): BranchId => BRANCHES.find((b) => COUNTERS[b] === foe)!;

/** Ưu tiên nhánh khắc địch, rồi nhánh ngang với địch, cuối cùng mới tới nhánh bị địch khắc. */
export function counterTroops(available: Troops, cap: number, foe: BranchId): Troops {
  const order = [counterOf(foe), foe, COUNTERS[foe]];
  return fill(available, cap, order.flatMap((b): TroopId[] => [`${b}2`, `${b}1`]));
}

/** Đội hình lần trước, cắt bớt cho vừa số quân đang có và cỡ đạo hiện tại. */
export function restoreTroops(saved: Troops, available: Troops, cap: number): Troops {
  const possible: Troops = {};
  for (const [id, n] of Object.entries(saved) as [TroopId, number][]) {
    const m = Math.min(n, available[id] ?? 0);
    if (m > 0) possible[id] = m;
  }
  return takeTroops(possible, cap);
}
