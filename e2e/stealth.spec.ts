import { structures } from "@smtb/config";
import { Ground } from "@smtb/sim";
import type { Cell, GameServer } from "./server.ts";
import { expect, type Seat, test } from "./game.ts";

const apart = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);

/** Dời `foe` ra quanh `host` cho tới khi trên đường từ đó tới sơn môn của `host` có một ô vừa ý, rồi trả về ô ấy. */
function onTheWay(server: GameServer, host: string, foe: string, fits: (at: Cell) => boolean): Cell {
  const home = server.player(host);
  for (let radius = 14; radius < 30; radius++) {
    for (let turn = 0; turn < 24; turn++) {
      const camp = { x: Math.round(home.x + Math.cos((turn / 12) * Math.PI) * radius), y: Math.round(home.y + Math.sin((turn / 12) * Math.PI) * radius) };
      if (!server.game.land.canPlaceStronghold(server.game, camp.x, camp.y, foe)) continue;
      const cell = server.road(camp, home).find((at) => apart(at, home) > 5 && apart(at, camp) > 5 && fits(at));
      if (!cell) continue;
      server.shape(foe, { at: camp });
      return cell;
    }
  }
  throw new Error("quanh đây không có chỗ nào như vậy");
}
const inCover = (server: GameServer) => (at: Cell) => [Ground.forest, Ground.pass].some((ground) => ground === server.game.land.groundAt(at.x, at.y));
/** Đặt được bẫy hay tháp, kể cả ô bên trái hai bước để còn chỗ kéo bóng mờ. */
const buildable = (server: GameServer, host: string) => (at: Cell) =>
  [at, { x: at.x - 2, y: at.y }].every(({ x, y }) => server.game.land.canBuildAt(x, y)) && apart(at, server.player(host)) < structures.reach - 2;

test("Đường Môn: chọn chỗ nấp trên bản đồ, người ngoài không thấy, địch đi ngang thì đánh úp", async ({ join, server }) => {
  const player = await join("Dạ Hành", "duong_mon", { profile: { level: 5, troops: { ranged1: 700, guard1: 200 }, heroLevel: 8 } });
  const foe = await join("Bạch Vân", "thieu_lam", { apart: true, profile: { level: 5, troops: { guard1: 400 } } });
  const cover = onTheWay(server, player.id, foe.id, inCover(server));
  await foe.lookAt(cover);

  await player.aim("ambush", cover);
  await player.click("placing-confirm");
  await player.click("army-send");
  await expect.poll(() => player.armies.length).toBe(1);
  const [lurking] = player.armies;
  server.skip(10);
  await expect.poll(() => foe.heard(lurking!.id), { message: "lúc đang đi thì ai cũng thấy" }).toBe(true);
  expect(lurking!.target).toEqual({ kind: "cell", ...cover });
  server.skipUntil(() => lurking!.state === "ambush", { what: "tới chỗ nấp" });
  await player.click(`army-${lurking!.id}`);
  await expect(player.tid("selection")).toContainText("Người ngoài bang không thấy");

  await test.step("người ngoài nhìn vào đúng chỗ đó cũng không thấy gì", async () => {
    foe.forget();
    await foe.page.reload();
    await foe.lookAt(cover);
    const at = await foe.spot(cover);
    await foe.page.mouse.click(at.x, at.y);
    await foe.page.waitForTimeout(1_000);
    await expect(foe.tid("selection")).toBeHidden();
    expect(foe.heard(lurking!.id), "máy chủ không được để lộ quân nấp").toBe(false);
  });

  await test.step("địch kéo quân đi ngang thì sập ổ phục kích", async () => {
    server.world.execute(foe.id, "army.send", { heroes: ["nhat_dau"], troops: { guard1: 300 }, target: { kind: "stronghold", id: player.id }, mode: "attack" });
    server.skipUntil(() => lurking!.state === "fight", { step: 1, what: "đánh úp" });
    await expect(player.toast(/Đánh úp Bạch Vân/)).toBeVisible();
    await expect(foe.toast(/Dạ Hành đánh úp/)).toBeVisible();
    expect(lurking!.fight!.ambush).toBe(true);
    server.skipUntil(() => player.armies.length === 0, { what: "quân về nhà" });
  });

  for (const seat of [player, foe]) {
    const report = server.world.reports.list(seat.id).find(({ kind }) => kind === "battle")!;
    await seat.open("reports");
    await seat.click(`report-${report.id}`);
    await expect(seat.tid("report-ambush")).toBeVisible();
  }
});

const builder = { level: 5, troops: { guard1: 300 }, res: { wood: 30_000, iron: 30_000, silver: 5_000 } };
const structuresOf = (seat: Seat) => [...seat.server.game.structures.values()].filter(({ owner }) => owner === seat.id);

