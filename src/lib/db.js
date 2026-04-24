const Database = require("better-sqlite3");
const path     = require("node:path");
const fs       = require("node:fs");

const DB_PATH = path.join(__dirname, "../../data/banalyzer.db");

let _db = null;

function getDb() {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  migrate(_db);
  return _db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id           TEXT PRIMARY KEY,
      name         TEXT NOT NULL,
      email        TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      avatar        TEXT,
      created_at    TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token      TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS analyses (
      id           TEXT PRIMARY KEY,
      user_id      TEXT,
      url          TEXT NOT NULL,
      marketplace  TEXT,
      title        TEXT,
      product_name TEXT,
      asking_price REAL,
      market_avg   REAL,
      profit       REAL,
      score        INTEGER,
      result_json  TEXT NOT NULL,
      analyzed_at  TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      analysis_id TEXT NOT NULL,
      created_at  TEXT NOT NULL,
      FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
      FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS price_alerts (
      id            TEXT PRIMARY KEY,
      user_id       TEXT NOT NULL,
      product_query TEXT NOT NULL,
      target_price  REAL NOT NULL,
      marketplace   TEXT,
      active        INTEGER DEFAULT 1,
      created_at    TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_cache (
      id             TEXT PRIMARY KEY,
      cleaned_input  TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      search_query   TEXT NOT NULL,
      category       TEXT,
      confidence     TEXT,
      vector_json    TEXT NOT NULL,
      variants_json  TEXT NOT NULL DEFAULT '[]',
      hit_count      INTEGER DEFAULT 1,
      created_at     TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_analyses_user  ON analyses(user_id, analyzed_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analyses_url   ON analyses(url);
    CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_alerts_user    ON price_alerts(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user  ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_exp   ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS lists (
      id         TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL,
      name       TEXT NOT NULL,
      emoji      TEXT NOT NULL DEFAULT '📋',
      color      TEXT NOT NULL DEFAULT '#F7F7F7',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS list_items (
      id          TEXT PRIMARY KEY,
      list_id     TEXT NOT NULL,
      favorite_id TEXT NOT NULL,
      created_at  TEXT NOT NULL,
      UNIQUE(list_id, favorite_id),
      FOREIGN KEY (list_id)     REFERENCES lists(id)     ON DELETE CASCADE,
      FOREIGN KEY (favorite_id) REFERENCES favorites(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_lists_user      ON lists(user_id);
    CREATE INDEX IF NOT EXISTS idx_list_items_list ON list_items(list_id);
    CREATE INDEX IF NOT EXISTS idx_list_items_fav  ON list_items(favorite_id);

    CREATE TABLE IF NOT EXISTS notifications (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      type        TEXT NOT NULL DEFAULT 'listing_interest',
      title       TEXT NOT NULL,
      body        TEXT NOT NULL,
      url         TEXT,
      read        INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
  `);

  for (const stmt of [
    "ALTER TABLE favorites ADD COLUMN notes  TEXT",
    "ALTER TABLE favorites ADD COLUMN status TEXT NOT NULL DEFAULT 'saved'",
    "ALTER TABLE users ADD COLUMN cookie_consent    TEXT",
    "ALTER TABLE users ADD COLUMN cookie_consent_at TEXT",
  ]) {
    try { db.exec(stmt); } catch { /* column already exists */ }
  }
}

module.exports = { getDb };
