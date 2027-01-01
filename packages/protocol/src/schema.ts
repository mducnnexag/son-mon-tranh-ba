import { HEROES, BUILDINGS, ITEMS, SECTS, SLOTS, STANCES, STRUCTURES, TECHNIQUES, TROOPS, chat, guild } from "@smtb/config";
import { z } from "zod";
import { SURVEY_ISSUES, SURVEY_ROUNDS, type Survey } from "./index.ts";

/**
 * Schema cho mọi tin từ trình duyệt. Chỉ máy chủ nạp file này; trình duyệt chỉ dùng các kiểu suy ra từ đây.
 * Luật chơi (đủ tài nguyên không, có quyền không) do `@smtb/sim` kiểm tra, ở đây chỉ kiểm tra hình dạng.
 */
const id = z.string().min(1).max(40);
const count = z.number().int().min(1).max(1_000_000);
const cell = z.number().int().min(0).max(4_096);
const building = z.enum(BUILDINGS);
const troop = z.enum(TROOPS);
const heroId = z.enum(HEROES);
const techniqueId = z.enum(TECHNIQUES);
const stance = z.enum(STANCES);
/** Thế tỷ võ đầu trận. Bỏ trống là thế quen tay của phái, `null` là từ chối tỷ võ. */
const openingStance = stance.nullable().optional();
const troops = z.partialRecord(troop, z.number().int().min(0).max(1_000_000));
/** Chủ tướng, rồi phó tướng nếu có. */
const leaders = z.array(heroId).min(1).max(2);
const none = z.strictObject({});

const target = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("stronghold"), id }),
  z.strictObject({ kind: z.literal("army"), id }),
  z.strictObject({ kind: z.literal("node"), id }),
  z.strictObject({ kind: z.literal("bandit"), id }),
  z.strictObject({ kind: z.literal("boss"), id }),
  z.strictObject({ kind: z.literal("post"), id }),
  /** Tháp của địch: tới nơi thì phá. */
  z.strictObject({ kind: z.literal("structure"), id }),
  z.strictObject({ kind: z.literal("cell"), x: cell, y: cell }),
]);

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Lệnh trong trò chơi. Khóa là tên tin, giá trị là phần `d`. */
export const commandSchemas = {
  // Sơn môn
  "build.start": z.strictObject({ building }),
  "build.cancel": z.strictObject({ queue: id }),
  /** Hoàn tất miễn phí khi còn dưới `economy.freeFinishSec` giây. */
  "build.finish": z.strictObject({ queue: id }),
  "train.start": z.strictObject({ troop, count }),
  "train.cancel": none,
  "heal.start": z.strictObject({ troops }),
  "garrison.set": z.strictObject({ hero: heroId.nullable(), stance: openingStance }),
  relocate: z.strictObject({ x: cell, y: cell }),
  "item.use": z.strictObject({
    item: z.enum(ITEMS),
    count: z.number().int().min(1).max(100),
    /** Vật tăng tốc cần biết hàng chờ nào, đan dược cần biết hiệp khách nào. */
    on: z
      .discriminatedUnion("kind", [
        z.strictObject({ kind: z.literal("build"), queue: id }),
        z.strictObject({ kind: z.literal("train") }),
        z.strictObject({ kind: z.literal("heal") }),
        z.strictObject({ kind: z.literal("hero"), hero: heroId }),
      ])
      .optional(),
  }),
  // Quân
  "army.send": z.strictObject({
    heroes: leaders,
    troops,
    target,
    /** `ambush`: nấp ở một ô rừng hoặc đèo, chỉ Đường Môn. */
    mode: z.enum(["attack", "gather", "reinforce", "ambush"]),
    stance: openingStance,
  }),
  "army.redirect": z.strictObject({ army: id, target, mode: z.enum(["attack", "gather", "reinforce", "ambush"]) }),
  "army.recall": z.strictObject({ army: id }),
  "scout.send": z.strictObject({ target }),
  // Cơ quan trên bản đồ
  "structure.build": z.strictObject({ kind: z.enum(STRUCTURES), x: cell, y: cell }),
  "structure.remove": z.strictObject({ structure: id }),
  // Khách Điếm
  "hero.recruit": z.strictObject({ hero: heroId }),
  // Võ công
  "technique.track": z.strictObject({ technique: techniqueId.nullable() }),
  "technique.learn": z.strictObject({ technique: techniqueId }),
  "technique.equip": z.strictObject({ hero: heroId, slot: z.enum(SLOTS), technique: techniqueId.nullable() }),
  // Bang hội
  "guild.create": z.strictObject({ name: text(...guild.nameLength), tag: text(...guild.tagLength) }),
  "guild.join": z.strictObject({ guild: id }),
  "guild.leave": none,
  "guild.kick": z.strictObject({ player: id }),
  "guild.role": z.strictObject({ player: id, role: z.enum(["leader", "deputy", "member"]) }),
  /** Giúp mọi người đang cần. */
  "guild.help": none,
  /** Nga Mi chữa giúp quân bị thương của một người cùng bang, hoặc của bất kỳ môn phái ẩn cư nào. */
  "guild.aid": z.strictObject({ player: id }),
  "rally.create": z.strictObject({ target, heroes: leaders, troops, waitSec: z.union([z.literal(120), z.literal(300)]), stance: openingStance }),
  "rally.join": z.strictObject({ rally: id, heroes: leaders, troops }),
  "rally.cancel": z.strictObject({ rally: id }),
  "defense.start": none,
  // Trò chuyện
  "chat.send": z.strictObject({ channel: z.enum(["world", "guild"]), text: text(1, chat.maxLength) }),
  "chat.block": z.strictObject({ player: id, blocked: z.boolean() }),
  // Nhiệm vụ và hoạt động
  "quest.claim": z.strictObject({ quest: id }),
  "chapter.claim": none,
  "daily.claim": z.strictObject({ quest: id }),
  "daily.chest": z.strictObject({ index: z.number().int().min(0).max(2) }),
  "bounty.accept": z.strictObject({ slot: z.number().int().min(0).max(5) }),
  "bounty.claim": z.strictObject({ slot: z.number().int().min(0).max(5) }),
  "encounter.choose": z.strictObject({ uid: id, choice: id }),
  "arena.opponents": none,
  "arena.lineup": z.strictObject({ heroes: z.array(heroId).min(1).max(3), stances: z.array(stance).length(3) }),
  "arena.fight": z.strictObject({
    opponent: id,
    heroes: z.array(heroId).min(1).max(3),
    stances: z.array(stance).length(3),
  }),
  "campaign.fight": z.strictObject({ stage: z.number().int().min(0).max(100), heroes: leaders, troops }),
  /** Quét lại ải đã đạt ba sao. */
  "campaign.sweep": z.strictObject({ stage: z.number().int().min(0).max(100) }),
  "dungeon.start": z.strictObject({ heroes: leaders, troops }),
  "dungeon.fight": none,
  "dungeon.choose": z.strictObject({ index: z.number().int().min(0).max(5) }),
  "dungeon.leave": none,
  "escort.send": z.strictObject({ tier: z.number().int().min(0).max(2), post: id, heroes: leaders, troops }),
  // Xem
  "ranking.get": z.strictObject({ board: z.enum(["power", "raids", "bandits", "arena", "contest", "boss", "guilds"]) }),
  "profile.get": z.strictObject({ player: id }),
  "report.read": z.strictObject({ ids: z.array(id).max(100) }),
} as const;

