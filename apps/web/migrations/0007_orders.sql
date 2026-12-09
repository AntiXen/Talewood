-- Every sale, written by the payment provider's webhook once payments go live. Revenue figures read only from here.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_ref TEXT NOT NULL UNIQUE,
  email TEXT,
  memorial_id TEXT,
  product TEXT NOT NULL CHECK (product IN ('plan', 'renewal', 'gift', 'other')),
  plan TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'refunded')),
  ref_code TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS orders_created ON orders (created_at);
