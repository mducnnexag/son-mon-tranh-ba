import { afterEach, expect, test } from "vitest";
import { Ground, type Terrain } from "@smtb/sim/shared";
import type { ModelPool } from "../src/render/common/batches.ts";
import { Placer } from "../src/render/map/placer.ts";
import type { Rings } from "../src/render/map/rings.ts";
import type { Surface } from "../src/render/map/surface.ts";
import { me, objects, objectsRev, strongholds } from "../src/state/game.ts";
import { placing } from "../src/state/ui.ts";

const size = 64;
const terrain = { size, ground: new Uint8Array(size * size).fill(Ground.plain), heights: new Float32Array((size + 1) ** 2) } satisfies Terrain;
const nothing = { add() {} };

afterEach(() => {
  placing.value = null;
  objects.clear();
  strongholds.clear();
  me.value = null;
});

/** Mở chế độ đặt bẫy ở gần nhà, rồi mới thấy một cái mỏ nằm sẵn trên ô vừa chọn. */
function begin(between: (placer: Placer) => void) {
  const home = { id: "toi", x: 30, y: 30, guild: null, npc: false };
  me.value = { ...home, sect: "mac_gia" } as never;
  strongholds.set(home.id, home as never);
  const shown: { x: number; y: number }[] = [];
  const placer = new Placer({ terrain, at: () => 0 } as unknown as Surface, (cell) => shown.push(cell));
  const draw = () => placer.draw({ x: 30.5, z: 36.5 }, nothing as unknown as ModelPool, nothing as unknown as Rings);
  placing.value = "trap";
  draw();
  const [first] = shown;
  between(placer);
  objects.set("mo", { id: "mo", kind: "node", ...first! } as never);
  objectsRev.value++;
  draw();
  return { first: first!, shown };
}

test("bóng mờ phải dời thì camera đi theo", () => {
  const { first, shown } = begin(() => {});
  expect(shown).toHaveLength(2);
  expect(shown[1]).not.toEqual(first);
});

test("người chơi đã tự lái camera thì không kéo về nữa", () => {
  expect(begin((placer) => placer.letGo()).shown).toHaveLength(1);
});
