import { createHash } from "node:crypto";
import { afterAll, beforeAll, expect, describe, test } from "vitest";
import { insight } from "../src/insight.ts";
import { PgStore } from "../src/pg-store.ts";
import { adminUrl, createDatabase } from "./database.ts";

/** Dựng sẵn một đợt chơi thử biết trước đáp án, rồi xem lệnh `report` có trả lời đúng không. */
describe.skipIf(!adminUrl)("đọc số liệu", () => {
  let database: Awaited<ReturnType<typeof createDatabase>>;
  beforeAll(async () => {
    database = await createDatabase("insight");
    const store = new PgStore(database.url, () => {});
    await store.migrate();
    await store.close();
  });
  afterAll(() => database.drop());

  const join = (id: string, sect: string, hoursAgo: number) =>
    database.db.query("INSERT INTO accounts (player_id, name, name_key, sect, recovery_hash, created_at) VALUES ($1, $1, $1, $2, $3, now() - make_interval(hours => $4))", [id, sect, createHash("sha256").update(id).digest(), hoursAgo]);
  const log = (id: string | null, hoursAgo: number, name: string, data: object | null = null) =>
    database.db.query("INSERT INTO analytics (at, world_ms, player_id, name, data) VALUES (now() - make_interval(mins => $1), 0, $2, $3, $4)", [Math.round(hoursAgo * 60), id, name, data]);
  const answer = async (title: string, hours = 72) => (await insight(database.db, hours)).find((finding) => finding.title.startsWith(title))!.rows;

  test("mỗi câu hỏi ra đúng đáp án đã biết", async () => {
    // Bốn người lập phái cách đây 60 giờ. An và Bình bị cướp sau 10 giờ: An chơi tiếp, Bình bỏ luôn. Chi và Dũng chưa bị cướp, Chi bỏ từ giờ thứ 5.
    await join("an", "hoa_son", 60);
    await join("binh", "hoa_son", 60);
    await join("chi", "nga_mi", 60);
    await join("dung", "minh_giao", 60);
    for (const id of ["an", "binh", "chi", "dung"]) await log(id, 60, "session_start", { phone: id !== "dung" });
    await log("binh", 50.5, "session_end", { seconds: 1800, code: 1006, phone: true });
    await log("dung", 50, "raid", { victim: "an", npc: false });
    await log("dung", 50, "raid", { victim: "binh", npc: false });
    await log("chi", 55, "session_end", { seconds: 600, code: 1001, phone: true });
    await log("an", 2, "session_end", { seconds: 3600, code: 1000, phone: true });
    await log("dung", 1, "session_end", { seconds: 7200, code: 1001, phone: false });
    await log("an", 40, "fragment", { technique: "x" });
    await log("an", 30, "learn", { technique: "x" });
    await log("dung", 20, "learn", { technique: "x" });
    await log("binh", 52, "quest_claim", { quest: "q_cu" });
    await log("an", 10, "survey", { round: "early", fun: 4, again: "yes", issues: "waiting,lag", note: "Đợi lâu" });
    await log("dung", 9, "survey", { round: "early", fun: 1, again: "no", issues: "waiting", note: "" });
    await log("an", 200, "survey", { round: "early", fun: 5, again: "yes", issues: "raided", note: "cũ quá" });
    const battle = (sect: string, foeSect: string, won: boolean, ratio = 1) => log("an", 5, "battle", { sect, foeSect, won, ratio, branch: "swift", foeBranch: "guard" });
    for (const won of [true, true, true, false]) await battle("hoa_son", "nga_mi", won);
    await battle("hoa_son", "nga_mi", true, 0.5);
    await battle("hoa_son", "hoa_son", true);
    await battle("hoa_son", "none", true);
    await log("an", 3, "device", { fps: 28, loadMs: 4000, phone: true });
    await log("chi", 58, "device", { fps: 40, loadMs: 2000, phone: true });

    expect(await answer("Có vui không")).toEqual([{ "lúc hỏi": "sau nửa giờ chơi", "người trả lời": 2, "điểm vui, trên 5": "2.5", "muốn chơi tiếp": "50%", "chưa chắc": "0%" }]);
    expect(await answer("Chỗ nào")).toEqual([{ "chuyện": "chờ lâu quá", "số lần": 2 }, { "chuyện": "máy giật hoặc nóng", "số lần": 1 }]);
    expect(await answer("Họ viết gì")).toEqual([{ vui: "4", "lời": "Đợi lâu" }]);
    expect(await answer("Có tới được phần học chiêu")).toMatchObject([
      { "mốc": "cướp được lần đầu", "đã tới": "1/4 người", "một nửa số đó tới sau": "10.0 giờ" },
      { "mốc": "có mảnh tàn quyển đầu tiên", "đã tới": "1/4 người" },
      { "mốc": "tham ngộ chiêu đầu tiên", "đã tới": "2/4 người", "một nửa số đó tới sau": "35.0 giờ" },
      { "mốc": "vào bang", "đã tới": "0/4 người", "một nửa số đó tới sau": "" },
    ]);
    // Chi bỏ trước mốc so sánh chưa tới 24 giờ nên được tính là người chưa bị cướp mà không quay lại.
    expect(await answer("Bị cướp")).toEqual([
      { "nhóm": "đã bị cướp", "số người": 2, "không quay lại": "50%" },
      { "nhóm": "chưa bị cướp", "số người": 2, "không quay lại": "50%" },
    ]);
    // Chỉ bốn trận được tính: bỏ trận chênh lệch, trận cùng phái và trận đánh sơn tặc.
const few = { "": "ít trận, chưa tin được" };
    expect(await answer("Tám phái")).toEqual([{ "bên": "Hoa Sơn", "trận": 4, "thắng": "75%", ...few }, { "bên": "Nga Mi", "trận": 4, "thắng": "25%", ...few }]);
    expect((await answer("Bốn nhánh")).map((row) => row["bên"])).toEqual(["Khinh Công", "Hộ Pháp"]);
    expect(await answer("Họ chuộng")).toMatchObject([{ "phái": "Hoa Sơn", "người": 2 }, { "người": 1 }, { "người": 1 }]);
    expect((await answer("Người bỏ chơi")).map((row) => row["người"])).toEqual([1, 1]);
    expect(await answer("Máy có")).toEqual([{ "máy": "điện thoại", "lần đo": 2, "fps giữa": 34, "fps của 10% máy yếu nhất": 29, "vào game sau": "3.0 giây", "rớt mạng": "33%" }]);

    // Dựng lại thế giới thì số liệu cũ không lẫn vào, người cũ tính lại từ lúc đó.
    await database.db.query("INSERT INTO admin_actions (action, args, done_at) VALUES ('reset', '{}', now())");
    for (const { title, rows } of await insight(database.db, 72)) if (!/^(Có tới|Họ chuộng)/.test(title)) expect(rows, title).toEqual([]);
    expect(await answer("Có tới được")).toMatchObject([{ "đã tới": "0/4 người" }, {}, {}, {}]);
  });
});
