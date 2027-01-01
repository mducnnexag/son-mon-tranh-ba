/** Nối giao diện với bộ âm thanh: tiếng bấm, nhạc theo cảnh, chuông báo động. Tiếng của thông báo do `activities/` lo. */
import { effect } from "@preact/signals";
import type { CommandName } from "@smtb/protocol";
import { play, setMusic, setMuted, type SoundName as Name } from "../audio/index.ts";
import { armiesRev, me, phase, strongholds, strongholdsRev } from "../state/game.ts";
import { scene, settings } from "../state/ui.ts";
import { myArmies } from "./land.ts";

export type SoundName = Name | "close";
export const playSound = (name: SoundName): void => play(name === "close" ? "tap" : name);

/** Lệnh được máy chủ nhận thì mới phát tiếng. */
export const commandSounds: Partial<Record<CommandName, SoundName>> = {
  "build.start": "build",
  "train.start": "train",
  "army.send": "march",
  "army.redirect": "march",
  "rally.create": "march",
  "escort.send": "march",
};

/** Gọi một lần lúc mở game. */
export function startSound(): void {
  effect(() => setMuted(!settings.value.sound));
  effect(() => {
    void [armiesRev.value, strongholdsRev.value];
    const player = me.value;
    if (phase.value !== "playing" || !player) return setMusic("home");
    const fighting = !!strongholds.get(player.id)?.underAttack || (scene.value === "map" && myArmies().some((a) => a.state === "fight"));
    setMusic(fighting ? "battle" : scene.value);
  });
  let known = new Set<string>();
  effect(() => {
    const incoming = me.value?.incoming ?? [];
    if (incoming.some((a) => !known.has(a.army))) play("alert");
    known = new Set(incoming.map((a) => a.army));
  });
}
