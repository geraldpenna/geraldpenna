import { Router } from 'express';
import db from '../db/store';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

// Time-series snapshots for a connection
router.get('/:connId/history', (req, res) => {
  const connId = parseInt(req.params.connId);
  const hours = Math.min(parseInt(req.query.hours as string) || 24, 720);

  const rows = db.prepare(`
    SELECT
      captured_at,
      cache_hit_pct,
      active_conns,
      total_conns,
      db_size_bytes,
      tup_inserted,
      tup_updated,
      tup_deleted,
      xact_commit,
      xact_rollback,
      deadlocks,
      temp_files,
      checkpoints_req
    FROM metrics_snapshots
    WHERE conn_id = ?
      AND captured_at >= datetime('now', '-' || ? || ' hours')
    ORDER BY captured_at ASC
  `).all(connId, hours);

  res.json(rows);
});

// Latest snapshot per connection (for dashboard cards)
router.get('/latest', (_req, res) => {
  const rows = db.prepare(`
    SELECT ms.*, dc.name AS conn_name, dc.color
    FROM metrics_snapshots ms
    JOIN db_connections dc ON dc.id = ms.conn_id
    WHERE ms.id IN (
      SELECT MAX(id) FROM metrics_snapshots GROUP BY conn_id
    )
    ORDER BY dc.name
  `).all();
  res.json(rows);
});

export default router;
