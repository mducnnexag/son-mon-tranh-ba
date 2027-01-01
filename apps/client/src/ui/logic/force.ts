/** Chọn quân cho một đạo. Chỉ tính toán, không đọc trạng thái. */
import { army, COUNTERS, unlocks, type BranchId, type Modifiers, type TroopId, type Troops } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { branchShares, carryCapacity, countTroops, takeTroops } from "@smtb/sim/shared";

/** Ba nhánh trong vòng khắc chế. Cơ Quan đứng ngoài: không khắc ai, không ai khắc, và yếu khi giao chiến. */
export const FIGHTERS = ["guard", "swift", "ranged"] as const satisfies readonly BranchId[];
export type Fighter = (typeof FIGHTERS)[number];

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
const SIEGE = ["siege2", "siege1"] as const satisfies readonly TroopId[];

/** Chỗ còn trống sau khi đã lấy hết quân biết đánh thì mới tới Cơ Quan. */
const topUp = (picked: Troops, available: Troops, cap: number): Troops => ({ ...picked, ...fill(available, cap - countTroops(picked), SIEGE) });

/** Mạnh nhất có thể: bậc Nội Môn trước, trong một bậc thì giữ tỷ lệ các nhánh, Cơ Quan sau cùng. */
export function mostTroops(available: Troops, cap: number): Troops {
  const elite = takeTroops(only(available, ["guard2", "swift2", "ranged2"]), cap);
  return topUp({ ...elite, ...takeTroops(only(available, ["guard1", "swift1", "ranged1"]), cap - countTroops(elite)) }, available, cap);
}

/** Ba nhánh bằng nhau. Nhánh nào thiếu thì hai nhánh kia bù. */
export function balancedTroops(available: Troops, cap: number): Troops {
  const have = (b: BranchId) => (available[`${b}1`] ?? 0) + (available[`${b}2`] ?? 0);
  const picked: Troops = {};
  let room = Math.max(0, cap);
  [...FIGHTERS]
    .sort((a, b) => have(a) - have(b))
    .forEach((branch, i) => {
      const share = fill(available, Math.floor(room / (FIGHTERS.length - i)), [`${branch}2`, `${branch}1`]);
      Object.assign(picked, share);
      room -= countTroops(share);
    });
  return topUp(picked, available, cap);
}

/** Nhánh đông nhất của địch trong vòng khắc chế, hoặc `null` nếu địch trộn đều, không nhánh nào vượt 40%. */
export function mainBranch(foe: Troops): Fighter | null {
  const shares = branchShares(foe);
  const top = FIGHTERS.reduce<Fighter>((best, b) => (shares[b] > shares[best] ? b : best), "guard");
  return shares[top] > 0.4 ? top : null;
}

/** Nhánh khắc được `foe`. */
export const counterOf = (foe: Fighter): Fighter => FIGHTERS.find((b) => COUNTERS[b] === foe)!;

/** Ưu tiên nhánh khắc địch, rồi nhánh ngang với địch, sau nữa mới tới nhánh bị địch khắc. */
export function counterTroops(available: Troops, cap: number, foe: Fighter): Troops {
  const last = FIGHTERS.find((b) => COUNTERS[foe] === b)!;
  return topUp(fill(available, cap, [counterOf(foe), foe, last].flatMap((b): TroopId[] => [`${b}2`, `${b}1`])), available, cap);
}

/** Phần Cơ Quan nên mang khi đánh sơn môn: vừa đủ làm tường mất tác dụng thì thôi, nhiều hơn nữa chỉ làm đạo quân yếu đi. */
const SIEGE_SHARE = Math.min(0.25, 1 / army.siegeWallBreak);
/** Đội hình cướp sơn môn: một phần tư là Cơ Quan, còn lại là quân khắc địch nếu đã biết địch có gì. */
export function raidTroops(available: Troops, cap: number, foe: Fighter | null): Troops {
  const siege = Math.min((available.siege1 ?? 0) + (available.siege2 ?? 0), Math.floor(Math.min(cap, countTroops(available)) * SIEGE_SHARE));
  const fighters = { ...available, siege1: 0, siege2: 0 };
  return topUp(foe ? counterTroops(fighters, cap - siege, foe) : mostTroops(fighters, cap - siege), available, cap);
}

/** Chở được nhiều nhất: Cơ Quan trước, chỗ còn lại là quân biết đánh để giữ hàng. */
export function haulTroops(available: Troops, cap: number): Troops {
  const siege = fill(available, cap, SIEGE);
  return { ...siege, ...mostTroops({ ...available, siege1: 0, siege2: 0 }, cap - countTroops(siege)) };
}

/** Mang dư chừng này so với số còn thiếu, để rơi rớt dọc đường vẫn đủ. */
const SPARE = 0.15;
/**
 * Ít người nhất mà vẫn gánh đủ `need`, cộng chút dư. Đi vừa đủ người thì gánh nhanh đầy và về sớm.
 * Không đủ người thì lấy hết những ai đi được.
 */
export function loadTroops(available: Troops, cap: number, need: number, modifiers: Modifiers = {}): Troops {
  const enough = (n: number) => carryCapacity(haulTroops(available, n), modifiers) >= need * (1 + SPARE);
  let [low, high] = [0, Math.min(cap, countTroops(available))];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (enough(mid)) high = mid;
    else low = mid + 1;
  }
  return haulTroops(available, low);
}

/** Phần sức tường Sơn Môn mà đạo này bỏ qua được, 0 tới 1. */
export function wallIgnored(troops: Troops, wallBreak = 0): number {
  const total = countTroops(troops);
  const siege = (troops.siege1 ?? 0) + (troops.siege2 ?? 0);
  return total > 0 ? Math.min(1, (siege / total) * army.siegeWallBreak * (1 + wallBreak)) : 0;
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

/** Đem đi hết người rồi, hoặc đã đầy đạo. */
export const tookAll = (sent: Troops, available: Troops, cap: number): boolean => countTroops(sent) >= Math.min(cap, countTroops(available));

/**
 * Số quân mở sẵn theo lần trước. Lần trước đem hết thì trả về `null` để gợi ý lại từ đầu: giữ con số cũ thì người mới luyện
 * thêm cứ nằm nhà mãi mà chủ nhà không hay. Chưa đi kiểu này bao giờ, hoặc không còn ai như lần trước, cũng là `null`.
 */
export function habitTroops(saved: { troops: Troops; all?: boolean } | null, available: Troops, cap: number): Troops | null {
  if (!saved || saved.all) return null;
  const troops = restoreTroops(saved.troops, available, cap);
  return countTroops(troops) > 0 ? troops : null;
}

/** Quân ảo của Hành Tẩu và Bí Cảnh: nhánh nào cũng có đủ một đạo, bậc theo Diễn Võ Trường. */
export function virtualTroops({ buildings, armySize }: Pick<PlayerView, "buildings" | "armySize">): Troops {
  const tier = buildings.training >= unlocks.secondTier ? 2 : 1;
  return Object.fromEntries((["guard", "swift", "ranged"] as const).map((branch) => [`${branch}${tier}`, armySize]));
}
