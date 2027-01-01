/**
 * Nhịp chơi ba ngày đầu: `node packages/sim/balance/pacing.ts [số ngày]`. Một người siêng năng làm theo nhiệm vụ trên
 * `Game` thật, mỗi thao tác tốn vài giây, chơi liền hai giờ đầu rồi ghé lại nhiều lần mỗi ngày. In bảng, không ghi file.
 *
 * `--crowd 100 [số giờ]`: chừng đó người đủ tám phái cùng vào một thế giới trong 10 phút đầu, để xem có đủ sơn môn cho
 * mọi người cướp không, kiếm được bao nhiêu Tín Vật, học và mời được gì, và mỗi nhịp của lõi tốn bao lâu.
 */
import { CHAPTERS, SECTS, type SectId } from "@smtb/config";
import { Game, newWorld } from "../src/index.ts";
import { Bot } from "./bot.ts";
import { table } from "./lib.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const SECT_NAMES: Record<SectId, string> = {
  thieu_lam: "Thiếu Lâm",
  vo_dang: "Võ Đang",
  nga_mi: "Nga Mi",
  hoa_son: "Hoa Sơn",
  cai_bang: "Cái Bang",
  duong_mon: "Đường Môn",
  minh_giao: "Minh Giáo",
  mac_gia: "Mặc Gia",
};

const clock = (ms: number) => `${Math.floor(ms / HOUR)}g${String(Math.floor((ms % HOUR) / MINUTE)).padStart(2, "0")}`;
const cell = (entry: { done: number; played: number } | undefined) => (entry ? `${clock(entry.done)} (${clock(entry.played)})` : "—");

const crowd = process.argv.indexOf("--crowd");
if (crowd > 0) measureCrowd(Number(process.argv[crowd + 1] ?? 100), Number(process.argv[crowd + 2] ?? 2));
else measurePace(Number(process.argv[2] ?? 3));

