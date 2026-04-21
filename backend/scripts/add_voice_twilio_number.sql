-- Run once on existing Postgres DBs (SQLAlchemy create_all does not ALTER).
ALTER TABLE users ADD COLUMN IF NOT EXISTS voice_twilio_number VARCHAR UNIQUE;
CREATE INDEX IF NOT EXISTS ix_users_voice_twilio_number ON users (voice_twilio_number);
