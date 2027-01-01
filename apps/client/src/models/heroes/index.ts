/** Bốn mươi hiệp khách. Mỗi người một dáng đọc được chỉ bằng bóng đen, mỗi phái một file. */
import type { HeroId } from "@smtb/config";
import type { Sculpt } from "../sculpt.ts";
import { caiBang } from "./cai-bang.ts";
import { duongMon } from "./duong-mon.ts";
import { hoaSon } from "./hoa-son.ts";
import { macGia } from "./mac-gia.ts";
import { minhGiao } from "./minh-giao.ts";
import { ngaMi } from "./nga-mi.ts";
import { thieuLam } from "./thieu-lam.ts";
import { voDang } from "./vo-dang.ts";

export type HeroModel = {
  draw: (b: Sculpt) => void;
  /**
   * Khung ảnh chân dung: tâm ngắm theo chiều cao (và ngang), nửa bề cao khung, góc quay người, theo đơn vị model.
   * Chọn sao cho vật đặc trưng nằm trong khung mà mặt vẫn rõ ở cỡ 56 điểm ảnh.
   */
  frame: { y: number; half: number; turn: number; x?: number };
};

export const heroModels: Record<HeroId, HeroModel> = { ...thieuLam, ...voDang, ...ngaMi, ...hoaSon, ...caiBang, ...duongMon, ...minhGiao, ...macGia };
