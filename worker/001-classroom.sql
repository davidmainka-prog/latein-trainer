-- Additive migration. Never changes the existing worker's tables.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS lt3_users (
 id TEXT PRIMARY KEY, alias TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK(role IN ('admin','teacher','parent','student')),
 credential_hash TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS lt3_sessions (
 hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES lt3_users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS lt3_lessons (
 id TEXT PRIMARY KEY, book_key TEXT NOT NULL UNIQUE, content TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
 updated_by TEXT NOT NULL REFERENCES lt3_users(id), updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS lt3_progress (
 user_id TEXT NOT NULL REFERENCES lt3_users(id) ON DELETE CASCADE, card_key TEXT NOT NULL,
 level INTEGER NOT NULL DEFAULT 0, wrong INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
 correct INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,card_key)
);
CREATE TABLE IF NOT EXISTS lt3_events (
 user_id TEXT NOT NULL REFERENCES lt3_users(id) ON DELETE CASCADE, id TEXT NOT NULL, payload TEXT NOT NULL,
 applied INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,id)
);
CREATE TABLE IF NOT EXISTS lt3_rate (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lt3_quota (
 month TEXT PRIMARY KEY, monthly INTEGER NOT NULL CHECK(monthly BETWEEN 0 AND 50), day TEXT NOT NULL,
 daily INTEGER NOT NULL CHECK(daily BETWEEN 0 AND 5)
);
CREATE TABLE IF NOT EXISTS lt3_checks (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES lt3_users(id) ON DELETE CASCADE,
 book_key TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS lt3_jobs (
 book_key TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, status TEXT NOT NULL CHECK(status IN ('pending','done','failed')),
 lesson_id TEXT, created_at INTEGER NOT NULL
);
-- Unknown historical quota: block the current month until its old usage is verified.
-- UTC dates. Re-running the migration does not reset counters.
INSERT OR IGNORE INTO lt3_quota(month,monthly,day,daily)
VALUES(strftime('%Y-%m','now'),50,strftime('%Y-%m-%d','now'),5);
