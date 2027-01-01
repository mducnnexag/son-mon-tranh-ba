import type { IncomingHttpHeaders, IncomingMessage } from "node:http";
import type { HttpError } from "@smtb/protocol";
import { recoverSchema, registerSchema, surveySchema } from "@smtb/protocol/schema";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { SESSION_DAYS, type Accounts, type SessionPlayer } from "./accounts.ts";
import { RateLimitByIp } from "./rate-limit.ts";
import { surveyRow } from "./survey.ts";
import type { GameWorld } from "./world.ts";

const COOKIE = "smtb_session";

/** Trang ở tên miền khác không được dùng phiên đăng nhập của người chơi. */
export function isSameOrigin({ headers }: { headers: IncomingHttpHeaders }): boolean {
  // Chương trình không phải trình duyệt (bot, công cụ kiểm tra) không gửi Origin.
  if (headers.origin === undefined) return true;
  return URL.canParse(headers.origin) && new URL(headers.origin).host === headers.host;
}

export function sessionToken({ headers }: Pick<IncomingMessage, "headers">): string | null {
  for (const pair of headers.cookie?.split(";") ?? []) {
    const [name, value] = pair.trim().split("=");
    if (name === COOKIE && value) return value;
  }
  return null;
}

/** Chỉ tin tiêu đề do máy đứng ngay trước (Caddy) thêm vào; phần người chơi tự ghi vào thì không. */
export const trustFirstHop = (_address: string, hop: number): boolean => hop === 0;

const STATUS: Record<HttpError["error"], number> = {
  bad_input: 400,
  bad_invite: 403,
  bad_code: 403,
  banned: 403,
  name_taken: 409,
  too_many: 429,
  world_full: 503,
};

type Options = {
  accounts: Accounts;
  world: GameWorld;
  /** Chỉ bật khi thử tải: nhiều bot đăng ký từ cùng một địa chỉ. */
  relaxLimits: boolean;
  /** Phiên này vừa đăng xuất. */
  onSignOut: (session: SessionPlayer) => void;
};

export function registerHttp(app: FastifyInstance, { accounts, world, relaxLimits, onSignOut }: Options): void {
  // Nhiều người có thể chung một địa chỉ (cùng nhà, cùng quán, mạng di động) nên cho dồn kha khá.
  const registering = new RateLimitByIp(1 / 60, 20);
  const recovering = new RateLimitByIp(1 / 30, 10);
  /** Theo từng người chơi, không theo địa chỉ. */
  const surveying = new RateLimitByIp(1 / 600, 5);
  const allow = (limit: RateLimitByIp, request: FastifyRequest) => relaxLimits || limit.take(request.ip, performance.now());

  const fail = (reply: FastifyReply, error: HttpError["error"]) => reply.code(STATUS[error]).send({ error } satisfies HttpError);
  const setCookie = (request: FastifyRequest, reply: FastifyReply, token: string) => {
    const secure = request.protocol === "https" ? "; Secure" : "";
    const maxAge = token ? SESSION_DAYS * 86_400 : 0;
    reply.header("set-cookie", `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`);
  };

  app.addHook("onRequest", async (request, reply) => {
    reply.header("cache-control", "no-store");
    if (request.method === "POST" && !isSameOrigin(request)) return reply.code(403).send({});
  });
  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (error.statusCode !== undefined && error.statusCode < 500) return fail(reply, "bad_input");
    request.log.error({ err: error }, "yêu cầu HTTP gặp lỗi");
    // Không có `error` thì trình duyệt coi như chưa nối được và mời thử lại.
    return reply.code(503).send({});
  });

  app.get("/api/session", async (request, reply) => {
    const token = sessionToken(request);
    const { info, extended } = await accounts.info(token);
    if (extended) setCookie(request, reply, token!);
    return info;
  });

  app.post("/api/register", { bodyLimit: 2_048 }, async (request, reply) => {
    const input = registerSchema.safeParse(normalized(request.body));
    if (!input.success) return fail(reply, "bad_input");
    if (!allow(registering, request)) return fail(reply, "too_many");
    const result = await accounts.register(input.data);
    if (typeof result === "string") return fail(reply, result);
    setCookie(request, reply, result.token);
    return result.info;
  });

  app.post("/api/recover", { bodyLimit: 2_048 }, async (request, reply) => {
    const input = recoverSchema.safeParse(normalized(request.body));
    if (!input.success) return fail(reply, "bad_input");
    if (!allow(recovering, request)) return fail(reply, "too_many");
    const result = await accounts.recover(input.data.code);
    if (typeof result === "string") return fail(reply, result);
    setCookie(request, reply, result.token);
    return result.info;
  });

  app.post("/api/logout", { bodyLimit: 2_048 }, async (request, reply) => {
    const session = await accounts.logout(sessionToken(request));
    if (session) onSignOut(session);
    setCookie(request, reply, "");
    return (await accounts.info(null)).info;
  });

  /** Trình duyệt tự đo fps trung vị và thời gian tải, gửi một lần mỗi phiên. */
  app.post("/api/metrics", { bodyLimit: 2_048 }, async (request, reply) => {
    const session = await accounts.find(sessionToken(request));
    const { fps, loadMs } = (request.body ?? {}) as Record<string, unknown>;
    if (!session || !isMeasure(fps) || !isMeasure(loadMs)) return fail(reply, "bad_input");
    world.track(session.id, "device", { fps: Math.round(fps), loadMs: Math.round(loadMs), phone: isPhone(request) });
    return reply.code(204).send();
  });

  /** Lời người chơi tự viết chỉ vào bảng `analytics`, không bao giờ hiện cho người chơi khác. */
  app.post("/api/survey", { bodyLimit: 4_096 }, async (request, reply) => {
    const session = await accounts.find(sessionToken(request));
    const input = surveySchema.safeParse(request.body);
    if (!session || !input.success) return fail(reply, "bad_input");
    if (!surveying.take(session.id, performance.now())) return fail(reply, "too_many");
    world.track(session.id, "survey", surveyRow(input.data));
    return reply.code(204).send();
  });
}

export function isPhone({ headers }: { headers: IncomingHttpHeaders }): boolean {
  return /Mobi|Android/i.test(headers["user-agent"] ?? "");
}

const isMeasure = (value: unknown): value is number => typeof value === "number" && value >= 0 && value < 1_000_000;

/** Bàn phím có thể gửi dấu tiếng Việt tách rời; ghép lại trước khi kiểm tra. Ký tự NUL thì bỏ. */
function normalized(body: unknown): unknown {
  if (typeof body !== "object" || body === null) return body;
  return Object.fromEntries(
    Object.entries(body).map(([key, value]) => [key, typeof value === "string" ? value.normalize("NFC").replaceAll("\0", "") : value]),
  );
}
