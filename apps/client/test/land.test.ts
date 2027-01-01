import { afterEach, expect, test } from "vitest";
import { effect } from "@preact/signals";
import type { ArmyView, MapObject, PlayerView, StrongholdView } from "@smtb/protocol";
import { apply, armies, me, objects, strongholds } from "../src/state/game.ts";
import { myArmies, myStronghold, objectOf, placeOf } from "../src/ui/land.ts";

const home = (underAttack: boolean) => ({ id: "p1", x: 3, y: 4, underAttack }) as StrongholdView;

afterEach(() => {
  me.value = null;
  for (const map of [strongholds, armies, objects]) map.clear();
});

/** Ghi lại mọi giá trị mà một component đọc `read` sẽ vẽ ra. */
function watch<T>(read: () => T): { seen: T[]; stop: () => void } {
  const seen: T[] = [];
  return { seen, stop: effect(() => void seen.push(read())) };
}

test("hết bị đánh thì báo động tắt, dù tin `me` tới trước tin `strongholds`", () => {
  me.value = { id: "p1", incoming: [], heroes: [] } as unknown as PlayerView;
  apply({ t: "strongholds", d: { set: [home(true)] } });
  const { seen, stop } = watch(() => !!myStronghold()?.underAttack);
  apply({ t: "me", d: { incoming: [] } });
  apply({ t: "strongholds", d: { set: [home(false)] } });
  stop();
  expect(seen[0]).toBe(true);
  expect(seen.at(-1)).toBe(false);
});

test("vị trí, mỏ và đạo quân đều cập nhật khi vùng nhìn đổi", () => {
  me.value = { id: "p1", incoming: [], heroes: [] } as unknown as PlayerView;
  const place = watch(() => placeOf({ kind: "node", id: "n1" }));
  const node = watch(() => objectOf({ kind: "node", id: "n1" }, "node"));
  const mine = watch(() => myArmies().length);
  apply({
    t: "see",
    d: {
      objects: [{ kind: "node", id: "n1", x: 7, y: 8 } as MapObject],
      armies: [{ id: "a1", owner: "p1", mode: "attack", own: {} } as ArmyView],
    },
  });
  expect(place.seen.at(-1)).toMatchObject({ x: 7, y: 8 });
  expect(node.seen.at(-1)).not.toBeNull();
  expect(mine.seen.at(-1)).toBe(1);
  apply({ t: "see", d: { gone: ["n1", "a1"] } });
  expect([place.seen.at(-1), node.seen.at(-1), mine.seen.at(-1)]).toEqual([null, null, 0]);
  for (const w of [place, node, mine]) w.stop();
});
