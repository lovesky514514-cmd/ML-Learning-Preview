-- 会话令牌只保存摘要，账号名单由 Worker Secret 提供。
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  account_key TEXT NOT NULL,
  csrf TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

-- 事件日志按服务端顺序重建学习状态；重复上报不会重复计分。
CREATE TABLE IF NOT EXISTS learning_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  student_key TEXT NOT NULL,
  event_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('attempt','exposure','wrongbook')),
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(student_key,event_id)
);
CREATE INDEX IF NOT EXISTS events_student_seq ON learning_events(student_key,seq);

CREATE TABLE IF NOT EXISTS login_limits (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
