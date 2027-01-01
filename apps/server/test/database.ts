import pg from "pg";

/**
 * Địa chỉ một máy PostgreSQL mà tài khoản được phép tạo cơ sở dữ liệu. Không có thì các bài cần
 * cơ sở dữ liệu tự bỏ qua.
 */
export const adminUrl = process.env.TEST_DATABASE_URL;

/** Cơ sở dữ liệu trống, riêng cho một file kiểm thử. */
export async function createDatabase(name: string): Promise<{ url: string; db: pg.Client; drop: () => Promise<void> }> {
  const database = `smtb_${name}_${process.pid}`;
  const admin = new pg.Client(adminUrl);
  await admin.connect();
  await admin.query(`CREATE DATABASE ${database}`);
  const url = new URL(adminUrl!);
  url.pathname = `/${database}`;
  const db = new pg.Client(url.href);
  await db.connect();
  return {
    url: url.href,
    db,
    async drop() {
      await db.end();
      await admin.query(`DROP DATABASE ${database} WITH (FORCE)`);
      await admin.end();
    },
  };
}
