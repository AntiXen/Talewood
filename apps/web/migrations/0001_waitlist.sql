-- Waitlist and partner applications
CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('family', 'partner')),
  source TEXT,
  pet_name TEXT,
  organization TEXT,
  website TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (email, kind)
);
CREATE INDEX IF NOT EXISTS waitlist_created ON waitlist (created_at);
