import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, 'pganalyze.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    email     TEXT    NOT NULL UNIQUE,
    password  TEXT    NOT NULL,
    role      TEXT    NOT NULL DEFAULT 'viewer',
    created_at TEXT   NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS db_connections (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL UNIQUE,
    host        TEXT    NOT NULL,
    port        INTEGER NOT NULL DEFAULT 5432,
    database    TEXT    NOT NULL,
    username    TEXT    NOT NULL,
    password    TEXT    NOT NULL,
    ssl         INTEGER NOT NULL DEFAULT 0,
    color       TEXT    NOT NULL DEFAULT '#3b82f6',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    last_ok     TEXT,
    last_error  TEXT
  );

  CREATE TABLE IF NOT EXISTS metrics_snapshots (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    conn_id       INTEGER NOT NULL REFERENCES db_connections(id) ON DELETE CASCADE,
    captured_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    cache_hit_pct REAL,
    active_conns  INTEGER,
    total_conns   INTEGER,
    db_size_bytes INTEGER,
    tup_inserted  INTEGER,
    tup_updated   INTEGER,
    tup_deleted   INTEGER,
    xact_commit   INTEGER,
    xact_rollback INTEGER,
    deadlocks     INTEGER,
    temp_files    INTEGER,
    checkpoints_req INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_snapshots_conn_time
    ON metrics_snapshots(conn_id, captured_at);

  CREATE TABLE IF NOT EXISTS alert_rules (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    conn_id     INTEGER REFERENCES db_connections(id) ON DELETE CASCADE,
    name        TEXT    NOT NULL,
    metric      TEXT    NOT NULL,
    operator    TEXT    NOT NULL CHECK (operator IN ('<', '>', '<=', '>=')),
    threshold   REAL    NOT NULL,
    severity    TEXT    NOT NULL DEFAULT 'warning' CHECK (severity IN ('warning', 'critical')),
    notify_email TEXT,
    notify_webhook TEXT,
    enabled     INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alert_events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    rule_id     INTEGER NOT NULL REFERENCES alert_rules(id) ON DELETE CASCADE,
    conn_id     INTEGER,
    fired_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    resolved_at TEXT,
    value       REAL    NOT NULL,
    message     TEXT    NOT NULL
  );
`);

export default db;
