-- Additive, repeatable upgrade from 3.0. Run after 001-classroom.sql.
CREATE TABLE IF NOT EXISTS lt31_credentials (
 user_id TEXT PRIMARY KEY REFERENCES lt3_users(id) ON DELETE CASCADE,
 password_hash TEXT, password_salt TEXT, iterations INTEGER NOT NULL DEFAULT 100000,
 activation_hash TEXT, activation_expires INTEGER, version INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS lt31_recovery_used (hash TEXT PRIMARY KEY, used_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lt31_audit (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, target TEXT NOT NULL, action TEXT NOT NULL, created_at INTEGER NOT NULL
);
-- Old 3.0 access codes become one-time activation codes for seven days.
-- Already upgraded accounts are never reset by re-running this migration.
INSERT OR IGNORE INTO lt31_credentials(user_id,activation_hash,activation_expires)
SELECT id,credential_hash,CAST(strftime('%s','now') AS INTEGER)*1000+604800000 FROM lt3_users;
