import { useEffect } from "preact/hooks";
import { map } from "@smtb/config";
import { me, objects, objectsRev, strongholds, strongholdsRev } from "../state/game.ts";
import { cameraTo, pickingCell, selection } from "../state/ui.ts";
import { Button, Icon, run, toast } from "./kit/index.tsx";
import { getTerrain, myArmies } from "./land.ts";
import { siteProblem } from "./logic/site.ts";

const words = {
  title: "Dời sơn môn",
  ask: "Kéo bản đồ rồi chạm vào khoảng đất trống muốn tới.",
  at: (x: number, y: number) => `Ô ${x}, ${y}`,
  free: (n: number) => `Còn ${n} lần dời miễn phí`,
  token: (n: number) => `Dùng 1 Dời Sơn Lệnh, đang có ${n}`,
  none: "Hết lượt dời miễn phí và cũng không có Dời Sơn Lệnh.",
  occupied: "Vướng mỏ hoặc trại ở ngay đây. Chọn chỗ trống bên cạnh.",
  ground: "Chỗ này là núi, nước hoặc vướng mép bản đồ. Cần 3 × 3 ô đất trống.",
  near: (name: string) => `Sát ${name} quá. Hai sơn môn phải cách nhau ít nhất ${map.strongholdSpacing} ô.`,
  out: "Còn quân ở ngoài. Gọi tất cả về rồi hãy dời nhà.",
  here: "Sơn môn đang ở ngay đây. Chọn một chỗ khác.",
  good: "Đất tốt, dựng sơn môn được.",
  go: "Dời tới đây",
  cancel: "Thôi",
  done: "Sơn môn đã dời tới chỗ mới.",
};

/** Chế độ chọn đất: cảnh 3D đặt `selection` thành ô vừa chạm, ở đây kiểm tra và xác nhận. */
export function Relocate() {
  void [strongholdsRev.value, objectsRev.value];
  const player = me.value;
  const on = pickingCell.value;
  const stop = () => {
    pickingCell.value = false;
    selection.value = null;
  };
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on]);
  if (!on || !player) return null;

  const cell = selection.value?.kind === "cell" ? selection.value : null;
  const tokens = player.items.relocate ?? 0;
  const terrain = getTerrain();
  let problem: string | null = null;
  if (player.relocations <= 0 && tokens <= 0) problem = words.none;
  else if (myArmies().length > 0) problem = words.out;
  else if (cell && cell.x === player.x && cell.y === player.y) problem = words.here;
  else if (cell && terrain) {
    const site = siteProblem(terrain, cell, [...strongholds.values()].filter((s) => s.id !== player.id), objects.values());
    if (site) problem = site.kind === "near" ? words.near(site.name) : words[site.kind];
  }
  return (
    <section class="pick" aria-label={words.title} data-testid="relocate-panel">
      <header>
        <Icon name="token" tone="var(--son)" />
        <div>
          <h2>{words.title}</h2>
          <p>{[cell && words.at(cell.x, cell.y), player.relocations > 0 ? words.free(player.relocations) : tokens > 0 && words.token(tokens)].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      {problem ? (
        <p class="verdict" data-odds="hard" role="status">
          {problem}
        </p>
      ) : (
        <p class="verdict" data-odds={cell ? "easy" : "even"} role="status">
          {cell ? words.good : words.ask}
        </p>
      )}
      <div class="acts">
        <Button
          class="main"
          kind="primary"
          disabled={!cell || !!problem}
          onClick={async () => {
            if (!cell || (await run("relocate", { x: cell.x, y: cell.y })) === undefined) return;
            stop();
            cameraTo.value = { x: cell.x, y: cell.y, zoom: "near" };
            toast(words.done, { icon: "home", tone: "good" });
          }}
          testid="relocate-confirm"
        >
          {words.go}
        </Button>
        <Button onClick={stop} testid="relocate-cancel">
          {words.cancel}
        </Button>
      </div>
    </section>
  );
}
