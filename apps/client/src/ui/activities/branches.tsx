/** Thanh tỷ lệ ba nhánh quân của một đạo. */
import { BRANCHES, type Troops } from "@smtb/config";
import { branchShares } from "@smtb/sim/shared";
import { branches } from "@smtb/text";
import { Icon, percent } from "../kit/index.tsx";

export function BranchBar({ troops }: { troops: Troops }) {
  const shares = branchShares(troops);
  return (
    <span class="b-branches">
      {BRANCHES.filter((b) => shares[b] > 0).map((b) => (
        <span key={b} data-branch={b} style={{ flexGrow: shares[b] }} title={`${branches[b].name} ${percent(shares[b])}`}>
          <Icon name={b} label={branches[b].name} />
          <i>{percent(shares[b])}</i>
        </span>
      ))}
    </span>
  );
}
