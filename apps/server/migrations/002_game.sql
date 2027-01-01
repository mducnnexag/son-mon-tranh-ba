-- M0 chỉ lưu giờ thế giới. Từ đây mọi thứ của thế giới nằm trong bảng `world` và các bảng bên dưới.
DROP TABLE world_meta;

-- Mỗi cơ sở dữ liệu chứa đúng một thế giới.
CREATE TABLE world (
  id         integer     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  world_ms   bigint      NOT NULL CHECK (world_ms >= 0),
  -- Tăng mỗi lần một máy chủ nạp thế giới. Máy chủ cũ còn sót lại sẽ không ghi đè được nữa.
  epoch      integer     NOT NULL,
  data       jsonb       NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  saved_at   timestamptz NOT NULL DEFAULT now()
);

-- Hình dạng của `data` nằm trong `packages/sim/src/contract.ts` và `apps/server/src/{reports,chat}.ts`.
CREATE TABLE players (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE armies  (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE objects (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE guilds  (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE rallies (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE reports (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE chat    (id text PRIMARY KEY, data jsonb NOT NULL);

-- Không có email, số điện thoại hay địa chỉ IP. Mã khôi phục và mã phiên chỉ lưu bản băm.
CREATE TABLE accounts (
  player_id     text        PRIMARY KEY,
  name          text        NOT NULL,
  name_key      text        NOT NULL UNIQUE,
  sect          text        NOT NULL,
  recovery_hash bytea       NOT NULL UNIQUE,
  muted_until   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash bytea       PRIMARY KEY,
  player_id  text        NOT NULL REFERENCES accounts ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_player ON sessions (player_id);

CREATE TABLE invites (
  code       text        PRIMARY KEY,
  max_uses   integer     NOT NULL CHECK (max_uses >= 0),
  uses       integer     NOT NULL DEFAULT 0 CHECK (uses <= max_uses),
  note       text        NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE analytics (
  id        bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at        timestamptz NOT NULL DEFAULT now(),
  world_ms  bigint      NOT NULL,
  player_id text,
  name      text        NOT NULL,
  data      jsonb
);
CREATE INDEX analytics_name ON analytics (name, at);

-- Vừa là nhật ký quản trị, vừa là hàng đợi: việc chưa có `done_at` thì máy chủ đang chạy sẽ làm.
CREATE TABLE admin_actions (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action     text        NOT NULL,
  args       jsonb       NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  done_at    timestamptz
);
CREATE INDEX admin_actions_waiting ON admin_actions (id) WHERE done_at IS NULL;
