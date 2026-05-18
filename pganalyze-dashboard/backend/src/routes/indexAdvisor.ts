import { Router, Request } from 'express';
import { queryConn } from '../db/connPool';
import { requireAuth } from '../middleware/auth';

const router = Router({ mergeParams: true });
router.use(requireAuth);

function cid(req: Request) { return parseInt(req.params.connId); }

// Level 1: tables with high seq scans — symptom detection
router.get('/candidates', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      SELECT
        t.schemaname,
        t.relname                                          AS table_name,
        t.seq_scan,
        t.seq_tup_read,
        t.idx_scan,
        ROUND(
          t.seq_scan::numeric / NULLIF(t.seq_scan + t.idx_scan, 0) * 100
        , 2)                                               AS seq_scan_pct,
        t.n_live_tup,
        pg_size_pretty(pg_total_relation_size(t.relid))   AS total_size,
        pg_total_relation_size(t.relid)                   AS total_size_bytes,
        t.last_analyze,
        t.last_autoanalyze,
        -- count of existing indexes (excluding pk)
        (SELECT count(*) FROM pg_indexes pi2
         WHERE pi2.schemaname = t.schemaname
           AND pi2.tablename  = t.relname) AS index_count
      FROM pg_stat_user_tables t
      WHERE t.seq_scan > 10
        AND t.n_live_tup > 5000
      ORDER BY t.seq_tup_read DESC
      LIMIT 30
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

// Level 2: correlate slow queries with high-seq-scan tables
router.get('/query-correlation', async (req, res) => {
  const id = cid(req);
  try {
    const rows = await queryConn(id, `
      SELECT
        t.relname                                         AS table_name,
        t.schemaname,
        t.seq_scan,
        t.seq_tup_read,
        s.queryid,
        LEFT(s.query, 300)                               AS query,
        s.calls,
        ROUND(s.mean_exec_time::numeric, 2)              AS avg_ms,
        ROUND(s.total_exec_time::numeric, 2)             AS total_ms,
        ROUND(s.rows::numeric / NULLIF(s.calls, 0), 1)  AS rows_per_call,
        ROUND(
          s.shared_blks_hit::numeric /
          NULLIF(s.shared_blks_hit + s.shared_blks_read, 0) * 100
        , 2)                                             AS cache_hit_pct
      FROM pg_stat_user_tables t
      JOIN pg_stat_statements s
        ON s.query ILIKE '%' || t.relname || '%'
        AND s.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
      WHERE t.seq_scan > 10
        AND t.n_live_tup > 5000
        AND s.mean_exec_time > 10
        AND s.calls > 5
        AND s.query NOT ILIKE '%pg_stat%'
        AND s.query NOT ILIKE '%information_schema%'
      ORDER BY s.total_exec_time DESC
      LIMIT 25
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

// Level 3: hypopg — test a hypothetical index without building it
router.post('/hypopg/test', async (req, res) => {
  const id = cid(req);
  const { indexDef, testQuery } = req.body as { indexDef?: string; testQuery?: string };

  if (!indexDef || !testQuery) {
    res.status(400).json({ error: 'indexDef and testQuery required' });
    return;
  }

  const trimmed = testQuery.trim().toUpperCase();
  if (!/^(SELECT|WITH)/.test(trimmed)) {
    res.status(400).json({ error: 'testQuery must be a SELECT or WITH statement' });
    return;
  }

  // Check hypopg is available
  try {
    await queryConn(id, `SELECT hypopg_reset()`);
  } catch {
    res.status(400).json({
      error: 'hypopg extension is not installed. Run: CREATE EXTENSION hypopg;',
      hypopg_missing: true,
    });
    return;
  }

  try {
    // Create hypothetical index
    const created = await queryConn<{ hypopg_create_index: string }>(id,
      `SELECT hypopg_create_index($1)`, [indexDef]
    );

    // EXPLAIN with hypothetical index active
    const withIndex = await queryConn<{ 'QUERY PLAN': unknown[] }>(id,
      `EXPLAIN (FORMAT JSON) ${testQuery}`
    );

    // EXPLAIN without hypothetical index
    await queryConn(id, `SELECT hypopg_reset()`);
    const withoutIndex = await queryConn<{ 'QUERY PLAN': unknown[] }>(id,
      `EXPLAIN (FORMAT JSON) ${testQuery}`
    );

    res.json({
      indexDef,
      hypopgResult: created[0],
      withIndex: withIndex[0]['QUERY PLAN'],
      withoutIndex: withoutIndex[0]['QUERY PLAN'],
    });
  } catch (err) {
    await queryConn(id, `SELECT hypopg_reset()`).catch(() => null);
    res.status(400).json({ error: (err as Error).message });
  }
});

// List existing indexes on a table with usage stats
router.get('/table/:schema/:table', async (req, res) => {
  const id = cid(req);
  const { schema, table } = req.params;
  try {
    const [indexes, columns, seqScan] = await Promise.all([
      queryConn(id, `
        SELECT
          i.indexrelname                                          AS index_name,
          i.idx_scan,
          i.idx_tup_read,
          i.idx_tup_fetch,
          pg_size_pretty(pg_relation_size(i.indexrelid))         AS index_size,
          ix.indisunique                                          AS is_unique,
          ix.indisprimary                                         AS is_primary,
          pg_get_indexdef(i.indexrelid)                          AS index_def,
          am.amname                                               AS index_type
        FROM pg_stat_user_indexes i
        JOIN pg_index ix ON ix.indexrelid = i.indexrelid
        JOIN pg_class c  ON c.oid = i.indexrelid
        JOIN pg_am am    ON am.oid = c.relam
        WHERE i.schemaname = $1 AND i.relname = $2
        ORDER BY i.idx_scan DESC
      `, [schema, table]),
      queryConn(id, `
        SELECT
          a.attname                                               AS column_name,
          pg_catalog.format_type(a.atttypid, a.atttypmod)        AS data_type,
          a.attnotnull                                            AS not_null,
          s.n_distinct,
          s.correlation
        FROM pg_attribute a
        LEFT JOIN pg_stats s
          ON s.schemaname = $1 AND s.tablename = $2 AND s.attname = a.attname
        WHERE a.attrelid = ($1 || '.' || $2)::regclass
          AND a.attnum > 0
          AND NOT a.attisdropped
        ORDER BY a.attnum
      `, [schema, table]),
      queryConn(id, `
        SELECT seq_scan, seq_tup_read, idx_scan, n_live_tup, n_dead_tup
        FROM pg_stat_user_tables
        WHERE schemaname = $1 AND relname = $2
      `, [schema, table]),
    ]);

    res.json({ indexes, columns, seqScan: seqScan[0] });
  } catch (err) { res.status(500).json({ error: (err as Error).message }); }
});

export default router;
