import { items, type ItemId } from "@smtb/config";
import type { CommandArgs } from "@smtb/protocol";
import { items as itemText } from "@smtb/text";
import { me, worldNow, worldSeconds } from "../../state/game.ts";
import { Button, itemIcons, run } from "../kit/index.tsx";

const words = { title: "Dùng vật tăng tốc", none: "Chưa có vật tăng tốc. Làm nhiệm vụ để nhận.", left: (n: number) => `còn ${n}`, minus: { speed_5m: "−5 phút", speed_1h: "−1 giờ" } };
const SPEEDS = ["speed_5m", "speed_1h"] as const satisfies readonly ItemId[];

/** Đốt hương rút ngắn một hàng chờ. Dùng nhiều nén một lúc nếu còn lâu. */
export function SpeedUp({ on, end }: { on: NonNullable<CommandArgs["item.use"]["on"]>; end: number }) {
  void worldSeconds.value;
  const bag = me.value!.items;
  const owned = SPEEDS.filter((id) => bag[id]);
  if (!owned.length) return <p class="muted">{words.none}</p>;
  const left = (end - worldNow()) / 1000;
  return (
    <div class="speed" role="group" aria-label={words.title}>
      {owned.map((id) => (
        <Button key={id} icon={itemIcons[id]} onClick={() => run("item.use", { item: id, count: 1, on })} testid={`speed-${id}`}>
          <span>
            {words.minus[id]}
            <small>{words.left(bag[id]!)}</small>
          </span>
        </Button>
      ))}
      {owned.map((id) => {
        const many = Math.min(bag[id]!, Math.ceil(left / items[id].seconds));
        return many > 1 ? (
          <Button key={`${id}-many`} kind="quiet" onClick={() => run("item.use", { item: id, count: Math.min(100, many), on })} testid={`speed-${id}-many`}>
            Dùng {Math.min(100, many)} {itemText[id].name}
          </Button>
        ) : null;
      })}
    </div>
  );
}
