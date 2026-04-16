import { Router } from 'express';
import { query } from '../db/pool';

const router = Router();

// Table statistics overview
router.get('/stats', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        t.schemaname,
        t.relname AS table_name,
        t.seq_scan,
        t.idx_scan,
        t.n_live_tup,
        t.n_dead_tup,
        ROUND(t.n_dead_tup::numeric / NULLIF(t.n_live_tup + t.n_dead_tup, 0) * 100, 2) AS dead_tup_pct,
        t.n_mod_since_analyze,
        t.last_vacuum,
        t.last_autovacuum,
        t.last_analyze,
        t.last_autoanalyze,
        t.vacuum_count,
        t.autovacuum_count,
        t.analyze_count,
        t.autoanalyze_count,
        pg_size_pretty(pg_total_relation_size(t.relid)) AS total_size,
        pg_size_pretty(pg_relation_size(t.relid)) AS table_size,
        pg_size_pretty(pg_indexes_size(t.relid)) AS indexes_size,
        pg_total_relation_size(t.relid) AS total_size_bytes
      FROM pg_stat_user_tables t
      ORDER BY pg_total_relation_size(t.relid) DESC
      LIMIT 50
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Table bloat estimate using pgstattuple approximation
router.get('/bloat', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        schemaname,
        relname AS table_name,
        n_live_tup,
        n_dead_tup,
        ROUND(n_dead_tup::numeric / NULLIF(n_live_tup + n_dead_tup, 0) * 100, 2) AS dead_tup_pct,
        pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
        last_autovacuum,
        last_vacuum
      FROM pg_stat_user_tables
      WHERE n_dead_tup > 1000
        OR n_dead_tup::numeric / NULLIF(n_live_tup + n_dead_tup, 0) > 0.05
      ORDER BY n_dead_tup DESC
      LIMIT 30
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// I/O statistics per table
router.get('/io', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        t.schemaname,
        t.relname AS table_name,
        t.heap_blks_read,
        t.heap_blks_hit,
        ROUND(t.heap_blks_hit::numeric / NULLIF(t.heap_blks_hit + t.heap_blks_read, 0) * 100, 2) AS heap_cache_hit_pct,
        t.idx_blks_read,
        t.idx_blks_hit,
        ROUND(t.idx_blks_hit::numeric / NULLIF(t.idx_blks_hit + t.idx_blks_read, 0) * 100, 2) AS idx_cache_hit_pct,
        t.toast_blks_read,
        t.toast_blks_hit
      FROM pg_statio_user_tables t
      ORDER BY t.heap_blks_read + COALESCE(t.idx_blks_read, 0) DESC
      LIMIT 30
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Tables never vacuumed or analyzed
router.get('/needs-maintenance', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        schemaname,
        relname AS table_name,
        last_vacuum,
        last_autovacuum,
        last_analyze,
        last_autoanalyze,
        n_live_tup,
        n_dead_tup,
        n_mod_since_analyze,
        pg_size_pretty(pg_total_relation_size(relid)) AS total_size
      FROM pg_stat_user_tables
      WHERE (last_autovacuum IS NULL AND last_vacuum IS NULL AND n_dead_tup > 0)
         OR (n_mod_since_analyze > 10000 AND last_autoanalyze < now() - interval '24 hours')
         OR n_dead_tup > n_live_tup * 0.1
      ORDER BY n_dead_tup DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
