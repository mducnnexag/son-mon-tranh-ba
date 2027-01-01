import type { SectId } from "@smtb/config";
import type { ChatMessage, ReportView } from "@smtb/protocol";
import type { GameState, WorldState } from "@smtb/sim";

/**
 * Phiên bản của bản lưu. Tăng lên mỗi khi `GameState`, `StoredReport` hoặc `StoredChat` đổi hình dạng mà dữ liệu cũ
 * không đọc tiếp được. Máy chủ từ chối chạy với bản lưu khác số này, xem `migrations/003_save_version.sql`.
 */
export const SAVE_VERSION = 1;

/** Bản lưu do phiên bản khác của game ghi. Chạy tiếp là hỏng dữ liệu, nên phải để người quản trị quyết. */
export class SaveVersionError extends Error {
  constructor(found: number) {
    super(
      `Bản lưu trong cơ sở dữ liệu có phiên bản ${found}, máy chủ này chỉ đọc được phiên bản ${SAVE_VERSION}. Máy chủ dừng lại và chưa đổi gì trong bản lưu. ` +
        "Muốn giữ thế giới cũ: chạy lại đúng bản game đã ghi nó. Muốn mở thế giới mới: trỏ DATABASE_URL sang một cơ sở dữ liệu trống, hoặc xóa cơ sở dữ liệu cũ (mất hết tài khoản và tiến độ), cách làm ghi trong deploy/compose.yaml.",
    );
  }
}

/** Các bảng `(id, data jsonb)`, mỗi phần tử một dòng. */
export const TABLES = ["players", "armies", "objects", "guilds", "rallies", "reports", "chat"] as const;
export type Table = (typeof TABLES)[number];

export type StoredReport = ReportView & { player: string };
/** `guildId` chỉ có ở tin trong bang. */
export type StoredChat = ChatMessage & { guildId?: string };
export type AnalyticsRow = {
  worldMs: number;
  player: string | null;
  name: string;
  data: Record<string, string | number | boolean> | null;
};

/** Mọi thay đổi kể từ lần ghi trước. Phải được ghi trọn vẹn hoặc không ghi gì. */
export type SaveBatch = {
  worldMs: number;
  /** JSON của `WorldState`, `null` nếu không đổi. */
  world: string | null;
  /** `data` là JSON, `null` nghĩa là xóa dòng đó. */
  rows: Map<Table, Map<string, string | null>>;
  analytics: AnalyticsRow[];
};

export type SavedWorld = { state: GameState; reports: StoredReport[]; chat: StoredChat[] };

export type Account = { playerId: string; name: string; sect: SectId };
/** `null` hoặc đã qua là không bị khóa. */
export type Ban = { bannedUntil: Date | null };
export type NewAccount = Account & { nameKey: string; recoveryHash: Buffer; sessionHash: Buffer; sessionExpiresAt: Date };
export type AdminAction = { action: string; args: Record<string, unknown>; ageMs: number };

export interface Store {
  /** `null` nếu chưa có thế giới. Ném `SaveVersionError` nếu bản lưu do phiên bản khác ghi. */
  load(): Promise<SavedWorld | null>;
  create(state: GameState): Promise<void>;
  save(batch: SaveBatch): Promise<void>;

  /** Có mã mời nào trong bảng không, kể cả mã đã dùng hết. */
  hasInvites(): Promise<boolean>;
  /**
   * Tạo tài khoản và phiên đầu tiên, trừ một lượt của `invite` nếu có. `place` đặt nhân vật vào thế giới;
   * nó ném lỗi thì không có gì được lưu.
   */
  createAccount(account: NewAccount, invite: string | null, place: () => void): Promise<"ok" | "bad_invite" | "name_taken">;
  listAccounts(): Promise<(Account & { mutedUntil: Date | null })[]>;
  findByRecovery(hash: Buffer): Promise<(Account & Ban) | null>;
  addSession(hash: Buffer, playerId: string, expiresAt: Date): Promise<void>;
  /** Phiên còn hạn, kể cả của tài khoản đang bị khóa. Đồng thời ghi nhận lần cuối thấy người chơi. */
  findSession(hash: Buffer): Promise<(Account & Ban & { expiresAt: Date }) | null>;
  extendSession(hash: Buffer, expiresAt: Date): Promise<void>;
  deleteSession(hash: Buffer): Promise<void>;
  /** Lấy các việc quản trị đang chờ. Mỗi việc chỉ trả về một lần. */
  takeAdminActions(): Promise<AdminAction[]>;
  close(): Promise<void>;
}

