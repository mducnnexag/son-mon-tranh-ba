import type { HeroId, SectId } from "@smtb/config";
import type { Color } from "three";
import type { SoundName } from "../../../audio/index.ts";
import type { Relation } from "../../common/palette.ts";
import type { Aura } from "../auras.ts";
import type { FxKit } from "../kit.ts";

/** Một đích của đòn. `y` là mặt đất dưới chân. */
export type Aim = {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Đòn này nặng tới đâu với riêng đích đó, 0–1. */
  weight: number;
  /** Bán kính chỗ đích đứng: đạo quân chừng 1, sơn môn chừng 2. */
  radius: number;
};

/** Mọi thứ một tuyệt kỹ cần để diễn. Chỉ gọi `play` một lần; các phần sau xếp bằng `delay` của từng khối. */
export type Cast = {
  kit: FxKit;
  hero: HeroId;
  sect: SectId;
  /** Màu ra chiêu của phái: chính, sáng, nhấn. */
  color: { main: Color; light: Color; accent: Color };
  relation: Relation;
  /** Chỗ chủ tướng đứng, `y` là mặt đất. */
  x: number;
  y: number;
  z: number;
  /** Hướng tới đích đầu tiên: véc-tơ dài 1 trên mặt đất, và góc quay mặt (0 là +z). */
  dirX: number;
  dirZ: number;
  yaw: number;
  /**
   * Khối đệ tử của bên ra chiêu: tâm và bán kính vừa trùm hết quân, `weight` luôn 0. Chủ tướng đứng TRƯỚC khối này chừng một ô,
   * nên chuông, vòm, vỏ che quân thì dựng ở đây; hình của riêng chủ tướng thì dùng `x, y, z`. Nhìn xa thì hai chỗ gần trùng nhau.
   */
  body: Aim;
  /** Luôn có ít nhất một đích. Chiêu không đánh ai (hộ thể, hồi quân) thì đích là chỗ ngay trước mặt. */
  aims: readonly Aim[];
  /** Chiêu thật sự đánh trúng ai đó hay không. */
  strikes: boolean;
  /** Những đạo vừa được hồi quân, gồm cả mình. */
  healed: readonly Aim[];
  /** Hiệu ứng xấu đang bám trên đạo của người tung, cho chiêu giải trạng thái. */
  ailments: readonly Aura[];
  /** Độ nặng chung của đòn, 0–1. Dùng để chọn cỡ và số lượng, không dùng để bỏ hẳn phần nào. */
  power: number;
  /** Nhân vào MỌI kích thước: nhìn từ xa thì hiệu ứng phải to lên mới đọc được. */
  grow: number;
  /** Nhân vào số lượng mảnh phụ. `count(n)` đã làm sẵn việc này và luôn trả về ít nhất 1. */
  count(n: number): number;
  /** Người chơi xin giảm chuyển động: bớt xoay, bớt lao, giữ hình và màu. */
  calm: boolean;
  /** Số ngẫu nhiên 0–1, mỗi lần tung một dãy khác nhau. */
  rand(): number;
  /** Số ngẫu nhiên trong khoảng. */
  between(low: number, high: number): number;
  /** Độ cao mặt đất ở một chỗ. */
  ground(x: number, z: number): number;
  /** Hẹn một việc không phải khối dựng, tính bằng giây từ lúc tung. */
  at(seconds: number, run: () => void): void;
};

export type SignatureFx = {
  /**
   * Giây từ lúc tung tới lúc đòn chạm đích đầu tiên (0,45–0,9). Đúng lúc này khung chung nảy số sát thương, chớp trúng đòn,
   * giấy vụn, đẩy lùi, dừng hình, rung và tiếng trúng đòn. Hình của chiêu phải chạm đích đúng lúc đó.
   */
  impact: number;
  /** Đích thứ hai, thứ ba… trúng chậm hơn đích trước chừng này giây. */
  stagger?: number;
  /** Tiếng riêng lúc bùng ra. Không có thì dùng tiếng theo kiểu tuyệt kỹ. */
  sound?: SoundName;
  /**
   * Phần lấy đà chung (vòng cọ dưới chân, vàng lá hút vào, tên chiêu, chủ tướng giơ tay) chạy trong 0,3 giây đầu, khung tự làm.
   * `play` lo từ lúc bùng ra (chừng 0,25 giây) tới hết dư âm.
   */
  play(cast: Cast): void;
};
