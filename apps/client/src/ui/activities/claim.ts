/** Nhận thưởng nhiệm vụ. Gom về một chỗ vì dải HUD và bảng nhiệm vụ đều dùng. */
import { me } from "../../state/game.ts";
import { run } from "../kit/index.tsx";
import { quests as text } from "../text-b.ts";
import { chapterText, questInfo } from "./content.ts";
import { flashReward, grandReward } from "./celebrate.tsx";

export async function claimQuest(id: string): Promise<void> {
  const result = await run("quest.claim", { quest: id });
  if (result) flashReward(questInfo(id).name, result.reward);
}

export async function claimChapter(): Promise<void> {
  const index = me.value?.quests.chapter ?? 0;
  const result = await run("chapter.claim", {});
  if (!result) return;
  const { name, outro } = chapterText(index, me.value?.sect ?? "thieu_lam");
  grandReward({ title: name, seal: text.chapter(index + 1), ...(outro && { body: outro }), reward: result.reward });
}

export async function claimDaily(id: string): Promise<void> {
  const result = await run("daily.claim", { quest: id });
  if (result) flashReward(questInfo(id).name, result.reward);
}

export async function openChest(index: number, at: number): Promise<void> {
  const result = await run("daily.chest", { index });
  if (result) grandReward({ title: text.chest(at), icon: "chest", reward: result.reward });
}

export async function claimBounty(slot: number, id: string): Promise<void> {
  const result = await run("bounty.claim", { slot });
  if (result) grandReward({ title: questInfo(id).name, seal: "Xong việc", reward: result.reward });
}
