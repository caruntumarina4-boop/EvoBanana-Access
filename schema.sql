CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  duration_days INTEGER NOT NULL CHECK(duration_days BETWEEN 1 AND 3650),
  created_at INTEGER NOT NULL,
  used_at INTEGER,
  device_id TEXT,
  expires_at INTEGER,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_licenses_device ON licenses(device_id);
