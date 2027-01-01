/** Trạng thái của giao diện: đang xem cảnh nào, chọn gì, mở bảng nào. Cảnh 3D và HTML nói chuyện với nhau qua đây. */
import { signal } from "@preact/signals";
import type { BuildingId, HeroId } from "@smtb/config";
import type { Survey, Target } from "@smtb/protocol";
import type { PlacingKind, PlacingProblem } from "../render/map/placing.ts";

/** `map`: bản đồ giang hồ. `home`: sơn môn của mình. */
export const scene = signal<"map" | "home">("home");

/** Thứ đang được chạm vào trên bản đồ. Cảnh 3D đặt giá trị, giao diện hiện thẻ thông tin và nút hành động. */
export const selection = signal<Target | null>(null);

export type Panel =
  /** Diễn Võ Trường, Dược Lư và Sơn Môn mở vào việc riêng của nó trước. `tab: "upgrade"` thì mở thẳng thẻ nâng cấp. */
  | { kind: "building"; building: BuildingId; tab?: "upgrade" }
  | { kind: "army"; target: Target; mode: "attack" | "gather" | "reinforce" | "rally" | "escort" | "ambush" }
  /** Không có `tab` thì mở danh sách hiệp khách của mình. `inn` là Khách Điếm. `hero` mở thẳng trang một người. */
  | { kind: "heroes"; tab?: "inn"; hero?: HeroId }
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
  | { kind: "settings" }
  /** Ba câu hỏi về cảm giác khi chơi. */
  | { kind: "survey"; round: Survey["round"] };
export const panel = signal<Panel | null>(null);

/** Nhờ cảnh 3D đưa camera tới một ô. Cảnh 3D xử lý xong thì đặt lại `null`. */
export const cameraTo = signal<{ x: number; y: number; zoom?: "near" | "mid" } | null>(null);
/** Ô ở giữa màn hình, cảnh 3D cập nhật vài lần mỗi giây. Bản đồ nhỏ dùng. */
export const cameraAt = signal<{ x: number; y: number; width: number; height: number }>({ x: 0, y: 0, width: 0, height: 0 });
/** Bật khi người chơi đang chọn chỗ dời sơn môn: chạm vào đất sẽ chọn ô thay vì bỏ chọn. */
export const pickingCell = signal(false);
/**
 * Đang chọn chỗ đặt bẫy, tháp hoặc chỗ nấp. Giao diện bật và tắt. Lúc này cảnh 3D vẽ bóng mờ đi theo con trỏ,
 * chạm hoặc kéo bóng mờ thì đổi ô; không chọn vật nào khác.
 */
export const placing = signal<PlacingKind | null>(null);
/** Ô đang nhắm và lý do không đặt được ở đó (`null` là đặt được). Cảnh 3D cập nhật; rời chế độ đặt thì về `null`. */
export const placingAt = signal<{ x: number; y: number; problem: PlacingProblem | null } | null>(null);

export const settings = signal({
  sound: true,
  quality: "auto" as "auto" | "low" | "high",
  /** Giảm chuyển động: bớt rung, dừng hình và chớp sáng. Hệ điều hành xin giảm thì cũng coi như bật. */
  calm: false,
});
export const webglFailed = signal(false);
/** Có hiện chỉ số đo đạc không. Bật bằng `?debug`, hoặc trong phần Cài đặt của bản chơi một mình. */
export const showStats = signal(typeof location !== "undefined" && new URLSearchParams(location.search).has("debug"));
/** Dòng chỉ số đo đạc. */
export const debugLine = signal("");
