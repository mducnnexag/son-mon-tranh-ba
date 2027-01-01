import { createHash, randomBytes, randomInt } from "node:crypto";
import type { SectId } from "@smtb/config";
import type { HttpError, SessionInfo } from "@smtb/protocol";
import { GameError } from "@smtb/sim";
import { shortId } from "./reports.ts";
import type { Account, Ban, Store } from "./store.ts";
import type { GameWorld } from "./world.ts";

export type SessionPlayer = { id: string; /** Bản băm của mã phiên. */ key: string };

/** Phiên hết hạn nếu chừng này ngày không vào game. */
export const SESSION_DAYS = 90;
const SESSION_MS = SESSION_DAYS * 86_400_000;
/** Mỗi ngày gia hạn tối đa một lần. */
const EXTEND_AFTER_MS = 86_400_000;

const sha256 = (text: string): Buffer => createHash("sha256").update(text).digest();
const newToken = (): string => randomBytes(32).toString("base64url");
const expiry = (): Date => new Date(Date.now() + SESSION_MS);

/** Bỏ các chữ dễ nhầm: I, L, O, U. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function readableCode(groups: number): string {
  return Array.from({ length: groups }, () => Array.from({ length: 4 }, () => ALPHABET[randomInt(32)]).join("")).join("-");
}
/** 100 bit ngẫu nhiên. */
export const newRecoveryCode = (): string => readableCode(5);
export const newInviteCode = (): string => readableCode(2);

/** Chép tay sai hoa thường, thiếu gạch, hoặc nhầm O với 0 thì vẫn nhận. */
const cleanCode = (code: string): string =>
  code.toUpperCase().replace(/[^0-9A-Z]/g, "").replaceAll("O", "0").replace(/[IL]/g, "1");
export const hashRecoveryCode = (code: string): Buffer => sha256(cleanCode(code));
export const cleanInvite = (code: string): string => code.trim().toUpperCase();

const tidyName = (name: string): string => name.normalize("NFC").trim().replace(/ +/g, " ");
export const nameKey = (name: string): string => tidyName(name).normalize("NFKC").toLocaleLowerCase("vi");

const isBanned = ({ bannedUntil }: Ban): boolean => bannedUntil !== null && bannedUntil.getTime() > Date.now();

type Entered = { token: string; info: SessionInfo };

export class Accounts {
  #store: Store;
  #world: GameWorld;
  #invites: Set<string>;

  constructor(store: Store, world: GameWorld, inviteCodes: string[]) {
    this.#store = store;
    this.#world = world;
    this.#invites = new Set(inviteCodes.map(cleanInvite));
  }

  /** Người chơi của một mã phiên, `null` nếu phiên không còn hiệu lực hoặc tài khoản đang bị khóa. */
  async find(token: string | null): Promise<SessionPlayer | null> {
    if (token === null) return null;
    const hash = sha256(token);
    const session = await this.#store.findSession(hash);
    return session && !isBanned(session) ? { id: session.playerId, key: hash.toString("hex") } : null;
  }

  /** `extended` là `true` khi phiên vừa được gia hạn, lúc đó cookie cũng phải gửi lại. */
  async info(token: string | null): Promise<{ info: SessionInfo; extended: boolean }> {
    const hash = token === null ? null : sha256(token);
    const session = hash && (await this.#store.findSession(hash));
    if (!session) return { info: await this.#info(null), extended: false };
    const extended = session.expiresAt.getTime() < Date.now() + SESSION_MS - EXTEND_AFTER_MS;
    if (extended) await this.#store.extendSession(hash, expiry());
    if (isBanned(session)) return { info: { ...(await this.#info(null)), bannedUntil: session.bannedUntil!.getTime() }, extended };
    return { info: await this.#info(session), extended };
  }

  async register(input: { invite: string; name: string; sect: SectId }): Promise<Entered | HttpError["error"]> {
    const name = tidyName(input.name);
    const key = nameKey(name);
    let invite: string | null = null;
    if (await this.#inviteRequired()) {
      invite = cleanInvite(input.invite);
      if (this.#invites.has(invite)) invite = null;
      else if (!invite) return "bad_invite";
    }
    // Tên của môn phái do máy điều khiển không nằm trong bảng tài khoản.
    for (const player of this.#world.game.state.players.values()) {
      if (player.npc && nameKey(player.name) === key) return "name_taken";
    }

    const token = newToken();
    const recoveryCode = newRecoveryCode();
    const account = { playerId: shortId("p"), name, nameKey: key, sect: input.sect };
    let result: "ok" | "bad_invite" | "name_taken";
    try {
      result = await this.#store.createAccount(
        { ...account, recoveryHash: hashRecoveryCode(recoveryCode), sessionHash: sha256(token), sessionExpiresAt: expiry() },
        invite,
        () => this.#place(account),
      );
    } catch (error) {
      if (error instanceof GameError && error.code !== "paused") return "world_full";
      throw error;
    }
    if (result !== "ok") return result;
    this.#world.track(account.playerId, "register", { sect: account.sect });
    return { token, info: { ...(await this.#info(account)), recoveryCode } };
  }

  async recover(code: string): Promise<Entered | HttpError["error"]> {
    const account = await this.#store.findByRecovery(hashRecoveryCode(code));
    if (!account) return "bad_code";
    if (isBanned(account)) return "banned";
    const token = newToken();
    await this.#store.addSession(sha256(token), account.playerId, expiry());
    this.#world.track(account.playerId, "recover");
    return { token, info: await this.#info(account) };
  }

  /** Trả về phiên vừa đóng để ngắt kết nối của nó. */
  async logout(token: string | null): Promise<SessionPlayer | null> {
    const session = await this.find(token);
    if (session) await this.#store.deleteSession(sha256(token!));
    return session;
  }

  /**
   * Chạy lúc khởi động: máy chủ sập ngay sau khi đăng ký thì tài khoản đã lưu mà nhân vật thì chưa.
   * Dựng lại nhân vật, và nạp danh sách cấm chat.
   */
  async restore(): Promise<void> {
    for (const account of await this.#store.listAccounts()) {
      if (!this.#world.game.state.players.has(account.playerId)) this.#world.game.addPlayer({ id: account.playerId, name: account.name, sect: account.sect });
      if (account.mutedUntil) this.#world.chat.mute(account.playerId, account.mutedUntil.getTime());
    }
  }

  #place({ playerId, name, sect }: Account): void {
    this.#world.act(() => this.#world.game.addPlayer({ id: playerId, name, sect }));
  }

  async #inviteRequired(): Promise<boolean> {
    return this.#invites.size > 0 || (await this.#store.hasInvites());
  }

  async #info(account: Account | null): Promise<SessionInfo> {
    return {
      player: account && { id: account.playerId, name: account.name, sect: account.sect },
      inviteRequired: await this.#inviteRequired(),
    };
  }
}
