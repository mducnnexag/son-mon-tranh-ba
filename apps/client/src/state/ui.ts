/** Trạng thái của giao diện: đang xem cảnh nào, chọn gì, mở bảng nào. Cảnh 3D và HTML nói chuyện với nhau qua đây. */
import { signal } from "@preact/signals";
import type { BuildingId } from "@smtb/config";
import type { Target } from "@smtb/protocol";

/** `map`: bản đồ giang hồ. `home`: sơn môn của mình. */
export const scene = signal<"map" | "home">("home");

/** Thứ đang được chạm vào trên bản đồ. Cảnh 3D đặt giá trị, giao diện hiện thẻ thông tin và nút hành động. */
export const selection = signal<Target | null>(null);

export type Panel =
  | { kind: "building"; building: BuildingId }
  | { kind: "army"; target: Target; mode: "attack" | "gather" | "reinforce" | "rally" | "escort" }
  | { kind: "heroes" }
  | { kind: "library" }
  | { kind: "bag" }
  | { kind: "quests" }
  | { kind: "activities"; tab?: "encounters" | "boss" | "arena" | "campaign" | "dungeon" | "escort" | "defense" | "contest" }
  | { kind: "guild" }
  | { kind: "reports"; id?: string }
  | { kind: "ranking" }
  /** Tìm đối thủ vừa sức để cướp. */
  | { kind: "find" }
  | { kind: "profile"; player: string }
  | { kind: "settings" };
export const panel = signal<Panel | null>(null);

/** Nhờ cảnh 3D đưa camera tới một ô. Cảnh 3D xử lý xong thì đặt lại `null`. */
export const cameraTo = signal<{ x: number; y: number; zoom?: "near" | "mid" } | null>(null);
/** Ô ở giữa màn hình, cảnh 3D cập nhật vài lần mỗi giây. Bản đồ nhỏ dùng. */
export const cameraAt = signal<{ x: number; y: number; width: number; height: number }>({ x: 0, y: 0, width: 0, height: 0 });
/** Bật khi người chơi đang chọn chỗ dời sơn môn: chạm vào đất sẽ chọn ô thay vì bỏ chọn. */
export const pickingCell = signal(false);

export const settings = signal({ sound: true, quality: "auto" as "auto" | "low" | "high" });
export const webglFailed = signal(false);
/** Chỉ số đo đạc, hiện khi mở trang với `?debug`. */
export const debugLine = signal("");
