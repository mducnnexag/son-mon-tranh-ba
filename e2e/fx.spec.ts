import { type HeroId, HEROES, heroes, type Troops } from "@smtb/config";
import { expect, PC, PHONE, test } from "./game.ts";

/** Mọi người có tuyệt kỹ phải tung khi đầy nộ, xen kẽ để bốn đạo đang đánh nhau luôn khác phái. */
const casters = HEROES.filter((id) => heroes[id].active);
const crowd: Troops = { guard2: 900, swift2: 900, ranged2: 900, siege2: 200 };

for (const [quality, tag] of [["high", PC], ["low", PHONE]] as const) {
  test(`trận lớn có đủ ${casters.length} tuyệt kỹ của tám phái, vẽ ở mức ${quality} mà trình duyệt không báo lỗi`, tag, async ({ join, server }) => {
    test.slow();
    const player = await join("Khán Giả", "thieu_lam", { profile: { level: 5 } });
    const { id: host } = await server.register("Chủ Nhà", "vo_dang");
    server.shape(host, { level: 9, buildings: { wall: 10 }, troops: { ...crowd }, near: player.id });
    const raiders: string[] = [];
    for (const [i, sect] of (["minh_giao", "duong_mon", "mac_gia"] as const).entries()) {
      const { id } = await server.register(`Hào Kiệt ${"ABC"[i]}`, sect);
      server.shape(id, { level: 9, troops: { ...crowd }, near: host });
      server.world.execute(id, "army.send", { heroes: [server.heroes(id)[0]!], troops: { guard2: 600, swift2: 600, ranged2: 500, siege2: 100 }, target: { kind: "stronghold", id: host }, mode: "attack" });
      raiders.push(id);
    }
    const armies = () => [...server.game.state.armies.values()].filter((army) => raiders.includes(army.owner!));
    server.skipUntil(() => armies().every((army) => army.state === "fight"), { what: "cả ba đạo vào trận" });

    await player.page.evaluate((q) => localStorage.setItem("smtb:settings", JSON.stringify({ quality: q, sound: false })), quality);
    await player.lookAt(server.player(host));

    const lend = (owner: string, hero: HeroId) => (server.player(owner).heroes[hero] = { level: 15, xp: 0, slots: {} });
    for (let i = 0; i < casters.length; i += 4) {
      const round = casters.filter((_, at) => at % Math.ceil(casters.length / 4) === i / 4);
      server.world.act(() => {
        // Ai cũng khỏe lại và đầy nộ, rồi mỗi bên đổi sang một chủ tướng mới.
        for (const [side, hero] of round.entries()) {
          const army = armies()[side - 1];
          const owner = army?.owner ?? host;
          lend(owner, hero);
          const fight = army?.fight ?? server.game.state.world.sieges[host]!.fight;
          if (army) {
            army.heroes = [hero];
            army.troops = { ...crowd };
            server.game.touchArmy(army);
          } else {
            server.player(host).garrisonHero = hero;
            server.player(host).troops = { ...crowd };
            server.game.touch(host, "garrisonHero");
          }
          fight.initial = 2_900;
          fight.buffs = [];
          fight.rage = 100;
        }
      });
      await expect.poll(() => round.filter((hero) => !player.heard(new RegExp(`"kind":"signature"[^}]*"hero":"${hero}"`))), { message: "trình duyệt phải nhận được đủ tuyệt kỹ của lượt này" }).toEqual([]);
      // Chờ diễn xong đòn lâu nhất.
      await player.page.waitForTimeout(3_500);
    }
    await expect(player.tid("status")).toHaveText("Trực tuyến");
  });
}
