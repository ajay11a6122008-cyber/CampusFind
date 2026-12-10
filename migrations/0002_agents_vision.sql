ALTER TABLE items ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE items ADD COLUMN image_analysis JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE items ADD COLUMN vision_status TEXT NOT NULL DEFAULT 'not_submitted';
ALTER TABLE matches ADD COLUMN verification_questions JSONB NOT NULL DEFAULT '[]'::jsonb;
CREATE TABLE agent_runs (
  id BIGSERIAL PRIMARY KEY,
  item_id BIGINT REFERENCES items(id) ON DELETE SET NULL,
  match_id BIGINT REFERENCES matches(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL,
  status TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX agent_runs_item_idx ON agent_runs(item_id, created_at DESC);
CREATE INDEX agent_runs_match_idx ON agent_runs(match_id, created_at DESC);