import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import type { GameState, WorldState } from "@smtb/sim";
import {
  fullBatch,
  SAVE_VERSION,
  SaveVersionError,
  type Account,
  type AdminAction,
  type Ban,
  type NewAccount,
  type SaveBatch,
  type SavedWorld,
  type Store,
  type Table,
} from "./store.ts";

const MIGRATIONS_DIR = new URL("../migrations/", import.meta.url);
/** Khóa để hai máy chủ không cùng lúc thay đổi bảng. Giá trị tùy chọn, miễn cố định. */
const MIGRATION_LOCK = 20270101;

const UNIQUE_VIOLATION = "23505";

export class PgStore implements Store {
  readonly pool: pg.Pool;
  /** Lượt giữ thế giới của máy chủ này, xem cột `world.epoch`. */
  #epoch = 0;

  constructor(connectionString: string, onIdleError: (error: Error) => void) {
    this.pool = new pg.Pool({
      connectionString,
      max: 5,
      // Cơ sở dữ liệu treo thì báo lỗi sớm, để vòng lặp biết mà dừng giờ thế giới.
      connectionTimeoutMillis: 3_000,
      query_timeout: 3_000,
    });
    // Không có trình xử lý này thì một kết nối rảnh bị đứt sẽ làm sập cả tiến trình.
    this.pool.on("error", onIdleError);
  }

