/** Dẫn người chơi tới nơi làm việc: mở bảng, hoặc đưa camera tới mục tiêu hợp nhất trên bản đồ. */
import type { Target } from "@smtb/protocol";
import { armies, guild, me, objects, objectsRev, strongholds, worldNow } from "../../state/game.ts";
import { cameraTo, panel, scene, selection } from "../../state/ui.ts";
import { toast } from "../kit/index.tsx";
import { getTerrain } from "../land.ts";
import { tracker } from "../text-b.ts";
import { findTarget, type Destination, type Found, type Search } from "./objective.ts";

/** Đưa camera tới một chỗ trên bản đồ và chọn mục tiêu ở đó, nếu có. */
export function flyTo(at: { x: number; y: number }, target: Target | null = null): void {
  panel.value = null;
  scene.value = "map";
  cameraTo.value = { x: at.x, y: at.y, zoom: "near" };
  selection.value = target;
}

export function openPanel(next: NonNullable<typeof panel.value>): void {
  selection.value = null;
  panel.value = next;
}

const look = (search: Search): Found | null => {
  const player = me.value;
  if (!player) return null;
  return findTarget(search, player, {
    objects: objects.values(),
    strongholds: strongholds.values(),
    armies: armies.values(),
    terrain: getTerrain(),
    guildTag: guild.value?.tag ?? null,
    now: worldNow(),
  });
};

/** Máy chủ chỉ gửi thứ nằm trong vùng nhìn, nên khi chưa thấy gì thì bay về quanh nhà rồi đợi một chút. */
async function seek(search: Search): Promise<void> {
  let found = look(search);
  const player = me.value;
  if (!found && player) {
    flyTo(player);
    toast(tracker.searching, { icon: "scout" });
    found = await new Promise<Found | null>((resolve) => {
      const stop = (value: Found | null) => {
        clearTimeout(timer);
        unsubscribe();
        resolve(value);
      };
      let first = true;
      const timer = setTimeout(() => stop(null), 4_000);
      const unsubscribe = objectsRev.subscribe(() => {
        if (first) return void (first = false);
        const next = look(search);
        if (next) queueMicrotask(() => stop(next));
      });
    });
  }
  if (found) flyTo(found, found.target);
  else toast(tracker.notFound[search.find], { icon: "map" });
}

export function follow(to: Destination): void {
  if (to.go === "panel") openPanel(to.panel);
  else void seek(to.search);
}
