CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT '',
  campus TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','staff','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE items (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  report_type TEXT NOT NULL CHECK (report_type IN ('lost','found')),
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL,
  event_date DATE NOT NULL,
  image_key TEXT,
  distinctive_features TEXT NOT NULL DEFAULT '',
  private_details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','matched','verification','approved','recovered','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX items_type_status_idx ON items(report_type, status, event_date DESC);
CREATE INDEX items_user_idx ON items(user_id, created_at DESC);

CREATE TABLE matches (
  id BIGSERIAL PRIMARY KEY,
  lost_id BIGINT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  found_id BIGINT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  factors JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate','verification','review','approved','rejected','recovered')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(lost_id, found_id)
);
CREATE INDEX matches_lost_idx ON matches(lost_id, score DESC);
CREATE INDEX matches_found_idx ON matches(found_id, score DESC);

CREATE TABLE ownership_claims (
  id BIGSERIAL PRIMARY KEY,
  match_id BIGINT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  claimant_id TEXT NOT NULL,
  answer TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','review','approved','rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications(user_id, created_at DESC);
CREATE TABLE recoveries (
  id BIGSERIAL PRIMARY KEY,
  match_id BIGINT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  approved_by TEXT,
  handover_location TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','recovered')),
  recovered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
