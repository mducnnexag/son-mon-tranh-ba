import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

export type WorldRecord = {
  seed: number;
  mapSize: number;
  worldMs: number;
};

export interface WorldStore {
  /** Đọc thế giới đã lưu, hoặc tạo mới bằng `initial` nếu chưa có. */
  loadOrCreate(initial: WorldRecord): Promise<WorldRecord>;
  save(worldMs: number): Promise<void>;
  close(): Promise<void>;
}

/** Cho lúc viết mã và kiểm thử. Tắt máy chủ là mất hết. */
export class MemoryStore implements WorldStore {
  #record: WorldRecord | null = null;

  async loadOrCreate(initial: WorldRecord): Promise<WorldRecord> {
    this.#record ??= { ...initial };
    return { ...this.#record };
  }

  async save(worldMs: number): Promise<void> {
    if (this.#record) this.#record.worldMs = worldMs;
  }

  async close(): Promise<void> {}
}

const MIGRATIONS_DIR = new URL("../migrations/", import.meta.url);
/** Khóa để hai máy chủ không cùng lúc thay đổi bảng. Giá trị tùy chọn, miễn cố định. */
const MIGRATION_LOCK = 20270101;

export class PgStore implements WorldStore {
  #pool: pg.Pool;

  constructor(connectionString: string, onIdleError: (error: Error) => void) {
    this.#pool = new pg.Pool({
      connectionString,
      max: 5,
      // Cơ sở dữ liệu treo thì báo lỗi sớm, để vòng lặp biết mà dừng giờ thế giới.
      connectionTimeoutMillis: 3_000,
      query_timeout: 3_000,
    });
    // Không có trình xử lý này thì một kết nối rảnh bị đứt sẽ làm sập cả tiến trình.
    this.#pool.on("error", onIdleError);
  }

  async migrate(): Promise<string[]> {
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
    const applied: string[] = [];
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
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
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    return applied;
  }

  async loadOrCreate(initial: WorldRecord): Promise<WorldRecord> {
    await this.#pool.query(
      "INSERT INTO world_meta (seed, map_size, world_ms) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING",
      [initial.seed, initial.mapSize, Math.floor(initial.worldMs)],
    );
    const { rows } = await this.#pool.query<{ seed: number; map_size: number; world_ms: string }>(
      "SELECT seed, map_size, world_ms FROM world_meta",
    );
    const row = rows[0]!;
    // `pg` trả bigint dưới dạng chuỗi.
    return { seed: row.seed, mapSize: row.map_size, worldMs: Number(row.world_ms) };
  }

  async save(worldMs: number): Promise<void> {
    await this.#pool.query("UPDATE world_meta SET world_ms = $1, saved_at = now()", [Math.floor(worldMs)]);
  }

  async close(): Promise<void> {
    await this.#pool.end();
  }
}
