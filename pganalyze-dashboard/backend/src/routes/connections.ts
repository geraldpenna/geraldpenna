import { Router } from 'express';
import { query } from '../db/pool';

const router = Router();

// Connection summary by state and user
router.get('/summary', async (_req, res) => {
  try {
    const [byState, byUser, byApp, waitEvents] = await Promise.all([
      query(`
        SELECT state, count(*) AS count
        FROM pg_stat_activity
        WHERE datname = current_database()
        GROUP BY state
        ORDER BY count DESC
      `),
      query(`
        SELECT usename, count(*) AS count,
               count(*) FILTER (WHERE state = 'active') AS active
        FROM pg_stat_activity
        WHERE datname = current_database()
        GROUP BY usename
        ORDER BY count DESC
        LIMIT 20
      `),
      query(`
        SELECT application_name, count(*) AS count,
               count(*) FILTER (WHERE state = 'active') AS active
        FROM pg_stat_activity
        WHERE datname = current_database()
        GROUP BY application_name
        ORDER BY count DESC
        LIMIT 20
      `),
      query(`
        SELECT wait_event_type, wait_event, count(*) AS count
        FROM pg_stat_activity
        WHERE datname = current_database()
          AND wait_event IS NOT NULL
        GROUP BY wait_event_type, wait_event
        ORDER BY count DESC
        LIMIT 20
      `),
    ]);
    res.json({ byState, byUser, byApp, waitEvents });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Long-running idle-in-transaction sessions
router.get('/idle-in-transaction', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        pid,
        usename,
        application_name,
        client_addr,
        state,
        ROUND(extract(epoch FROM (now() - state_change))::numeric, 2) AS idle_sec,
        ROUND(extract(epoch FROM (now() - xact_start))::numeric, 2) AS xact_sec,
        LEFT(query, 300) AS last_query
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND state IN ('idle in transaction', 'idle in transaction (aborted)')
      ORDER BY xact_start
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Connection slots usage vs max_connections
router.get('/capacity', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        current_setting('max_connections')::int AS max_connections,
        current_setting('superuser_reserved_connections')::int AS reserved,
        count(*) AS current_connections,
        count(*) FILTER (WHERE state = 'active') AS active_connections,
        ROUND(count(*)::numeric / current_setting('max_connections')::numeric * 100, 2) AS pct_used
      FROM pg_stat_activity
    `);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
