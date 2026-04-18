import { Router, Request } from 'express';
import { queryConn } from '../db/connPool';
import { requireAuth } from '../middleware/auth';

const router = Router({ mergeParams: true });
router.use(requireAuth);

function cid(req: Request) { return parseInt(req.params.connId); }

router.get('/active', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      SELECT pid, datname, relid::regclass AS table_name, phase,
             heap_blks_total, heap_blks_scanned, heap_blks_vacuumed,
             index_vacuum_count, max_dead_tuples, num_dead_tuples,
             ROUND(heap_blks_scanned::numeric / NULLIF(heap_blks_total, 0) * 100, 2) AS pct_complete
      FROM pg_stat_progress_vacuum
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

router.get('/candidates', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      WITH vac_settings AS (
        SELECT current_setting('autovacuum_vacuum_threshold')::float8 AS vac_threshold,
               current_setting('autovacuum_vacuum_scale_factor')::float8 AS vac_scale,
               current_setting('autovacuum_analyze_threshold')::float8 AS ana_threshold,
               current_setting('autovacuum_analyze_scale_factor')::float8 AS ana_scale
      )
      SELECT s.schemaname, s.relname AS table_name, s.n_live_tup, s.n_dead_tup,
             s.n_mod_since_analyze, s.last_autovacuum, s.last_vacuum, s.last_autoanalyze, s.last_analyze,
             ROUND((vs.vac_threshold + vs.vac_scale * s.n_live_tup)::numeric) AS vacuum_threshold,
             ROUND((vs.ana_threshold + vs.ana_scale * s.n_live_tup)::numeric) AS analyze_threshold,
             s.n_dead_tup > (vs.vac_threshold + vs.vac_scale * s.n_live_tup) AS needs_vacuum,
             s.n_mod_since_analyze > (vs.ana_threshold + vs.ana_scale * s.n_live_tup) AS needs_analyze,
             ROUND(s.n_dead_tup::numeric / NULLIF(vs.vac_threshold + vs.vac_scale * s.n_live_tup, 0) * 100, 2) AS vacuum_pct_of_threshold
      FROM pg_stat_user_tables s, vac_settings vs
      WHERE s.n_live_tup > 0 OR s.n_dead_tup > 0
      ORDER BY vacuum_pct_of_threshold DESC NULLS LAST LIMIT 40
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

router.get('/wraparound', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      SELECT datname, age(datfrozenxid) AS xid_age,
             current_setting('autovacuum_freeze_max_age')::int AS freeze_max_age,
             ROUND(age(datfrozenxid)::numeric / current_setting('autovacuum_freeze_max_age')::numeric * 100, 2) AS pct_toward_wraparound
      FROM pg_database ORDER BY xid_age DESC LIMIT 20
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

export default router;
