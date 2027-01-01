import { SECTS } from "@smtb/config";
import type { ArmyView, CommandResults } from "@smtb/protocol";
import { Game, newWorld, rankingRows } from "@smtb/sim";
import { afterEach, beforeEach, expect, test } from "vitest";
import { TestServer, type TestClient } from "./helpers.ts";

/** Máy chủ với lõi thật: những điều chỉ đáng tin khi thử với luật chơi thật. */
let server: TestServer<Game>;
beforeEach(async () => {
  const game = new Game(newWorld({ seed: 7, mapSize: 128, now: 0 }));
  server = await new TestServer(game, { activityRows: (board) => rankingRows(game, board) }).listen();
});
afterEach(() => server.stop());

const wholeMap = { t: "view.set", d: { x0: 0, y0: 0, x1: 127, y1: 127 } };
const armiesSeen = (client: TestClient): ArmyView[] => client.messages.flatMap((m) => (m.t === "see" ? (m.d.armies ?? []) : []));

test("đem quân đi cướp: nạn nhân được báo, người ngoài không biết quân số và đích đến", async () => {
  const [robber, victim, witness] = [await server.join("Lâm Phong"), await server.join("Bạch Vân"), await server.join("Ô Thạch")];
  const { game } = server;
  for (const { id } of [robber, victim]) game.state.players.get(id)!.shieldUntil = 0;
  witness.post(wholeMap);
  await witness.next("see");

  const troops = { guard1: 37, swift1: 41 };
  const args = { heroes: ["lao_thiet" as const], troops, target: { kind: "stronghold" as const, id: victim.id }, mode: "attack" as const };
  const reply = await robber.command("army.send", args, "x-1");
  // Gửi lại vì tưởng mất mạng: không được xuất quân hai lần.
  expect(await robber.command("army.send", args, "x-1")).toEqual(reply);
  const army = (reply.d as { army: string }).army;
  expect([...game.state.armies.values()].filter((a) => a.owner === robber.id).map((a) => a.id)).toEqual([army]);

  // Chủ quân có đủ chi tiết.
  const mine = armiesSeen(robber).find((a) => a.id === army)!;
  expect(mine.own).toMatchObject({ troops, target: { kind: "stronghold", id: victim.id } });

  // Nạn nhân biết ai tới và lúc nào tới, không biết bao nhiêu quân.
  const warning = (await victim.next("me", (m) => !!m.d.incoming?.length)).d.incoming![0]!;
  expect(warning).toMatchObject({ army, fromName: "Lâm Phong", arriveAt: mine.own!.arriveAt });
  // Người ngoài chỉ thấy một đạo quân đang đi.
  const seen = (await witness.next("see", (m) => !!m.d.armies?.some((a) => a.id === army))).d.armies!.find((a) => a.id === army)!;
  const { x, y } = game.state.players.get(victim.id)!;
  const [endX, endY] = seen.path.at(-1)!;
  expect(Math.hypot(endX - x, endY - y)).toBeGreaterThan(5);

  await new Promise((done) => setTimeout(done, 2_200));
  for (const view of [seen, ...armiesSeen(victim), ...armiesSeen(witness)]) expect(view).not.toHaveProperty("own");
  for (const client of [victim, witness]) expect(JSON.stringify(client.messages)).not.toMatch(/"guard1":37|"swift1":41/);
});

test("đủ tám phái vào chung một thế giới, bảng xếp hạng ghi đúng phái từng người", async () => {
  const clients = [];
  for (const [i, sect] of SECTS.entries()) clients.push({ sect, client: await server.join(`Người ${i}`, sect) });
  const { rows } = (await clients[0]!.client.command("ranking.get", { board: "power" })).d as CommandResults["ranking.get"];
  expect(rows.map(({ id, sect }) => ({ id, sect })).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
    clients.map(({ client, sect }) => ({ id: client.id, sect })).sort((a, b) => a.id.localeCompare(b.id)),
  );
});

