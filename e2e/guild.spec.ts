import { sectRules } from "@smtb/config";
import type { Profile } from "./server.ts";
import { expect, PC, PHONE, test } from "./game.ts";

const rich: Profile = { level: 5, troops: { guard1: 300, swift1: 300, ranged1: 300 }, res: { food: 30_000, wood: 30_000, iron: 30_000, silver: 30_000 }, heroLevel: 8 };

test("lập bang, mời người vào, trò chuyện, giúp nhau xây", PHONE, async ({ join }) => {
  const leader = await join("Lâm Phong", "minh_giao", { profile: rich });
  const friend = await join("Bạch Vân", "hoa_son", { apart: true, profile: { ...rich, level: 4, buildings: { main_hall: 5 } } });

  await leader.open("guild");
  await leader.click("guild-create-open");
  await leader.tid("guild-name").fill("Hắc Long Hội");
  await leader.tid("guild-tag").fill("HLH");
  await leader.click("guild-create-submit");
  await expect(leader.tid("guild-panel")).toContainText("1/25 người");

  await friend.open("guild");
  await friend.like("guild-join-").click();
  await expect(friend.tid("guild-panel")).toContainText("2/25 người");
  await expect(leader.tid("guild-panel")).toContainText("2/25 người");

  await friend.click("close");
  await friend.openBuilding("farm");
  await friend.click("build-start");
  await expect(leader.tid("guild-help")).toBeEnabled();
  const before = friend.state.builds[0]!.end;
  await leader.click("guild-help");
  await expect.poll(() => friend.state.builds[0]!.end).toBeLessThan(before);
  await expect(friend.toast("Lâm Phong")).toBeVisible();
  await leader.click("close");

  await leader.click("chat-dock");
  await leader.click("tab-guild");
  await leader.tid("chat-input").fill("Tối nay <b>đánh</b> nhé");
  await leader.click("chat-send");
  await friend.click("close");
  await expect(friend.tid("chat-dock")).toContainText("Tối nay <b>đánh</b> nhé");
  await friend.click("chat-dock");
  await friend.click("tab-guild");
  await friend.tid("chat-input").fill("Có mặt!");
  await friend.tid("chat-input").press("Enter");
  await expect(leader.tid("chat-panel")).toContainText("Có mặt!");
});

test("hai người tập kết cướp một sơn môn và chia nhau chiến lợi phẩm", PC, async ({ join, server }) => {
  const leader = await join("Lâm Phong", "thieu_lam", { profile: rich });
  const friend = await join("Bạch Vân", "hoa_son", { apart: true, profile: { ...rich, res: {}, near: leader.id } });
  const victim = await server.register("Đông Phương", "minh_giao");
  server.shape(victim.id, { level: 5, troops: { guard1: 700 }, res: { food: 40_000, wood: 40_000, iron: 40_000, silver: 20_000 }, heroLevel: 3, near: leader.id });
  const { guilds } = server.game.state;
  server.world.execute(leader.id, "guild.create", { name: "Hắc Long Hội", tag: "HLH" });
  server.world.execute(friend.id, "guild.join", { guild: [...guilds.keys()][0]! });

  await leader.find("Đông Phương");
  await leader.click("act-rally");
  await leader.click("rally-wait-120");
  await leader.click("army-send");
  await expect(friend.toast(/Lâm Phong gọi tập kết đánh Đông Phương/)).toBeVisible();

  await friend.open("guild");
  await friend.like("rally-join-").click();
  await friend.click("rally-join-send");
  await expect(friend.like("rally-cancel-")).toBeVisible();

  server.skipUntil(() => server.game.state.rallies.size === 0, { what: "liên quân xuất phát" });
  const [army] = [...server.game.state.armies.values()].filter(({ mode }) => mode === "rally");
  expect(army!.parts!.map(({ player }) => player)).toEqual([leader.id, friend.id]);
  // Người góp quân cũng theo dõi được liên quân trên đường.
  await expect(friend.tid(`army-${army!.id}`)).toBeVisible();

  const before = friend.state.res.food;
  server.skipUntil(() => !server.game.state.armies.has(army!.id), { what: "liên quân về nhà" });
  expect(friend.state.res.food).toBeGreaterThan(before + 500);
  for (const seat of [leader, friend]) expect(server.world.reports.list(seat.id)[0]).toMatchObject({ kind: "battle", outcome: "win" });
});

