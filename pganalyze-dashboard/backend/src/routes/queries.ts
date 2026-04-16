import { Router } from 'express';
import { query } from '../db/pool';

const router = Router();

// Top queries by total time from pg_stat_statements
router.get('/top', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 25;
    const sortBy = ['total_exec_time', 'mean_exec_time', 'calls', 'rows'].includes(
      req.query.sort as string
    )
      ? (req.query.sort as string)
      : 'total_exec_time';

    const rows = await query(`
      SELECT
        queryid,
        LEFT(query, 500) AS query,
        calls,
        ROUND(total_exec_time::numeric, 2) AS total_exec_time_ms,
        ROUND(mean_exec_time::numeric, 2) AS mean_exec_time_ms,
        ROUND(min_exec_time::numeric, 2) AS min_exec_time_ms,
        ROUND(max_exec_time::numeric, 2) AS max_exec_time_ms,
        ROUND(stddev_exec_time::numeric, 2) AS stddev_exec_time_ms,
        rows,
        ROUND(rows::numeric / NULLIF(calls, 0), 2) AS rows_per_call,
        shared_blks_hit,
        shared_blks_read,
        shared_blks_dirtied,
        shared_blks_written,
        ROUND(
          shared_blks_hit::numeric / NULLIF(shared_blks_hit + shared_blks_read, 0) * 100, 2
        ) AS cache_hit_pct,
        temp_blks_read,
        temp_blks_written,
        blk_read_time,
        blk_write_time,
        ROUND(total_exec_time::numeric / NULLIF(SUM(total_exec_time) OVER (), 0) * 100, 2)
          AS pct_total_time
      FROM pg_stat_statements
      WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
      ORDER BY ${sortBy} DESC
      LIMIT $1
    `, [limit]);

    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Queries currently running
router.get('/active', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        pid,
        usename,
        application_name,
        client_addr,
        state,
        wait_event_type,
        wait_event,
        ROUND(extract(epoch FROM (now() - query_start))::numeric, 2) AS duration_sec,
        LEFT(query, 500) AS query,
        backend_type
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND state != 'idle'
        AND query NOT ILIKE '%pg_stat_activity%'
      ORDER BY query_start
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Lock analysis
router.get('/locks', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        blocked.pid AS blocked_pid,
        blocked_activity.usename AS blocked_user,
        blocking.pid AS blocking_pid,
        blocking_activity.usename AS blocking_user,
        blocked_activity.wait_event_type,
        blocked_activity.wait_event,
        ROUND(extract(epoch FROM (now() - blocked_activity.query_start))::numeric, 2) AS blocked_duration_sec,
        LEFT(blocked_activity.query, 300) AS blocked_query,
        LEFT(blocking_activity.query, 300) AS blocking_query
      FROM pg_catalog.pg_locks blocked
      JOIN pg_catalog.pg_stat_activity blocked_activity ON blocked.pid = blocked_activity.pid
      JOIN pg_catalog.pg_locks blocking
        ON blocking.locktype = blocked.locktype
        AND blocking.relation IS NOT DISTINCT FROM blocked.relation
        AND blocking.page IS NOT DISTINCT FROM blocked.page
        AND blocking.tuple IS NOT DISTINCT FROM blocked.tuple
        AND blocking.transactionid IS NOT DISTINCT FROM blocked.transactionid
        AND blocking.classid IS NOT DISTINCT FROM blocked.classid
        AND blocking.objid IS NOT DISTINCT FROM blocked.objid
        AND blocking.objsubid IS NOT DISTINCT FROM blocked.objsubid
        AND blocking.pid != blocked.pid
      JOIN pg_catalog.pg_stat_activity blocking_activity ON blocking.pid = blocking_activity.pid
      WHERE NOT blocked.granted
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Reset pg_stat_statements
router.post('/reset-stats', async (_req, res) => {
  try {
    await query(`SELECT pg_stat_statements_reset()`);
    res.json({ success: true, message: 'pg_stat_statements reset successfully' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