test("bảng bang hội dựng chung cho cả bang vẫn đúng với từng người", async () => {
  const { game } = server;
  const [leader, mate, helper] = [await server.join("Lâm Phong"), await server.join("Bạch Vân"), await server.join("Ô Thạch")];
  const members = [leader, mate, helper];
  server.world.act(() => {
    for (const { id } of members) {
      const player = game.state.players.get(id)!;
      player.buildings.main_hall = 5;
      player.res.silver = 5_000;
    }
  });
  expect(await leader.command("guild.create", { name: "Thanh Long", tag: "TLB" })).toMatchObject({ t: "ok" });
  const guild = game.state.players.get(leader.id)!.guildId!;
  for (const client of [mate, helper]) expect(await client.command("guild.join", { guild })).toMatchObject({ t: "ok" });
  for (const client of [leader, mate]) expect(await client.command("build.start", { building: "farm" })).toMatchObject({ t: "ok" });
  expect(await helper.command("guild.help", {})).toMatchObject({ t: "ok", d: { helped: 2 } });
  const online = new Set(members.map(({ id }) => id));
  server.world.onTick();
  for (const client of members) {
    await client.settle();
    const view = client.messages.findLast((m) => m.t === "guild")!.d!;
    expect(view.helps.map(({ mine, helped }) => [mine, helped])).toHaveLength(2);
    expect(view).toEqual(game.guildView(guild, client.id, online));
  }
});

test("mọi bảng xếp hạng đều trả lời được", async () => {
  const c = await server.join("Lâm Phong");
  for (const board of ["power", "raids", "bandits", "arena", "contest", "boss", "guilds"] as const) {
    expect(await c.command("ranking.get", { board })).toMatchObject({ t: "ok", d: { rows: expect.any(Array) } });
  }
  const power = await c.command("ranking.get", { board: "power" });
  expect(power.d).toMatchObject({ rows: [{ rank: 1, id: c.id }], me: { id: c.id } });
  // Lôi đài có sẵn cao thủ của các môn phái do máy điều khiển.
  expect((await c.command("ranking.get", { board: "arena" })).d).not.toMatchObject({ rows: [] });
});

test("lập bang, bang hữu thấy nhau trực tuyến, giải tán thì tin trong bang mất theo", async () => {
  const [a, b] = [await server.join("Lâm Phong"), await server.join("Bạch Vân")];
  for (const { id } of [a, b]) Object.assign(server.game.state.players.get(id)!, { buildings: { ...server.game.state.players.get(id)!.buildings, main_hall: 5 } });
  server.game.state.players.get(a.id)!.res.silver = 5_000;
  expect(await a.command("guild.create", { name: "Thanh Long", tag: "TLB" })).toMatchObject({ t: "ok" });
  const guild = (await a.next("guild")).d!;
  expect(guild).toMatchObject({ name: "Thanh Long", roster: [{ id: a.id, online: true }] });
  expect(await b.command("guild.join", { guild: guild.id })).toMatchObject({ t: "ok" });
  expect((await a.next("guild")).d!.roster.map((m) => [m.id, m.online])).toEqual(expect.arrayContaining([[a.id, true], [b.id, true]]));

  await a.command("chat.send", { channel: "guild", text: "tối nay đánh" });
  expect((await b.next("chat")).d).toMatchObject({ text: "tối nay đánh", guild: "TLB" });
  b.socket.close();
  expect((await a.next("guild", (m) => m.d!.roster.some((r) => !r.online))).d!.roster.find((r) => r.id === b.id)!.online).toBe(false);

  const members = [a, b].map(({ id }) => server.game.state.players.get(id)!);
  expect(server.world.chat.history(members[1]!)).toHaveLength(1);
  await a.command("guild.kick", { player: b.id });
  expect(server.world.chat.history(members[1]!)).toEqual([]);
  await a.command("guild.leave", {});
  expect(server.game.state.guilds.size).toBe(0);
  expect(server.world.chat.history({ ...members[0]!, guildId: guild.id })).toEqual([]);
});
