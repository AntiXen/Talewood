-- Accounts (magic link only, no passwords)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  next_path TEXT,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS login_tokens_email ON login_tokens (email, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- A memorial starts as a draft owned by a browser (draft_key) and is claimed by a user after sign in.
CREATE TABLE IF NOT EXISTS memorials (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  owner_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  draft_key_hash TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private')),
  pet_name TEXT NOT NULL DEFAULT '',
  species TEXT,
  breed TEXT,
  birth_date TEXT,
  passed_date TEXT,
  hemisphere TEXT NOT NULL DEFAULT 'north',
  answers TEXT NOT NULL DEFAULT '{}',
  hero_media_id TEXT,
  step INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS memorials_owner ON memorials (owner_id, updated_at);

-- Photos, the owner's voice notes and recordings of the pet
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'voice', 'sound')),
  storage_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  caption TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS media_memorial ON media (memorial_id, kind, position);

-- Used only until R2 is switched on: small files kept in the database itself
CREATE TABLE IF NOT EXISTS media_blobs (
  storage_key TEXT PRIMARY KEY,
  data BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS guestbook (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS guestbook_memorial ON guestbook (memorial_id, created_at);
