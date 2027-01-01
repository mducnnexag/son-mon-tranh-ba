import type { HttpError, SessionInfo, Survey } from "@smtb/protocol";
import type { SectId } from "@smtb/config";

export class SessionError extends Error {
  readonly code: HttpError["error"] | "offline";
  constructor(code: HttpError["error"] | "offline") {
    super(code);
    this.code = code;
  }
}

async function call(path: string, body?: object): Promise<SessionInfo> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: body ? "POST" : "GET",
      ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new SessionError("offline");
  }
  if (response.ok) return (await response.json()) as SessionInfo;
  const error = (await response.json().catch(() => null)) as HttpError | null;
  throw new SessionError(error?.error ?? "offline");
}

/** Phiên đăng nhập nằm trong cookie `HttpOnly`, mã trong trang không đọc được. */
export const getSession = () => call("/api/session");
export const register = (input: { invite: string; name: string; sect: SectId }) => call("/api/register", input);
export const recover = (code: string) => call("/api/recover", { code });
/** Sức máy của người chơi, gửi một lần mỗi phiên. Hỏng thì thôi, không ảnh hưởng tới game. */
export function reportDevice(fps: number, loadMs: number): void {
  void fetch("/api/metrics", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fps, loadMs }) }).catch(() => undefined);
}
/** Gửi câu trả lời khảo sát. Ném `SessionError`. */
export async function sendSurvey(survey: Survey): Promise<void> {
  const body = JSON.stringify(survey);
  const response = await fetch("/api/survey", { method: "POST", headers: { "content-type": "application/json" }, body }).catch(() => null);
  if (!response?.ok) throw new SessionError(response?.status === 429 ? "too_many" : "offline");
}
export const logout = () => call("/api/logout", {});
