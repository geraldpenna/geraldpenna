import { Router, Request } from 'express';
import { queryConn } from '../db/connPool';
import { requireAuth } from '../middleware/auth';

const router = Router({ mergeParams: true });
router.use(requireAuth);

function cid(req: Request) { return parseInt(req.params.connId); }

router.get('/summary', async (req, res) => {
  const id = cid(req);
  try {
    const [byState, byUser, byApp, waitEvents] = await Promise.all([
      queryConn(id, `SELECT state, count(*) AS count FROM pg_stat_activity WHERE datname = current_database() GROUP BY state ORDER BY count DESC`),
      queryConn(id, `SELECT usename, count(*) AS count, count(*) FILTER (WHERE state = 'active') AS active FROM pg_stat_activity WHERE datname = current_database() GROUP BY usename ORDER BY count DESC LIMIT 20`),
      queryConn(id, `SELECT application_name, count(*) AS count, count(*) FILTER (WHERE state = 'active') AS active FROM pg_stat_activity WHERE datname = current_database() GROUP BY application_name ORDER BY count DESC LIMIT 20`),
      queryConn(id, `SELECT wait_event_type, wait_event, count(*) AS count FROM pg_stat_activity WHERE datname = current_database() AND wait_event IS NOT NULL GROUP BY wait_event_type, wait_event ORDER BY count DESC LIMIT 20`),
    ]);
    res.json({ byState, byUser, byApp, waitEvents });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

router.get('/idle-in-transaction', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      SELECT pid, usename, application_name, client_addr, state,
             ROUND(extract(epoch FROM (now() - state_change))::numeric, 2) AS idle_sec,
             ROUND(extract(epoch FROM (now() - xact_start))::numeric, 2) AS xact_sec,
             LEFT(query, 300) AS last_query
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND state IN ('idle in transaction', 'idle in transaction (aborted)')
      ORDER BY xact_start
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

router.get('/capacity', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      SELECT current_setting('max_connections')::int AS max_connections,
             current_setting('superuser_reserved_connections')::int AS reserved,
             count(*) AS current_connections,
             count(*) FILTER (WHERE state = 'active') AS active_connections,
             ROUND(count(*)::numeric / current_setting('max_connections')::numeric * 100, 2) AS pct_used
      FROM pg_stat_activity
    `);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

export default router;
