import { BRANCHES, type BranchId, type Troops } from "@smtb/config";
import { hash2 } from "../common/noise.ts";

/** Một chỗ đứng so với chủ tướng: `ahead` là về phía trước (âm là phía sau), `side` là sang ngang. */
export type Slot = { ahead: number; side: number };
/** Số người của từng nhánh trong đội hình. Chỗ đứng luôn xếp theo thứ tự nhánh trong `BRANCHES`. */
export type Mix = Record<BranchId, number>;

/** Một cỗ máy chiếm chỗ bằng ngần này người, và một đạo không vẽ quá `MACHINES` cỗ. */
const MACHINE_ROOM = 2.5;
const MACHINES = 6;

/** Số đệ tử vẽ ra theo độ lớn ước lượng 1–5. */
export function troopCount(size: number, max: number): number {
  const wanted = [5, 9, 14, 19, 24][Math.max(1, Math.min(5, Math.round(size))) - 1]!;
  return Math.min(wanted, max);
}

/**
 * Nhánh của từng người, xếp theo thứ tự Hộ Pháp, Khinh Công, Ám Khí, Cơ Quan. Không biết quân số thì đoán theo nhánh đông nhất.
 * Cỗ máy to gấp mấy lần người nên đạo nhiều Cơ Quan có ít bóng người hơn `count`.
 */
export function branchesOf(count: number, troops: Troops | undefined, seed: number, main: BranchId | "mixed" = "mixed"): BranchId[] {
  let shares = BRANCHES.map((branch) => (troops?.[`${branch}1`] ?? 0) + (troops?.[`${branch}2`] ?? 0));
  if (shares.every((n) => n === 0)) {
    shares = main === "mixed" ? [0.25 + seed * 0.2, 0.3, 0.45 - seed * 0.2, 0] : BRANCHES.map((branch) => (branch === main ? 0.76 : branch === "siege" ? 0 : 0.12));
  }
  const sum = shares.reduce((a, b) => a + b, 0);
  const siege = shares[3]! / sum;
  const machines = Math.min(MACHINES, siege > 0 ? Math.max(1, Math.round((count * siege) / MACHINE_ROOM)) : 0);
  const people = siege > 0.995 ? 0 : Math.max(1, Math.round(count - machines * MACHINE_ROOM));
  const walking = sum - shares[3]!;
  const list: BranchId[] = [];
  let edge = 0;
  for (const [i, branch] of (["guard", "swift", "ranged"] as const).entries()) {
    edge += shares[i]!;
    while (list.length < people && (list.length + 0.5) / people <= edge / walking + 1e-9) list.push(branch);
  }
  for (let i = 0; i < machines; i++) list.push("siege");
  return list;
}

export function mixOf(branches: readonly BranchId[]): Mix {
  const mix: Mix = { guard: 0, swift: 0, ranged: 0, siege: 0 };
  for (const branch of branches) mix[branch]++;
  return mix;
}

const ROW = 0.42;
const FILE = 0.34;
const memo = new Map<string, readonly Slot[]>();
function remember(key: string, build: () => Slot[]): readonly Slot[] {
  let slots = memo.get(key);
  if (!slots) memo.set(key, (slots = build()));
  return slots;
}
const keyOf = (mix: Mix): string => `${mix.guard},${mix.swift},${mix.ranged},${mix.siege}`;

/** Hàng dọc khi hành quân: ba người một hàng, đạo đông thì bốn. Máy móc lăn bánh phía sau, hai cỗ một hàng, cách nhau xa. */
export function marchSlots(mix: Mix): readonly Slot[] {
  return remember(`march${keyOf(mix)}`, () => {
    const people = mix.guard + mix.swift + mix.ranged;
    const files = people > 15 ? 4 : people > 4 ? 3 : 2;
    const slots = Array.from({ length: people }, (_, i): Slot => {
      const row = Math.floor(i / files);
      const inRow = Math.min(files, people - row * files);
      return { ahead: -0.55 - row * ROW - hash2(i, 1) * 0.08, side: ((i % files) - (inRow - 1) / 2) * FILE + (hash2(i, 2) - 0.5) * 0.06 };
    });
    const tail = -0.55 - Math.ceil(people / files) * ROW - (people > 0 ? 0.3 : 0.1);
    for (let i = 0; i < mix.siege; i++) {
      const alone = mix.siege % 2 === 1 && i === mix.siege - 1;
      slots.push({ ahead: tail - Math.floor(i / 2) * 0.9 - (i % 2) * 0.16, side: alone ? 0 : (i % 2 ? 1 : -1) * 0.38 });
    }
    return slots;
  });
}

