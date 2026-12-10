CREATE TABLE item_secrets (
  item_id BIGINT PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  distinctive_features TEXT NOT NULL DEFAULT '',
  private_details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO item_secrets(item_id,user_id,distinctive_features,private_details)
SELECT id,user_id,distinctive_features,private_details FROM items
WHERE COALESCE(distinctive_features,'')<>'' OR COALESCE(private_details,'')<>'';
CREATE INDEX item_secrets_user_idx ON item_secrets(user_id);
ALTER TABLE items ADD COLUMN verification_questions JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE items DROP COLUMN distinctive_features;
ALTER TABLE items DROP COLUMN private_details;
