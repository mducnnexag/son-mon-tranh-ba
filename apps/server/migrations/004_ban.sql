-- Khóa tài khoản: còn hạn thì không vào được, sơn môn vẫn ở trên bản đồ như người vắng mặt.
ALTER TABLE accounts ADD COLUMN banned_until timestamptz;
