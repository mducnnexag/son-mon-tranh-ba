import type { SectId } from "@smtb/config";
import { Color } from "three";

/** Màu dùng trong cảnh, cùng bảng với `ui/kit/tokens.css`. */
export type Relation = "mine" | "ally" | "foe";

export const RELATION_COLOR: Record<Relation, Color> = {
  mine: new Color("#3f9a6c"),
  ally: new Color("#3d6fb0"),
  foe: new Color("#c9442b"),
};
export const PAPER = new Color("#f6edd8");
export const INK = new Color("#2a2320");
export const SON = new Color("#b8402a");
export const HOE = new Color("#e0a32e");
export const SHADOW = new Color("#26304a");

export const SECT_COLOR: Record<SectId, Color> = {
  thieu_lam: new Color("#e0a32e"),
  hoa_son: new Color("#3d6fb0"),
  minh_giao: new Color("#b8402a"),
};