/** Hai người cạnh nhau trong tuyến cách nhau chừng này ô. */
export const PACE = 0.37;
/** Chủ tướng đứng ở đầu tuyến này, đệ tử chừa trống từ `CLEAR` trở ra. */
export const STAND = 1.02;
export const CLEAR = 0.36;
const ROWS = 0.43;

/**
 * Thế trận khi giáp mặt địch. Hàng đầu ở `ahead` gần 0. `side` dương là đầu tuyến dành cho chủ tướng, đệ tử xếp từ `CLEAR` lùi dần
 * về phía âm: Hộ Pháp ở giữa tuyến, Khinh Công hai đầu để có chỗ lướt ra lướt vào. Ám Khí đứng sau một quãng để ném qua đầu,
 * Cơ Quan sau cùng và thưa nhất.
 */
export function fightSlots(mix: Mix): readonly Slot[] {
  return remember(`fight${keyOf(mix)}`, () => {
    const melee = mix.guard + mix.swift;
    const files = Math.max(3, Math.min(7, Math.ceil(Math.sqrt(melee * 2.2))));
    const center = blockCenter(mix);
    const places = Array.from({ length: melee }, (_, i): Slot & { row: number } => {
      const row = Math.floor(i / files);
      const inRow = Math.min(files, melee - row * files);
      const side = center + ((i % files) - (inRow - 1) / 2) * PACE + (row % 2) * 0.12;
      return { row, ahead: -row * ROWS - hash2(i, 3) * 0.08, side: side + (hash2(i, 4) - 0.5) * 0.06 };
    });
    const wings = [...places].sort((a, b) => Math.abs(b.side - center) - b.row * 0.5 - (Math.abs(a.side - center) - a.row * 0.5));
    const swift = new Set(wings.slice(0, mix.swift));
    const slots = [...places.filter((p) => !swift.has(p)), ...places.filter((p) => swift.has(p))].map(({ ahead, side }): Slot => ({ ahead, side }));

    let back = melee > 0 ? -Math.ceil(melee / files) * ROWS - 0.3 : -0.45;
    const across = Math.max(3, Math.min(7, mix.ranged > 5 ? Math.ceil(mix.ranged / 2) : mix.ranged));
    for (let i = 0; i < mix.ranged; i++) {
      const row = Math.floor(i / across);
      const inRow = Math.min(across, mix.ranged - row * across);
      slots.push({ ahead: back - row * ROWS - hash2(i, 8) * 0.1, side: center + ((i % across) - (inRow - 1) / 2) * 0.43 + (row % 2) * 0.2 + (hash2(i, 9) - 0.5) * 0.08 });
    }
    back -= Math.ceil(mix.ranged / across) * ROWS + 0.35;
    for (let i = 0; i < mix.siege; i++) {
      const row = Math.floor(i / 3);
      const inRow = Math.min(3, mix.siege - row * 3);
      slots.push({ ahead: back - row * 0.85 - hash2(i, 10) * 0.16, side: center + ((i % 3) - (inRow - 1) / 2) * 0.95 + (row % 2) * 0.3 });
    }
    return slots;
  });
}

/** Giữa khối đệ tử trong thế trận. Đạo đứng yên một mình thì dời ngược lại chừng này để khối người nằm sau lưng chủ tướng. */
export function blockCenter(mix: Mix): number {
  const melee = mix.guard + mix.swift;
  const files = melee > 0 ? Math.min(melee, Math.max(3, Math.min(7, Math.ceil(Math.sqrt(melee * 2.2))))) : 3;
  return CLEAR - ((files - 1) / 2) * PACE - 0.12;
}

/** Đứng vòng quanh mỏ hay quanh tháp để làm việc. `ahead` và `side` tính từ tâm. */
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

/** Nấp trong rừng: tản ra không thành hàng lối, mỗi người một gốc cây. */
export function hideSlots(count: number): readonly Slot[] {
  return remember(`hide${count}`, () =>
    Array.from({ length: count }, (_, i) => {
      // Xoắn ốc góc vàng phủ kín hình tròn mà không ai chạm ai.
      const angle = i * 2.39996 + 0.6;
      const r = 0.38 + 0.8 * Math.sqrt((i + 0.5) / count);
      return { ahead: Math.cos(angle) * r, side: Math.sin(angle) * r };
    }),
  );
}
