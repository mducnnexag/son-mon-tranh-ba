import { z } from "zod";

/** Schema cho mọi tin từ trình duyệt. Chỉ máy chủ nạp file này. */
const clientMessage = z.discriminatedUnion("t", [
  z.strictObject({ t: z.literal("hello"), d: z.strictObject({ v: z.number().int() }) }),
  z.strictObject({ t: z.literal("ping"), d: z.strictObject({ sentAt: z.number() }) }),
]);

export type ClientMessage = z.infer<typeof clientMessage>;

/** Trả về `null` nếu tin không hợp lệ. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = clientMessage.safeParse(json);
  return result.success ? result.data : null;
}
