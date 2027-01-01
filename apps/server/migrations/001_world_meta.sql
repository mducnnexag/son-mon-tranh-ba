-- Mỗi cơ sở dữ liệu chứa đúng một thế giới.
CREATE TABLE world_meta (
  id         integer     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  seed       integer     NOT NULL,
  map_size   integer     NOT NULL CHECK (map_size > 0),
  world_ms   bigint      NOT NULL CHECK (world_ms >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  saved_at   timestamptz NOT NULL DEFAULT now()
);