/** Cho lúc viết mã và kiểm thử. Tắt máy chủ là mất hết. */
export class MemoryStore implements Store {
  #world: string | null = null;
  #rows = new Map<Table, Map<string, string>>(TABLES.map((table) => [table, new Map()]));
  #accounts = new Map<string, NewAccount>();
  #sessions = new Map<string, { playerId: string; expiresAt: Date }>();
  /** Mã mời và số lượt còn lại. */
  readonly invites = new Map<string, number>();
  /** Người bị khóa và hạn khóa. */
  readonly bans = new Map<string, Date>();
  readonly analytics: AnalyticsRow[] = [];
  readonly adminActions: AdminAction[] = [];

  async load(): Promise<SavedWorld | null> {
    if (this.#world === null) return null;
    const list = <T>(table: Table): T[] => [...this.#rows.get(table)!.values()].map((json) => JSON.parse(json) as T);
    return {
      state: {
        world: JSON.parse(this.#world) as WorldState,
        players: list("players"),
        armies: list("armies"),
        objects: list("objects"),
        guilds: list("guilds"),
        rallies: list("rallies"),
      },
      reports: list("reports"),
      chat: list("chat"),
    };
  }

  async create(state: GameState): Promise<void> {
    await this.save(fullBatch(state));
  }

  async save(batch: SaveBatch): Promise<void> {
    const world = batch.world === null ? (JSON.parse(this.#world!) as WorldState) : (JSON.parse(batch.world) as WorldState);
    this.#world = JSON.stringify({ ...world, now: batch.worldMs });
    for (const [table, rows] of batch.rows) {
      const saved = this.#rows.get(table)!;
      for (const [id, data] of rows) {
        if (data === null) saved.delete(id);
        else saved.set(id, data);
      }
    }
    this.analytics.push(...batch.analytics);
  }

  async hasInvites(): Promise<boolean> {
    return this.invites.size > 0;
  }

  async createAccount(account: NewAccount, invite: string | null, place: () => void): Promise<"ok" | "bad_invite" | "name_taken"> {
    const left = invite === null ? 1 : (this.invites.get(invite) ?? 0);
    if (left < 1) return "bad_invite";
    if ([...this.#accounts.values()].some((a) => a.nameKey === account.nameKey)) return "name_taken";
    place();
    if (invite !== null) this.invites.set(invite, left - 1);
    this.#accounts.set(account.playerId, account);
    await this.addSession(account.sessionHash, account.playerId, account.sessionExpiresAt);
    return "ok";
  }

  async listAccounts() {
    return [...this.#accounts.values()].map((a) => ({ ...a, mutedUntil: null }));
  }

  async findByRecovery(hash: Buffer): Promise<(Account & Ban) | null> {
    const account = [...this.#accounts.values()].find((a) => a.recoveryHash.equals(hash));
    return account ? { ...account, bannedUntil: this.bans.get(account.playerId) ?? null } : null;
  }

  async addSession(hash: Buffer, playerId: string, expiresAt: Date): Promise<void> {
    this.#sessions.set(hash.toString("hex"), { playerId, expiresAt });
  }

  async findSession(hash: Buffer) {
    const session = this.#sessions.get(hash.toString("hex"));
    if (!session || session.expiresAt.getTime() <= Date.now()) return null;
    return { ...this.#accounts.get(session.playerId)!, bannedUntil: this.bans.get(session.playerId) ?? null, expiresAt: session.expiresAt };
  }

  async extendSession(hash: Buffer, expiresAt: Date): Promise<void> {
    const session = this.#sessions.get(hash.toString("hex"));
    if (session) session.expiresAt = expiresAt;
  }

  async deleteSession(hash: Buffer): Promise<void> {
    this.#sessions.delete(hash.toString("hex"));
  }

  async takeAdminActions(): Promise<AdminAction[]> {
    return this.adminActions.splice(0);
  }

  async close(): Promise<void> {}
}

/** Lô ghi chứa toàn bộ một thế giới mới. */
export function fullBatch(state: GameState): SaveBatch {
  const rows: SaveBatch["rows"] = new Map();
  for (const table of ["players", "armies", "objects", "guilds", "rallies"] as const) {
    rows.set(table, new Map(state[table].map((row) => [row.id, JSON.stringify(row)])));
  }
  return { worldMs: state.world.now, world: JSON.stringify(state.world), rows, analytics: [] };
}
