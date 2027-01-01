import { type HeroId, HEROES, heroes } from "@smtb/config";
import { defaultSignatures, plain } from "./defaults.ts";
import { heroSignatures } from "./heroes.ts";
import type { SignatureFx } from "./types.ts";

export type { Aim, Cast, SignatureFx } from "./types.ts";

/** Ai chưa có hình riêng trong `heroes.ts` thì dùng bản mặc định theo kiểu tuyệt kỹ. */
export const signatures = Object.fromEntries(
  HEROES.map((id) => {
    const kind = heroes[id].active?.kind;
    return [id, heroSignatures[id] ?? (kind ? defaultSignatures[kind] : plain)];
  }),
) as Record<HeroId, SignatureFx>;
