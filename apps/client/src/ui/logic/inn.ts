/** Ai mời được, ai chưa, và quan hệ giữa các hiệp khách. Chỉ tính toán, không đọc trạng thái. */
import { BONDS, bondEffects, HEROES, heroes, raid, recruit, SECT_HEROES, sects, unlocks, type BondKind, type HeroId, type Modifiers } from "@smtb/config";
import type { PlayerView } from "@smtb/protocol";
import { heroes as heroText } from "@smtb/text";

export type Hire =
  /** Đang theo mình. */
  | { state: "here" }
  /** Người phái mình: tự tới khi Chính Điện đạt cấp. */
  | { state: "joins"; level: number }
  | { state: "open"; price: number }
  /** Khách Điếm chưa mở, chính phái từ chối, hoặc còn thiếu Tín Vật. */
  | { state: "shut"; why: "hall" | "wanted"; price: number }
  | { state: "short"; price: number; missing: number };

type Guest = { sect: PlayerView["sect"]; buildings: { main_hall: number }; infamy: number; items: PlayerView["items"]; heroes: readonly { id: HeroId }[] };

export const isWanted = (player: { infamy: number }): boolean => player.infamy >= raid.wantedAt;
export const priceOf = (hero: HeroId): number => recruit.cost[heroes[hero].rank];

export function hireState(player: Guest, hero: HeroId): Hire {
  if (player.heroes.some((h) => h.id === hero)) return { state: "here" };
  const { sect } = heroes[hero];
  if (sect === player.sect) return { state: "joins", level: unlocks.heroes[SECT_HEROES[sect].indexOf(hero)]! };
  const price = priceOf(hero);
  if (player.buildings.main_hall < recruit.minMainHall) return { state: "shut", why: "hall", price };
  if (sects[sect].alignment === "right" && isWanted(player)) return { state: "shut", why: "wanted", price };
  const missing = price - (player.items.token ?? 0);
  return missing > 0 ? { state: "short", price, missing } : { state: "open", price };
}

/** Nghề của hiệp khách gom thành sáu nhóm để dễ tìm. */
export const CALLINGS = [
  { id: "fight", name: "Đánh trận", roles: ["Chủ lực", "Tỷ võ", "Tập kết"] },
  { id: "hold", name: "Giữ nhà", roles: ["Thủ thành", "Hỗ trợ"] },
  { id: "hinder", name: "Kìm địch", roles: ["Khống chế", "Dùng độc", "Quấy rối"] },
  { id: "stalk", name: "Rình rập", roles: ["Phục kích", "Tập kích", "Do thám", "Đặt bẫy"] },
  { id: "raid", name: "Cướp phá", roles: ["Công thành", "Cướp đoạt", "Săn sơn tặc"] },
  { id: "work", name: "Việc nhà", roles: ["Thu thập", "Hậu cần"] },
] as const;
export type CallingId = (typeof CALLINGS)[number]["id"];
export const callingOf = (hero: HeroId): CallingId => CALLINGS.find((c) => (c.roles as readonly string[]).includes(heroText[hero].role))!.id;

const ORDER: Record<Hire["state"], number> = { open: 0, short: 1, shut: 2, joins: 3, here: 4 };
/** Người cùng nhóm nghề: ai mời được đứng trước, cùng tình trạng thì người rẻ trước. */
export function byCalling(player: Guest, calling: CallingId): HeroId[] {
  return HEROES.filter((h) => callingOf(h) === calling).sort((a, b) => ORDER[hireState(player, a).state] - ORDER[hireState(player, b).state] || heroes[a].rank - heroes[b].rank);
}

/** Quan hệ của một người với những người khác. */
export const bondsOf = (hero: HeroId): { hero: HeroId; kind: BondKind }[] => BONDS.flatMap(([a, b, kind]) => (a === hero ? [{ hero: b, kind }] : b === hero ? [{ hero: a, kind }] : []));

const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;
/** Cùng dẫn một đạo thì được gì, mất gì. */
export function bondEffect(kind: BondKind): { text: string; good: boolean } {
  const { damage = 0, damageTaken = 0 }: Modifiers = bondEffects[kind];
  const hit = damage >= 0 ? `đánh mạnh hơn ${pct(damage)}` : `đánh yếu đi ${pct(damage)}`;
  return { text: damageTaken > 0 ? `${hit}, chịu đòn nặng hơn ${pct(damageTaken)}` : hit, good: damage > 0 };
}

/** Lúc nào người này giúp được: dẫn quân, làm phó tướng, hay chỉ cần có mặt. */
export type Duty = "chief" | "deputy" | "home" | "owned";
const HOME: readonly (keyof Modifiers)[] = ["healSpeed", "buildSpeed", "quietScout"];
export function dutyOf(hero: HeroId): Duty {
  const { active, passive, support } = heroes[hero];
  if (support) return "deputy";
  if (!active && passive?.extraTraps) return "owned";
  return !active && HOME.some((key) => passive?.[key]) ? "home" : "chief";
}