test("Mặc Gia: kéo bóng mờ rồi đặt bẫy, người ngoài không thấy, địch đi qua thì sập", async ({ join, server }) => {
  const player = await join("Mộc Công", "mac_gia", { profile: builder });
  const foe = await join("Hắc Phong", "minh_giao", { apart: true, profile: { level: 5, troops: { guard1: 400 } } });
  const spot = onTheWay(server, player.id, foe.id, buildable(server, player.id));

  // Chọn một ô rồi nắm bóng mờ kéo đi: nó phải theo tay chứ không phải bản đồ trôi.
  const at = await player.aim("trap", { x: spot.x - 2, y: spot.y });
  await player.drag(at, 2, 0);
  await expect.poll(() => player.cellIn("placing-panel")).toEqual(spot);
  await player.click("placing-confirm");
  await expect.poll(() => structuresOf(player).map(({ kind, x, y }) => ({ kind, x, y }))).toEqual([{ kind: "trap", ...spot }]);
  await expect(player.tid("selection")).toContainText("Dựng xong sau");
  // Mặc Gia đặt được ba bẫy, Mặc Linh tới ở cấp 5 thì thêm một.
  await expect(player.tid("place-trap")).toContainText("1/4");
  const [trap] = structuresOf(player);
  server.skip(structures.trap.buildSec + 5);

  await foe.lookAt(spot);
  await foe.page.waitForTimeout(1_000);
  expect(foe.heard(trap!.id), "máy chủ không được để lộ bẫy").toBe(false);
  await foe.find("Mộc Công");
  await foe.click("act-attack");
  await foe.click("army-send");
  await expect.poll(() => foe.armies.length).toBe(1);
  server.skipUntil(() => structuresOf(player).length === 0, { step: 1, what: "bẫy sập" });
  await expect(player.toast(/Hắc Phong vừa sập bẫy/)).toBeVisible();
  await expect(foe.toast(/sập bẫy của Mộc Công/)).toBeVisible();
  expect(Object.values(foe.armies[0]!.wounded).reduce((sum, n) => sum + n, 0)).toBeGreaterThan(0);
  // Gỡ được bẫy rồi đi tiếp tới nơi.
  server.skipUntil(() => foe.armies[0]?.state === "fight", { what: "quân đi tiếp" });
});

test("Mặc Gia: dựng tháp canh, địch kéo tới phá đổ", async ({ join, server }) => {
  const player = await join("Mộc Công", "mac_gia", { profile: builder });
  const foe = await join("Hắc Phong", "minh_giao", { apart: true, profile: { level: 5, troops: { guard1: 300, siege1: 100 } } });
  const spot = onTheWay(server, player.id, foe.id, buildable(server, player.id));

  await test.step("đặt sai chỗ thì nói vì sao, nút bị khóa", async () => {
    const mountain = { x: player.state.x, y: player.state.y };
    await player.aim("tower", mountain);
    await expect(player.tid("placing-panel")).toContainText("Vướng");
    await expect(player.tid("placing-confirm")).toBeDisabled();
    await player.click("placing-cancel");
    await expect(player.tid("placing-panel")).toBeHidden();
  });

  await player.aim("tower", spot);
  await player.click("placing-confirm");
  await expect.poll(() => structuresOf(player).length).toBe(1);
  server.skip(structures.tower.buildSec + 5);

  await foe.tap(spot, "act-attack");
  await expect(foe.tid("selection")).toContainText("Mộc Công");
  await foe.click("act-attack");
  await foe.click("troops-haul");
  await foe.click("army-send");
  await expect.poll(() => foe.armies.length).toBe(1);
  server.skipUntil(() => foe.armies[0]!.state === "demolish", { what: "bắt đầu phá tháp" });
  await expect(player.toast(/Hắc Phong đang phá Tháp Canh/)).toBeVisible();
  server.skipUntil(() => structuresOf(player).length === 0, { what: "tháp đổ" });
  await expect(player.toast(/Hắc Phong đã phá Tháp Canh/)).toBeVisible();
  await expect(player.tid("place-tower")).toContainText("0/1");
});

test("dời sơn môn đè lên bẫy ẩn: người dời không hề hay biết, chủ bẫy được báo", async ({ join, server }) => {
  const player = await join("Hắc Phong", "minh_giao", { profile: { level: 5 } });
  const owner = await join("Mộc Công", "mac_gia", { apart: true, profile: { ...builder, near: player.id } });
  const { land } = server.game;
  const home = owner.state;
  // Chỗ vừa dời nhà tới được, vừa đặt bẫy được.
  const spot = Array.from({ length: 400 }, (_, i) => ({ x: home.x - 12 + (i % 25), y: home.y - 8 + Math.floor(i / 25) })).find(
    (at) => apart(at, player.state) > 4 && apart(at, home) < structures.reach && land.canBuildAt(at.x, at.y) && land.canPlaceStronghold(server.game, at.x, at.y, player.id),
  )!;
  const { structure } = server.world.execute(owner.id, "structure.build", { kind: "trap", ...spot });
  server.skip(structures.trap.buildSec + 5);

  await player.tap(player.state, "act-move");
  await player.click("act-move");
  await player.lookAt({ x: spot.x, y: spot.y + 4 });
  await player.pick(spot, "relocate-panel");
  await expect(player.tid("relocate-panel")).toContainText("Đất tốt");
  await player.click("relocate-confirm");
  await expect.poll(() => ({ x: player.state.x, y: player.state.y })).toEqual(spot);
  await expect(owner.toast(/Hắc Phong dựng nhà cửa đè lên/)).toBeVisible();
  expect(player.heard(structure), "người dời nhà không được biết ở đó từng có bẫy").toBe(false);
  await expect(player.toast(/bẫy/i)).toBeHidden();
});
