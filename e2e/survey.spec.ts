import { expect, PC, PHONE, test } from "./game.ts";

const answers = (rows: { name: string; player: string | null; data: unknown }[]) => rows.filter((row) => row.name === "survey").map(({ player, data }) => ({ player, data }));
const played = (player: string, seconds: number, asked: string[] = []) => ({ key: "smtb:survey", value: JSON.stringify({ player, firstAt: Date.now() - 3_600_000, seconds, asked }) });

test("chơi đủ nửa giờ thì được mời góp ý, trả lời xong thì máy chủ ghi lại và thôi mời", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "vo_dang");
  await expect(player.tid("survey-invite")).toHaveCount(0);
  await player.page.evaluate(({ key, value }) => localStorage.setItem(key, value), played(player.id, 30 * 60));
  await expect(player.tid("survey-invite")).toBeVisible({ timeout: 25_000 });
  await player.click("survey-invite");
  // Chưa trả lời hai câu đầu thì chưa gửi được, và không câu nào được chọn sẵn.
  await expect(player.tid("survey-send")).toBeDisabled();
  await expect(player.page.locator('.survey [aria-checked="true"], .survey [aria-pressed="true"]')).toHaveCount(0);
  await player.click("survey-2");
  await player.click("survey-maybe");
  await player.click("survey-waiting");
  await player.click("survey-lost");
  await player.click("survey-lost");
  await player.tid("survey-note").fill("Đợi quân về hơi lâu");
  await player.click("survey-send");
  await expect(player.tid("survey-thanks")).toBeVisible();
  await player.click("survey-close");
  await expect.poll(() => answers(server.store.analytics)).toEqual([{ player: player.id, data: { round: "early", fun: 2, again: "maybe", issues: "waiting", note: "Đợi quân về hơi lâu" } }]);
  await player.page.waitForTimeout(16_000);
  await expect(player.tid("survey-invite")).toHaveCount(0);
});

test("gạt lời mời thì không bị hỏi lại, nhưng vẫn góp ý được trong phần Cài đặt", PC, async ({ join, server }) => {
  const player = await join("Lâm Phong", "nga_mi");
  await player.page.evaluate(({ key, value }) => localStorage.setItem(key, value), played(player.id, 40 * 60));
  await expect(player.tid("survey-invite")).toBeVisible({ timeout: 25_000 });
  await player.click("survey-later");
  await player.page.waitForTimeout(16_000);
  await expect(player.tid("survey-invite")).toHaveCount(0);
  await player.open("settings");
  await player.click("open-survey");
  await player.click("survey-5");
  await player.click("survey-yes");
  await player.click("survey-send");
  await expect(player.tid("survey-thanks")).toBeVisible();
  await expect.poll(() => answers(server.store.analytics)).toMatchObject([{ player: player.id, data: { round: "free", fun: 5, again: "yes", issues: "", note: "" } }]);
});

test("bị khóa tài khoản thì bị mời ra, và màn hình chào nói rõ khóa tới bao giờ", PHONE, async ({ join, server }) => {
  const player = await join("Lâm Phong", "cai_bang");
  server.store.bans.set(player.id, new Date(Date.now() + 86_400_000));
  server.signOut(player.id);
  await expect(player.tid("banned")).toContainText("đang bị khóa tới");
  await player.page.reload();
  await expect(player.tid("banned")).toBeVisible();
});
