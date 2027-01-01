import { BRANCHES, type BranchId, type Troops } from "@smtb/config";
import { hash2 } from "../common/noise.ts";

/** Một chỗ đứng so với chủ tướng: `ahead` là về phía trước (âm là phía sau), `side` là sang ngang. */
export type Slot = { ahead: number; side: number };

/** Số đệ tử vẽ ra theo độ lớn ước lượng 1–5. */
export function troopCount(size: number, max: number): number {
  const wanted = [5, 9, 14, 19, 24][Math.max(1, Math.min(5, Math.round(size))) - 1]!;
  return Math.min(wanted, max);
}

const ROW = 0.42;
const FILE = 0.34;
const memo = new Map<string, readonly Slot[]>();
function remember(key: string, build: () => Slot[]): readonly Slot[] {
  let slots = memo.get(key);
  if (!slots) memo.set(key, (slots = build()));
  return slots;
}

/** Hàng dọc khi hành quân: ba người một hàng, đạo đông thì bốn. */
export function marchSlots(count: number): readonly Slot[] {
  return remember(`march${count}`, () => {
    const files = count > 15 ? 4 : count > 4 ? 3 : 2;
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / files);
      const inRow = Math.min(files, count - row * files);
      return { ahead: -0.55 - row * ROW - hash2(i, 1) * 0.08, side: ((i % files) - (inRow - 1) / 2) * FILE + (hash2(i, 2) - 0.5) * 0.06 };
    });
  });
}

/** Hàng ngang khi giao chiến, hai cánh hơi vòng lên ôm lấy địch. Hàng đầu ở `ahead` gần 0. */
export function fightSlots(count: number): readonly Slot[] {
  return remember(`fight${count}`, () => {
    const files = Math.max(3, Math.min(8, Math.ceil(Math.sqrt(count * 2.4))));
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / files);
      const inRow = Math.min(files, count - row * files);
      let side = ((i % files) - (inRow - 1) / 2) * 0.32 + (row % 2) * 0.1;
      // Hàng đầu tách ra hai bên, chừa chỗ giữa cho chủ tướng.
      if (row === 0) side += side < 0 ? -0.22 : 0.22;
      return { ahead: side * side * 0.12 - row * 0.36 - hash2(i, 3) * 0.1, side: side + (hash2(i, 4) - 0.5) * 0.08 };
    });
  });
}

/** Đứng vòng quanh mỏ để làm việc. `ahead` và `side` tính từ tâm mỏ. */
export function ringSlots(count: number, radius: number): readonly Slot[] {
  return remember(`ring${count}:${radius}`, () =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + hash2(i, 5) * 0.3;
      const r = radius * (i % 2 === 0 ? 1 : 1.32) + hash2(i, 6) * 0.12;
      return { ahead: Math.cos(angle) * r, side: Math.sin(angle) * r };
    }),
  );
}

/** Áp tiêu: hai hàng người đi kèm hai bên xe, số còn lại đi sau. */
export function escortSlots(count: number): readonly Slot[] {
  return remember(`escort${count}`, () =>
    Array.from({ length: count }, (_, i) => ({ ahead: -0.45 - Math.floor(i / 2) * 0.46, side: (i % 2 === 0 ? -1 : 1) * 0.52 + (hash2(i, 7) - 0.5) * 0.08 })),
  );
}

/** Nhánh của từng người: Hộ Pháp đi trước che chắn, Ám Khí ở sau. Không biết quân số thì chia đều. */
export function branchesOf(count: number, troops: Troops | undefined, seed: number): BranchId[] {
  const total = (branch: BranchId) => (troops?.[`${branch}1`] ?? 0) + (troops?.[`${branch}2`] ?? 0);
  let shares = BRANCHES.map(total);
  if (shares.every((n) => n === 0)) shares = [0.25 + seed * 0.35, 0.3, 0.6 - seed * 0.35];
  const sum = shares.reduce((a, b) => a + b, 0);
  let edge = 0;
  const limits = shares.map((n) => (edge += n / sum));
  return Array.from({ length: count }, (_, i) => BRANCHES[limits.findIndex((limit) => (i + 0.5) / count <= limit + 1e-9)] ?? "ranged");
}