export type CommandName = keyof typeof commandSchemas;
export type CommandArgs = { [K in CommandName]: z.infer<(typeof commandSchemas)[K]> };

const control = z.discriminatedUnion("t", [
  z.strictObject({ t: z.literal("hello"), d: z.strictObject({ v: z.number().int() }) }),
  z.strictObject({ t: z.literal("ping"), d: z.strictObject({ sentAt: z.number() }) }),
  /** Vùng đang nhìn, tính bằng ô, gồm cả hai đầu. */
  z.strictObject({
    t: z.literal("view.set"),
    d: z.strictObject({ x0: cell, y0: cell, x1: cell, y1: cell }).refine((v) => v.x0 <= v.x1 && v.y0 <= v.y1),
  }),
]);

export type ControlMessage = z.infer<typeof control>;
export type CommandMessage = { [K in CommandName]: { t: K; id: string; d: CommandArgs[K] } }[CommandName];
export type ClientMessage = ControlMessage | CommandMessage;

const envelope = z.strictObject({ t: z.string(), id: id.optional(), d: z.unknown() });

/** Trả về `null` nếu tin không hợp lệ. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const controlResult = control.safeParse(json);
  if (controlResult.success) return controlResult.data;

  const message = envelope.safeParse(json);
  if (!message.success || message.data.id === undefined) return null;
  if (!Object.hasOwn(commandSchemas, message.data.t)) return null;
  const args = commandSchemas[message.data.t as CommandName].safeParse(message.data.d);
  if (!args.success) return null;
  return { t: message.data.t, id: message.data.id, d: args.data } as CommandMessage;
}

// ───────────── HTTP ─────────────

/** POST /api/register: tạo tài khoản và nhân vật. */
export const registerSchema = z.strictObject({
  invite: z.string().trim().max(40),
  name: text(2, 16).regex(/^[\p{L}\p{N} ]+$/u),
  sect: z.enum(SECTS),
});
/** POST /api/recover: vào lại bằng mã khôi phục. */
export const recoverSchema = z.strictObject({ code: z.string().trim().min(8).max(64) });
/** POST /api/survey: người chơi thấy game thế nào. */
export const surveySchema = z.strictObject({
  round: z.enum(SURVEY_ROUNDS),
  fun: z.number().int().min(1).max(5),
  again: z.enum(["yes", "maybe", "no"]),
  issues: z.array(z.enum(SURVEY_ISSUES)).max(SURVEY_ISSUES.length).refine((list) => new Set(list).size === list.length),
  note: text(0, 500),
}) satisfies z.ZodType<Survey>;
