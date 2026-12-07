-- Garden settings on each memorial
ALTER TABLE memorials ADD COLUMN garden_theme TEXT NOT NULL DEFAULT 'park';
ALTER TABLE memorials ADD COLUMN garden_until TEXT;

-- Gifts visitors leave in the garden
CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  variant TEXT,
  giver_name TEXT NOT NULL,
  note TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS gifts_memorial ON gifts (memorial_id, created_at);

-- Voice messages in the guestbook
ALTER TABLE guestbook ADD COLUMN audio_key TEXT;