test("gửi viện binh giữ nhà cho người trong bang, rồi người bị mời ra biết ngay", PC, async ({ join, server }) => {
  const host = await join("Lâm Phong", "minh_giao", { profile: rich });
  const friend = await join("Bạch Vân", "hoa_son", { apart: true, profile: { ...rich, near: host.id } });
  server.world.execute(host.id, "guild.create", { name: "Hắc Long Hội", tag: "HLH" });
  server.world.execute(friend.id, "guild.join", { guild: [...server.game.state.guilds.keys()][0]! });

  await friend.open("guild");
  await friend.click("tab-aid");
  await friend.click(`aid-${host.id}`);
  await friend.click("army-send");
  await expect.poll(() => friend.armies.length).toBe(1);
  server.skipUntil(() => friend.armies[0]!.state === "station", { what: "viện binh tới nơi" });
  await host.open("guild");
  await host.click("tab-aid");
  await expect(host.tid("guild-panel")).toContainText("Bạch Vân giữ giúp bạn");

  await host.click("tab-members");
  await host.click(`member-${friend.id}`);
  await host.click(`member-kick-${friend.id}`);
  await host.click("confirm-yes");
  await expect(friend.toast("Hắc Long Hội")).toBeVisible();
  // Hết là người một bang thì quân đang giữ giúp tự về.
  await expect.poll(() => friend.armies[0]!.state).toBe("return");
});

test("Nga Mi chữa giúp người trong bang, người được chữa biết ngay, chữa xong thì phải nghỉ", PHONE, async ({ join, server }) => {
  const healer = await join("Tĩnh Tâm", "nga_mi", { profile: { ...rich, buildings: { clinic: 2 } } });
  const friend = await join("Bạch Vân", "hoa_son", { apart: true, profile: { ...rich, wounded: { guard1: 200 } } });
  server.ally(healer.id, friend.id);
  const most = sectRules.nga_mi.aidPerClinic * 2;

  await healer.open("guild");
  await expect(healer.tid("guild-heal")).toContainText("Bạch Vân");
  await healer.click(`heal-${friend.id}`);
  await expect.poll(() => friend.state.wounded.guard1).toBe(200 - most);
  expect(friend.state.troops.guard1).toBe(300 + most);
  await expect(friend.toast(`Tĩnh Tâm vừa chữa lành ${most} đệ tử`)).toBeVisible();
  await expect(healer.tid(`heal-${friend.id}`)).toBeDisabled();
  server.skip(sectRules.nga_mi.aidCooldownMs / 1_000);
  await expect(healer.tid(`heal-${friend.id}`)).toBeEnabled();
});

test("Cái Bang nghe được quân kéo tới nhà đồng bang, kể cả ai dẫn và mang theo gì", PC, async ({ join, server }) => {
  const friend = await join("Bạch Vân", "hoa_son", { apart: true, profile: rich });
  const beggar = await join("Lão Hành Khất", "cai_bang", { profile: { ...rich, near: friend.id } });
  const { id: foe } = await server.register("Đông Phương", "minh_giao");
  server.shape(foe, { ...rich, near: friend.id });
  server.ally(beggar.id, friend.id);
  const { army } = server.world.execute(foe, "army.send", { heroes: ["quy_tieu_that"], troops: { guard1: 120, swift1: 80 }, target: { kind: "stronghold", id: friend.id }, mode: "attack" });

  await expect(beggar.tid("incoming")).toContainText("Đông Phương kéo quân tới nhà Bạch Vân");
  await expect(beggar.tid("incoming-detail")).toContainText("120");
  await expect(beggar.tid("incoming-detail")).toContainText("80");
  // Phái khác chỉ biết có người tới.
  await expect(friend.tid("incoming")).toContainText("Đông Phương");
  await expect(friend.tid("incoming-detail")).toBeHidden();
  await beggar.click("incoming");
  await expect(beggar.tid("selection")).toContainText("Đông Phương");
  server.skipUntil(() => server.game.state.armies.get(army)?.state !== "march", { what: "quân địch tới nơi" });
});