  async #transaction<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await run(client);
      await client.query("COMMIT");
      client.release();
      return result;
    } catch (error) {
      // Cơ sở dữ liệu vừa trả lời thì kết nối còn tốt. Còn lại (đứt, quá giờ) thì bỏ luôn kết nối,
      // để câu lệnh còn treo không thể được ghi về sau.
      const healthy = error instanceof pg.DatabaseError || error instanceof InviteError;
      if (healthy) await client.query("ROLLBACK").then(() => client.release(), () => client.release(true));
      else client.release(true);
      throw error;
    }
  }

  async migrate(): Promise<string[]> {
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
    return this.#transaction(async (client) => {
      const applied: string[] = [];
      await client.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
      await client.query(
        "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
      );
      const done = new Set((await client.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
      for (const file of files) {
        if (done.has(file)) continue;
        await client.query(await readFile(new URL(file, MIGRATIONS_DIR), "utf8"));
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
        applied.push(file);
      }
      return applied;
    });
  }

  async load(): Promise<SavedWorld | null> {
    // Khác phiên bản thì không được tăng `epoch`: máy chủ cũ có thể vẫn đang chạy tốt với bản lưu này.
    const { rows } = await this.pool.query<{ world_ms: string; epoch: number; data: WorldState }>(
      "UPDATE world SET epoch = epoch + 1 WHERE save_version = $1 RETURNING world_ms, epoch, data",
      [SAVE_VERSION],
    );
    const row = rows[0];
    if (!row) {
      const other = await this.pool.query<{ save_version: number }>("SELECT save_version FROM world");
      if (other.rows[0]) throw new SaveVersionError(other.rows[0].save_version);
      return null;
    }
    this.#epoch = row.epoch;
    const list = async <T>(table: Table): Promise<T[]> =>
      (await this.pool.query<{ data: T }>(`SELECT data FROM ${table}`)).rows.map((r) => r.data);
    return {
      state: {
        // `pg` trả bigint dưới dạng chuỗi. Dòng này được ghi mỗi giây, còn `data` chỉ ghi khi đổi.
        world: { ...row.data, now: Number(row.world_ms) },
        players: await list("players"),
        armies: await list("armies"),
        objects: await list("objects"),
        guilds: await list("guilds"),
        rallies: await list("rallies"),
      },
      reports: await list("reports"),
      chat: await list("chat"),
    };
  }

  async create(state: GameState): Promise<void> {
    const batch = fullBatch(state);
    await this.#transaction(async (client) => {
      await client.query("INSERT INTO world (world_ms, epoch, data, save_version) VALUES ($1, 1, $2, $3)", [batch.worldMs, batch.world, SAVE_VERSION]);
      await writeRows(client, batch);
    });
    this.#epoch = 1;
  }

  async save(batch: SaveBatch): Promise<void> {
    await this.#transaction(async (client) => {
      const { rowCount } = await client.query(
        "UPDATE world SET world_ms = $1, data = COALESCE($2::jsonb, data), saved_at = now() WHERE epoch = $3",
        [batch.worldMs, batch.world, this.#epoch],
      );
      if (rowCount !== 1) throw new Error("một máy chủ khác đã nạp thế giới này, không ghi đè");
      await writeRows(client, batch);
    });
  }

  async hasInvites(): Promise<boolean> {
    return (await this.pool.query("SELECT 1 FROM invites LIMIT 1")).rowCount === 1;
  }

  async createAccount(account: NewAccount, invite: string | null, place: () => void): Promise<"ok" | "bad_invite" | "name_taken"> {
    try {
      return await this.#transaction(async (client) => {
        if (invite !== null) {
          const used = await client.query("UPDATE invites SET uses = uses + 1 WHERE code = $1 AND uses < max_uses", [invite]);
          if (used.rowCount !== 1) throw new InviteError();
        }
        await client.query(
          "INSERT INTO accounts (player_id, name, name_key, sect, recovery_hash) VALUES ($1, $2, $3, $4, $5)",
          [account.playerId, account.name, account.nameKey, account.sect, account.recoveryHash],
        );
        await client.query("INSERT INTO sessions (token_hash, player_id, expires_at) VALUES ($1, $2, $3)", [
          account.sessionHash,
          account.playerId,
          account.sessionExpiresAt,
        ]);
        place();
        return "ok" as const;
      });
    } catch (error) {
      if (error instanceof InviteError) return "bad_invite";
      if (error instanceof pg.DatabaseError && error.code === UNIQUE_VIOLATION) return "name_taken";
      throw error;
    }
  }

  async listAccounts() {
    const { rows } = await this.pool.query<Account & { mutedUntil: Date | null }>(
      `SELECT player_id AS "playerId", name, sect, muted_until AS "mutedUntil" FROM accounts`,
    );
    return rows;
  }

  async findByRecovery(hash: Buffer): Promise<(Account & Ban) | null> {
    const { rows } = await this.pool.query<Account & Ban>(
      `SELECT player_id AS "playerId", name, sect, banned_until AS "bannedUntil" FROM accounts WHERE recovery_hash = $1`,
      [hash],
    );
    return rows[0] ?? null;
  }

  async addSession(hash: Buffer, playerId: string, expiresAt: Date): Promise<void> {
    await this.pool.query("INSERT INTO sessions (token_hash, player_id, expires_at) VALUES ($1, $2, $3)", [hash, playerId, expiresAt]);
  }

  async findSession(hash: Buffer) {
    const { rows } = await this.pool.query<Account & Ban & { expiresAt: Date }>(
      `UPDATE accounts SET last_seen_at = now() FROM sessions
       WHERE sessions.token_hash = $1 AND sessions.expires_at > now() AND accounts.player_id = sessions.player_id
       RETURNING accounts.player_id AS "playerId", name, sect, banned_until AS "bannedUntil", expires_at AS "expiresAt"`,
      [hash],
    );
    return rows[0] ?? null;
  }

  async extendSession(hash: Buffer, expiresAt: Date): Promise<void> {
    await this.pool.query("UPDATE sessions SET expires_at = $2 WHERE token_hash = $1", [hash, expiresAt]);
  }

  async deleteSession(hash: Buffer): Promise<void> {
    await this.pool.query("DELETE FROM sessions WHERE token_hash = $1 OR expires_at <= now()", [hash]);
  }

  async takeAdminActions(): Promise<AdminAction[]> {
    const { rows } = await this.pool.query<AdminAction & { id: string }>(
      `UPDATE admin_actions SET done_at = now() WHERE done_at IS NULL
       RETURNING id, action, args, (extract(epoch FROM now() - created_at) * 1000)::float8 AS "ageMs"`,
    );
    return rows.sort((a, b) => Number(a.id) - Number(b.id));
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

class InviteError extends Error {}

/** Gửi cả nhóm dòng trong một tham số JSON, nên số lượt hỏi không tăng theo số dòng. */
async function writeRows(client: pg.PoolClient, batch: SaveBatch): Promise<void> {
  for (const [table, rows] of batch.rows) {
    const set: string[] = [];
    const gone: string[] = [];
    for (const [id, data] of rows) {
      if (data === null) gone.push(id);
      else set.push(`{"id":${JSON.stringify(id)},"data":${data}}`);
    }
    if (set.length) {
      await client.query(
        `INSERT INTO ${table} (id, data) SELECT id, data FROM jsonb_to_recordset($1::jsonb) AS r(id text, data jsonb)
         ON CONFLICT (id) DO UPDATE SET data = excluded.data`,
        [`[${set.join(",")}]`],
      );
    }
    if (gone.length) await client.query(`DELETE FROM ${table} WHERE id = ANY($1)`, [gone]);
  }
  if (batch.analytics.length) {
    await client.query(
      `INSERT INTO analytics (world_ms, player_id, name, data)
       SELECT "worldMs", player, name, data FROM jsonb_to_recordset($1::jsonb) AS r("worldMs" bigint, player text, name text, data jsonb)`,
      [JSON.stringify(batch.analytics)],
    );
  }
}
