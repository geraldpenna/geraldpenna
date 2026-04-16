import { Router } from 'express';
import { query } from '../db/pool';

const router = Router();

// Database-level health summary
router.get('/stats', async (_req, res) => {
  try {
    const [dbStats, bgWriter, cacheHit, dbSize, connections] = await Promise.all([
      query(`
        SELECT
          datname,
          numbackends,
          xact_commit,
          xact_rollback,
          blks_read,
          blks_hit,
          tup_returned,
          tup_fetched,
          tup_inserted,
          tup_updated,
          tup_deleted,
          conflicts,
          deadlocks,
          temp_files,
          temp_bytes,
          stats_reset
        FROM pg_stat_database
        WHERE datname = current_database()
      `),
      query(`
        SELECT
          checkpoints_timed,
          checkpoints_req,
          checkpoint_write_time,
          checkpoint_sync_time,
          buffers_checkpoint,
          buffers_clean,
          maxwritten_clean,
          buffers_backend,
          buffers_alloc
        FROM pg_stat_bgwriter
      `),
      query(`
        SELECT
          ROUND(
            blks_hit::numeric / NULLIF(blks_hit + blks_read, 0) * 100, 2
          ) AS cache_hit_ratio
        FROM pg_stat_database
        WHERE datname = current_database()
      `),
      query(`
        SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size,
               pg_database_size(current_database()) AS db_size_bytes
      `),
      query(`
        SELECT
          count(*) FILTER (WHERE state = 'active') AS active,
          count(*) FILTER (WHERE state = 'idle') AS idle,
          count(*) FILTER (WHERE state = 'idle in transaction') AS idle_in_transaction,
          count(*) FILTER (WHERE wait_event_type IS NOT NULL) AS waiting,
          count(*) AS total,
          max(extract(epoch FROM (now() - query_start)))
            FILTER (WHERE state = 'active') AS longest_query_sec
        FROM pg_stat_activity
        WHERE datname = current_database()
      `),
    ]);

    res.json({
      dbStats: dbStats[0],
      bgWriter: bgWriter[0],
      cacheHit: cacheHit[0],
      dbSize: dbSize[0],
      connections: connections[0],
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// PostgreSQL version and server settings
router.get('/server-info', async (_req, res) => {
  try {
    const [version, settings] = await Promise.all([
      query(`SELECT version(), current_setting('server_version') AS short_version`),
      query(`
        SELECT name, setting, unit, category, short_desc
        FROM pg_settings
        WHERE name IN (
          'max_connections', 'shared_buffers', 'work_mem', 'maintenance_work_mem',
          'effective_cache_size', 'wal_level', 'max_wal_size', 'checkpoint_completion_target',
          'autovacuum', 'log_min_duration_statement', 'track_io_timing', 'track_counts'
        )
        ORDER BY name
      `),
    ]);
    res.json({ version: version[0], settings });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Replication status
router.get('/replication', async (_req, res) => {
  try {
    const [replication, isReplica] = await Promise.all([
      query(`
        SELECT
          client_addr,
          application_name,
          state,
          sent_lsn,
          write_lsn,
          flush_lsn,
          replay_lsn,
          write_lag,
          flush_lag,
          replay_lag,
          sync_state
        FROM pg_stat_replication
      `),
      query(`SELECT pg_is_in_recovery() AS is_replica`),
    ]);
    res.json({ replication, isReplica: isReplica[0] });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
