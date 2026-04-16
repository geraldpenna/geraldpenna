import { Router } from 'express';
import { query } from '../db/pool';

const router = Router();

// Index usage stats — find unused and underused indexes
router.get('/usage', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        schemaname,
        relname AS table_name,
        indexrelname AS index_name,
        idx_scan,
        idx_tup_read,
        idx_tup_fetch,
        pg_size_pretty(pg_relation_size(indexrelid)) AS index_size,
        pg_relation_size(indexrelid) AS index_size_bytes,
        indisunique AS is_unique,
        indisprimary AS is_primary,
        pg_get_indexdef(indexrelid) AS index_def
      FROM pg_stat_user_indexes
      JOIN pg_index ON pg_stat_user_indexes.indexrelid = pg_index.indexrelid
      ORDER BY idx_scan ASC, pg_relation_size(indexrelid) DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Duplicate / redundant indexes
router.get('/duplicates', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        indrelid::regclass AS table_name,
        array_agg(indexrelid::regclass ORDER BY indexrelid::regclass) AS indexes,
        array_agg(pg_get_indexdef(indexrelid) ORDER BY indexrelid::regclass) AS index_defs
      FROM pg_index
      WHERE indisvalid
      GROUP BY indrelid, indkey
      HAVING count(*) > 1
      ORDER BY table_name
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Missing indexes — tables with high seq scans vs index scans
router.get('/missing', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        schemaname,
        relname AS table_name,
        seq_scan,
        seq_tup_read,
        idx_scan,
        CASE WHEN seq_scan > 0 THEN
          ROUND(idx_scan::numeric / NULLIF(seq_scan + idx_scan, 0) * 100, 2)
        ELSE NULL END AS idx_scan_pct,
        n_live_tup,
        pg_size_pretty(pg_total_relation_size(relid)) AS total_size
      FROM pg_stat_user_tables
      WHERE seq_scan > 50
        AND n_live_tup > 10000
      ORDER BY seq_tup_read DESC
      LIMIT 30
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Index bloat estimate
router.get('/bloat', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        schemaname,
        tablename,
        indexname,
        pg_size_pretty(real_size) AS real_size,
        pg_size_pretty(extra_size) AS bloat_size,
        ROUND(bloat_ratio::numeric, 2) AS bloat_pct
      FROM (
        SELECT
          schemaname,
          tablename,
          indexname,
          pg_relation_size(indexrelid) AS real_size,
          (pg_relation_size(indexrelid) - pg_relation_size(indexrelid) * (1.0 / NULLIF(bloat_factor, 0))) AS extra_size,
          (1.0 - 1.0 / NULLIF(bloat_factor, 0)) * 100 AS bloat_ratio
        FROM (
          SELECT
            psi.schemaname,
            psi.relname AS tablename,
            psi.indexrelname AS indexname,
            psi.indexrelid,
            CASE WHEN avg_leaf_density > 0 THEN 100.0 / avg_leaf_density ELSE 1 END AS bloat_factor
          FROM pg_stat_user_indexes psi
          JOIN pg_class c ON c.oid = psi.indexrelid
          JOIN pg_am am ON am.oid = c.relam
          WHERE am.amname = 'btree'
        ) sub1
      ) sub2
      WHERE bloat_ratio > 20
      ORDER BY real_size DESC
      LIMIT 30
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
