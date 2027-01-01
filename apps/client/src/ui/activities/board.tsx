/** Bảng hạng lấy từ máy chủ, dùng ở Xếp hạng, Quần Hùng Bảng và Ma Đầu. */
import { useEffect, useState } from "preact/hooks";
import type { RankingBoard, RankingRow } from "@smtb/protocol";
import { send } from "../../net/link.ts";
import { me } from "../../state/game.ts";
import { panel } from "../../state/ui.ts";
import { Crest, Empty } from "../kit/index.tsx";
import { common, rankingText } from "../text-b.ts";

export type Board = { rows: RankingRow[]; me: RankingRow | null };

/** Nhớ bảng đã tải để đổi qua lại không chớp trắng. */
const cache = new Map<RankingBoard, Board>();

/** `null` khi đang tải lần đầu. Còn mở thì tự hỏi lại đều đều. */
export function useBoard(board: RankingBoard): Board | null {
  const [, redraw] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () =>
      void send("ranking.get", { board })
        .then((result) => {
          cache.set(board, result);
          if (live) redraw((n) => n + 1);
        })
        // Bảng hạng chỉ để xem, lỗi mạng thì giữ bản cũ và thử lại lần sau.
        .catch(() => undefined);
    load();
    // Ma Đầu chỉ ở lại một lúc, ai cũng ngóng xem mình đang hạng mấy.
    const timer = setInterval(load, board === "boss" ? 5_000 : 20_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [board]);
  return cache.get(board) ?? null;
}

export function BoardRow({ row, board, mine }: { row: RankingRow; board: RankingBoard; mine?: boolean }) {
  const guild = board === "guilds";
  const inner = (
    <>
      <b class="b-rank num" data-top={row.rank <= 3 ? row.rank : undefined}>
        {row.rank}
      </b>
      {!guild && <Crest sect={row.sect} size={32} />}
      <span class="grow clip">
        {row.guild && !guild && <span class="muted">[{row.guild}] </span>}
        <b>{row.name}</b>
        {mine && <small class="muted"> · {rankingText.you}</small>}
      </span>
      <span class="num">{rankingText.score[board](row.score)}</span>
    </>
  );
  return guild ? (
    <li class="b-board-row" data-mine={mine || undefined}>
      {inner}
    </li>
  ) : (
    <li>
      <button type="button" class="b-board-row" data-mine={mine || undefined} onClick={() => (panel.value = { kind: "profile", player: row.id })} data-testid={`rank-${row.rank}`}>
        {inner}
      </button>
    </li>
  );
}

/** Các hàng của một bảng. Hàng của mình lúc nào cũng hiện, kể cả khi nằm ngoài bảng. */
export function BoardRows({ board, from = 0, limit = 50, empty = rankingText.empty }: { board: RankingBoard; from?: number; limit?: number; empty?: string }) {
  const data = useBoard(board);
  if (!data) return <p class="muted">{common.loading}</p>;
  if (data.rows.length === 0) return <Empty icon="ranking">{empty}</Empty>;
  const own = board === "guilds" ? me.value?.guildId : me.value?.id;
  const rows = data.rows.slice(from, limit);
  const mine = data.me && !data.rows.slice(0, limit).some((r) => r.id === own) ? data.me : null;
  return (
    <ol class="b-board" data-testid={`board-${board}`}>
      {rows.map((row) => (
        <BoardRow key={row.id} row={row} board={board} mine={row.id === own} />
      ))}
      {mine && (
        <>
          <li class="b-board-gap" aria-hidden="true">
            ···
          </li>
          <BoardRow row={mine} board={board} mine />
        </>
      )}
      {own && !data.me && !data.rows.some((r) => r.id === own) && <li class="b-board-none muted">{rankingText.notRanked}</li>}
    </ol>
  );
}
