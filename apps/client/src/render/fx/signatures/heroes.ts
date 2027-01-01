import type { HeroId } from "@smtb/config";
import { caiBang } from "./cai-bang.ts";
import { duongMon } from "./duong-mon.ts";
import { hoaSon } from "./hoa-son.ts";
import { macGia } from "./mac-gia.ts";
import { minhGiao } from "./minh-giao.ts";
import { ngaMi } from "./nga-mi.ts";
import { thieuLam } from "./thieu-lam.ts";
import { voDang } from "./vo-dang.ts";
import type { SignatureFx } from "./types.ts";

/** Hình riêng của từng hiệp khách, mỗi phái một file. */
export const heroSignatures: Partial<Record<HeroId, SignatureFx>> = {
  ...thieuLam,
  ...voDang,
  ...ngaMi,
  ...hoaSon,
  ...caiBang,
  ...duongMon,
  ...minhGiao,
  ...macGia,
};
