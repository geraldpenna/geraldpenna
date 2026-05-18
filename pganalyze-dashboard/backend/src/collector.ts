import cron from 'node-cron';
import db from './db/store';
import { queryConn } from './db/connPool';
import { checkAlerts } from './alertEngine';

interface DbConnRow { id: number; name: string; }
interface OverviewRow {
  numbackends: string;
  xact_commit: string;
  xact_rollback: string;
  blks_read: string;
  blks_hit: string;
  tup_inserted: string;
  tup_updated: string;
  tup_deleted: string;
  deadlocks: string;
  temp_files: string;
}
interface CacheRow { cache_hit_pct: string; }
interface SizeRow { db_size_bytes: string; }
interface ConnRow { total: string; active: string; }
interface BgRow { checkpoints_req: string; }

async function collectForConnection(connId: number) {
  try {
    const [overview, cache, size, conns, bg] = await Promise.all([
      queryConn<OverviewRow>(connId, `
        SELECT numbackends, xact_commit, xact_rollback, blks_read, blks_hit,
               tup_inserted, tup_updated, tup_deleted, deadlocks, temp_files
        FROM pg_stat_database WHERE datname = current_database()
      `),
      queryConn<CacheRow>(connId, `
        SELECT ROUND(blks_hit::numeric / NULLIF(blks_hit + blks_read, 0) * 100, 2) AS cache_hit_pct
        FROM pg_stat_database WHERE datname = current_database()
      `),
      queryConn<SizeRow>(connId, `SELECT pg_database_size(current_database()) AS db_size_bytes`),
      queryConn<ConnRow>(connId, `
        SELECT count(*) AS total, count(*) FILTER (WHERE state = 'active') AS active
        FROM pg_stat_activity WHERE datname = current_database()
      `),
      queryConn<BgRow>(connId, `SELECT checkpoints_req FROM pg_stat_bgwriter`),
    ]);

    const o = overview[0];
    const snapshot = {
      cache_hit_pct: parseFloat(cache[0]?.cache_hit_pct ?? '0'),
      active_conns: parseInt(conns[0]?.active ?? '0'),
      total_conns: parseInt(conns[0]?.total ?? '0'),
      db_size_bytes: parseInt(size[0]?.db_size_bytes ?? '0'),
      tup_inserted: parseInt(o?.tup_inserted ?? '0'),
      tup_updated: parseInt(o?.tup_updated ?? '0'),
      tup_deleted: parseInt(o?.tup_deleted ?? '0'),
      xact_commit: parseInt(o?.xact_commit ?? '0'),
      xact_rollback: parseInt(o?.xact_rollback ?? '0'),
      deadlocks: parseInt(o?.deadlocks ?? '0'),
      temp_files: parseInt(o?.temp_files ?? '0'),
      checkpoints_req: parseInt(bg[0]?.checkpoints_req ?? '0'),
    };

    db.prepare(`
      INSERT INTO metrics_snapshots
        (conn_id, cache_hit_pct, active_conns, total_conns, db_size_bytes,
         tup_inserted, tup_updated, tup_deleted, xact_commit, xact_rollback,
         deadlocks, temp_files, checkpoints_req)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      connId,
      snapshot.cache_hit_pct, snapshot.active_conns, snapshot.total_conns, snapshot.db_size_bytes,
      snapshot.tup_inserted, snapshot.tup_updated, snapshot.tup_deleted,
      snapshot.xact_commit, snapshot.xact_rollback,
      snapshot.deadlocks, snapshot.temp_files, snapshot.checkpoints_req
    );

    db.prepare("UPDATE db_connections SET last_ok = datetime('now'), last_error = NULL WHERE id = ?").run(connId);

    // Prune snapshots older than 30 days
    db.prepare("DELETE FROM metrics_snapshots WHERE conn_id = ? AND captured_at < datetime('now', '-30 days')").run(connId);

    await checkAlerts(connId, snapshot);
  } catch (e) {
    db.prepare('UPDATE db_connections SET last_error = ? WHERE id = ?').run((e as Error).message, connId);
  }
}

export function startCollector() {
  // Collect every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    const conns = db.prepare('SELECT id, name FROM db_connections').all() as DbConnRow[];
    for (const conn of conns) {
      await collectForConnection(conn.id);
    }
  });
  console.log('[collector] Started — collecting every 5 minutes');
}
