/** Thanh tỷ lệ ba nhánh quân của một đạo. */
import { BRANCHES, type Troops } from "@smtb/config";
import { branchShares } from "@smtb/sim/shared";
import { branches } from "@smtb/text";
import { Icon, percent } from "../kit/index.tsx";

export function BranchBar({ troops }: { troops: Troops }) {
  const shares = branchShares(troops);
  const present = BRANCHES.filter((b) => shares[b] > 0);
  // Làm tròn từng nhánh có thể ra 101%. Nhánh đông nhất nhận phần lẻ để tổng luôn là 100%.
  const shown = new Map(present.map((b) => [b, Math.round(shares[b] * 100) / 100]));
  const most = present.reduce<(typeof present)[number] | undefined>((a, b) => (a && shares[a] >= shares[b] ? a : b), undefined);
  if (most) shown.set(most, 1 - present.reduce((sum, b) => sum + (b === most ? 0 : shown.get(b)!), 0));
  return (
    <span class="b-branches">
      {present.map((b) => (
        <span key={b} data-branch={b} style={{ flexGrow: shares[b] }} title={`${branches[b].name} ${percent(shown.get(b)!)}`}>
          <Icon name={b} label={branches[b].name} />
          <i>{percent(shown.get(b)!)}</i>
        </span>
      ))}
    </span>
  );
}
