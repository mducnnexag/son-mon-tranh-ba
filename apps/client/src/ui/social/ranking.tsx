/** Xếp hạng: bục ba người đầu và phần còn lại của bảng. */
import { signal } from "@preact/signals";
import type { RankingBoard, RankingRow } from "@smtb/protocol";
import { panel } from "../../state/ui.ts";
import { BoardRows, useBoard } from "../activities/board.tsx";
import { Crest, Sheet } from "../kit/index.tsx";
import { rankingText as text } from "../text-b.ts";
import { Flag } from "./guild.tsx";

const boards = Object.keys(text.boards) as RankingBoard[];
/** Nhớ bảng vừa xem để quay lại từ hồ sơ không phải chọn lại. */
const board = signal<RankingBoard>("power");

export function RankingPanel() {
  const current = board.value;
  const data = useBoard(current);
  const top = data?.rows.slice(0, 3) ?? [];
  return (
    <Sheet
      title={text.title}
      testid="ranking-panel"
      tabs={
        <div class="b-boards" role="tablist">
          {boards.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={id === current} onClick={(e) => { board.value = id; e.currentTarget.scrollIntoView({ inline: "center", block: "nearest" }); }} data-testid={`ranking-${id}`}>
              {text.boards[id]}
            </button>
          ))}
        </div>
      }
    >
      {top.length === 3 && (
        <ol class="b-podium">
          {[top[1]!, top[0]!, top[2]!].map((row) => (
            <Podium key={row.id} row={row} board={current} />
          ))}
        </ol>
      )}
      <BoardRows key={current} board={current} from={top.length === 3 ? 3 : 0} />
    </Sheet>
  );
}

function Podium({ row, board: of }: { row: RankingRow; board: RankingBoard }) {
  const guild = of === "guilds";
  return (
    <li data-rank={row.rank}>
      <button type="button" disabled={guild} onClick={() => (panel.value = { kind: "profile", player: row.id })} data-testid={`rank-${row.rank}`}>
        {guild ? <Flag tag={row.guild ?? row.name.slice(0, 2)} size={row.rank === 1 ? 58 : 46} /> : <Crest sect={row.sect} size={row.rank === 1 ? 64 : 50} />}
        <b class="b-clamp">{row.name}</b>
        <small class="num">{text.score[of](row.score)}</small>
        <span class="b-step">{row.rank}</span>
      </button>
    </li>
  );
}