/** Tất cả vào gần như cùng lúc và chỉ nhắm môn phái ẩn cư, nhưng vẫn có thể gặp bẫy và quân mai phục của nhau. */
function measureCrowd(size: number, hours: number): void {
  const game = new Game(newWorld({ seed: 21, mapSize: 256, now: 0 }));
  const sects = game.npcs.length;
  const bots: Bot[] = [];
  const rows: string[][] = [];
  const events: Record<string, number> = {};
  const earned: number[][] = [];
  let ticks: number[] = [];
  const share = (count: number) => `${Math.round((count / size) * 100)}%`;
  const quantile = (list: readonly number[], q: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;
  while (game.now < hours * HOUR) {
    const start = performance.now();
    game.advance(game.now + 1_000);
    ticks.push(performance.now() - start);
    for (const { name } of game.takeOutput().analytics) events[name] = (events[name] ?? 0) + 1;
    if (bots.length < size && game.now >= (bots.length * 10 * MINUTE) / size) bots.push(new Bot(game, SECTS[bots.length % SECTS.length]!, `m${bots.length}`));
    for (const bot of bots) bot.step();
    if (game.now % DAY === 0) earned.push(bots.map((bot) => bot.tokens));
    const every = game.now <= 2 * HOUR ? 30 * MINUTE : 4 * HOUR;
    if (game.now % every !== 0) continue;
    const open = game.npcs.filter((npc) => npc.shieldUntil <= game.now).length;
    rows.push([
      clock(game.now),
      share(bots.filter((bot) => bot.chapters.length >= 2).length),
      share(bots.filter((bot) => bot.firstRaid !== null).length),
      `${open}/${sects}`,
      String(quantile(bots.map((bot) => bot.player.buildings.main_hall), 0.5)),
      share(bots.filter((bot) => bot.foreign !== null).length),
      share(bots.filter((bot) => bot.recruits.length > 0).length),
      (bots.reduce((sum, bot) => sum + bot.tokens, 0) / size).toFixed(1),
      String(game.state.armies.size),
      `${quantile(ticks, 0.5).toFixed(1)} / ${quantile(ticks, 0.99).toFixed(1)}`,
    ]);
    ticks = [];
  }
  table(
    `${size} người, ${sects} môn phái ẩn cư`,
    ["Sau", "Tới chương 3", "Đã cướp được", "Còn đánh được", "Chính Điện", "Học chiêu lạ", "Đã mời người", "Tín Vật", "Đạo quân", "Nhịp ms (giữa / 99%)"],
    rows,
  );
  const waits = bots.flatMap((bot) => bot.firstRaid ?? []).sort((a, b) => a - b);
  const wait = (part: number) => (waits[Math.floor(size * part)] === undefined ? `hơn ${hours} giờ` : clock(waits[Math.floor(size * part)]!));
  console.log(`\nNửa số người cướp được trong ${wait(0.5)}, chín phần mười trong ${wait(0.9)}`);
  console.log(`Việc đã xảy ra: ${JSON.stringify(events)}`);
  if (earned.length > 0) {
    table(
      "Mỗi ngày của từng người: Tín Vật kiếm được, số người mời được (ít nhất / giữa / nhiều nhất)",
      ["Ngày", "Tín Vật", "Người mời được"],
      earned.map((now, day) => {
        const tokens = now.map((value, i) => value - (earned[day - 1]?.[i] ?? 0));
        const guests = bots.map((bot) => bot.recruits.filter(({ at }) => Math.floor(at / DAY) === day).length);
        const spread = (list: number[]) => [0, 0.5, 1].map((q) => quantile(list, q)).join(" / ");
        return [String(day + 1), spread(tokens), spread(guests)];
      }),
    );
  }
}

function measurePace(days: number): void {
  const bots = SECTS.map((sect, i) => new Bot(new Game(newWorld({ seed: 11 + i, mapSize: 96, now: 0 })), sect));
  for (const bot of bots) bot.run(days * DAY);

  const header = ["", ...SECTS.map((sect) => SECT_NAMES[sect])];
  table("Xong từng chương: giờ đã trôi qua (giờ có mặt)", header, CHAPTERS.map((_, i) => [`Chương ${i + 1}`, ...bots.map((bot) => cell(bot.chapters[i]))]));
  table("Lên từng cấp Chính Điện", header, Array.from({ length: 9 }, (_, i) => [`Cấp ${i + 2}`, ...bots.map((bot) => cell(bot.halls[i + 1]))]));
  const idle = (bot: Bot, from: number, to: number) => bot.busy.slice(from, to).filter((count) => count === 0).length;
  const longest = (bot: Bot) => Math.max(...bot.busy.map((count) => (count === 0 ? "x" : " ")).join("").split(" ").map((run) => run.length));
  table("Số phút không bấm gì", header, [
    ["10 phút đầu", ...bots.map((bot) => String(idle(bot, 0, 10)))],
    ["30 phút đầu", ...bots.map((bot) => String(idle(bot, 0, 30)))],
    ["Giờ đầu", ...bots.map((bot) => String(idle(bot, 0, 60)))],
    ["Lặng lâu nhất trong giờ đầu", ...bots.map((bot) => String(longest(bot)))],
  ]);
  table(
    `Sau ${days} ngày`,
    header,
    [
      ["Giờ có mặt", ...bots.map((bot) => clock(bot.played))],
      ["Lực chiến", ...bots.map((bot) => String(bot.game.power("me")))],
      ["Võ công", ...bots.map((bot) => String(bot.player.learned.length))],
      ["Chiêu phái khác đầu tiên", ...bots.map((bot) => (bot.foreign === null ? "—" : clock(bot.foreign)))],
      ["Người mời đầu tiên", ...bots.map((bot) => (bot.recruits[0] ? clock(bot.recruits[0].at) : "—"))],
      ["Tín Vật đã kiếm", ...bots.map((bot) => String(bot.tokens))],
      ["Người đã mời", ...bots.map((bot) => String(bot.recruits.length))],
      ["Ải hành tẩu", ...bots.map((bot) => String(bot.player.act.campaign.stars.length))],
      ["Việc đang dở", ...bots.map((bot) => bot.player.act.main.filter((quest) => !quest.claimed).map((quest) => `${quest.id} ${quest.progress}/${quest.goal}`).join(", ") || "—")],
    ],
  );
  if (process.argv.includes("--quests")) table("Giờ có mặt khi xong từng nhiệm vụ", header, CHAPTERS.flatMap((chapter) => chapter.quests).map(({ id }) => [id, ...bots.map((bot) => (bot.quests.has(id) ? clock(bot.quests.get(id)!) : "—"))]));
}
