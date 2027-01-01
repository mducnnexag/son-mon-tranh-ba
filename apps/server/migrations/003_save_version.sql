-- Phiên bản của bản lưu, so với `SAVE_VERSION` trong `apps/server/src/store.ts`. Khác nhau thì máy chủ không chạy.
-- 0 là bản lưu có từ trước khi đánh số (ba phái, giao thức 2 trở về trước): không đọc tiếp được, phải mở thế giới mới.
ALTER TABLE world ADD COLUMN save_version integer NOT NULL DEFAULT 0;
