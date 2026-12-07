-- Visitors choose where their gift sits; families arrange the resting place
ALTER TABLE gifts ADD COLUMN pos_x REAL;
ALTER TABLE gifts ADD COLUMN pos_z REAL;
ALTER TABLE gifts ADD COLUMN flip INTEGER NOT NULL DEFAULT 0;
ALTER TABLE memorials ADD COLUMN garden_layout TEXT NOT NULL DEFAULT '{}';
