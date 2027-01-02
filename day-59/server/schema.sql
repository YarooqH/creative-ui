-- Lantern Wishes: one table of wishes, one of reports, one for rate limits.
CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  at INTEGER NOT NULL,            -- ms since epoch
  ip TEXT NOT NULL,               -- salted hash, never the address
  reports INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS wishes_recent ON wishes (hidden, at DESC);
CREATE INDEX IF NOT EXISTS wishes_ip ON wishes (ip, at);

CREATE TABLE IF NOT EXISTS reports (
  wish_id INTEGER NOT NULL,
  ip TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (wish_id, ip)
);
CREATE INDEX IF NOT EXISTS reports_ip ON reports (ip, at);
