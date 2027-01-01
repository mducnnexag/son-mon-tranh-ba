import { signal } from "@preact/signals";

/** Những việc chỉ bản chơi một mình làm được, vì cả thế giới nằm ngay trong trang. */
export type Solo = {
  /** Trình duyệt có cho lưu không. Không thì đóng trang là mất. */
  kept: boolean;
  /** Cho thế giới sống nhanh qua chừng này phút. */
  skip(minutes: number): Promise<void>;
  /** Chơi tới đâu, máy chạy ra sao, viết thành chữ để gửi cho người làm game. */
  diary(): string;
  /** Xóa thế giới này rồi vào lại từ đầu. */
  restart(): Promise<void>;
};

/** `null` ở bản thường, chơi chung qua máy chủ. Bản một mình (`apps/client/solo`) đặt vào trước khi vẽ giao diện. */
export const solo = signal<Solo | null>(null);
