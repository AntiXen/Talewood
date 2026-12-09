-- Who may open the admin panel. Kept in the database, not in code; add rows by hand.
CREATE TABLE IF NOT EXISTS admins (
  email TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Every admin action, for accountability.
CREATE TABLE IF NOT EXISTS admin_log (
  id TEXT PRIMARY KEY,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS admin_log_created ON admin_log (created_at);

-- Vets, shelters, groomers and others who send families to Talewood.
CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  email TEXT,
  kind TEXT,
  note TEXT,
  clicks INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

ALTER TABLE memorials ADD COLUMN ref_code TEXT;
ALTER TABLE memorials ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE memorials ADD COLUMN reviewed_at TEXT;
ALTER TABLE memorials ADD COLUMN removed_at TEXT;
ALTER TABLE memorials ADD COLUMN removed_reason TEXT;
CREATE INDEX IF NOT EXISTS memorials_ref ON memorials (ref_code);

-- Who is in a garden right now: a heartbeat every 20 seconds, kept for about a minute.
CREATE TABLE IF NOT EXISTS presence (
  memorial_id TEXT NOT NULL,
  sid TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (memorial_id, sid)
);
CREATE INDEX IF NOT EXISTS presence_seen ON presence (memorial_id, seen_at);

-- Gardens published before the end date was recorded get five years from publishing
UPDATE memorials SET garden_until = strftime('%Y-%m-%dT%H:%M:%fZ', published_at, '+5 years') WHERE status = 'published' AND garden_until IS NULL AND published_at IS NOT NULL;
