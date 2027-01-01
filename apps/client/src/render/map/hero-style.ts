import { heroes, type HeroId, type SectId } from "@smtb/config";
import type { Style } from "../common/act.ts";

/** Lối đánh của từng phái, để hiệp khách ra đòn đúng với binh khí của mình. */
const BY_SECT: Record<SectId, Style> = {
  thieu_lam: "guard",
  vo_dang: "swift",
  nga_mi: "swift",
  hoa_son: "swift",
  cai_bang: "guard",
  duong_mon: "ranged",
  minh_giao: "swift",
  mac_gia: "guard",
};
/** Người đánh khác lối chung của phái: dùng nỏ, ném ám khí, hoặc tay không vận khí từ xa. */
const OWN: Partial<Record<HeroId, Style>> = { mac_dien: "shooter", co_thanh_ly: "ranged", mac_linh: "ranged", han_bich_van: "ranged", a_linh: "ranged", hoa_tam_nuong: "swift", da_vo_nguyet: "guard" };

export const heroStyle = (hero: HeroId | null): Style => (hero ? (OWN[hero] ?? BY_SECT[heroes[hero].sect]) : "guard");
