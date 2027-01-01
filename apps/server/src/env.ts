import { randomInt } from "node:crypto";
import { world } from "@smtb/config";

function integer(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} phải là số nguyên không âm, đang là "${raw}"`);
  return value;
}

const flag = (name: string): boolean => process.env[name] === "1";

export function readEnv() {
  const databaseUrl = process.env.DATABASE_URL || null;
  if (!databaseUrl && process.env.NODE_ENV === "production") {
    throw new Error("Thiếu DATABASE_URL. Bản chạy thật không được giữ dữ liệu trong bộ nhớ.");
  }
  return {
    host: process.env.HOST || "0.0.0.0",
    port: integer("PORT", 3000),
    databaseUrl,
    /** Hai giá trị dưới chỉ dùng khi tạo thế giới lần đầu. */
    worldSeed: integer("WORLD_SEED", randomInt(1, 2 ** 31)),
    mapSize: integer("MAP_SIZE", world.mapSize),
    /** Mã mời dùng được không giới hạn lượt. Mã có giới hạn thì tạo bằng `admin.ts`. */
    inviteCodes: (process.env.INVITE_CODES ?? "").split(",").filter((code) => code.trim()),
    /** Đứng sau Caddy thì địa chỉ người chơi và việc có HTTPS hay không nằm trong tiêu đề do Caddy thêm vào. */
    behindProxy: flag("BEHIND_PROXY"),
    /** Chỉ để thử tải: bỏ giới hạn số lần đăng ký từ một địa chỉ. */
    relaxLimits: flag("RELAX_LIMITS"),
  };
}
