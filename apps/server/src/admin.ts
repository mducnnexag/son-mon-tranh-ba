/** Công cụ quản trị bằng dòng lệnh. Chạy không tham số để xem cách dùng. */
import { parseArgs } from "node:util";
import pg from "pg";
import { cleanInvite, hashRecoveryCode, nameKey, newInviteCode, newRecoveryCode } from "./accounts.ts";

const HELP = `Cách dùng: node apps/server/src/admin.ts <lệnh>

  invite [--uses 1] [--count 1] [--note "…"]  Tạo mã mời, mỗi mã dùng được chừng này lượt
  invites                                     Liệt kê mã mời
  revoke <mã mời>                             Không cho dùng thêm mã mời này
  players                                     Liệt kê người chơi
  recovery <người chơi>                       Cấp mã khôi phục mới, mã cũ và mọi phiên đăng nhập mất hiệu lực
  mute <người chơi> <số phút>                 Cấm chat. 0 phút là bỏ cấm
  say "<lời nhắn>"                            Gửi thông báo cho mọi người đang chơi

<người chơi> là tên hoặc mã. Cần DATABASE_URL.`;

/** Máy chủ đọc hàng đợi mỗi 2 giây. */
const WAIT_MS = 6_000;
const MAX_MUTE_MINUTES = 366 * 24 * 60;

class UsageError extends Error {}

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { uses: { type: "string", default: "1" }, count: { type: "string", default: "1" }, note: { type: "string", default: "" } },
});
const [command, ...args] = positionals;

function integer(raw: string | undefined, name: string, min: number, max: number): number {
  const value = Number(raw);
  if (!raw || !Number.isInteger(value) || value < min || value > max) throw new UsageError(`${name} phải là số nguyên từ ${min} tới ${max}`);
  return value;
}
function argument(name: string): string {
  const value = args[0]?.trim();
  if (!value) throw new UsageError(`Thiếu ${name}`);
  return value;
}

if (!command) {
  console.log(HELP);
  process.exit(0);
}
if (!process.env.DATABASE_URL) {
  console.error("Thiếu DATABASE_URL");
  process.exit(1);
}
const db = new pg.Client(process.env.DATABASE_URL);

/** Ghi nhật ký. `waiting` nghĩa là máy chủ đang chạy phải làm tiếp. */
async function record(action: string, details: object, waiting = false): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO admin_actions (action, args, done_at) VALUES ($1, $2, ${waiting ? "NULL" : "now()"}) RETURNING id`,
    [action, details],
  );
  return rows[0]!.id;
}

async function tellServer(action: string, details: object): Promise<boolean> {
  const id = await record(action, details, true);
  for (let waited = 0; waited < WAIT_MS; waited += 250) {
    await new Promise((done) => setTimeout(done, 250));
    const { rows } = await db.query("SELECT 1 FROM admin_actions WHERE id = $1 AND done_at IS NOT NULL", [id]);
    if (rows.length) return true;
  }
  return false;
}

async function findPlayer(): Promise<{ id: string; name: string }> {
  const who = argument("tên hoặc mã người chơi");
  const { rows } = await db.query<{ id: string; name: string }>(
    "SELECT player_id AS id, name FROM accounts WHERE player_id = $1 OR name_key = $2",
    [who, nameKey(who)],
  );
  if (!rows[0]) throw new UsageError(`Không có người chơi "${who}"`);
  return rows[0];
}

const date = (value: Date | null): string => value?.toISOString().slice(0, 16).replace("T", " ") ?? "";

async function run(): Promise<void> {
  switch (command) {
    case "invite": {
      const uses = integer(options.uses, "--uses", 1, 10_000);
      const count = integer(options.count, "--count", 1, 500);
      for (let i = 0; i < count; i++) {
        const code = newInviteCode();
        await db.query("INSERT INTO invites (code, max_uses, note) VALUES ($1, $2, $3)", [code, uses, options.note]);
        await record("invite", { code, uses, note: options.note });
        console.log(code);
      }
      break;
    }
    case "invites": {
      const { rows } = await db.query("SELECT code, uses, max_uses, note, created_at FROM invites ORDER BY created_at");
      console.table(rows.map((r) => ({ "mã": r.code, "đã dùng": `${r.uses}/${r.max_uses}`, "ghi chú": r.note, "tạo lúc (UTC)": date(r.created_at) })));
      break;
    }
    case "revoke": {
      const code = cleanInvite(argument("mã mời"));
      const { rowCount } = await db.query("UPDATE invites SET max_uses = uses WHERE code = $1", [code]);
      if (!rowCount) throw new UsageError(`Không có mã mời "${code}"`);
      await record("revoke", { code });
      console.log(`Mã ${code} không dùng thêm được nữa.`);
      break;
    }
    case "players": {
      const { rows } = await db.query(
        `SELECT a.player_id, a.name, a.sect, a.created_at, a.last_seen_at, a.muted_until, p.data->'buildings'->>'main_hall' AS level
         FROM accounts a LEFT JOIN players p ON p.id = a.player_id ORDER BY a.created_at`,
      );
      console.table(
        rows.map((r) => ({
          "mã": r.player_id,
          "tên": r.name,
          "phái": r.sect,
          "cấp": Number(r.level ?? 0),
          "tạo lúc (UTC)": date(r.created_at),
          "vào gần nhất (UTC)": date(r.last_seen_at),
          "cấm chat tới (UTC)": r.muted_until > new Date() ? date(r.muted_until) : "",
        })),
      );
      break;
    }
    case "recovery": {
      const player = await findPlayer();
      const code = newRecoveryCode();
      await db.query("UPDATE accounts SET recovery_hash = $2 WHERE player_id = $1", [player.id, hashRecoveryCode(code)]);
      await db.query("DELETE FROM sessions WHERE player_id = $1", [player.id]);
      console.log(`Mã khôi phục mới của ${player.name}: ${code}\nMã này chỉ hiện một lần. Gửi riêng cho đúng người chơi.`);
      if (!(await tellServer("sign_out", { player: player.id }))) console.log("Máy chủ không chạy nên không có kết nối nào cần ngắt.");
      break;
    }
    case "mute": {
      const player = await findPlayer();
      const minutes = integer(args[1], "Số phút", 0, MAX_MUTE_MINUTES);
      const until = new Date(Date.now() + minutes * 60_000);
      await db.query("UPDATE accounts SET muted_until = $2 WHERE player_id = $1", [player.id, minutes ? until : null]);
      const live = await tellServer("mute", { player: player.id, until: until.getTime() });
      console.log(minutes ? `${player.name} bị cấm chat ${minutes} phút.` : `${player.name} được chat lại.`);
      if (!live) console.log("Máy chủ không chạy, sẽ có hiệu lực khi bật lại.");
      break;
    }
    case "say": {
      const text = argument("lời nhắn");
      if (text.length > 200) throw new UsageError("Lời nhắn dài tối đa 200 ký tự");
      console.log((await tellServer("say", { text })) ? "Đã gửi." : "Máy chủ không chạy, lời nhắn chưa được gửi.");
      break;
    }
    default:
      throw new UsageError(`Không có lệnh "${command}"\n\n${HELP}`);
  }
}

const UNDEFINED_TABLE = "42P01";
try {
  await db.connect();
  await run();
} catch (error) {
  if (error instanceof UsageError) console.error(error.message);
  else if (error instanceof pg.DatabaseError && error.code === UNDEFINED_TABLE) console.error("Chưa có bảng. Hãy bật máy chủ một lần trước.");
  else console.error(error);
  process.exitCode = 1;
} finally {
  await db.end();
}
